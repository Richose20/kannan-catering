import {
  pgTable, serial, text, integer, boolean, timestamp, date, pgEnum, numeric, jsonb, uniqueIndex, index,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['customer', 'super_admin', 'admin', 'booking_manager', 'accounts_manager', 'event_supervisor', 'staff']);
export const foodTypeEnum = pgEnum('food_type', ['veg', 'non_veg']);
export const packageTypeEnum = pgEnum('package_type', ['fixed', 'custom', 'hybrid']);
export const priceBasisEnum = pgEnum('price_basis', ['per_plate', 'fixed']);
export const functionEnum = pgEnum('function_type', ['wedding', 'reception', 'engagement', 'seemantham', 'birthday', 'corporate', 'other']);
export const foodPrefEnum = pgEnum('food_pref', ['veg', 'non_veg', 'both']);
export const requestStatusEnum = pgEnum('request_status', [
  'submitted', 'under_review', 'quote_sent', 'changes_requested', 'quote_approved', 'confirmed', 'completed', 'cancelled',
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  username: text('username'),
  email: text('email'),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull().default('customer'),
  active: boolean('active').notNull().default(true),
  pushToken: text('push_token'),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ phoneIdx: uniqueIndex('users_phone_uq').on(t.phone), userIdx: uniqueIndex('users_username_uq').on(t.username) }));

export const refreshTokens = pgTable('refresh_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ hashIdx: uniqueIndex('refresh_hash_uq').on(t.tokenHash) }));

export const menuCategories = pgTable('menu_categories', {
  id: serial('id').primaryKey(),
  code: text('code').notNull(),          // breakfast, lunch, evening_tiffin, dinner, seemantham, snacks, non_veg, combo
  nameEn: text('name_en').notNull(),     // UI label (English)
  nameTa: text('name_ta'),               // original Tamil terminology where the PDF has one
  sortOrder: integer('sort_order').notNull().default(0),
  active: boolean('active').notNull().default(true),
}, (t) => ({ codeIdx: uniqueIndex('menu_cat_code_uq').on(t.code) }));

// Individual dishes. nameTa is copied verbatim from the source PDF.
export const dishes = pgTable('dishes', {
  id: serial('id').primaryKey(),
  nameTa: text('name_ta').notNull(),
  categoryId: integer('category_id').references(() => menuCategories.id),
  foodType: foodTypeEnum('food_type').notNull().default('veg'),
  price: numeric('price', { precision: 10, scale: 2 }),   // null = priced on quotation (PDF has no per-dish prices)
  imageUrl: text('image_url'),
  featured: boolean('featured').notNull().default(false),
  popular: boolean('popular').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ nameIdx: uniqueIndex('dishes_name_uq').on(t.nameTa), catIdx: index('dishes_cat_idx').on(t.categoryId) }));

export const packages = pgTable('packages', {
  id: serial('id').primaryKey(),
  code: text('code').notNull(),
  nameTa: text('name_ta').notNull(),
  categoryId: integer('category_id').references(() => menuCategories.id),
  foodType: foodTypeEnum('food_type').notNull().default('veg'),
  packageType: packageTypeEnum('package_type').notNull().default('fixed'),
  priceBasis: priceBasisEnum('price_basis').notNull().default('per_plate'),
  price: numeric('price', { precision: 12, scale: 2 }),
  imageUrl: text('image_url'),
  featured: boolean('featured').notNull().default(false),
  popular: boolean('popular').notNull().default(false),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => ({ codeIdx: uniqueIndex('packages_code_uq').on(t.code) }));

export const packageSections = pgTable('package_sections', {
  id: serial('id').primaryKey(),
  packageId: integer('package_id').notNull().references(() => packages.id, { onDelete: 'cascade' }),
  labelTa: text('label_ta'),
  headcount: integer('headcount'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const packageItems = pgTable('package_items', {
  id: serial('id').primaryKey(),
  sectionId: integer('section_id').notNull().references(() => packageSections.id, { onDelete: 'cascade' }),
  dishId: integer('dish_id').notNull().references(() => dishes.id),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const requestCounters = pgTable('request_counters', {
  year: integer('year').primaryKey(),
  last: integer('last').notNull().default(0),
});

export const cateringRequests = pgTable('catering_requests', {
  id: serial('id').primaryKey(),
  requestNo: text('request_no').notNull(),           // KAN-REQ-2026-00001
  userId: integer('user_id').notNull().references(() => users.id),
  status: requestStatusEnum('status').notNull().default('submitted'),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email'),
  customerAddress: text('customer_address'),
  functionType: functionEnum('function_type').notNull(),
  eventDate: date('event_date').notNull(),
  eventTime: text('event_time').notNull(),
  venueName: text('venue_name').notNull(),
  venueAddress: text('venue_address').notNull(),
  guestCount: integer('guest_count').notNull(),
  foodPref: foodPrefEnum('food_pref').notNull(),
  packageId: integer('package_id').references(() => packages.id),
  specialInstructions: text('special_instructions'),
  notes: text('notes'),
  estimatedTotal: numeric('estimated_total', { precision: 12, scale: 2 }),
  estimateNote: text('estimate_note'),
  internalNotes: text('internal_notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (t) => ({ noIdx: uniqueIndex('req_no_uq').on(t.requestNo), userIdx: index('req_user_idx').on(t.userId) }));

export const requestItems = pgTable('request_items', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').notNull().references(() => cateringRequests.id, { onDelete: 'cascade' }),
  dishId: integer('dish_id').references(() => dishes.id),
  nameTa: text('name_ta').notNull(),                  // snapshot so history survives menu edits
  foodType: foodTypeEnum('food_type').notNull(),
  quantity: integer('quantity').notNull().default(1),
  isExtra: boolean('is_extra').notNull().default(false),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }),
});

export const requestStatusHistory = pgTable('request_status_history', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').notNull().references(() => cateringRequests.id, { onDelete: 'cascade' }),
  status: requestStatusEnum('status').notNull(),
  note: text('note'),
  changedBy: integer('changed_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  requestId: integer('request_id').references(() => cateringRequests.id),
  readAt: timestamp('read_at'),
  deliveredAt: timestamp('delivered_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity'),
  entityId: text('entity_id'),
  meta: jsonb('meta'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// ───────────────────────── Phase 2 ─────────────────────────
export const slotEnum = pgEnum('event_slot', ['morning', 'afternoon', 'evening']);
export const quoteStatusEnum = pgEnum('quote_status', ['draft', 'sent', 'changes_requested', 'approved']);
export const pricingModeEnum = pgEnum('pricing_mode', ['per_plate', 'per_guest', 'fixed_package', 'custom']);
export const bookingStatusEnum = pgEnum('booking_status', ['confirmed', 'completed', 'cancelled']);

export const quotations = pgTable('quotations', {
  id: serial('id').primaryKey(),
  quoteNo: text('quote_no').notNull(),                       // KAN-QT-2026-00001
  requestId: integer('request_id').notNull().references(() => cateringRequests.id),
  status: quoteStatusEnum('status').notNull().default('draft'),
  currentVersion: integer('current_version').notNull().default(1),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ noIdx: uniqueIndex('quote_no_uq').on(t.quoteNo), reqIdx: uniqueIndex('quote_req_uq').on(t.requestId) }));

// Every version is its own row. A version that has been sent is frozen and never overwritten.
export const quotationVersions = pgTable('quotation_versions', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id').notNull().references(() => quotations.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  status: quoteStatusEnum('status').notNull().default('draft'),     // draft | sent | changes_requested | approved
  pricingMode: pricingModeEnum('pricing_mode').notNull(),
  rate: numeric('rate', { precision: 12, scale: 2 }).notNull().default('0'),   // per plate / per guest / fixed / custom amount
  guests: integer('guests').notNull(),
  menuAmount: numeric('menu_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  additionalTotal: numeric('additional_total', { precision: 12, scale: 2 }).notNull().default('0'),
  subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull().default('0'),
  serviceType: text('service_type').notNull().default('percent'),   // percent | fixed
  serviceValue: numeric('service_value', { precision: 12, scale: 2 }).notNull().default('0'),
  serviceAmount: numeric('service_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  discountType: text('discount_type').notNull().default('fixed'),
  discountValue: numeric('discount_value', { precision: 12, scale: 2 }).notNull().default('0'),
  discountAmount: numeric('discount_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  grandTotal: numeric('grand_total', { precision: 12, scale: 2 }).notNull().default('0'),
  advanceType: text('advance_type').notNull().default('percent'),
  advanceValue: numeric('advance_value', { precision: 12, scale: 2 }).notNull().default('0'),
  advanceAmount: numeric('advance_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  balanceAmount: numeric('balance_amount', { precision: 12, scale: 2 }).notNull().default('0'),
  additionalCharges: jsonb('additional_charges').notNull().default([]),   // [{description, amount}]
  menuSnapshot: jsonb('menu_snapshot').notNull().default([]),             // [{nameTa, quantity, foodType}] + package label
  packageLabel: text('package_label'),
  notes: text('notes'),
  terms: text('terms'),
  validUntil: date('valid_until'),
  sentAt: timestamp('sent_at'),
  respondedAt: timestamp('responded_at'),
  customerNote: text('customer_note'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ verIdx: uniqueIndex('quote_ver_uq').on(t.quotationId, t.version) }));

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  workspaceNotes: text('workspace_notes'),
  bookingNo: text('booking_no').notNull(),                  // KAN-BK-2026-00001
  requestId: integer('request_id').notNull().references(() => cateringRequests.id),
  quotationVersionId: integer('quotation_version_id').references(() => quotationVersions.id),
  eventDate: date('event_date').notNull(),
  slot: slotEnum('slot').notNull(),
  status: bookingStatusEnum('status').notNull().default('confirmed'),
  confirmedBy: integer('confirmed_by').references(() => users.id),
  confirmedAt: timestamp('confirmed_at').notNull().defaultNow(),
  cancelledReason: text('cancelled_reason'),
  estimatedCost: numeric('estimated_cost', { precision: 12, scale: 2 }),   // planned event cost, entered by admin; actual costs live in expenses
}, (t) => ({ noIdx: uniqueIndex('booking_no_uq').on(t.bookingNo), reqIdx: uniqueIndex('booking_req_uq').on(t.requestId), dateIdx: index('booking_date_idx').on(t.eventDate) }));

export const slotSettings = pgTable('slot_settings', {
  slot: slotEnum('slot').primaryKey(),
  label: text('label').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  maxEvents: integer('max_events').notNull().default(1),   // how many confirmed events a slot can hold
  active: boolean('active').notNull().default(true),
});
export const blockedDates = pgTable('blocked_dates', {
  id: serial('id').primaryKey(),
  date: date('date').notNull(),
  slot: slotEnum('slot'),                                  // null = whole day
  reason: text('reason'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
export const customerNotes = pgTable('customer_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  note: text('note').notNull(),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
export const feedback = pgTable('feedback', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id').notNull().references(() => bookings.id),
  userId: integer('user_id').notNull().references(() => users.id),
  rating: integer('rating').notNull(),
  comment: text('comment'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ bkIdx: uniqueIndex('feedback_booking_uq').on(t.bookingId) }));
export const counters = pgTable('counters', { key: text('key').primaryKey(), last: integer('last').notNull().default(0) });  // quote/booking number sequences

// ── Phase 3 ──
export const payMethodEnum = pgEnum('pay_method', ['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other']);
export const expenseCatEnum = pgEnum('expense_cat', ['ingredients', 'labour', 'transport', 'rent', 'utilities', 'equipment', 'decoration', 'other', 'rice', 'vegetables', 'grocery', 'oil', 'meat', 'seafood', 'staff_wages', 'fuel', 'cooking', 'equipment_rental']);
export const taskStatusEnum = pgEnum('task_status', ['todo', 'doing', 'done']);

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  receiptNo: text('receipt_no').notNull(),
  bookingId: integer('booking_id').notNull().references(() => bookings.id),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  method: payMethodEnum('method').notNull(),
  reference: text('reference'),
  paidOn: date('paid_on').notNull(),
  note: text('note'),
  status: text('status').notNull().default('received'),      // received | void
  voidReason: text('void_reason'),
  recordedBy: integer('recorded_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ rcIdx: uniqueIndex('payment_receipt_uq').on(t.receiptNo), bkIdx: index('payment_booking_idx').on(t.bookingId) }));

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id').references(() => bookings.id),
  category: expenseCatEnum('category').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  spentOn: date('spent_on').notNull(),
  vendor: text('vendor'),
  note: text('note'),
  paymentMethod: text('payment_method'),
  receiptUrl: text('receipt_url'),
  recordedBy: integer('recorded_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ bkIdx: index('expense_booking_idx').on(t.bookingId), dateIdx: index('expense_date_idx').on(t.spentOn) }));

export const eventTasks = pgTable('event_tasks', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  assignedTo: integer('assigned_to').references(() => users.id),
  status: taskStatusEnum('status').notNull().default('todo'),
  dueDate: date('due_date'),
  notes: text('notes'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  completedAt: timestamp('completed_at'),
}, (t) => ({ bkIdx: index('task_booking_idx').on(t.bookingId) }));

export const pushTokens = pgTable('push_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull(),
  platform: text('platform').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({ tokIdx: uniqueIndex('push_token_uq').on(t.token) }));

export const emailOutbox = pgTable('email_outbox', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  toEmail: text('to_email').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  status: text('status').notNull().default('pending'),      // pending | sent | failed
  error: text('error'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  sentAt: timestamp('sent_at'),
});
