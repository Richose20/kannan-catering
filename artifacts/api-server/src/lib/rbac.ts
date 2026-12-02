import type { Request, Response, NextFunction } from 'express';
export const STAFF_ROLES = ['super_admin', 'admin', 'booking_manager', 'accounts_manager', 'event_supervisor', 'staff'] as const;
export type Perm = 'dashboard.view' | 'menu.manage' | 'requests.view' | 'requests.manage' | 'quotes.manage' | 'bookings.manage' | 'calendar.view' | 'crm.view' | 'crm.manage' | 'settings.manage' | 'staff.manage' | 'payments.view' | 'payments.manage' | 'expenses.manage' | 'reports.view' | 'workspace.view' | 'workspace.manage';
const ALL: Perm[] = ['dashboard.view', 'menu.manage', 'requests.view', 'requests.manage', 'quotes.manage', 'bookings.manage', 'calendar.view', 'crm.view', 'crm.manage', 'settings.manage', 'staff.manage', 'payments.view', 'payments.manage', 'expenses.manage', 'reports.view', 'workspace.view', 'workspace.manage'];
export const PERMS: Record<string, Perm[]> = {
  super_admin: ALL,
  admin: ALL.filter((p) => p !== 'staff.manage'),
  booking_manager: ['dashboard.view', 'requests.view', 'requests.manage', 'quotes.manage', 'bookings.manage', 'calendar.view', 'crm.view', 'crm.manage', 'payments.view', 'workspace.view'],
  accounts_manager: ['dashboard.view', 'requests.view', 'calendar.view', 'crm.view', 'payments.view', 'payments.manage', 'expenses.manage', 'reports.view'],
  event_supervisor: ['dashboard.view', 'requests.view', 'calendar.view', 'crm.view', 'workspace.view', 'workspace.manage'],
  staff: ['calendar.view', 'requests.view', 'workspace.view'],
};
export const can = (role: string, p: Perm) => PERMS[role]?.includes(p) ?? false;
export const requirePerm = (p: Perm) => (req: Request, res: Response, next: NextFunction) =>
  req.user && can(req.user.role, p) ? next() : res.status(403).json({ error: 'You do not have permission to do this' });
