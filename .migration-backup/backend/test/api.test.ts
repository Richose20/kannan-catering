import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { sql } from 'drizzle-orm';
process.env.NODE_ENV = 'test';
const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/client.js');

const rnd = () => '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const phoneA = rnd(), phoneB = rnd();
const future = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
let tokA = '', tokB = '', refA = '', reqId = 0;
const body = (extra = {}) => ({ customerName: 'Test Customer', customerPhone: phoneA, functionType: 'wedding', eventDate: future, eventTime: 'Morning 7:00 AM',
  venueName: 'Test Hall', venueAddress: '12 Main Road, Chennai', guestCount: 300, foodPref: 'veg', items: [], ...extra });

afterAll(async () => {
  await db.execute(sql`delete from notifications where request_id in (select id from catering_requests where user_id in (select id from users where phone in (${phoneA}, ${phoneB})))`);
  await db.execute(sql`delete from catering_requests where user_id in (select id from users where phone in (${phoneA}, ${phoneB}))`);
  await db.execute(sql`delete from notifications where user_id in (select id from users where phone in (${phoneA}, ${phoneB}))`);
  await db.execute(sql`delete from activity_logs where user_id in (select id from users where phone in (${phoneA}, ${phoneB}))`);
  await db.execute(sql`delete from users where phone in (${phoneA}, ${phoneB})`);
  await pool.end();
});

describe('menu import', () => {
  it('serves DB menu with exact Tamil + prices', async () => {
    const r = await request(app).get('/menu/packages?category=breakfast');
    expect(r.body).toHaveLength(3);
    expect(r.body.map((p: any) => p.price)).toEqual([130, 150, 180]);
    expect(r.body[0].nameTa).toBe('காலை டிபன் மெனு - 1');
  });
  it('splits veg / non-veg', async () => {
    const nv = await request(app).get('/menu/dishes?type=non_veg');
    expect(nv.body.every((d: any) => d.foodType === 'non_veg')).toBe(true);
    expect(nv.body.length).toBeGreaterThan(0);
  });
  it('combo pack has 3 meal sections + offer', async () => {
    const list = await request(app).get('/menu/packages?category=combo');
    const d = await request(app).get(`/menu/packages/${list.body[0].id}`);
    expect(d.body.sections).toHaveLength(4);
    expect(d.body.sections[0].headcount).toBe(600);
  });
});

describe('auth', () => {
  it('registers, rejects duplicates and bad input', async () => {
    const r = await request(app).post('/auth/register').send({ name: 'Alpha', phone: phoneA, password: 'password123' });
    expect(r.status).toBe(201); tokA = r.body.accessToken; refA = r.body.refreshToken;
    expect((await request(app).post('/auth/register').send({ name: 'Alpha', phone: phoneA, password: 'password123' })).status).toBe(409);
    expect((await request(app).post('/auth/register').send({ name: 'A', phone: '123', password: 'x' })).status).toBe(400);
    const b = await request(app).post('/auth/register').send({ name: 'Bravo', phone: phoneB, password: 'password123' });
    tokB = b.body.accessToken;
  });
  it('logs in / rejects wrong password / hashes passwords', async () => {
    expect((await request(app).post('/auth/login').send({ phone: phoneA, password: 'password123' })).status).toBe(200);
    expect((await request(app).post('/auth/login').send({ phone: phoneA, password: 'wrongpass' })).status).toBe(401);
    const h = await pool.query('select password_hash from users where phone=$1', [phoneA]);
    expect(h.rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });
  it('rotates refresh tokens (old token dies)', async () => {
    const r1 = await request(app).post('/auth/refresh').send({ refreshToken: refA });
    expect(r1.status).toBe(200);
    expect((await request(app).post('/auth/refresh').send({ refreshToken: refA })).status).toBe(401);
  });
  it('protects routes', async () => {
    expect((await request(app).get('/requests')).status).toBe(401);
  });
});

describe('catering requests', () => {
  it('creates a package request with estimate and sequential ID', async () => {
    const pk = (await request(app).get('/menu/packages?category=dinner')).body.find((p: any) => p.code === 'DN3');
    const r = await request(app).post('/requests').set('Authorization', `Bearer ${tokA}`).send(body({ packageId: pk.id }));
    expect(r.status).toBe(201);
    expect(r.body.requestNo).toMatch(/^KAN-REQ-\d{4}-\d{5}$/);
    expect(Number(r.body.estimatedTotal)).toBe(250 * 300);
    reqId = r.body.id;
    const r2 = await request(app).post('/requests').set('Authorization', `Bearer ${tokA}`).send(body({ packageId: pk.id }));
    expect(Number(r2.body.requestNo.slice(-5))).toBe(Number(r.body.requestNo.slice(-5)) + 1);
  });
  it('custom dish request snapshots Tamil names; staff get notified', async () => {
    const dishes = (await request(app).get('/menu/dishes?limit=2')).body;
    const r = await request(app).post('/requests').set('Authorization', `Bearer ${tokA}`)
      .send(body({ items: dishes.map((d: any) => ({ dishId: d.id, quantity: 2 })) }));
    expect(r.status).toBe(201);
    const d = await request(app).get(`/requests/${r.body.id}`).set('Authorization', `Bearer ${tokA}`);
    expect(d.body.items.map((i: any) => i.nameTa)).toEqual(dishes.map((x: any) => x.nameTa));
    expect(d.body.history[0].status).toBe('submitted');
    const n = await pool.query(`select count(*)::int c from notifications n join users u on u.id=n.user_id where u.role='super_admin' and n.request_id=$1`, [r.body.id]);
    expect(n.rows[0].c).toBeGreaterThan(0);
  });
  it('validates input', async () => {
    const a = { Authorization: `Bearer ${tokA}` };
    expect((await request(app).post('/requests').set(a).send(body())).status).toBe(400);                       // nothing selected
    expect((await request(app).post('/requests').set(a).send(body({ packageId: 1, eventDate: '2020-01-01' }))).status).toBe(400); // past
    expect((await request(app).post('/requests').set(a).send(body({ packageId: 99999 }))).status).toBe(422);   // missing pkg
  });
  it("one customer cannot see another's request", async () => {
    expect((await request(app).get(`/requests/${reqId}`).set('Authorization', `Bearer ${tokB}`)).status).toBe(404);
    expect((await request(app).get('/requests').set('Authorization', `Bearer ${tokB}`)).body).toHaveLength(0);
    const own = await request(app).get('/requests').set('Authorization', `Bearer ${tokA}`);
    expect(own.body.length).toBe(3); expect(own.body[0]).not.toHaveProperty('internalNotes');
  });
});
