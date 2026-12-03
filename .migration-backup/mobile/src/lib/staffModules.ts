export type StaffModule = {
  key: string;
  title: string;
  permission: string;
  endpoint: string;
  label: (row: Record<string, any>) => string;
  detail: (row: Record<string, any>) => string;
};

const text = (value: unknown) => value == null || value === '' ? '' : String(value);
const money = (value: unknown) => value == null ? '' : `₹${Number(value).toLocaleString('en-IN')}`;

export const staffModules: StaffModule[] = [
  { key: 'bookings', title: 'Bookings', permission: 'calendar.view', endpoint: '/admin/bookings',
    label: (r) => `${text(r.bookingNo)} · ${text(r.customerName)}`, detail: (r) => `${text(r.eventDate)} · ${text(r.functionType)} · ${text(r.status)}` },
  { key: 'customers', title: 'Customers', permission: 'crm.view', endpoint: '/admin/customers',
    label: (r) => text(r.name), detail: (r) => `${text(r.phone)} · ${text(r.requests)} requests · ${text(r.bookings)} bookings` },
  { key: 'payments', title: 'Payments', permission: 'payments.view', endpoint: '/admin/payments',
    label: (r) => `${money(r.amount)} · ${text(r.receiptNo ?? r.bookingNo)}`, detail: (r) => `${text(r.customerName)} · ${text(r.status)} · ${text(r.paymentMethod)}` },
  { key: 'expenses', title: 'Expenses', permission: 'expenses.manage', endpoint: '/admin/expenses',
    label: (r) => `${money(r.amount)} · ${text(r.category)}`, detail: (r) => `${text(r.spentOn)} · ${text(r.description ?? r.note)}` },
  { key: 'menu', title: 'Menu catalogue', permission: 'menu.manage', endpoint: '/admin/menu/packages',
    label: (r) => text(r.nameTa), detail: (r) => `${text(r.category)} · ${money(r.price)} · ${text(r.active ? 'Active' : 'Inactive')}` },
  { key: 'staff', title: 'Staff accounts', permission: 'staff.manage', endpoint: '/admin/staff',
    label: (r) => text(r.name), detail: (r) => `${text(r.username ?? r.phone)} · ${text(r.role)} · ${text(r.active ? 'Active' : 'Inactive')}` },
  { key: 'tasks', title: 'My event tasks', permission: 'workspace.view', endpoint: '/admin/my-tasks',
    label: (r) => text(r.title), detail: (r) => `${text(r.bookingNo)} · ${text(r.status)} · ${text(r.dueAt)}` },
  { key: 'settings', title: 'Time slots', permission: 'calendar.view', endpoint: '/admin/settings/slots',
    label: (r) => text(r.label), detail: (r) => `${text(r.startTime)}–${text(r.endTime)} · ${text(r.maxEvents)} events · ${text(r.active ? 'Active' : 'Inactive')}` },
  { key: 'reports', title: 'Profit & loss', permission: 'reports.view', endpoint: '/admin/bi/pnl',
    label: (r) => text(r.title ?? 'Current financial year'), detail: (r) => `${text(r.events?.length ?? 0)} events · ${money(r.totals?.revenue)}` },
];

export const availableStaffModules = (permissions: string[]) =>
  staffModules.filter((module, index, all) => permissions.includes(module.permission) && all.findIndex((x) => x.key === module.key) === index);

export const staffRoleName = (role: string) => ({
  super_admin: 'Super Admin', admin: 'Admin', booking_manager: 'Booking Manager',
  accounts_manager: 'Accounts Manager', event_supervisor: 'Event Supervisor', staff: 'Staff',
}[role] ?? role.replaceAll('_', ' '));
