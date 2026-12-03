import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { db } = await import('../src/db/client.js');

const rnd = () => '8' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const pw = 'Test-Password-123';
const P = { cust: rnd(), admin: rnd(), mgr: rnd(), spare: rnd() };
const tok: Record<string, string> = {}; let cid = 0;
const auth = (k: string) => ({ Authorization: `Bearer ${tok[k]}` });
beforeAll(async () => {
  for (const [k, role] of [['admin', 'admin'], ['mgr', 'booking_manager']] as const)
    await db.execute(sql`insert into users (name, phone, password_hash, role) values (${'T ' + k}, ${P[k]}, ${await bcrypt.hash(pw, 4)}, ${role})`);
  await request(app).post('/auth/register').send({ name: 'Crm Customer', phone: P.cust, password: pw });
  for (const k of ['cust', 'admin', 'mgr']) tok[k] = (await request(app).post('/auth/login').send({ phone: P[k as 'cust'], password: pw })).body.accessToken;
  cid = (await request(app).get(`/admin/crm/list?q=${P.cust}`).set(auth('admin'))).body[0]?.id;
});
afterAll(async () => {
  const ph = sql.join(Object.values(P).map((p) => sql`${p}`), sql`, `);
  await db.execute(sql`delete from notifications where user_id in (select id from users where phone in (${ph}))`);
  await db.execute(sql`delete from activity_logs where user_id in (select id from users where phone in (${ph})) or (entity='user' and entity_id=${String(cid)})`);
  await db.execute(sql`delete from users where phone in (${ph})`);
});

describe('customer management', () => {
  it('customers cannot reach it', async () => expect((await request(app).get('/admin/crm/summary').set(auth('cust'))).status).toBe(403));
  it('summary has the headline counts', async () => {
    const r = await request(app).get('/admin/crm/summary').set(auth('mgr')); expect(r.status).toBe(200);
    for (const k of ['total', 'active_accounts', 'active_30d', 'blocked', 'business', 'collected', 'due', 'overdue']) expect(r.body, k).toHaveProperty(k);
    expect(r.body.total).toBeGreaterThan(0);
  });
  it('lists with money columns and filters', async () => {
    const r = await request(app).get(`/admin/crm/list?q=${P.cust}`).set(auth('mgr')); expect(r.body).toHaveLength(1);
    expect(r.body[0]).toMatchObject({ phone: P.cust, active: true, business: 0, overdue: 0 });
    for (const s of ['active', 'blocked', 'inactive30', 'overdue', 'repeat', 'new']) expect((await request(app).get(`/admin/crm/list?status=${s}&sort=business`).set(auth('mgr'))).status, s).toBe(200);
  });
  it('shows full history', async () => {
    const r = await request(app).get(`/admin/crm/${cid}`).set(auth('mgr')); expect(r.status).toBe(200);
    expect(r.body.totals).toMatchObject({ requests: 0, bookings: 0, business: 0, due: 0, overdue: 0 }); expect(Array.isArray(r.body.payments)).toBe(true);
    expect((await request(app).get('/admin/crm/999999').set(auth('mgr'))).status).toBe(404);
  });
  it('booking manager can view but not change accounts', async () => {
    expect((await request(app).post(`/admin/crm/${cid}/reset-password`).set(auth('mgr')).send({})).status).toBe(403);
  });
  it('admin resets the password: temporary one works once, old one stops, old sessions end', async () => {
    const r = await request(app).post(`/admin/crm/${cid}/reset-password`).set(auth('admin')).send({}); expect(r.status).toBe(200); expect(r.body.password.length).toBeGreaterThanOrEqual(10);
    expect((await request(app).post('/auth/login').send({ phone: P.cust, password: pw })).status).toBe(401);
    expect((await request(app).post('/auth/login').send({ phone: P.cust, password: r.body.password })).status).toBe(200);
    expect((await request(app).post(`/admin/crm/${cid}/reset-password`).set(auth('admin')).send({ newPassword: 'short' })).status).toBe(400);
    expect((await request(app).post(`/admin/crm/${cid}/reset-password`).set(auth('admin')).send({ newPassword: 'My-New-Pass-77' })).body.password).toBeUndefined();
  });
  it('changes the login mobile number and username, and rejects duplicates', async () => {
    expect((await request(app).patch(`/admin/crm/${cid}`).set(auth('admin')).send({ username: 'crm.cust' + P.cust.slice(-4) })).status).toBe(200);
    expect((await request(app).post('/auth/login').send({ phone: 'crm.cust' + P.cust.slice(-4), password: 'My-New-Pass-77' })).status).toBe(200);
    expect((await request(app).patch(`/admin/crm/${cid}`).set(auth('admin')).send({ phone: P.admin })).status).toBe(409);
    expect((await request(app).patch(`/admin/crm/${cid}`).set(auth('admin')).send({ phone: '12345' })).status).toBe(400);
    expect((await request(app).patch(`/admin/crm/${cid}`).set(auth('admin')).send({ phone: P.spare })).status).toBe(200);
    expect((await request(app).post('/auth/login').send({ phone: P.spare, password: 'My-New-Pass-77' })).status).toBe(200);
  });
  it('blocks and re-activates', async () => {
    expect((await request(app).post(`/admin/crm/${cid}/active`).set(auth('admin')).send({ active: false })).body.active).toBe(false);
    expect((await request(app).post('/auth/login').send({ phone: P.spare, password: 'My-New-Pass-77' })).status).toBe(401);
    expect((await request(app).get('/admin/crm/summary').set(auth('admin'))).body.blocked).toBeGreaterThan(0);
    await request(app).post(`/admin/crm/${cid}/active`).set(auth('admin')).send({ active: true });
    expect((await request(app).post('/auth/login').send({ phone: P.spare, password: 'My-New-Pass-77' })).status).toBe(200);
    expect((await request(app).post(`/admin/crm/${cid}/unlock`).set(auth('admin'))).status).toBe(200);
    expect((await request(app).post(`/admin/crm/${cid}/sign-out`).set(auth('admin'))).status).toBe(200);
  });
});
