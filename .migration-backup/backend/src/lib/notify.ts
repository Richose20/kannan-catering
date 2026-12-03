import { inArray } from 'drizzle-orm';
import { notifications, users, activityLogs } from '../db/schema.js';
export async function notifyUser(tx: any, userId: number, title: string, body: string, requestId?: number) {
  await tx.insert(notifications).values({ userId, title, body, requestId: requestId ?? null });
}
/** In-app notification to every staff account that handles bookings. Push/email/WhatsApp attach here in Phase 3. */
export async function notifyStaff(tx: any, title: string, body: string, requestId?: number) {
  const staff = await tx.select({ id: users.id }).from(users).where(inArray(users.role, ['super_admin', 'admin', 'booking_manager']));
  if (staff.length) await tx.insert(notifications).values(staff.map((s: { id: number }) => ({ userId: s.id, title, body, requestId: requestId ?? null })));
}
export const logAct = (tx: any, userId: number | undefined, action: string, entity: string, entityId: string | number, meta?: unknown) =>
  tx.insert(activityLogs).values({ userId: userId ?? null, action, entity, entityId: String(entityId), meta: meta ?? null });
