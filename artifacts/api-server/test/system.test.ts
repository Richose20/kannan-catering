import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { pool } from '../src/db/client.js';
import { clearFlag } from '../src/lib/flags.js';

/* NOTE: the reset wipes ALL users — this suite backs them up and restores them so other suites/dev data survive. */
let backup: any[] = [];
const A = request(app);
describe('welcome, factory reset and first-run setup', () => {
  let adminTok = '', custTok = '';
  beforeAll(async () => {
    await pool.query(`delete from users where phone in ('9000077701','9000077702')`);
    const h = await bcrypt.hash('Reset-Admin-123', 10);
    await pool.query(`insert into users (name, phone, username, password_hash, role) values ('Reset Admin','9000077701','resetadmin',$1,'super_admin'), ('Reset Cust','9000077702',null,$1,'customer')`, [h]);
    adminTok = (await A.post('/auth/login').send({ phone: 'resetadmin', password: 'Reset-Admin-123' })).body.accessToken;
    custTok = (await A.post('/auth/login').send({ phone: '9000077702', password: 'Reset-Admin-123' })).body.accessToken;
  });
  afterAll(async () => { for (const t of ['refresh_tokens','activity_logs','notifications']) await pool.query(`delete from ${t} where user_id in (select id from users where phone in ('9000077701','9000077702'))`).catch(() => {}); await pool.query(`delete from catering_requests where customer_phone='9000077702'`).catch(() => {}); await pool.query(`delete from users where phone in ('9000077701','9000077702')`).catch(() => {}); await clearFlag('factory_reset'); });

  it('customer request shows up in the admin welcome summary', async () => {
    const before = (await A.get('/admin/bi/welcome?since=' + new Date(Date.now() - 60_000).toISOString()).set('Authorization', 'Bearer ' + adminTok)).body;
    const pk = (await pool.query('select id from packages limit 1')).rows[0];
    const r = await A.post('/requests').set('Authorization', 'Bearer ' + custTok).send({ functionType: 'wedding', eventDate: new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10), eventTime: 'Morning 7:00 AM', venueName: 'Hall', venueAddress: 'Chennai', guestCount: 100, foodPref: 'veg', customerName: 'Reset Cust', customerPhone: '9000077702', packageId: pk.id, items: [] });
    expect(r.status).toBeLessThan(300);
    const after = (await A.get('/admin/bi/welcome?since=' + new Date(Date.now() - 60_000).toISOString()).set('Authorization', 'Bearer ' + adminTok)).body;
    expect(after.newRequests).toBe(before.newRequests + 1); expect(after.pending).toBe(before.pending + 1);
    expect(after.latest.some((x: any) => x.customer_name === 'Reset Cust')).toBe(true);
    expect((await A.get('/admin/bi/welcome').set('Authorization', 'Bearer ' + custTok)).status).toBe(403);
  });
  it('rejects reset without role, phrase or password', async () => {
    expect((await A.post('/admin/system/factory-reset').set('Authorization', 'Bearer ' + custTok).send({ confirm: 'FACTORY RESET', password: 'x' })).status).toBe(403);
    expect((await A.post('/admin/system/factory-reset').set('Authorization', 'Bearer ' + adminTok).send({ confirm: 'reset', password: 'Reset-Admin-123' })).status).toBe(400);
    expect((await A.post('/admin/system/factory-reset').set('Authorization', 'Bearer ' + adminTok).send({ confirm: 'FACTORY RESET', password: 'wrong' })).status).toBe(403);
    expect((await A.get('/auth/setup-status')).body.needsSetup).toBe(false);
  });
  it('wipes everyone, keeps the menu, then setup creates a new admin (once)', async () => {
    const dishes = (await pool.query('select count(*)::int n from dishes')).rows[0].n;
    // keep other users safe: copy them out so the suite is non-destructive for dev data
    backup = (await pool.query('select * from users')).rows;
    const ok = await A.post('/admin/system/factory-reset').set('Authorization', 'Bearer ' + adminTok).send({ confirm: 'FACTORY RESET', password: 'Reset-Admin-123' });
    expect(ok.status).toBe(200);
    expect((await pool.query('select count(*)::int n from users')).rows[0].n).toBe(0);
    expect((await pool.query('select count(*)::int n from catering_requests')).rows[0].n).toBe(0);
    expect((await pool.query('select count(*)::int n from dishes')).rows[0].n).toBe(dishes);
    expect((await A.get('/auth/setup-status')).body.needsSetup).toBe(true);
    expect((await A.get('/admin/me').set('Authorization', 'Bearer ' + adminTok)).status).toBe(401);
    try {
    const body = { name: 'New Owner', phone: '9000077703', username: 'newowner', password: 'Brand-New-Pass-1' };
    expect((await A.post('/auth/setup').send({ ...body, password: 'short' })).status).toBe(400);
    const s = await A.post('/auth/setup').send(body); expect(s.status).toBe(201); expect(s.body.user.role).toBe('super_admin');
    expect((await A.post('/auth/setup').send({ ...body, phone: '9000077704', username: 'other' })).status).toBe(409);
    expect((await A.get('/admin/me').set('Authorization', 'Bearer ' + s.body.accessToken)).status).toBe(200);
    expect((await A.get('/auth/setup-status')).body.needsSetup).toBe(false);
    } finally {
    await pool.query(`delete from refresh_tokens`); await pool.query(`delete from activity_logs`); await pool.query(`delete from users`);
    await pool.query(`delete from refresh_tokens where user_id in (select id from users where phone='9000077703')`); await pool.query(`delete from activity_logs where user_id in (select id from users where phone='9000077703')`); await pool.query(`delete from users where phone='9000077703'`);
    // restore the pre-reset accounts (ids preserved) so later suites still work
    for (const u of backup) { const cols = Object.keys(u); await pool.query(`insert into users (${cols.map((c) => `"${c}"`).join(',')}) values (${cols.map((_, i) => '$' + (i + 1)).join(',')}) on conflict do nothing`, cols.map((c) => u[c])); }
    await pool.query(`select setval(pg_get_serial_sequence('users','id'), greatest((select coalesce(max(id),1) from users),1))`);
    }
  });
});
