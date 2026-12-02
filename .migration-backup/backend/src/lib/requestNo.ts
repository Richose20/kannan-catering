import { sql } from 'drizzle-orm';
import { requestCounters } from '../db/schema.js';
// Atomic per-year counter: KAN-REQ-2026-00001
export async function nextRequestNo(tx: { insert: typeof import('../db/client.js').db.insert }) {
  const year = new Date().getFullYear();
  const [row] = await tx.insert(requestCounters).values({ year, last: 1 })
    .onConflictDoUpdate({ target: requestCounters.year, set: { last: sql`${requestCounters.last} + 1` } }).returning();
  return `KAN-REQ-${year}-${String(row.last).padStart(5, '0')}`;
}
