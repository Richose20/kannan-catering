import { Router } from 'express';
import { z } from 'zod';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { menuCategories, dishes, packages, packageSections, packageItems, requestItems, cateringRequests } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { logAct } from '../../lib/notify.js';
import { imageUpload, saveImage } from '../../lib/upload.js';

export const adminMenu = intParams(Router());
adminMenu.use(requireAuth, requireStaff, requirePerm('menu.manage'));
const money = z.number().min(0).max(100_000_000).nullable().optional();
const num = (v: string | null) => (v === null ? null : Number(v));

adminMenu.post('/upload', (req, res) => imageUpload(req, res, (err) => {
  if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 3 MB or smaller' : 'Upload failed' });
  if (!req.file) return res.status(400).json({ error: 'No file received' });
  const url = saveImage(req.file.buffer); if (!url) return res.status(415).json({ error: 'Only JPEG, PNG or WebP images are allowed' });
  res.status(201).json({ url });
}));

adminMenu.get('/categories', async (_q, res) => res.json(await db.select().from(menuCategories).orderBy(asc(menuCategories.sortOrder))));
adminMenu.post('/categories', body(z.object({ code: z.string().regex(/^[a-z0-9_]{2,30}$/), nameEn: z.string().trim().min(2).max(60), nameTa: z.string().trim().max(80).nullable().optional(), sortOrder: z.number().int().default(99) })), async (req, res) => {
  try { const [c] = await db.insert(menuCategories).values(req.body).returning(); await logAct(db, req.user!.id, 'category.create', 'menu_category', c.id); res.status(201).json(c); } catch { res.status(409).json({ error: 'Category code already exists' }); } });
adminMenu.patch('/categories/:id', body(z.object({ nameEn: z.string().trim().min(2).max(60).optional(), nameTa: z.string().trim().max(80).nullable().optional(), sortOrder: z.number().int().optional(), active: z.boolean().optional() })), async (req, res) => {
  const [c] = await db.update(menuCategories).set(req.body).where(eq(menuCategories.id, Number(req.params.id))).returning(); c ? res.json(c) : res.status(404).json({ error: 'Not found' }); });

const dishBody = z.object({ nameTa: z.string().trim().min(1).max(160), categoryId: z.number().int().nullable().optional(), foodType: z.enum(['veg', 'non_veg']), price: money,
  imageUrl: z.string().max(300).nullable().optional(), featured: z.boolean().optional(), popular: z.boolean().optional(), active: z.boolean().optional() });
adminMenu.get('/dishes', async (_q, res) => { const r = await db.select().from(dishes).orderBy(asc(dishes.id)); res.json(r.map((d) => ({ ...d, price: num(d.price) }))); });
adminMenu.post('/dishes', body(dishBody), async (req, res) => {
  try { const [d] = await db.insert(dishes).values({ ...req.body, price: req.body.price?.toString() ?? null }).returning(); await logAct(db, req.user!.id, 'dish.create', 'dish', d.id); res.status(201).json({ ...d, price: num(d.price) }); }
  catch { res.status(409).json({ error: 'A dish with this name already exists' }); } });
adminMenu.patch('/dishes/:id', body(dishBody.partial()), async (req, res) => {
  const set: any = { ...req.body }; if ('price' in set) set.price = set.price?.toString() ?? null;
  try { const [d] = await db.update(dishes).set(set).where(eq(dishes.id, Number(req.params.id))).returning(); if (!d) return res.status(404).json({ error: 'Not found' });
    await logAct(db, req.user!.id, 'dish.update', 'dish', d.id, { fields: Object.keys(req.body) }); res.json({ ...d, price: num(d.price) }); } catch { res.status(409).json({ error: 'A dish with this name already exists' }); } });
adminMenu.delete('/dishes/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [used] = await db.select({ c: sql<number>`(select count(*)::int from package_items where dish_id=${id}) + (select count(*)::int from request_items where dish_id=${id})` }).from(dishes).limit(1);
  if (used.c > 0) { await db.update(dishes).set({ active: false }).where(eq(dishes.id, id)); await logAct(db, req.user!.id, 'dish.disable', 'dish', id); return res.json({ ok: true, disabled: true, message: 'Dish is used in menus or requests, so it was disabled instead of deleted.' }); }
  await db.delete(dishes).where(eq(dishes.id, id)); await logAct(db, req.user!.id, 'dish.delete', 'dish', id); res.json({ ok: true });
});

const pkgBody = z.object({ code: z.string().regex(/^[A-Z0-9_-]{2,20}$/), nameTa: z.string().trim().min(1).max(160), categoryId: z.number().int().nullable().optional(), foodType: z.enum(['veg', 'non_veg']),
  packageType: z.enum(['fixed', 'custom', 'hybrid']).default('fixed'), priceBasis: z.enum(['per_plate', 'fixed']).default('per_plate'), price: money, imageUrl: z.string().max(300).nullable().optional(),
  featured: z.boolean().optional(), popular: z.boolean().optional(), active: z.boolean().optional(), sortOrder: z.number().int().optional() });
async function fullPackage(id: number) {
  const [p] = await db.select().from(packages).where(eq(packages.id, id)); if (!p) return null;
  const secs = await db.select().from(packageSections).where(eq(packageSections.packageId, id)).orderBy(asc(packageSections.sortOrder));
  const items = secs.length ? await db.select({ sectionId: packageItems.sectionId, dishId: dishes.id, nameTa: dishes.nameTa }).from(packageItems).innerJoin(dishes, eq(packageItems.dishId, dishes.id)).orderBy(asc(packageItems.sortOrder)) : [];
  return { ...p, price: num(p.price), sections: secs.map((s) => ({ ...s, items: items.filter((i) => i.sectionId === s.id) })) };
}
adminMenu.get('/packages', async (_q, res) => { const r = await db.select().from(packages).orderBy(asc(packages.sortOrder), asc(packages.id)); res.json(r.map((p) => ({ ...p, price: num(p.price) }))); });
adminMenu.get('/packages/:id', async (req, res) => { const p = await fullPackage(Number(req.params.id)); p ? res.json(p) : res.status(404).json({ error: 'Not found' }); });
adminMenu.post('/packages', body(pkgBody), async (req, res) => {
  try { const [p] = await db.insert(packages).values({ ...req.body, price: req.body.price?.toString() ?? null }).returning(); await logAct(db, req.user!.id, 'package.create', 'package', p.id); res.status(201).json({ ...p, price: num(p.price) }); }
  catch { res.status(409).json({ error: 'A package with this code already exists' }); } });
adminMenu.patch('/packages/:id', body(pkgBody.partial()), async (req, res) => {
  const set: any = { ...req.body }; if ('price' in set) set.price = set.price?.toString() ?? null;
  try { const [p] = await db.update(packages).set(set).where(eq(packages.id, Number(req.params.id))).returning(); if (!p) return res.status(404).json({ error: 'Not found' });
    await logAct(db, req.user!.id, 'package.update', 'package', p.id, { fields: Object.keys(req.body) }); res.json({ ...p, price: num(p.price) }); } catch { res.status(409).json({ error: 'A package with this code already exists' }); } });
// Replace a package's sections and items in one call.
adminMenu.put('/packages/:id/sections', body(z.object({ sections: z.array(z.object({ labelTa: z.string().trim().max(160).nullable().optional(), headcount: z.number().int().min(1).nullable().optional(), dishIds: z.array(z.number().int().positive()).max(120) })).max(10) })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(packages).where(eq(packages.id, id)); if (!p) return null;
    await tx.delete(packageSections).where(eq(packageSections.packageId, id));
    for (const [si, s] of (req.body.sections as any[]).entries()) {
      const [sec] = await tx.insert(packageSections).values({ packageId: id, labelTa: s.labelTa ?? null, headcount: s.headcount ?? null, sortOrder: si }).returning();
      if (s.dishIds.length) await tx.insert(packageItems).values(s.dishIds.map((dishId: number, ii: number) => ({ sectionId: sec.id, dishId, sortOrder: ii })));
    }
    await logAct(tx, req.user!.id, 'package.sections', 'package', id); return true;
  }).catch(() => 'bad');
  if (out === null) return res.status(404).json({ error: 'Not found' }); if (out === 'bad') return res.status(422).json({ error: 'Invalid dish in package' });
  res.json(await fullPackage(id));
});
adminMenu.delete('/packages/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [u] = await db.select({ c: sql<number>`(select count(*)::int from catering_requests where package_id=${id})` }).from(packages).limit(1);
  if (u.c > 0) { await db.update(packages).set({ active: false }).where(eq(packages.id, id)); return res.json({ ok: true, disabled: true, message: 'Package is used by requests, so it was disabled instead of deleted.' }); }
  await db.delete(packages).where(eq(packages.id, id)); await logAct(db, req.user!.id, 'package.delete', 'package', id); res.json({ ok: true });
});
