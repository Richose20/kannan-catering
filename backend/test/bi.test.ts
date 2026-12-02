import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { pool } = await import('../src/db/client.js');
const bcrypt = (await import('bcryptjs')).default;

/* Fixtures are inserted directly. Two events on the SAME date (morning + evening), one earlier completed event, general + event expenses. */
const phone = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0'), adminPhone = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const day = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10), past = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10), today = new Date().toISOString().slice(0, 10);
const tag = 'BITEST' + Date.now(); let tok = ''; const ids: Record<string, number> = {};
const one = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows[0];

async function mk(n: string, date: string, slot: string, time: string, guests: number, pref: string, total: number, paid: number, status: 'confirmed' | 'completed') {
  const r = await one(`insert into catering_requests (request_no, user_id, status, customer_name, customer_phone, function_type, event_date, event_time, venue_name, venue_address, guest_count, food_pref)
    values ($1,$2,'confirmed',$3,$4,'wedding',$5,$6,'Hall','Addr',$7,$8) returning id`, [`${tag}-${n}`, ids.cust, `Cust ${n}`, phone, date, time, guests, pref]);
  await pool.query(`insert into request_items (request_id, name_ta, food_type, quantity) values ($1,'இட்லி','veg',2)`, [r.id]);
  const qn = await one(`insert into quotations (quote_no, request_id, status) values ($1,$2,'approved') returning id`, [`${tag}-Q${n}`, r.id]);
  const v = await one(`insert into quotation_versions (quotation_id, version, status, pricing_mode, guests, grand_total) values ($1,1,'approved','fixed_package',$2,$3) returning id`, [qn.id, guests, total]);
  const b = await one(`insert into bookings (booking_no, request_id, quotation_version_id, event_date, slot, status) values ($1,$2,$3,$4,$5,$6) returning id`, [`${tag}-B${n}`, r.id, v.id, date, slot, status]);
  if (paid) await pool.query(`insert into payments (receipt_no, booking_id, amount, method, paid_on) values ($1,$2,$3,'cash',$4)`, [`${tag}-R${n}`, b.id, paid, today]);
  ids['b' + n] = b.id;
}

beforeAll(async () => {
  const hash = await bcrypt.hash('password123', 4);
  ids.cust = (await one(`insert into users (name, phone, password_hash, role) values ('BI Cust',$1,$2,'customer') returning id`, [phone, hash])).id;
  await pool.query(`insert into users (name, phone, username, password_hash, role) values ('BI Admin',$1,$2,$3,'super_admin')`, [adminPhone, 'biadmin' + Date.now(), hash]);
  await mk('1', day, 'morning', 'Morning 7:00 AM', 500, 'veg', 200000, 50000, 'confirmed');
  await mk('2', day, 'evening', 'Evening 6:00 PM', 300, 'non_veg', 100000, 25000, 'confirmed');
  await mk('3', past, 'morning', 'Morning 7:00 AM', 200, 'veg', 150000, 150000, 'completed');
  await pool.query(`insert into expenses (booking_id, category, amount, spent_on) values ($1,'rice',35000,$2),($1,'staff_wages',12000,$2),($1,'transport',5000,$2),($1,'other',8000,$2)`, [ids.b3, past]);
  await pool.query(`insert into expenses (booking_id, category, amount, spent_on, payment_method) values (null,'fuel',4000,$1,'cash')`, [today]);
  tok = (await request(app).post('/auth/login').send({ phone: adminPhone, password: 'password123' })).body.accessToken;
});
afterAll(async () => {
  await pool.query(`delete from expenses where booking_id in (select id from bookings where booking_no like $1) or (booking_id is null and category='fuel' and amount=4000 and spent_on=current_date)`, [tag + '%']);
  await pool.query(`delete from payments where receipt_no like $1`, [tag + '%']);
  await pool.query(`delete from bookings where booking_no like $1`, [tag + '%']);
  await pool.query(`delete from quotation_versions where quotation_id in (select id from quotations where quote_no like $1)`, [tag + '%']);
  await pool.query(`delete from quotations where quote_no like $1`, [tag + '%']);
  await pool.query(`delete from request_items where request_id in (select id from catering_requests where request_no like $1)`, [tag + '%']);
  await pool.query(`delete from catering_requests where request_no like $1`, [tag + '%']);
  await pool.query(`delete from activity_logs where user_id in (select id from users where phone in ($1,$2))`, [phone, adminPhone]);
  await pool.query(`delete from users where phone in ($1,$2)`, [phone, adminPhone]);
  await pool.end();
});
const auth = () => ({ Authorization: `Bearer ${tok}` });

describe('business intelligence', () => {
  it('requires staff', async () => { expect((await request(app).get('/admin/bi/dashboard')).status).toBe(401); });
  it('day view lists both events on the same date with full menu and totals', async () => {
    const r = await request(app).get(`/admin/bi/day?date=${day}`).set(auth()); expect(r.status).toBe(200);
    expect(r.body.events.length).toBeGreaterThanOrEqual(2);
    const mine = r.body.events.filter((e: any) => String(e.bookingNo).startsWith(tag));
    expect(mine.map((e: any) => e.time).sort()).toEqual(['evening', 'morning']);
    expect(mine[0].menu[0].nameTa).toBe('இட்லி');
    expect(mine.reduce((a: number, e: any) => a + e.guests, 0)).toBe(800);
    expect(mine.reduce((a: number, e: any) => a + e.quotation.total, 0)).toBe(300000);
    expect(mine.reduce((a: number, e: any) => a + e.payment.received, 0)).toBe(75000);
    expect(mine.reduce((a: number, e: any) => a + e.payment.balance, 0)).toBe(225000);
  });
  it('dashboard financials follow the definitions (collected ≠ expected, expenses counted)', async () => {
    const r = await request(app).get('/admin/bi/dashboard?range=custom&from=' + past + '&to=' + day).set(auth()); expect(r.status).toBe(200);
    const f = r.body.finance;
    expect(f.expectedRevenue).toBeGreaterThanOrEqual(450000); expect(f.collected).toBeGreaterThanOrEqual(225000); expect(f.collected).toBeLessThan(f.expectedRevenue);
    expect(f.expenses).toBeGreaterThanOrEqual(64000);
    expect(r.body.counts.completedEvents).toBeGreaterThanOrEqual(1); expect(r.body.series.monthly).toHaveLength(12);
    expect((await request(app).get('/admin/bi/dashboard?range=week').set(auth())).status).toBe(200);
    expect((await request(app).get('/admin/bi/dashboard?range=fy').set(auth())).body.range.label).toMatch(/^FY \d{4}-\d{2}$/);
    expect((await request(app).get('/admin/bi/dashboard?range=bogus').set(auth())).status).toBe(400);
  });
  it('P&L: gross = revenue − direct costs, net = gross − operating; event profit from actual expenses', async () => {
    const r = await request(app).get(`/admin/bi/pnl?from=${past}&to=${past}`).set(auth()); expect(r.status).toBe(200);
    const s = r.body.summary; const ev = r.body.events.find((e: any) => e.booking_no === `${tag}-B3`);
    expect(ev.revenue).toBe(150000); expect(ev.actual_cost).toBe(60000); expect(ev.profit).toBe(90000); expect(ev.margin).toBe(60);
    expect(s.grossProfit).toBe(Math.round((s.revenue - s.directCosts) * 100) / 100); expect(s.netProfit).toBe(Math.round((s.grossProfit - s.operatingExpenses) * 100) / 100);
    const op = await request(app).get(`/admin/bi/pnl?from=${today}&to=${today}`).set(auth()); expect(op.body.summary.operatingExpenses).toBeGreaterThanOrEqual(4000);
  });
  it('insights flag multiple events on one date and rank profitability from real expenses', async () => {
    const r = await request(app).get('/admin/bi/insights').set(auth()); expect(r.status).toBe(200);
    expect(r.body.alerts.some((a: any) => a.kind === 'multi' && a.text.includes(day))).toBe(true);
    expect(r.body.popularDishes.some((d: any) => d.name === 'இட்லி')).toBe(true); expect(r.body.averageGuests).toBeGreaterThan(0);
  });
  it('new expense categories + payment method accepted; estimate saved; reports export', async () => {
    const e = await request(app).post('/admin/expenses').set(auth()).send({ category: 'seafood', amount: 1000, spentOn: today, bookingId: ids.b3, paymentMethod: 'upi' }); expect(e.status).toBe(201);
    expect((await request(app).put(`/admin/bookings/${ids.b1}/estimate`).set(auth()).send({ estimatedCost: 90000 })).status).toBe(200);
    for (const t of ['pnl', 'revenue', 'customers', 'menus', 'foodpref']) { const j = await request(app).get(`/admin/reports/${t}?from=${past}&to=${day}&format=json`).set(auth()); expect(j.status, t).toBe(200); }
    const csv = await request(app).get(`/admin/reports/pnl?from=${past}&to=${day}&format=csv`).set(auth()); expect(csv.text).toContain('Net profit');
    await pool.query(`delete from expenses where booking_id=$1 and category='seafood'`, [ids.b3]);
  });
});
