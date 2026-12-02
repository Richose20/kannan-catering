import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { label, get } from './api';
import { Icon } from './icons';
import Login from './pages/Login'; import Dashboard from './pages/Dashboard'; import Requests from './pages/Requests'; import RequestDetail from './pages/RequestDetail';
import MenuMgmt from './pages/MenuMgmt'; import CalendarPage from './pages/CalendarPage'; import TamilCal from './pages/TamilCal'; import Bookings from './pages/Bookings';
import Payments from './pages/Payments'; import Expenses from './pages/Expenses'; import Workspace from './pages/Workspace'; import Reports from './pages/Reports';
import { DialogHost } from './dialog';
import Welcome from './pages/Welcome';
import Customers from './pages/Customers'; import Settings from './pages/Settings'; import Staff from './pages/Staff';

const NAV: [string, string, string][] = [['/', 'Dashboard', 'dashboard.view'], ['/requests', 'Requests', 'requests.view'], ['/calendar', 'Calendar', 'calendar.view'], ['/tamil-calendar', 'Tamil Calendar', 'calendar.view'],
  ['/bookings', 'Bookings', 'calendar.view'], ['/payments', 'Payments', 'payments.view'], ['/expenses', 'Expenses', 'expenses.manage'], ['/reports', 'Reports', 'reports.view'], ['/menu', 'Menu', 'menu.manage'], ['/customers', 'Customers', 'crm.view'], ['/settings', 'Settings', 'calendar.view'], ['/staff', 'Staff', 'staff.manage']];

const META: Record<string, [string, string]> = { '/': ['dashboard', '#0A84FF'], '/requests': ['requests', '#FF9F0A'], '/calendar': ['calendar', '#FF453A'], '/tamil-calendar': ['tamil', '#FF375F'], '/bookings': ['bookings', '#5E5CE6'],
  '/payments': ['payments', '#30D158'], '/expenses': ['expenses', '#FFB800'], '/reports': ['reports', '#BF5AF2'], '/menu': ['menu', '#00C7BE'], '/customers': ['customers', '#32ADE6'], '/settings': ['settings', '#8E8E93'], '/staff': ['staff', '#A2845E'] };
const TAB = ['/', '/requests', '/calendar', '/bookings'];
export default function App() {
  const { me, loading, signOut, can } = useAuth(); const [sheet, setSheet] = useState(false); const loc = useLocation();
  useEffect(() => { setSheet(false); window.scrollTo?.(0, 0); }, [loc.pathname]);
  const bell = useQuery({ queryKey: ['bell'], queryFn: () => get('/admin/dashboard'), enabled: !!me, refetchInterval: 20000 }); const newReq: number = bell.data?.kpis?.newRequests ?? 0;
  if (loading) return <div className="center muted">Loading…</div>;
  if (!me) return loc.pathname === '/login' ? <Login /> : <Navigate to="/login" replace />;
  if (loc.pathname === '/login') return <Navigate to="/" replace />;
  const nav = NAV.filter(([, , p]) => can(p));
  const tabs = nav.filter(([to]) => TAB.includes(to)); const hue = (to: string) => META[to]?.[1] ?? '#0A84FF';
  const initials = (me.name || label(me.role)).split(' ').map((x: string) => x[0]).slice(0, 2).join('').toUpperCase();
  return <div className="shell"><Welcome /><DialogHost />
    <aside className="side">
      <div className="brand"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="Kannan A to Z Catering" /></div>
      <nav>{nav.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} style={{ ['--h' as never]: hue(to) }} className={({ isActive }) => isActive ? 'on' : ''}><i><Icon n={META[to]?.[0] ?? 'dashboard'} size={18} /></i>{l}</NavLink>)}</nav>
      <div className="who"><div className="avatar">{initials}</div><div className="grow"><b>{me.name || 'Staff'}</b><div className="muted small">{label(me.role)}</div></div><button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><Icon n="logout" size={18} /></button></div>
    </aside>
    <div className="main">
      <header className="topbar"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" /><div className="tt"><b>Kannan A to Z Catering</b><span>Admin Portal</span></div>
        <NavLink to="/requests?status=submitted" className="bell" aria-label={`Notifications: ${newReq} new request${newReq === 1 ? '' : 's'}`}><Icon n="bell" size={24} />{newReq > 0 && <em>{newReq}</em>}</NavLink>
        <div className="avatar sm" onClick={() => setSheet(true)} role="button" aria-label="Menu">{initials}</div></header>
      <main><div className="page" key={loc.pathname}>
        <Routes location={loc}>
          <Route path="/" element={can('dashboard.view') ? <Dashboard /> : <Navigate to={nav[0]?.[0] ?? '/login'} replace />} />
          <Route path="/requests" element={<Requests />} /><Route path="/requests/:id" element={<RequestDetail />} />
          <Route path="/calendar" element={<CalendarPage />} /><Route path="/tamil-calendar" element={<TamilCal />} />
          <Route path="/bookings" element={<Bookings />} /><Route path="/bookings/:id/workspace" element={<Workspace />} /><Route path="/payments" element={<Payments />} /><Route path="/expenses" element={<Expenses />} /><Route path="/reports" element={<Reports />} /><Route path="/menu" element={<MenuMgmt />} />
          <Route path="/customers" element={<Customers />} /><Route path="/settings" element={<Settings />} />
          <Route path="/staff" element={<Staff />} /><Route path="*" element={<div className="empty">Page not found</div>} />
        </Routes></div>
      </main>
    </div>
    <nav className="tabbar" aria-label="Main">
      {tabs.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} style={{ ['--h' as never]: hue(to) }} className={({ isActive }) => isActive ? 'on' : ''}><Icon n={META[to]?.[0] ?? 'dashboard'} size={24} /><span>{l === 'Dashboard' ? 'Home' : l}</span></NavLink>)}
      <button className={sheet ? 'on' : ''} onClick={() => setSheet(true)} style={{ ['--h' as never]: '#8E8E93' }}><Icon n="more" size={24} /><span>More</span></button>
    </nav>
    {sheet && <div className="sheet-bg" onClick={() => setSheet(false)}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <div className="grab" /><div className="between"><h3>Everything</h3><button className="icon-btn" onClick={() => setSheet(false)} aria-label="Close">✕</button></div>
      <div className="appgrid">{nav.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} style={{ ['--h' as never]: hue(to) }}><i><Icon n={META[to]?.[0] ?? 'dashboard'} size={26} /></i><span>{l}</span></NavLink>)}</div>
      <button className="btn danger wide" onClick={signOut}>Sign out</button>
    </div></div>}
  </div>;
}
