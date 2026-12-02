import { sql } from 'drizzle-orm';
import { counters } from '../db/schema.js';
// Atomic yearly sequences: KAN-QT-2026-00001, KAN-BK-2026-00001
export async function nextNo(tx: any, prefix: 'QT' | 'BK' | 'RC') {
  const year = new Date().getFullYear(), key = `${prefix}-${year}`;
  const [row] = await tx.insert(counters).values({ key, last: 1 }).onConflictDoUpdate({ target: counters.key, set: { last: sql`${counters.last} + 1` } }).returning();
  return `KAN-${prefix}-${year}-${String(row.last).padStart(5, '0')}`;
}
