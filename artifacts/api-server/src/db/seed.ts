// Imports the menu parsed from the source PDF (seed/menu.json). Tamil text is stored verbatim.
import { readFileSync } from 'node:fs';
import { getFlag } from '../lib/flags.js';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db, pool } from './client.js';
import { menuCategories, dishes, packages, packageSections, packageItems, users } from './schema.js';

const data = JSON.parse(readFileSync('./seed/menu.json', 'utf-8')) as {
  packages: { code: string; name_ta: string; category: string; veg: boolean; basis: 'per_plate' | 'fixed'; price: number | null;
    sections: { label: string | null; headcount: number | null; items: string[] }[] }[];
  snacks: string[];
};
const CATS = [
  { code: 'breakfast', nameEn: 'Breakfast', nameTa: 'காலை டிபன்' },
  { code: 'lunch', nameEn: 'Lunch', nameTa: null },
  { code: 'evening_tiffin', nameEn: 'Evening Tiffin', nameTa: 'மாலை டிபன்' },
  { code: 'dinner', nameEn: 'Dinner', nameTa: null },
  { code: 'seemantham', nameEn: 'Seemantham', nameTa: 'சீமந்த சாப்பாடு' },
  { code: 'snacks', nameEn: 'Snacks', nameTa: 'ஸ்னாக்ஸ்!' },
  { code: 'non_veg', nameEn: 'Non-Veg Specials', nameTa: null },
  { code: 'combo', nameEn: 'Combo Packs', nameTa: null },
];
const isNonVegDish = (t: string) => /சிக்கன்|மட்டன்/.test(t);

await db.transaction(async (tx) => {
  const catId = new Map<string, number>();
  for (const [i, c] of CATS.entries()) {
    const [row] = await tx.insert(menuCategories).values({ ...c, sortOrder: i })
      .onConflictDoUpdate({ target: menuCategories.code, set: { nameEn: c.nameEn, nameTa: c.nameTa, sortOrder: i } }).returning();
    catId.set(c.code, row.id);
  }
  const dishId = new Map<string, number>();
  const ensureDish = async (nameTa: string, cat: string) => {
    if (dishId.has(nameTa)) return dishId.get(nameTa)!;
    const nv = isNonVegDish(nameTa);
    const [row] = await tx.insert(dishes).values({ nameTa, categoryId: catId.get(nv ? 'non_veg' : cat)!, foodType: nv ? 'non_veg' : 'veg' })
      .onConflictDoUpdate({ target: dishes.nameTa, set: { nameTa } }).returning();
    dishId.set(nameTa, row.id); return row.id;
  };
  for (const [i, p] of data.packages.entries()) {
    const featured = p.category === 'combo' || p.category === 'seemantham' || p.category === 'non_veg';
    const vals = { code: p.code, nameTa: p.name_ta, categoryId: catId.get(p.category)!, foodType: p.veg ? 'veg' as const : 'non_veg' as const,
      packageType: 'fixed' as const, priceBasis: p.basis, price: p.price?.toString() ?? null, featured, sortOrder: i };
    const [pk] = await tx.insert(packages).values(vals).onConflictDoUpdate({ target: packages.code, set: vals }).returning();
    await tx.delete(packageSections).where(eq(packageSections.packageId, pk.id));
    for (const [si, s] of p.sections.entries()) {
      const [sec] = await tx.insert(packageSections).values({ packageId: pk.id, labelTa: s.label, headcount: s.headcount, sortOrder: si }).returning();
      for (const [ii, name] of s.items.entries()) {
        await tx.insert(packageItems).values({ sectionId: sec.id, dishId: await ensureDish(name, p.category), sortOrder: ii });
      }
    }
  }
  for (const s of data.snacks) await ensureDish(s, 'snacks');
});

// Default time slots (admin-editable in Settings). Existing rows are left untouched.
await pool.query(`insert into slot_settings (slot,label,start_time,end_time,max_events,active) values
  ('morning','Morning','05:00','12:00',1,true),('afternoon','Afternoon','12:00','17:00',1,true),('evening','Evening','17:00','23:00',1,true) on conflict (slot) do nothing`);

// Bootstrap the first Super Admin from env (no hardcoded credentials in code).
const phone = process.env.BOOTSTRAP_ADMIN_PHONE, pw = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const resetDone = !!(await getFlag('factory_reset'));   // after a factory reset the owner creates the admin on first sign-in
if (phone && pw && !resetDone) {
  const [ex] = await db.select().from(users).where(eq(users.phone, phone));
  if (!ex) await db.insert(users).values({ name: 'Super Admin', phone, username: (process.env.BOOTSTRAP_ADMIN_USERNAME ?? 'admin').toLowerCase(), passwordHash: await bcrypt.hash(pw, 12), role: 'super_admin' });
}
const [{ count }] = (await pool.query('select count(*)::int as count from dishes')).rows;
console.log(`seeded: ${data.packages.length} packages, ${count} dishes`);
await pool.end();
