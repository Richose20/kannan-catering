/* DEV ONLY: loads sample customers, requests, bookings, payments and expenses so the admin dashboard can be reviewed with data.
   Run manually: `npm run db:demo`. Refuses to run in production. Re-running first removes the previous demo rows (request_no like 'DEMO-%'). */
import bcrypt from 'bcryptjs';
import { pool } from './client.js';
if (process.env.NODE_ENV === 'production') { console.error('Refusing to load demo data in production.'); process.exit(1); }
const one = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows[0];
const d = (off: number) => { const x = new Date(); x.setDate(x.getDate() + off); return x.toISOString().slice(0, 10); };

await pool.query(`delete from expenses where booking_id in (select b.id from bookings b join catering_requests r on r.id=b.request_id where r.request_no like 'DEMO-%') or note='DEMO'`);
await pool.query(`delete from payments where booking_id in (select b.id from bookings b join catering_requests r on r.id=b.request_id where r.request_no like 'DEMO-%')`);
await pool.query(`delete from bookings where request_id in (select id from catering_requests where request_no like 'DEMO-%')`);
await pool.query(`delete from quotation_versions where quotation_id in (select id from quotations where quote_no like 'DEMO-%')`);
await pool.query(`delete from quotations where quote_no like 'DEMO-%'`);
await pool.query(`delete from request_items where request_id in (select id from catering_requests where request_no like 'DEMO-%')`);
await pool.query(`delete from catering_requests where request_no like 'DEMO-%'`);
await pool.query(`delete from users where phone like '90000099%'`);

const hash = await bcrypt.hash('demo12345', 10);
const names = ['Arun Kumar', 'Priya Raman', 'Meena Subramanian', 'Suresh', 'Lakshmi', 'Karthik N', 'Divya S', 'Ravi Shankar'];
const uid: number[] = [];
for (const [i, n] of names.entries()) uid.push((await one(`insert into users (name, phone, password_hash, role, created_at) values ($1,$2,$3,'customer', now() - ($4 || ' days')::interval) returning id`, [n, `900009900${i}`, hash, String(i * 38)])).id);
const dishes = (await pool.query(`select id, name_ta, food_type from dishes order by id limit 40`)).rows;
type E = { c: number; off: number; slot: string; fn: string; guests: number; pref: string; venue: string; total: number; paid: number; st: string; rst: string; cost?: number };
const evs: E[] = [
  { c: 0, off: 0, slot: 'morning', fn: 'wedding', guests: 500, pref: 'veg', venue: 'Sri Lakshmi Mahal', total: 200000, paid: 75000, st: 'confirmed', rst: 'confirmed' },
  { c: 1, off: 0, slot: 'evening', fn: 'reception', guests: 300, pref: 'non_veg', venue: 'Kalyana Mandapam', total: 125000, paid: 40000, st: 'confirmed', rst: 'confirmed' },
  { c: 3, off: 6, slot: 'morning', fn: 'engagement', guests: 250, pref: 'veg', venue: 'Anjaneya Hall', total: 90000, paid: 30000, st: 'confirmed', rst: 'confirmed' },
  { c: 4, off: 12, slot: 'morning', fn: 'seemantham', guests: 100, pref: 'veg', venue: 'Rama Mandapam', total: 45000, paid: 15000, st: 'confirmed', rst: 'confirmed' },
  { c: 5, off: 19, slot: 'evening', fn: 'birthday', guests: 150, pref: 'both', venue: 'Garden Court', total: 60000, paid: 0, st: 'confirmed', rst: 'confirmed' },
  { c: 0, off: -9, slot: 'morning', fn: 'wedding', guests: 450, pref: 'veg', venue: 'Vinayaga Mahal', total: 180000, paid: 180000, st: 'completed', rst: 'completed', cost: 78000 },
  { c: 2, off: -16, slot: 'evening', fn: 'reception', guests: 350, pref: 'non_veg', venue: 'Royal Palace', total: 150000, paid: 120000, st: 'completed', rst: 'completed', cost: 91000 },
  { c: 6, off: -30, slot: 'morning', fn: 'wedding', guests: 600, pref: 'veg', venue: 'Chola Convention', total: 240000, paid: 240000, st: 'completed', rst: 'completed', cost: 118000 },
  { c: 7, off: -52, slot: 'afternoon', fn: 'corporate', guests: 200, pref: 'both', venue: 'Tech Park Hall', total: 70000, paid: 70000, st: 'completed', rst: 'completed', cost: 41000 },
  { c: 3, off: -75, slot: 'morning', fn: 'engagement', guests: 220, pref: 'veg', venue: 'Anjaneya Hall', total: 85000, paid: 85000, st: 'completed', rst: 'completed', cost: 52000 },
  { c: 5, off: -20, slot: 'morning', fn: 'birthday', guests: 80, pref: 'veg', venue: 'Home', total: 30000, paid: 0, st: 'cancelled', rst: 'cancelled' },
];
let n = 0;
for (const e of evs) {
  n++; const date = d(e.off);
  const r = await one(`insert into catering_requests (request_no, user_id, status, customer_name, customer_phone, function_type, event_date, event_time, venue_name, venue_address, guest_count, food_pref, created_at)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Chennai',$10,$11, now() - ($12 || ' days')::interval) returning id`,
  [`DEMO-${String(n).padStart(3, '0')}`, uid[e.c], e.rst, names[e.c], `900009900${e.c}`, e.fn, date, e.slot === 'morning' ? 'Morning 7:00 AM' : e.slot === 'evening' ? 'Evening 6:00 PM' : 'Afternoon 12:30 PM', e.venue, e.guests, e.pref, String(Math.max(1, 14 - e.off))]);
  for (const x of dishes.filter((_, i) => (i + n) % 5 === 0).slice(0, 6)) await pool.query(`insert into request_items (request_id, dish_id, name_ta, food_type, quantity) values ($1,$2,$3,$4,1)`, [r.id, x.id, x.name_ta, x.food_type]);
  const qn = await one(`insert into quotations (quote_no, request_id, status) values ($1,$2,'approved') returning id`, [`DEMO-Q${n}`, r.id]);
  const v = await one(`insert into quotation_versions (quotation_id, version, status, pricing_mode, guests, grand_total) values ($1,1,'approved','fixed_package',$2,$3) returning id`, [qn.id, e.guests, e.total]);
  const b = await one(`insert into bookings (booking_no, request_id, quotation_version_id, event_date, slot, status, confirmed_at, estimated_cost) values ($1,$2,$3,$4,$5,$6, now() - ($7 || ' days')::interval, $8) returning id`,
    [`KAN-BK-DEMO-${String(n).padStart(3, '0')}`, r.id, v.id, date, e.slot, e.st, String(Math.max(1, 20 - e.off)), e.cost ? Math.round(e.cost * 0.95) : Math.round(e.total * 0.55)]);
  if (e.paid) await pool.query(`insert into payments (receipt_no, booking_id, amount, method, paid_on) values ($1,$2,$3,'upi',$4)`, [`DEMO-R${n}`, b.id, e.paid, e.off > 0 ? d(-2) : d(Math.min(0, e.off + 2))]);
  if (e.cost) {
    const cats: [string, number][] = [['rice', 0.22], ['vegetables', 0.14], ['grocery', 0.16], ['oil', 0.06], ['staff_wages', 0.22], ['transport', 0.08], ['fuel', 0.05], ['cooking', 0.07]];
    for (const [c, f] of cats) await pool.query(`insert into expenses (booking_id, category, amount, spent_on, payment_method) values ($1,$2,$3,$4,'cash')`, [b.id, c, Math.round(e.cost * f), date]);
  }
}
// three more requests still in the pipeline (they appear on the calendar too)
const pipe: [number, number, string, string, number][] = [[7, 24, 'submitted', 'wedding', 400], [6, 33, 'quote_sent', 'reception', 280], [2, 41, 'quote_approved', 'engagement', 200]];
for (const [c, off, st, fn, g] of pipe) { n++; await pool.query(`insert into catering_requests (request_no, user_id, status, customer_name, customer_phone, function_type, event_date, event_time, venue_name, venue_address, guest_count, food_pref) values ($1,$2,$3,$4,$5,$6,$7,'Morning 7:00 AM','TBD Hall','Chennai',$8,'veg')`, [`DEMO-${String(n).padStart(3, '0')}`, uid[c], st, names[c], `900009900${c}`, fn, d(off), g]); }
// general (operating) expenses not tied to any event
for (const [c, a, o] of [['equipment_rental', 6500, -4], ['fuel', 3200, -12], ['other', 4800, -25]] as const) await pool.query(`insert into expenses (category, amount, spent_on, note, payment_method) values ($1,$2,$3,'DEMO','cash')`, [c, a, d(o)]);
console.log(`Loaded ${evs.length + pipe.length} demo requests (${evs.length} bookings). Remove by re-running with a clean DB or deleting request_no like 'DEMO-%'.`);
await pool.end();
