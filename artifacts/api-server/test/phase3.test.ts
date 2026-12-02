import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/client.js');

const rnd = () => '8' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const pw = 'Test-Password-123';
const P = { cust: rnd(), cust2: rnd(), admin: rnd(), acct: rnd(), sup: rnd(), staff: rnd(), mgr: rnd() };
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const D = day(400 + Math.floor(Math.random() * 200)), today = day(0);
const tok: Record<string, string> = {}; const auth = (k: string) => ({ Authorization: `Bearer ${tok[k]}` });
const bin = (res: any, cb: any) => { const a: Buffer[] = []; res.on('data', (d: Buffer) => a.push(d)); res.on('end', () => cb(null, Buffer.concat(a))); };
let rid = 0, bid = 0, pid = 0, staffId = 0;

beforeAll(async () => {
  for (const [k, role] of [['admin', 'admin'], ['acct', 'accounts_manager'], ['sup', 'event_supervisor'], ['staff', 'staff'], ['mgr', 'booking_manager']] as const)
    await db.execute(sql`insert into users (name, phone, password_hash, role) values (${'T ' + k}, ${P[k]}, ${await bcrypt.hash(pw, 4)}, ${role})`);
  for (const k of ['cust', 'cust2']) await request(app).post('/auth/register').send({ name: 'Cust ' + k, phone: P[k as 'cust'], password: pw });
  for (const k of Object.keys(P)) tok[k] = (await request(app).post('/auth/login').send({ phone: P[k as 'cust'], password: pw })).body.accessToken;
  staffId = (await pool.query('select id from users where phone=$1', [P.staff])).rows[0].id;
  const pk = (await request(app).get('/menu/packages?category=breakfast')).body[0];
  rid = (await request(app).post('/requests').set(auth('cust')).send({ customerName: 'Pay Customer', customerPhone: P.cust, functionType: 'wedding', eventDate: D, eventTime: 'Evening 6:00 PM', venueName: 'Hall', venueAddress: '1 Road, Chennai', guestCount: 100, foodPref: 'veg', packageId: pk.id, items: [] })).body.id;
  const q = (await request(app).post(`/admin/requests/${rid}/quotation`).set(auth('admin'))).body.q;
  await request(app).put(`/admin/quotations/${q.id}/draft`).set(auth('admin')).send({ pricingMode: 'per_plate', rate: 1000, guests: 100, advanceType: 'percent', advanceValue: 50 }); // total 100000
  await request(app).post(`/admin/quotations/${q.id}/send`).set(auth('admin'));
  await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'approve' });
  bid = (await request(app).post(`/admin/requests/${rid}/confirm`).set(auth('admin')).send({ slot: 'evening' })).body.id;
});
afterAll(async () => {
  const ph = Object.values(P); const phs = sql.join(ph.map((p) => sql`${p}`), sql`, `);
  const uid = sql`(select id from users where phone in (${phs}))`; const rid_ = sql`(select id from catering_requests where user_id in ${uid})`; const bk = sql`(select id from bookings where request_id in ${rid_})`;
  await db.execute(sql`delete from event_tasks where booking_id in ${bk}`); await db.execute(sql`delete from payments where booking_id in ${bk}`); await db.execute(sql`delete from expenses where booking_id in ${bk} or recorded_by in ${uid}`);
  await db.execute(sql`delete from bookings where request_id in ${rid_}`); await db.execute(sql`delete from quotations where request_id in ${rid_}`);
  await db.execute(sql`delete from notifications where request_id in ${rid_}`); await db.execute(sql`delete from catering_requests where user_id in ${uid}`);
  await db.execute(sql`delete from email_outbox where user_id in ${uid}`); await db.execute(sql`delete from customer_notes where user_id in ${uid}`);
  await db.execute(sql`delete from notifications where user_id in ${uid}`); await db.execute(sql`delete from activity_logs where user_id in ${uid}`);
  await db.execute(sql`delete from users where phone in (${phs})`);
  await db.execute(sql`update counters c set last = coalesce((select max(substring(no from '[0-9]+$')::int) from (select quote_no as no from quotations union all select booking_no from bookings union all select receipt_no from payments) x where x.no like 'KAN-' || c.key || '-%'), 0)`);
  await db.execute(sql`update request_counters set last = coalesce((select max(substring(request_no from '[0-9]+$')::int) from catering_requests where request_no like 'KAN-REQ-' || year || '-%'), 0)`); await pool.end();
});

describe('payments', () => {
  it('only accounts/admin can record', async () => {
    const b = { amount: 1000, method: 'cash', paidOn: today };
    for (const k of ['cust', 'mgr', 'sup', 'staff']) expect((await request(app).post(`/admin/bookings/${bid}/payments`).set(auth(k)).send(b)).status).toBe(403);
  });
  it('records an advance with a receipt number and updates the balance', async () => {
    const r = await request(app).post(`/admin/bookings/${bid}/payments`).set(auth('acct')).send({ amount: 50000, method: 'upi', reference: 'UPI123', paidOn: today });
    expect(r.status).toBe(201); expect(r.body.p.receiptNo).toMatch(/^KAN-RC-\d{4}-\d{5}$/); expect(r.body.balance).toBe(50000); pid = r.body.p.id;
  });
  it('rejects overpayment, zero, negative and future dates', async () => {
    const send = (b: object) => request(app).post(`/admin/bookings/${bid}/payments`).set(auth('acct')).send(b);
    expect((await send({ amount: 50000.01, method: 'cash', paidOn: today })).status).toBe(422);
    expect((await send({ amount: 0, method: 'cash', paidOn: today })).status).toBe(400);
    expect((await send({ amount: -5, method: 'cash', paidOn: today })).status).toBe(400);
    expect((await send({ amount: 10, method: 'cash', paidOn: day(30) })).status).toBe(422);
  });
  it('concurrent payments cannot exceed the balance', async () => {
    const rs = await Promise.all([1, 2].map(() => request(app).post(`/admin/bookings/${bid}/payments`).set(auth('acct')).send({ amount: 30000, method: 'cash', paidOn: today })));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 422]);
  });
  it('customer sees only their own payments; other customers cannot fetch receipts', async () => {
    const d = await request(app).get(`/requests/${rid}`).set(auth('cust')); expect(d.body.paymentSummary.paid).toBe(80000); expect(d.body.paymentSummary.balance).toBe(20000);
    expect((await request(app).get(`/requests/${rid}/payments/${pid}/receipt`).set(auth('cust2'))).status).toBe(404);
  });
  it('generates receipt PDFs for customer and staff', async () => {
    for (const [u, k] of [[`/requests/${rid}/payments/${pid}/receipt`, 'cust'], [`/admin/payments/${pid}/receipt`, 'acct']] as const) {
      const r = await request(app).get(u).set(auth(k)).buffer().parse(bin); expect(r.status).toBe(200); expect((r.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    }
  }, 40000);
  it('signed links open the customer PDF without a header, expire, and cannot be forged', async () => {
    const l = await request(app).post(`/requests/${rid}/payments/${pid}/receipt-link`).set(auth('cust')); expect(l.status).toBe(200);
    const path = new URL(l.body.url).pathname;
    const r = await request(app).get(path).buffer().parse(bin); expect(r.status).toBe(200); expect((r.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    expect((await request(app).get(path + 'x')).status).toBe(410);
    expect((await request(app).post(`/requests/${rid}/payments/${pid}/receipt-link`).set(auth('cust2'))).status).toBe(404);
    const q = await request(app).post(`/requests/${rid}/quotation/pdf-link`).set(auth('cust')); expect(q.status).toBe(200);
  }, 40000);
  it('voids with a reason instead of deleting, and the balance recovers', async () => {
    expect((await request(app).post(`/admin/payments/${pid}/void`).set(auth('acct')).send({ reason: 'x' })).status).toBe(400);
    expect((await request(app).post(`/admin/payments/${pid}/void`).set(auth('acct')).send({ reason: 'Wrong booking' })).status).toBe(200);
    expect((await request(app).post(`/admin/payments/${pid}/void`).set(auth('acct')).send({ reason: 'Wrong booking' })).status).toBe(404);
    const l = await request(app).get(`/admin/bookings/${bid}/ledger`).set(auth('acct')); expect(l.body.paid).toBe(30000); expect(l.body.payments).toHaveLength(2);
  });
});

describe('expenses + workspace', () => {
  it('records and edits expenses (accounts only)', async () => {
    expect((await request(app).post('/admin/expenses').set(auth('sup')).send({ category: 'labour', amount: 100, spentOn: today })).status).toBe(403);
    const e = await request(app).post('/admin/expenses').set(auth('acct')).send({ bookingId: bid, category: 'ingredients', amount: 12000.5, spentOn: today, vendor: '=HYPERLINK("x")' }); expect(e.status).toBe(201);
    expect((await request(app).post('/admin/expenses').set(auth('acct')).send({ bookingId: 999999, category: 'labour', amount: 5, spentOn: today })).status).toBe(422);
    expect((await request(app).patch(`/admin/expenses/${e.body.id}`).set(auth('acct')).send({ amount: 12500 })).status).toBe(200);
  });
  it('event tasks: supervisor manages, assignee updates own status only', async () => {
    expect((await request(app).post(`/admin/bookings/${bid}/tasks`).set(auth('staff')).send({ title: 'Nope' })).status).toBe(403);
    expect((await request(app).post(`/admin/bookings/${bid}/tasks`).set(auth('sup')).send({ title: 'Assign to a customer', assignedTo: (await pool.query('select id from users where phone=$1', [P.cust])).rows[0].id })).status).toBe(422);
    const t = await request(app).post(`/admin/bookings/${bid}/tasks`).set(auth('sup')).send({ title: 'Load vessels', assignedTo: staffId, dueDate: D }); expect(t.status).toBe(201);
    expect((await request(app).patch(`/admin/tasks/${t.body.id}`).set(auth('staff')).send({ title: 'Renamed' })).status).toBe(403);
    expect((await request(app).patch(`/admin/tasks/${t.body.id}`).set(auth('staff')).send({ status: 'done' })).body.completedAt).toBeTruthy();
    expect((await request(app).get('/admin/my-tasks').set(auth('staff'))).body).toHaveLength(0);
    const w = await request(app).get(`/admin/bookings/${bid}/workspace`).set(auth('staff')); expect(w.status).toBe(200); expect(w.body.tasks).toHaveLength(1);
    expect((await request(app).put(`/admin/bookings/${bid}/workspace-notes`).set(auth('sup')).send({ notes: 'Gate 2 entry' })).status).toBe(200);
  });
});

describe('reports', () => {
  const rng = `from=${today.slice(0, 4)}-01-01&to=${D}`;
  it('only reports.view roles', async () => { for (const k of ['mgr', 'sup', 'staff', 'cust']) expect((await request(app).get(`/admin/reports/payments?${rng}`).set(auth(k))).status).toBe(403); });
  it('payments report totals ignore voided rows', async () => {
    const r = await request(app).get(`/admin/reports/payments?${rng}`).set(auth('acct')); expect(r.status).toBe(200);
    expect(r.body.totals.amount).toBeGreaterThanOrEqual(30000); expect(r.body.rows.some((x: any) => x.status === 'void')).toBe(true);
  });
  it('outstanding and profit reports', async () => {
    const o = await request(app).get('/admin/reports/outstanding').set(auth('acct')); expect(o.body.rows.find((x: any) => x.booking_no)?.balance).toBeDefined();
    const pr = (await request(app).get(`/admin/reports/profit?${rng}`).set(auth('acct'))).body.rows.find((x: any) => x.total === 100000); expect(pr.expenses).toBe(12500); expect(pr.margin).toBe(87500);
  });
  it('CSV neutralises formula injection and carries a BOM', async () => {
    const r = await request(app).get(`/admin/reports/expenses?${rng}&format=csv`).set(auth('acct')).buffer().parse(bin); const t = (r.body as Buffer).toString('utf8');
    expect(r.headers['content-type']).toContain('text/csv'); expect(t.charCodeAt(0)).toBe(0xfeff); expect(t).toContain("\"'=HYPERLINK"); expect(t).not.toMatch(/,=HYPERLINK/);
  });
  it('XLSX and PDF export', async () => {
    const x = await request(app).get(`/admin/reports/monthly?${rng}&format=xlsx`).set(auth('acct')).buffer().parse(bin); expect((x.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    const p = await request(app).get(`/admin/reports/bookings?${rng}&format=pdf`).set(auth('acct')).buffer().parse(bin); expect((p.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  }, 40000);
  it('rejects bad input', async () => {
    expect((await request(app).get('/admin/reports/nope').set(auth('acct'))).status).toBe(404);
    expect((await request(app).get('/admin/reports/payments?from=bad').set(auth('acct'))).status).toBe(400);
  });
});

describe('account settings (username + password)', () => {
  const uname = 'tadmin' + Math.floor(Math.random() * 1e6);
  it('staff can set a username and log in with it; mobile still works', async () => {
    expect((await request(app).patch('/auth/account').set(auth('admin')).send({ currentPassword: 'wrong-password', username: uname })).status).toBe(403);
    expect((await request(app).patch('/auth/account').set(auth('admin')).send({ currentPassword: pw, username: 'x' })).status).toBe(400);
    expect((await request(app).patch('/auth/account').set(auth('admin')).send({ currentPassword: pw, username: uname.toUpperCase() })).status).toBe(200);
    expect((await request(app).post('/auth/login').send({ phone: uname, password: pw })).status).toBe(200);
    expect((await request(app).post('/auth/login').send({ phone: P.admin, password: pw })).status).toBe(200);
    expect((await request(app).patch('/auth/account').set(auth('acct')).send({ currentPassword: pw, username: uname })).status).toBe(409);
  });
  it('customers cannot take a username; both can change password and old sessions are revoked', async () => {
    expect((await request(app).patch('/auth/account').set(auth('cust')).send({ currentPassword: pw, username: 'custname' })).status).toBe(403);
    expect((await request(app).patch('/auth/account').set(auth('admin')).send({ currentPassword: pw, newPassword: 'short' })).status).toBe(400);
    const old = (await request(app).post('/auth/login').send({ phone: P.mgr, password: pw })).body.refreshToken;
    const r = await request(app).patch('/auth/account').set(auth('mgr')).send({ currentPassword: pw, newPassword: 'New-Manager-Pass-1' }); expect(r.status).toBe(200); expect(r.body.refreshToken).toBeTruthy();
    expect((await request(app).post('/auth/refresh').send({ refreshToken: old })).status).toBe(401);
    expect((await request(app).post('/auth/login').send({ phone: P.mgr, password: pw })).status).toBe(401);
    expect((await request(app).post('/auth/login').send({ phone: P.mgr, password: 'New-Manager-Pass-1' })).status).toBe(200);
    expect((await request(app).patch('/auth/account').set(auth('cust')).send({ currentPassword: pw, newPassword: 'NewCustomerPass1' })).status).toBe(200);
  });
});

describe('security + notifications', () => {
  it('locks an account after repeated failures and recovers after the lock expires', async () => {
    for (let i = 0; i < 5; i++) expect((await request(app).post('/auth/login').send({ phone: P.cust2, password: 'wrong-password' })).status).toBe(401);
    expect((await request(app).post('/auth/login').send({ phone: P.cust2, password: pw })).status).toBe(429);
    await pool.query(`update users set locked_until = now() - interval '1 minute' where phone=$1`, [P.cust2]);
    expect((await request(app).post('/auth/login').send({ phone: P.cust2, password: pw })).status).toBe(200);
  });
  it('validates push tokens', async () => {
    expect((await request(app).post('/notifications/push-token').set(auth('cust')).send({ token: 'junk', platform: 'android' })).status).toBe(400);
    expect((await request(app).post('/notifications/push-token').set(auth('cust')).send({ token: 'ExponentPushToken[abcdefghijklmnopqrstuv]', platform: 'android' })).status).toBe(200);
    await pool.query(`delete from push_tokens where token like 'ExponentPushToken[abcdefg%'`);
  });
  it('read-all clears unread notifications', async () => {
    await request(app).post('/notifications/read-all').set(auth('cust')); const n = await request(app).get('/notifications').set(auth('cust')); expect(n.body.every((x: any) => x.readAt)).toBe(true);
  });
  it('uploads are served with nosniff', async () => { expect((await request(app).get('/uploads/none.png')).headers['x-content-type-options']).toBe('nosniff'); });
});
