import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/client.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';

/* Business intelligence. Every figure is computed from the database.
   Definitions (also returned to the UI as `definitions`):
   - Booking value      = grand total of the booking's quotation version, for confirmed + completed bookings (never unapproved quotes).
   - Collected          = payments with status 'received' on those bookings (voided excluded). Unpaid amounts are never counted as collected.
   - Pending collection = booking value − collected, on confirmed + completed bookings.
   - Expenses           = recorded expenses (spent_on in the period). Linked to a booking = direct event cost; not linked = operating expense.
   - Expected profit    = booking value − estimated event cost (bookings.estimated_cost; where none is entered, costs recorded so far are used).
   - Actual profit      = collected − recorded expenses.
   - Recognised revenue (P&L) = booking value of events that are completed or whose date has been reached. */
export const adminBi = Router();
adminBi.use('/bi', requireAuth, requireStaff);
const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
const one = async (s: string, p: unknown[] = []) => (await q(s, p))[0];
const r2 = (n: unknown) => Math.round(Number(n ?? 0) * 100) / 100;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Indian financial year (April–March) containing `d`. */
export function fyOf(d: Date) { const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${y}-${String(y + 1).slice(2)}` }; }
export function resolveRange(range: string | undefined, from?: string, to?: string) {
  const now = new Date(); const t = iso(now);
  if (range === 'today') return { from: t, to: t, label: 'Today' };
  if (range === 'week') { const s = new Date(now); s.setDate(now.getDate() - ((now.getDay() + 6) % 7)); const e = new Date(s); e.setDate(s.getDate() + 6); return { from: iso(s), to: iso(e), label: 'This week' }; }
  if (range === 'fy') return fyOf(now);
  if (range === 'custom' && from && to) return { from, to, label: `${from} to ${to}` };
  const s = new Date(now.getFullYear(), now.getMonth(), 1), e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: iso(s), to: iso(e), label: 'This month' };
}

const BV = `coalesce(v.grand_total,0)`;
const PAID = `coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)`;
const SPENT = `coalesce((select sum(e.amount) from expenses e where e.booking_id=b.id),0)`;
const LIVE = `b.status in ('confirmed','completed')`;

const calStatus = (bstatus: string | null, rstatus: string) => bstatus === 'completed' ? 'completed' : bstatus === 'cancelled' || rstatus === 'cancelled' ? 'cancelled' : bstatus === 'confirmed' ? 'confirmed'
  : rstatus === 'quote_approved' ? 'approved' : rstatus === 'quote_sent' || rstatus === 'changes_requested' ? 'quote_sent' : 'request_pending';

adminBi.get('/bi/dashboard', requirePerm('dashboard.view'), async (req, res) => {
  const p = z.object({ range: z.enum(['today', 'week', 'month', 'fy', 'custom']).default('month'), from: date.optional(), to: date.optional() }).safeParse(req.query);
  if (!p.success) return res.status(400).json({ error: 'Invalid range' });
  const R = resolveRange(p.data.range, p.data.from, p.data.to); const A = [R.from, R.to];

  const [cnt] = await q(`select count(*)::int as total, count(*) filter (where status='submitted')::int as new_requests,
      count(*) filter (where status in ('submitted','under_review','changes_requested'))::int as pending_quotes, count(*) filter (where status='quote_approved')::int as approved_quotes,
      count(*) filter (where created_at::date = current_date)::int as today_total,
      count(*) filter (where status in ('under_review','changes_requested') and updated_at::date = current_date)::int as today_pending,
      count(*) filter (where status='quote_approved' and updated_at::date = current_date)::int as today_approved from catering_requests`);
  const [bk] = await q(`select count(*) filter (where status='confirmed')::int as confirmed, count(*) filter (where status='completed')::int as completed, count(*) filter (where status='cancelled')::int as cancelled,
      count(*) filter (where status='confirmed' and event_date >= current_date)::int as upcoming, count(*) filter (where status='confirmed' and event_date = current_date)::int as today,
      count(*) filter (where status='confirmed' and confirmed_at::date = current_date)::int as confirmed_today, count(*) filter (where status='confirmed' and event_date = current_date and slot='morning')::int as today_morning,
      count(*) filter (where status='confirmed' and event_date = current_date and slot='afternoon')::int as today_afternoon, count(*) filter (where status='confirmed' and event_date = current_date and slot='evening')::int as today_evening from bookings`);
  const [cu] = await q(`select (select count(*) from users where role='customer')::int as total,
      (select count(*) from users where role='customer' and created_at >= date_trunc('month', current_date))::int as new_month,
      (select count(*) from (select user_id from catering_requests group by user_id having count(*) > 1) x)::int as returning,
      (select count(*) from (select r.user_id from catering_requests r group by r.user_id having count(*) > 1 and max(r.created_at) >= date_trunc('month', current_date)) x)::int as returning_month`);

  // Financials for the selected period: bookings by event date, payments by paid date, expenses by spent date.
  const [fin] = await q(`select coalesce(sum(${BV}),0)::float as booked, coalesce(sum(${BV}) filter (where b.status='confirmed' or b.event_date<=current_date),0)::float as recognised,
      coalesce(sum(coalesce(b.estimated_cost, ${SPENT})),0)::float as est_cost, count(*)::int as events
    from bookings b left join quotation_versions v on v.id=b.quotation_version_id
    where ${LIVE} and b.event_date between $1 and $2`, A);
  const [col] = await q(`select coalesce(sum(${PAID}),0)::float as collected from bookings b where ${LIVE} and b.event_date between $1 and $2`, A);
  const [exp] = await q(`select coalesce(sum(amount),0)::float as total from expenses where spent_on between $1 and $2`, A);
  const [pend] = await q(`select coalesce(sum(greatest(${BV} - ${PAID},0)),0)::float as pending from bookings b left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE} and b.event_date between $1 and $2`, A);
  const [today] = await q(`select coalesce(sum(p.amount),0)::float as revenue from payments p where p.status='received' and p.paid_on = current_date`);
  const [todayPrev] = await q(`select coalesce(sum(p.amount),0)::float as revenue from payments p where p.status='received' and p.paid_on = current_date - 1`);
  const expectedRevenue = r2(fin.booked), collected = r2(col.collected), pending = r2(pend.pending), expenses = r2(exp.total);
  const expectedProfit = r2(fin.booked - fin.est_cost), actualProfit = r2(collected - expenses);
  const margin = collected > 0 ? r2((actualProfit / collected) * 100) : 0;

  // Series
  const monthly = await q(`select to_char(m,'YYYY-MM') as month, to_char(m,'Mon') as label,
      (select coalesce(sum(p.amount),0)::float from payments p where p.status='received' and date_trunc('month', p.paid_on)=m) as revenue,
      (select coalesce(sum(e.amount),0)::float from expenses e where date_trunc('month', e.spent_on)=m) as expenses,
      (select count(*)::int from bookings b where b.status<>'cancelled' and date_trunc('month', b.confirmed_at)=m) as bookings,
      (select count(*)::int from users u where u.role='customer' and date_trunc('month', u.created_at)=m) as customers
    from generate_series(date_trunc('month', current_date) - interval '11 months', date_trunc('month', current_date), interval '1 month') m order by 1`);
  const trend = await q(`select to_char(d,'YYYY-MM-DD') as day, coalesce((select sum(p.amount) from payments p where p.status='received' and p.paid_on=d::date),0)::float as revenue
    from generate_series($1::date, least($2::date, current_date), interval '1 day') d order by 1`, A);
  const foodPref = await q(`select r.food_pref as pref, count(*)::int as count, coalesce(sum(r.guest_count),0)::int as guests from catering_requests r where r.event_date between $1 and $2 and r.status<>'cancelled' group by 1`, A);
  const requestStatus = await q(`select status, count(*)::int as count from catering_requests group by 1 order by 2 desc`);

  const upcoming = await q(`select b.id, b.request_id, b.booking_no, b.event_date::text as event_date, b.slot, b.status, r.customer_name, r.function_type, r.guest_count, r.venue_name, r.food_pref, ${BV}::float as total
      from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' and b.event_date >= current_date order by b.event_date, b.slot limit 6`);
  const todays = await q(`select b.id, b.booking_no, b.slot, r.customer_name, r.function_type, r.guest_count, r.venue_name, r.food_pref, ${BV}::float as total, ${PAID}::float as paid
      from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' and b.event_date = current_date order by b.slot`);
  const recent = await q(`select id, request_no, customer_name, function_type, event_date::text as event_date, guest_count, status, food_pref, created_at from catering_requests order by created_at desc limit 6`);
  const cal = await q(`select r.id as request_id, r.event_date::text as date, coalesce(b.status::text, r.status::text) as st, b.status as bstatus, r.status as rstatus
      from catering_requests r left join bookings b on b.request_id=r.id where coalesce(b.event_date, r.event_date) >= date_trunc('month', current_date) and coalesce(b.event_date, r.event_date) < date_trunc('month', current_date) + interval '1 month' and not (r.status='cancelled' and b.id is null)`);
  const calendar = cal.map((x) => ({ date: x.date, status: calStatus(x.bstatus, x.rstatus) }));

  res.json({
    range: { ...R, key: p.data.range }, generatedAt: new Date().toISOString(),
    counts: { totalRequests: cnt.total, newRequests: cnt.new_requests, pendingQuotes: cnt.pending_quotes, approvedQuotes: cnt.approved_quotes, confirmedBookings: bk.confirmed, upcomingEvents: bk.upcoming,
      completedEvents: bk.completed, cancelledBookings: bk.cancelled, totalCustomers: cu.total, returningCustomers: cu.returning, todaysEvents: bk.today,
      today: { requests: cnt.today_total, pendingQuotes: cnt.today_pending, approvedQuotes: cnt.today_approved, confirmed: bk.confirmed_today, newCustomersMonth: cu.new_month, returningMonth: cu.returning_month, morning: bk.today_morning, afternoon: bk.today_afternoon, evening: bk.today_evening } },
    finance: { expectedRevenue, confirmedBookingValue: expectedRevenue, collected, pending, expenses, expectedProfit, actualProfit, profitMargin: margin, events: fin.events,
      collectedPct: expectedRevenue > 0 ? Math.min(100, r2((collected / expectedRevenue) * 100)) : 0, todayRevenue: r2(today.revenue), todayRevenuePrev: r2(todayPrev.revenue) },
    series: { monthly, trend, foodPref, requestStatus }, upcoming, todays, recent, calendar,
    definitions: {
      expectedRevenue: 'Value of confirmed and completed bookings with an event date in the period (unapproved quotations are not counted).',
      collected: 'Payments actually received against those bookings (voided payments excluded), so collected + pending = expected revenue.', pending: 'Booking value minus payments received, on bookings in the period.',
      expectedProfit: 'Booking value minus estimated event cost. Where no estimate is entered on a booking, costs recorded so far are used.', actualProfit: 'Collected revenue minus recorded expenses (dated in the period).' },
  });
});

adminBi.get('/bi/insights', requirePerm('dashboard.view'), async (_req, res) => {
  const [avg] = await q(`select coalesce(avg(r.guest_count),0)::float as guests, coalesce(avg(${BV}),0)::float as value, count(*)::int as n from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE}`);
  const [growth] = await q(`select (select count(*) from bookings where status<>'cancelled' and date_trunc('month', confirmed_at)=date_trunc('month', current_date))::int as cur,
      (select count(*) from bookings where status<>'cancelled' and date_trunc('month', confirmed_at)=date_trunc('month', current_date - interval '1 month'))::int as prev`);
  const [rep] = await q(`select count(*)::int as customers, count(*) filter (where n > 1)::int as repeat from (select user_id, count(*) n from catering_requests where status<>'cancelled' group by 1) x`);
  const packages = await q(`select p.name_ta as name, count(*)::int as count from catering_requests r join packages p on p.id=r.package_id where r.status<>'cancelled' group by 1 order by 2 desc limit 5`).catch(() => []);
  const dishes = await q(`select i.name_ta as name, i.food_type, count(distinct r.id)::int as count from request_items i join catering_requests r on r.id=i.request_id join bookings b on b.request_id=r.id where ${LIVE} group by 1,2 order by 3 desc, 1 limit 8`);
  const foodPref = await q(`select food_pref as pref, count(*)::int as count from catering_requests where status<>'cancelled' group by 1`);
  const events = await q(`select b.id, b.booking_no, r.customer_name, r.function_type, b.event_date::text as event_date, ${BV}::float as revenue, ${SPENT}::float as cost, coalesce(b.estimated_cost,0)::float as est, ${PAID}::float as paid
      from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE}`);
  const withCost = events.filter((e) => e.cost > 0).map((e) => ({ ...e, profit: r2(e.revenue - e.cost), margin: e.revenue > 0 ? r2(((e.revenue - e.cost) / e.revenue) * 100) : 0 }));
  const best = [...withCost].sort((a, b) => b.profit - a.profit)[0] ?? null, worst = [...withCost].sort((a, b) => a.profit - b.profit)[0] ?? null;
  const outstanding = r2(events.reduce((a, e) => a + Math.max(0, e.revenue - e.paid), 0));

  const alerts: { kind: string; level: 'info' | 'warn' | 'danger'; text: string; link?: string }[] = [];
  for (const d of await q(`select b.event_date::text as d, count(*)::int as n, sum(r.guest_count)::int as guests from bookings b join catering_requests r on r.id=b.request_id where b.status='confirmed' and b.event_date >= current_date group by 1 having count(*) > 1 order by 1 limit 5`))
    alerts.push({ kind: 'multi', level: 'info', text: `${d.n} events on ${d.d} (${d.guests} guests in total)`, link: `/calendar?date=${d.d}` });
  for (const o of await q(`select b.id, b.booking_no, b.event_date::text as d, (${BV}-${PAID})::float as bal from bookings b left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE} and b.event_date < current_date and ${BV}-${PAID} > 0 limit 5`))
    alerts.push({ kind: 'overdue', level: 'danger', text: `${o.booking_no}: payment overdue — balance ₹${r2(o.bal).toLocaleString('en-IN')} after the event on ${o.d}`, link: `/bookings/${o.id}/workspace` });
  for (const a of await q(`select b.id, b.booking_no, b.event_date::text as d, b.slot, r.customer_name, (${BV}-${PAID})::float as bal from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' and b.event_date between current_date and current_date + 3 order by b.event_date limit 5`))
    alerts.push({ kind: 'approaching', level: 'warn', text: `${a.booking_no} ${a.customer_name} on ${a.d} (${a.slot})${a.bal > 0 ? ` — balance ₹${r2(a.bal).toLocaleString('en-IN')} not yet paid` : ''}`, link: `/bookings/${a.id}/workspace` });
  for (const e of events) { if (e.cost > 0 && e.revenue > 0) { const m = ((e.revenue - e.cost) / e.revenue) * 100; if (m < 0) alerts.push({ kind: 'loss', level: 'danger', text: `${e.booking_no} is running at a loss (costs ₹${r2(e.cost).toLocaleString('en-IN')} vs value ₹${r2(e.revenue).toLocaleString('en-IN')})`, link: `/bookings/${e.id}/workspace` });
      else if (m < 20) alerts.push({ kind: 'lowmargin', level: 'warn', text: `${e.booking_no}: low profit margin (${r2(m)}%)`, link: `/bookings/${e.id}/workspace` });
      if (e.cost / e.revenue > 0.7) alerts.push({ kind: 'highexp', level: 'warn', text: `${e.booking_no}: high expense — ${r2((e.cost / e.revenue) * 100)}% of the booking value`, link: `/bookings/${e.id}/workspace` }); } }
  res.json({ averageGuests: Math.round(avg.guests), averageBookingValue: r2(avg.value), bookings: avg.n, monthlyGrowth: { current: growth.cur, previous: growth.prev, pct: growth.prev > 0 ? r2(((growth.cur - growth.prev) / growth.prev) * 100) : null },
    repeatCustomerPct: rep.customers > 0 ? r2((rep.repeat / rep.customers) * 100) : 0, popularPackages: packages, popularDishes: dishes, foodPref, mostProfitable: best, leastProfitable: worst && worst !== best ? worst : null, outstanding, alerts,
    note: 'Profit figures use events that have recorded expenses; events with no expenses yet are not ranked.' });
});

/** Everything about one calendar date: totals, every event (any number per date), full menu, quotation, payments. */
adminBi.get('/bi/day', requirePerm('calendar.view'), async (req, res) => {
  const p = date.safeParse(req.query.date); if (!p.success) return res.status(400).json({ error: 'date (YYYY-MM-DD) required' });
  const rows = await q(`select r.id as request_id, r.request_no, r.customer_name, r.customer_phone, r.function_type, r.guest_count, r.venue_name, r.event_time, r.food_pref, r.special_instructions, r.status as rstatus,
      b.id as booking_id, b.booking_no, b.slot, b.status as bstatus, qv.grand_total::float as total, qv.advance_amount::float as advance, qv.status as qstatus, qv.version as qversion,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as paid
    from catering_requests r left join bookings b on b.request_id=r.id left join quotations qn on qn.request_id=r.id
    left join quotation_versions qv on qv.id = coalesce(b.quotation_version_id, (select id from quotation_versions where quotation_id=qn.id order by version desc limit 1))
    where coalesce(b.event_date, r.event_date) = $1 and not (r.status='cancelled' and b.id is null) order by b.slot nulls last, r.event_time`, [p.data]);
  const ids = rows.map((r) => r.request_id);
  const menu = ids.length ? await q(`select request_id, name_ta, quantity, food_type, is_extra from request_items where request_id = any($1::int[]) order by id`, [ids]) : [];
  const events = rows.map((x) => ({ requestId: x.request_id, requestNo: x.request_no, bookingId: x.booking_id, bookingNo: x.booking_no, customerName: x.customer_name, customerPhone: x.customer_phone, functionType: x.function_type, venue: x.venue_name,
    time: x.slot ?? (/^afternoon/i.test(x.event_time) ? 'afternoon' : /^evening|night/i.test(x.event_time) ? 'evening' : 'morning'), eventTime: x.event_time, slotFixed: !!x.slot, guests: x.guest_count, foodPref: x.food_pref, specialInstructions: x.special_instructions,
    status: calStatus(x.bstatus, x.rstatus), quotation: x.total != null ? { total: x.total, status: x.qstatus, version: x.qversion } : null, payment: x.booking_id ? { received: x.paid, balance: r2(Math.max(0, (x.total ?? 0) - x.paid)) } : null,
    menu: menu.filter((m) => m.request_id === x.request_id).map((m) => ({ nameTa: m.name_ta, quantity: m.quantity, foodType: m.food_type, extra: m.is_extra })) }));
  const live = events.filter((e) => e.bookingId && e.status !== 'cancelled');
  res.json({ date: p.data, totals: { events: events.filter((e) => e.status !== 'cancelled').length, bookings: live.length, guests: events.filter((e) => e.status !== 'cancelled').reduce((a, e) => a + e.guests, 0),
    expectedRevenue: r2(live.reduce((a, e) => a + (e.quotation?.total ?? 0), 0)), collected: r2(live.reduce((a, e) => a + (e.payment?.received ?? 0), 0)), pending: r2(live.reduce((a, e) => a + (e.payment?.balance ?? 0), 0)) }, events });
});

/** Profit & Loss for any period (defaults to the current Indian financial year), with event-wise profitability. */
adminBi.get('/bi/pnl', requirePerm('reports.view'), async (req, res) => {
  const fy = fyOf(new Date()); const p = z.object({ from: date.default(fy.from), to: date.default(fy.to) }).safeParse(req.query); if (!p.success) return res.status(400).json({ error: 'Invalid dates' });
  const A = [p.data.from, p.data.to];
  const events = await q(`select b.id, b.booking_no, b.event_date::text as event_date, r.customer_name, r.function_type, b.status, ${BV}::float as revenue, ${PAID}::float as collected, ${SPENT}::float as actual_cost, b.estimated_cost::float as estimated_cost
      from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id
      where ${LIVE} and (b.status='completed' or b.event_date <= current_date) and b.event_date between $1 and $2 order by b.event_date`, A);
  const rows = events.map((e) => { const profit = r2(e.revenue - e.actual_cost); return { ...e, revenue: r2(e.revenue), profit, margin: e.revenue > 0 ? r2((profit / e.revenue) * 100) : 0, costKnown: e.actual_cost > 0 }; });
  const [op] = await q(`select coalesce(sum(amount),0)::float as total from expenses where booking_id is null and spent_on between $1 and $2`, A);
  const [direct] = await q(`select coalesce(sum(e.amount),0)::float as total from expenses e where e.booking_id is not null and e.booking_id = any($3::int[]) and e.spent_on between $1 and $2`, [...A, events.map((e) => e.id)]);
  const revenue = r2(rows.reduce((a, e) => a + e.revenue, 0)), gross = r2(revenue - direct.total), net = r2(gross - op.total);
  const byCat = await q(`select category::text as category, coalesce(sum(amount),0)::float as amount, count(*)::int as n from expenses where spent_on between $1 and $2 group by 1 order by 2 desc`, A);
  const months = await q(`select to_char(m,'YYYY-MM') as month,
      (select coalesce(sum(v.grand_total),0)::float from bookings b left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE} and (b.status='completed' or b.event_date<=current_date) and date_trunc('month', b.event_date)=m) as revenue,
      (select coalesce(sum(e.amount),0)::float from expenses e where date_trunc('month', e.spent_on)=m) as expenses,
      (select coalesce(sum(p.amount),0)::float from payments p where p.status='received' and date_trunc('month', p.paid_on)=m) as collected,
      (select count(*)::int from bookings b where ${LIVE} and date_trunc('month', b.event_date)=m) as bookings
    from generate_series(date_trunc('month',$1::date), date_trunc('month',$2::date), interval '1 month') m order by 1`, A);
  const monthly = months.map((m) => ({ ...m, profit: r2(m.revenue - m.expenses) }));
  const [fyt] = await q(`select count(*)::int as bookings, coalesce(sum(${BV}),0)::float as confirmed, coalesce(sum(${PAID}),0)::float as collected from bookings b left join quotation_versions v on v.id=b.quotation_version_id where ${LIVE} and b.event_date between $1 and $2`, A);
  const [estTot] = await q(`select coalesce(sum(estimated_cost),0)::float as est from bookings b where ${LIVE} and b.event_date between $1 and $2`, A);
  res.json({ from: p.data.from, to: p.data.to, label: fyOf(new Date(p.data.from)).from === p.data.from && fyOf(new Date(p.data.from)).to === p.data.to ? fyOf(new Date(p.data.from)).label : `${p.data.from} to ${p.data.to}`,
    summary: { revenue, directCosts: r2(direct.total), grossProfit: gross, operatingExpenses: r2(op.total), netProfit: net, margin: revenue > 0 ? r2((net / revenue) * 100) : 0 },
    yearView: { totalBookings: fyt.bookings, confirmedRevenue: r2(fyt.confirmed), collected: r2(fyt.collected), outstanding: r2(Math.max(0, fyt.confirmed - fyt.collected)), expenses: r2(byCat.reduce((a, c) => a + c.amount, 0)), netProfit: net, estimatedCostEntered: r2(estTot.est) },
    events: rows, byCategory: byCat, monthly,
    notes: ['Revenue is recognised for events that are completed or whose date has been reached.', 'Direct costs are expenses linked to those events; operating expenses are general expenses not linked to a booking.', 'Gross profit = revenue − direct costs. Net profit = gross profit − operating expenses.', 'Event profit uses actual recorded expenses; the planned (estimated) cost is shown separately and never mixed in.'] });
});

/** Profitability of a single event: revenue, planned cost vs actual recorded expenses, profit and margin. */
adminBi.get('/bi/event/:id', requirePerm('reports.view'), async (req, res) => {
  const id = Number(req.params.id); if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const b = await one(`select b.id, b.booking_no, b.status, b.estimated_cost::float as estimated, ${BV}::float as revenue, ${PAID}::float as collected from bookings b left join quotation_versions v on v.id=b.quotation_version_id where b.id=$1`, [id]);
  if (!b) return res.status(404).json({ error: 'Booking not found' });
  const expenses = await q(`select id, category::text as category, amount::float as amount, spent_on::text as spent_on, payment_method, vendor, note from expenses where booking_id=$1 order by spent_on, id`, [id]);
  const actual = r2(expenses.reduce((a, e) => a + e.amount, 0)), profit = r2(b.revenue - actual);
  res.json({ bookingNo: b.booking_no, status: b.status, revenue: r2(b.revenue), collected: r2(b.collected), balance: r2(Math.max(0, b.revenue - b.collected)), estimatedCost: b.estimated, actualCost: actual,
    expectedProfit: b.estimated != null ? r2(b.revenue - b.estimated) : null, actualProfit: profit, margin: b.revenue > 0 ? r2((profit / b.revenue) * 100) : 0, costVariance: b.estimated != null ? r2(actual - b.estimated) : null, expenses });
});

/* Welcome summary shown after sign-in: what is new since the person's last visit and what still needs action. */
adminBi.get('/bi/welcome', async (req, res) => {
  const sinceQ = typeof req.query.since === 'string' ? new Date(req.query.since) : null;
  const since = sinceQ && !isNaN(+sinceQ) ? sinceQ : new Date(Date.now() - 7 * 864e5);
  const today = iso(new Date());
  const cnt = async (s: string, p: unknown[] = []) => Number((await one(s, p))?.n ?? 0);
  const [newRequests, pending, awaitingCustomer, approved, newBookings, todayEvents, changes] = await Promise.all([
    cnt(`select count(*) n from catering_requests where created_at > ($1::timestamptz at time zone 'UTC')`, [since.toISOString()]),
    cnt(`select count(*) n from catering_requests where status in ('submitted','under_review','changes_requested')`),
    cnt(`select count(*) n from catering_requests where status='quote_sent'`),
    cnt(`select count(*) n from catering_requests where status='quote_approved'`),
    cnt(`select count(*) n from bookings where confirmed_at > ($1::timestamptz at time zone 'UTC') and status<>'cancelled'`, [since.toISOString()]),
    cnt(`select count(*) n from bookings where event_date=$1 and status='confirmed'`, [today]),
    cnt(`select count(*) n from catering_requests where status='changes_requested'`),
  ]);
  const latest = await q(`select id, request_no, customer_name, function_type, event_date, guest_count, status, created_at from catering_requests
    where status in ('submitted','under_review','changes_requested','quote_approved') order by created_at desc limit 5`);
  res.json({ since, newRequests, pending, awaitingCustomer, approved, newBookings, todayEvents, changes, latest });
});
