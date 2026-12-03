import { Router } from 'express';
import { and, asc, desc, eq, ilike, sql, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { menuCategories, dishes, packages, packageSections, packageItems } from '../db/schema.js';

export const menuRouter = Router();
const num = (v: string | null) => (v === null ? null : Number(v));

menuRouter.get('/categories', async (_req, res) => {
  res.json(await db.select().from(menuCategories).where(eq(menuCategories.active, true)).orderBy(asc(menuCategories.sortOrder)));
});

// GET /menu/packages?type=veg|non_veg&category=dinner&q=&featured=1
menuRouter.get('/packages', async (req, res) => {
  const { type, category, q, featured } = req.query as Record<string, string | undefined>;
  const conds = [eq(packages.active, true)];
  if (type === 'veg' || type === 'non_veg') conds.push(eq(packages.foodType, type));
  if (featured === '1') conds.push(eq(packages.featured, true));
  if (q) conds.push(ilike(packages.nameTa, `%${q}%`));
  if (category) conds.push(eq(menuCategories.code, category));
  const rows = await db.select({ p: packages, categoryCode: menuCategories.code, categoryName: menuCategories.nameEn })
    .from(packages).leftJoin(menuCategories, eq(packages.categoryId, menuCategories.id)).where(and(...conds)).orderBy(asc(packages.sortOrder));
  res.json(rows.map(({ p, categoryCode, categoryName }) => ({ ...p, price: num(p.price), categoryCode, categoryName })));
});

menuRouter.get('/packages/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const [p] = await db.select().from(packages).where(and(eq(packages.id, id), eq(packages.active, true)));
  if (!p) return res.status(404).json({ error: 'Package not found' });
  const secs = await db.select().from(packageSections).where(eq(packageSections.packageId, id)).orderBy(asc(packageSections.sortOrder));
  const items = secs.length ? await db.select({ sectionId: packageItems.sectionId, dishId: dishes.id, nameTa: dishes.nameTa, foodType: dishes.foodType })
    .from(packageItems).innerJoin(dishes, eq(packageItems.dishId, dishes.id))
    .where(inArray(packageItems.sectionId, secs.map((s) => s.id))).orderBy(asc(packageItems.sortOrder)) : [];
  res.json({ ...p, price: num(p.price), sections: secs.map((s) => ({ ...s, items: items.filter((i) => i.sectionId === s.id) })) });
});

// GET /menu/dishes?type=&category=&q=&popular=1&featured=1&limit=&offset=
menuRouter.get('/dishes', async (req, res) => {
  const { type, category, q, popular, featured } = req.query as Record<string, string | undefined>;
  const limit = Math.min(Number(req.query.limit ?? 60) || 60, 200), offset = Number(req.query.offset ?? 0) || 0;
  const conds = [eq(dishes.active, true)];
  if (type === 'veg' || type === 'non_veg') conds.push(eq(dishes.foodType, type));
  if (featured === '1') conds.push(eq(dishes.featured, true));
  if (q) conds.push(ilike(dishes.nameTa, `%${q}%`));
  if (category) conds.push(eq(menuCategories.code, category));
  const uses = sql<number>`(select count(*)::int from package_items pi where pi.dish_id = ${dishes.id})`;
  const rows = await db.select({ d: dishes, categoryCode: menuCategories.code, categoryName: menuCategories.nameEn, uses })
    .from(dishes).leftJoin(menuCategories, eq(dishes.categoryId, menuCategories.id)).where(and(...conds))
    // "popular" = admin-flagged first, then by how many packages include the dish (real data, not invented)
    .orderBy(popular === '1' ? desc(dishes.popular) : asc(dishes.id), desc(uses), asc(dishes.id)).limit(limit).offset(offset);
  res.json(rows.map(({ d, categoryCode, categoryName, uses }) => ({ ...d, price: num(d.price), categoryCode, categoryName, packageCount: uses })));
});
