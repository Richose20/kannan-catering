import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/client.js');
const rnd = () => '7' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const pw = 'Test-Password-123', P = { cust: rnd(), admin: rnd() }, tok: Record<string, string> = {};
const auth = (k: string) => ({ Authorization: `Bearer ${tok[k]}` });
const date = new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10);
const bin = (res: any, cb: any) => { const a: Buffer[] = []; res.on('data', (c: Buffer) => a.push(c)); res.on('end', () => cb(null, Buffer.concat(a))); };
let rid = 0, qid = 0; const others: string[] = [];

beforeAll(async () => {
  await db.execute(sql`insert into users (name, phone, password_hash, role) values ('Sync Admin', ${P.admin}, ${await bcrypt.hash(pw, 4)}, 'admin')`);
  await request(app).post('/auth/register').send({ name: 'Sync Customer', phone: P.cust, password: pw });
  for (const k of ['cust', 'admin'] as const) tok[k] = (await request(app).post('/auth/login').send({ phone: P[k], password: pw })).body.accessToken;
});
afterAll(async () => {
  const phones = [P.cust, P.admin, ...others]; const uid = sql`(select id from users where phone in (${sql.join(phones.map((p) => sql`${p}`), sql`, `)}))`, r = sql`(select id from catering_requests where user_id in ${uid})`;
  await db.execute(sql`delete from notifications where request_id in ${r}`); await db.execute(sql`delete from payments where booking_id in (select id from bookings where request_id in ${r})`); await db.execute(sql`delete from bookings where request_id in ${r}`); await db.execute(sql`delete from quotations where request_id in ${r}`); await db.execute(sql`delete from notifications where user_id in ${uid}`);
  await db.execute(sql`delete from email_outbox where user_id in ${uid}`); await db.execute(sql`delete from catering_requests where user_id in ${uid}`); await db.execute(sql`delete from activity_logs where user_id in ${uid}`);
  await db.execute(sql`delete from users where phone in (${sql.join(phones.map((p) => sql`${p}`), sql`, `)})`); await pool.end();
});

describe('customer ↔ admin sync and quotation delivery', () => {
  it('request submitted in the app appears in the admin list with its menu, and in BI + calendar', async () => {
    const pk = (await request(app).get('/menu/packages?category=breakfast')).body[0];
    const c = await request(app).post('/requests').set(auth('cust')).send({ customerName: 'Sync Customer', customerPhone: P.cust, functionType: 'wedding', eventDate: date, eventTime: 'Morning 7:00 AM', venueName: 'Sync Hall', venueAddress: '1 Road', guestCount: 150, foodPref: 'veg', packageId: pk.id, items: [] });
    expect(c.status).toBe(201); rid = c.body.id;
    const list = (await request(app).get('/admin/requests?q=' + P.cust).set(auth('admin'))).body; const mine = list.find((x: any) => x.id === rid);
    expect(mine).toBeTruthy(); expect(Array.isArray(mine.menu)).toBe(true); expect(mine.packageName).toBeTruthy();
    expect((await request(app).get(`/admin/bi/day?date=${date}`).set(auth('admin'))).body.events.some((e: any) => e.requestId === rid)).toBe(true);
  });
  it('quotation cannot be shared before it is sent; after sending the customer is notified', async () => {
    qid = (await request(app).post(`/admin/requests/${rid}/quotation`).set(auth('admin'))).body.q.id;
    await request(app).put(`/admin/quotations/${qid}/draft`).set(auth('admin')).send({ pricingMode: 'per_plate', rate: 200, guests: 150, advanceType: 'percent', advanceValue: 50 });
    expect((await request(app).get(`/admin/quotations/${qid}/share`).set(auth('admin'))).status).toBe(409);
    expect((await request(app).post(`/admin/quotations/${qid}/email`).set(auth('admin')).send({})).status).toBe(409);
    expect((await request(app).post(`/admin/quotations/${qid}/send`).set(auth('admin'))).status).toBe(200);
    const n = (await request(app).get('/notifications').set(auth('cust'))).body; const list = Array.isArray(n) ? n : n.items ?? [];
    expect(list.some((x: any) => /quotation is ready/i.test(x.title))).toBe(true);
    expect((await request(app).get(`/requests/${rid}`).set(auth('cust'))).body.status).toBe('quote_sent');
  });
  it('share endpoint gives a working 7-day PDF link, WhatsApp and SMS messages', async () => {
    const s = await request(app).get(`/admin/quotations/${qid}/share`).set(auth('admin')); expect(s.status).toBe(200);
    expect(s.body.whatsapp).toMatch(/^https:\/\/wa\.me\/91\d{10}\?text=/); expect(s.body.message).toContain('₹30,000'); expect(s.body.validDays).toBe(7);
    const pdf = await request(app).get(new URL(s.body.url).pathname).buffer().parse(bin); expect(pdf.status).toBe(200); expect(pdf.headers['content-type']).toContain('pdf'); expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    expect((await request(app).get('/dl/not-a-valid-token')).status).toBe(410);
  });
  it('customer can also share their own quotation (24h link); other customers cannot', async () => {
    const l = await request(app).post(`/requests/${rid}/quotation/pdf-link?share=1`).set(auth('cust')); expect(l.status).toBe(200);
    const pdf = await request(app).get(new URL(l.body.url).pathname).buffer().parse(bin); expect(pdf.status).toBe(200);
    const other = rnd(); await request(app).post('/auth/register').send({ name: 'Other', phone: other, password: pw }); const ot = (await request(app).post('/auth/login').send({ phone: other, password: pw })).body.accessToken;
    expect((await request(app).post(`/requests/${rid}/quotation/pdf-link`).set({ Authorization: `Bearer ${ot}` })).status).toBe(404);
    others.push(other);
  });
  it('e-mail: needs an address, and says clearly when SMTP is not configured', async () => {
    expect((await request(app).post(`/admin/quotations/${qid}/email`).set(auth('admin')).send({})).status).toBe(422);
    const r = await request(app).post(`/admin/quotations/${qid}/email`).set(auth('admin')).send({ to: 'customer@example.com' }); expect([200, 503]).toContain(r.status);
    if (r.status === 503) expect(r.body.error).toMatch(/not configured/i);
  });
  it('customer approval flows back to admin; admin confirms and customer sees the booking', async () => {
    expect((await request(app).post(`/requests/${rid}/quotation/respond`).set(auth('cust')).send({ action: 'approve' })).body.status).toBe('quote_approved');
    expect((await request(app).get(`/admin/requests/${rid}`).set(auth('admin'))).body.status).toBe('quote_approved');
    const bk = await request(app).post(`/admin/requests/${rid}/confirm`).set(auth('admin')).send({ slot: 'morning' }); expect([200, 201]).toContain(bk.status);
    const mine = (await request(app).get(`/requests/${rid}`).set(auth('cust'))).body; expect(mine.status).toBe('confirmed');
    expect((await request(app).get(`/admin/bi/day?date=${date}`).set(auth('admin'))).body.events.find((e: any) => e.requestId === rid).status).toBe('confirmed');
  });
});

describe('completion → invoice → business header', () => {
  let bid = 0, prevBiz: any;
  it('business profile: admin saves it, validation applies, other roles cannot change it', async () => {
    prevBiz = (await request(app).get('/admin/settings/business').set(auth('admin'))).body;
    expect((await request(app).put('/admin/settings/business').set(auth('cust')).send({ name: 'X' })).status).toBe(403);
    expect((await request(app).put('/admin/settings/business').set(auth('admin')).send({ email: 'bad' })).status).toBe(422);
    const r = await request(app).put('/admin/settings/business').set(auth('admin')).send({ name: 'Kannan A to Z Catering', address: '12 Temple Street, Chennai', phone: '9876500000', gstin: '33ABCDE1234F1Z5', upi: 'kannan@upi', invoiceNotes: 'Test note' });
    expect(r.status).toBe(200); expect(r.body.address).toBe('12 Temple Street, Chennai'); expect((await request(app).get('/admin/settings/business').set(auth('admin'))).body.gstin).toBe('33ABCDE1234F1Z5');
  });
  it('invoice is not available until the event is completed', async () => {
    bid = (await request(app).get('/admin/bookings').set(auth('admin'))).body.find((b: any) => b.requestId === rid).id;
    expect((await request(app).get(`/admin/bookings/${bid}/invoice`).set(auth('admin'))).status).toBe(409);
    expect((await request(app).post(`/requests/${rid}/invoice-link`).set(auth('cust'))).status).toBe(404);
  });
  it('completing sends the customer an invoice notice; PDF, share link and customer link all work', async () => {
    await request(app).post(`/admin/bookings/${bid}/payments`).set(auth('admin')).send({ amount: 15000, method: 'upi', paidOn: new Date().toISOString().slice(0, 10) });
    expect((await request(app).post(`/admin/bookings/${bid}/complete`).set(auth('admin'))).status).toBe(200);
    expect((await request(app).post(`/admin/bookings/${bid}/complete`).set(auth('admin'))).status).toBe(409);
    const n = (await request(app).get('/notifications').set(auth('cust'))).body; expect((Array.isArray(n) ? n : n.items ?? []).some((x: any) => /invoice is ready/i.test(x.title))).toBe(true);
    const pdf = await request(app).get(`/admin/bookings/${bid}/invoice`).set(auth('admin')).buffer().parse(bin); expect(pdf.status).toBe(200); expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    const s = (await request(app).get(`/admin/bookings/${bid}/invoice/share`).set(auth('admin'))).body;
    expect(s.invoiceNo).toMatch(/-INV-/); expect(s.total).toBe(30000); expect(s.paid).toBe(15000); expect(s.balance).toBe(15000); expect(s.whatsapp).toMatch(/^https:\/\/wa\.me\/91/);
    expect(((await request(app).get(new URL(s.url).pathname).buffer().parse(bin)).body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    const cl = await request(app).post(`/requests/${rid}/invoice-link`).set(auth('cust')); expect(cl.status).toBe(200);
    expect((await request(app).get(new URL(cl.body.url).pathname).buffer().parse(bin)).status).toBe(200);
    expect((await request(app).post(`/admin/bookings/${bid}/invoice/email`).set(auth('admin')).send({})).status).toBe(422);
  });
  it('the saved header text is printed on quotation and invoice HTML (with the logo)', async () => {
    const { quoteHtml } = await import('../src/lib/quotePdf.js'); const { invoiceHtml } = await import('../src/lib/invoicePdf.js'); const { getBusiness } = await import('../src/lib/business.js');
    const biz = await getBusiness(); expect(biz.address).toContain('12 Temple Street');
    const v: any = { version: 1, guests: 10, rate: 1, pricingMode: 'per_plate', menuSnapshot: [], additionalCharges: [], grandTotal: 10, menuAmount: 10, subtotal: 10, serviceAmount: 0, discountAmount: 0, advanceAmount: 0, balanceAmount: 10 };
    const r: any = { customerName: 'A', customerPhone: '1', functionType: 'wedding', eventDate: date, eventTime: 't', venueName: 'v', requestNo: 'R' };
    for (const html of [quoteHtml({ quoteNo: 'Q' }, v, r, biz), invoiceHtml({ bookingNo: 'KAN-BK-1', eventDate: date }, r, v, [], biz, new Date())]) { expect(html).toContain('12 Temple Street, Chennai'); expect(html).toContain('GSTIN: 33ABCDE1234F1Z5'); expect(html).toContain('data:image/jpeg;base64,'); }
    await request(app).put('/admin/settings/business').set(auth('admin')).send(prevBiz);
  });
});
