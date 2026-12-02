import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/client.js');
const { calcQuote, quoteInput } = await import('../src/lib/quoteCalc.js');
const { tamilDay } = await import('../src/lib/tamilCalendar.js');

const rnd = () => '8' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const pw = 'Test-Password-123';
const P = { cust: rnd(), cust2: rnd(), admin: rnd(), acct: rnd(), mgr: rnd() };
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const D1 = day(200 + Math.floor(Math.random() * 100)), D2 = day(310 + Math.floor(Math.random() * 40));
const tok: Record<string, string> = {};
const auth = (k: string) => ({ Authorization: `Bearer ${tok[k]}` });
const reqBody = (phone: string, date: string, extra = {}) => ({ customerName: 'Phase2 Customer', customerPhone: phone, functionType: 'wedding', eventDate: date, eventTime: 'Morning 7:00 AM', venueName: 'Test Hall', venueAddress: '12 Main Road, Chennai', guestCount: 200, foodPref: 'veg', items: [], ...extra });

beforeAll(async () => {
  for (const [k, role] of [['admin', 'admin'], ['acct', 'accounts_manager'], ['mgr', 'booking_manager']] as const)
    await db.execute(sql`insert into users (name, phone, password_hash, role) values (${'T ' + k}, ${P[k]}, ${await bcrypt.hash(pw, 4)}, ${role})`);
  for (const k of ['cust', 'cust2']) await request(app).post('/auth/register').send({ name: 'Cust ' + k, phone: P[k as 'cust'], password: pw });
  for (const k of Object.keys(P)) { const r = await request(app).post('/auth/login').send({ phone: P[k as 'cust'], password: pw }); tok[k] = r.body.accessToken; }
  await db.execute(sql`delete from blocked_dates where date in (${D1}, ${D2})`);
});
afterAll(async () => {
  const ph = Object.values(P);
  const uid = sql`(select id from users where phone in (${sql.join(ph.map((p) => sql`${p}`), sql`, `)}))`;
  const rid = sql`(select id from catering_requests where user_id in ${uid})`;
  await db.execute(sql`delete from feedback where user_id in ${uid}`);
  await db.execute(sql`delete from customer_notes where user_id in ${uid}`);
  await db.execute(sql`delete from bookings where request_id in ${rid}`);
  await db.execute(sql`delete from quotations where request_id in ${rid}`);
  await db.execute(sql`delete from notifications where request_id in ${rid}`);
  await db.execute(sql`delete from catering_requests where user_id in ${uid}`);
  await db.execute(sql`delete from notifications where user_id in ${uid}`);
  await db.execute(sql`delete from activity_logs where user_id in ${uid}`);
  await db.execute(sql`delete from blocked_dates where date in (${D1}, ${D2})`);
  await db.execute(sql`delete from users where phone in (${sql.join(ph.map((p) => sql`${p}`), sql`, `)})`);
  await pool.end();
});

describe('quote maths', () => {
  const base = { pricingMode: 'per_plate', rate: 250, guests: 200, additionalCharges: [{ description: 'Decor', amount: 5000 }], serviceType: 'percent', serviceValue: 10, discountType: 'fixed', discountValue: 1000, advanceType: 'percent', advanceValue: 50 } as const;
  it('computes totals', () => {
    const c = calcQuote(quoteInput.parse(base));
    expect(c).toMatchObject({ menuAmount: 50000, subtotal: 55000, serviceAmount: 5500, discountAmount: 1000, grandTotal: 59500, advanceAmount: 29750, balanceAmount: 29750 });
  });
  it('fixed package ignores guests', () => expect(calcQuote(quoteInput.parse({ ...base, pricingMode: 'fixed_package', rate: 180000 })).menuAmount).toBe(180000));
  it('rejects percent > 100', () => expect(quoteInput.safeParse({ ...base, discountType: 'percent', discountValue: 120 }).success).toBe(false));
});

describe('tamil calendar', () => {
  it('Pongal 2025-01-14 is in Thai month', () => expect(tamilDay(2025, 1, 14).tamilMonth).toMatch(/Thai/i));
  it('Tamil New Year 2025-04-14 starts Chithirai', () => expect(tamilDay(2025, 4, 14).tamilMonth).toMatch(/Chithirai|Chittirai/i));
});

let rid = 0, qid = 0;
describe('rbac', () => {
  it('customers cannot reach admin', async () => expect((await request(app).get('/admin/dashboard').set(auth('cust'))).status).toBe(403));
  it('anonymous is 401', async () => expect((await request(app).get('/admin/dashboard')).status).toBe(401));
  it('accounts manager sees dashboard but cannot manage menu or quotes', async () => {
    expect((await request(app).get('/admin/dashboard').set(auth('acct'))).status).toBe(200);
    expect((await request(app).post('/admin/menu/dishes').set(auth('acct')).send({ nameTa: 'x', foodType: 'veg' })).status).toBe(403);
    expect((await request(app).post('/admin/requests/1/quotation').set(auth('acct'))).status).toBe(403);
  });
  it('only super admin manages staff', async () => expect((await request(app).get('/admin/staff').set(auth('admin'))).status).toBe(403));
});

describe('quotation workflow', () => {
  it('customer submits, admin drafts, edits, sends', async () => {
    const r = await request(app).post('/requests').set(auth('cust')).send(reqBody(P.cust, D1)); // no package/items -> must fail
    expect(r.status).toBe(400);
    const pk = (await request(app).get('/menu/packages?category=breakfast')).body[0];
    const c = await request(app).post('/requests').set(auth('cust')).send(reqBody(P.cust, D1, { packageId: pk.id }));
    expect(c.status).toBe(201); rid = c.body.id;
    const d = await request(app).get(`/admin/requests/${rid}`).set(auth('admin'));
    expect(d.body.suggestedSlot).toBe('morning'); expect(d.body.internalNotes).toBeDefined();
    const q = await request(app).post(`/admin/requests/${rid}/quotation`).set(auth('admin')); expect(q.status).toBe(201); qid = q.body.q.id;
    expect((await request(app).post(`/admin/requests/${rid}/quotation`).set(auth('admin'))).status).toBe(409);
    // customer cannot see drafts
    expect((await request(app).get(`/requests/${rid}`).set(auth('cust'))).body.quotation).toBeNull();
    const e = await request(app).put(`/admin/quotations/${qid}/draft`).set(auth('admin')).send({ pricingMode: 'per_plate', rate: 250, guests: 200, serviceType: 'percent', serviceValue: 5, advanceType: 'percent', advanceValue: 50 });
    expect(e.status).toBe(200); expect(Number(e.body.grandTotal)).toBe(52500);
    expect((await request(app).post(`/admin/quotations/${qid}/send`).set(auth('admin'))).status).toBe(200);
    expect((await request(app).put(`/admin/quotations/${qid}/draft`).set(auth('admin')).send({ pricingMode: 'custom', rate: 1, guests: 1 })).status).toBe(409); // frozen
  });
  it('customer requests changes, admin revises to v2, customer approves', async () => {
    const mine = await request(app).get(`/requests/${rid}`).set(auth('cust')); expect(mine.body.quotation.version).toBe(1);
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust2')).send({ action: 'approve' })).status).toBe(404); // not owner
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'changes' })).status).toBe(400);
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'changes', note: 'Please reduce price' })).status).toBe(200);
    const v2 = await request(app).post(`/admin/quotations/${qid}/revise`).set(auth('admin')); expect(v2.status).toBe(201); expect(v2.body.version).toBe(2);
    await request(app).put(`/admin/quotations/${qid}/draft`).set(auth('admin')).send({ pricingMode: 'per_plate', rate: 240, guests: 200, advanceType: 'percent', advanceValue: 50 });
    await request(app).post(`/admin/quotations/${qid}/send`).set(auth('admin'));
    const all = await request(app).get(`/admin/quotations/${qid}`).set(auth('admin')); expect(all.body.versions).toHaveLength(2);
    expect(Number(all.body.versions[0].grandTotal)).toBe(52500); // v1 preserved
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'approve' })).body.status).toBe('quote_approved');
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'approve' })).status).toBe(409);
  });
  it('generates a PDF', async () => {
    const r = await request(app).get(`/admin/quotations/${qid}/pdf`).set(auth('admin')).buffer().parse((res, cb) => { const a: Buffer[] = []; res.on('data', (d: Buffer) => a.push(d)); res.on('end', () => cb(null, Buffer.concat(a))); });
    expect(r.status).toBe(200); expect(r.headers['content-type']).toContain('pdf'); expect((r.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  }, 30000);
});

describe('booking conflicts', () => {
  it('customer cannot confirm; unapproved request cannot be confirmed', async () => {
    expect((await request(app).post(`/admin/requests/${rid}/confirm`).set(auth('cust')).send({ slot: 'morning' })).status).toBe(403);
    expect((await request(app).post(`/admin/requests/${rid}/confirm`).set(auth('acct')).send({ slot: 'morning' })).status).toBe(403);
  });
  it('confirms once, then blocks the same slot but allows another', async () => {
    const ok = await request(app).post(`/admin/requests/${rid}/confirm`).set(auth('admin')).send({ slot: 'morning' });
    expect(ok.status).toBe(201); expect(ok.body.bookingNo).toMatch(/^KAN-BK-\d{4}-\d{5}$/);
    const av = await request(app).get(`/admin/availability?date=${D1}`).set(auth('admin'));
    expect(av.body.find((s: any) => s.slot === 'morning').available).toBe(false);
    expect(av.body.find((s: any) => s.slot === 'evening').available).toBe(true);
  });
  it('prevents double booking under concurrency', async () => {
    const pk = (await request(app).get('/menu/packages?category=breakfast')).body[0];
    const ids: number[] = [];
    for (const [t, ph] of [['cust', P.cust], ['cust2', P.cust2]] as const) {
      const c = await request(app).post('/requests').set(auth(t)).send(reqBody(ph, D2, { packageId: pk.id })); ids.push(c.body.id);
      const q = await request(app).post(`/admin/requests/${c.body.id}/quotation`).set(auth('admin'));
      await request(app).put(`/admin/quotations/${q.body.q.id}/draft`).set(auth('admin')).send({ pricingMode: 'per_plate', rate: 100, guests: 200 });
      await request(app).post(`/admin/quotations/${q.body.q.id}/send`).set(auth('admin'));
      await request(app).post(`/requests/${c.body.id}/quotation/respond`).set(auth(t)).send({ action: 'approve' });
    }
    const rs = await Promise.all(ids.map((i) => request(app).post(`/admin/requests/${i}/confirm`).set(auth('mgr')).send({ slot: 'afternoon' })));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it('blocked dates and slot settings are enforced', async () => {
    const b = await request(app).post('/admin/settings/blocked-dates').set(auth('admin')).send({ date: D2, slot: 'evening', reason: 'Temple festival' }); expect(b.status).toBe(201);
    const av = await request(app).get(`/admin/availability?date=${D2}`).set(auth('admin'));
    expect(av.body.find((s: any) => s.slot === 'evening')).toMatchObject({ available: false });
    expect((await request(app).put('/admin/settings/slots/morning').set(auth('mgr')).send({ label: 'Morning', startTime: '05:00', endTime: '12:00', maxEvents: 1, active: true })).status).toBe(403);
  });
  it('cancelling frees the slot', async () => {
    const list = await request(app).get(`/admin/bookings?from=${D1}&to=${D1}`).set(auth('admin'));
    expect((await request(app).post(`/admin/bookings/${list.body[0].id}/cancel`).set(auth('admin')).send({ reason: 'Customer postponed' })).status).toBe(200);
    expect((await request(app).get(`/admin/availability?date=${D1}`).set(auth('admin'))).body.find((s: any) => s.slot === 'morning').available).toBe(true);
  });
});

describe('calendar + crm', () => {
  it('calendar returns statuses', async () => {
    const r = await request(app).get(`/admin/calendar?from=${D1}&to=${D2}`).set(auth('admin'));
    const st = r.body.events.map((e: any) => e.status); expect(st).toContain('cancelled'); expect(st).toContain('confirmed');
  });
  it('searches customers by mobile number', async () => {
    const r = await request(app).get(`/admin/customers?q=${P.cust}`).set(auth('mgr')); expect(r.body).toHaveLength(1); expect(r.body[0].phone).toBe(P.cust);
    const d = await request(app).get(`/admin/customers/${r.body[0].id}`).set(auth('mgr')); expect(d.body.requests.length).toBeGreaterThan(0);
    expect((await request(app).post(`/admin/customers/${r.body[0].id}/notes`).set(auth('mgr')).send({ note: 'Prefers morning' })).status).toBe(201);
  });
  it('tamil calendar endpoint', async () => {
    const r = await request(app).get('/admin/tamil-calendar?year=2026&month=4').set(auth('admin')); expect(r.body.days).toHaveLength(30);
  });
});
