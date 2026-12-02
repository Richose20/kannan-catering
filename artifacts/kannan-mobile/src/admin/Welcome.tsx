// Native port of pages/Welcome.tsx: shown once per app session per user, summarising what is new since the last visit.
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useAuth } from '../store/auth';
import { storage } from '../lib/api';
import { FONT, T, fmtDate, get, label, shadow } from './kit';
import { Icon } from './icons';
import { Btn, Muted } from './ui';
import { useCan, useGo } from './Shell';

let seenFor: number | null = null;
const LAST = 'kannan.lastVisit.';
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const TONES: Record<string, [string, string]> = { hot: ['rgba(214,69,69,0.10)', '#B23A3A'], warn: ['rgba(227,163,59,0.15)', '#B7791F'], good: ['rgba(46,139,87,0.13)', '#1F6B3C'], '': ['rgba(91,131,176,0.12)', '#4A74A8'] };

export function Welcome() {
  const me = useAuth((s) => s.user); const can = useCan(); const go = useGo();
  const [d, setD] = useState<any>(null); const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!me || seenFor === me.id) return; seenFor = me.id;
    storage.get(LAST + me.id).then((since) => get('/admin/bi/welcome' + (since ? `?since=${encodeURIComponent(since)}` : ''))).then((r) => { setD(r); setOpen(true); }).catch(() => {});
  }, [me?.id]);
  if (!open || !d || !me) return null;
  const close = (to?: string) => { void storage.set(LAST + me.id, new Date().toISOString()); setOpen(false); if (to) go(to); };
  const first = me.name === 'Super Admin' ? 'Admin' : (me.name || '').split(' ')[0] || 'there';
  const nothing = !d.newRequests && !d.pending && !d.awaitingCustomer && !d.approved && !d.newBookings && !d.todayEvents;
  const row = (n: number, text: string, to: string, tone: string, icon: string, perm = 'requests.view') => n > 0 ? <Pressable key={text} accessibilityRole="button" onPress={() => close(can(perm) ? to : undefined)}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: TONES[tone][0] }}>
    <Icon n={icon} size={18} color={TONES[tone][1]} /><Text style={{ flex: 1, fontFamily: FONT.body, fontSize: 13.5, color: T.ink }}><Text style={{ fontFamily: FONT.bold }}>{n}</Text> {text}</Text><Icon n="chevron" size={16} color={T.soft} /></Pressable> : null;
  return <Modal transparent animationType="fade" visible onRequestClose={() => close()}>
    <Pressable style={{ flex: 1, backgroundColor: 'rgba(8,46,25,0.4)', justifyContent: 'center', padding: 18 }} onPress={() => close()}>
      <Pressable onPress={() => {}} style={[{ backgroundColor: T.ivory, borderRadius: 24, padding: 18, gap: 10 }, shadow]}>
        <Muted>{label(me.role)}</Muted><Text style={{ fontFamily: FONT.display, fontSize: 24, color: T.g1 }}>{hello()}, {first}!</Text>
        <Text style={{ fontFamily: FONT.body, fontSize: 13.5, color: T.ink }}>{nothing ? 'You are all caught up — no new bookings or pending requests right now.' : `You have ${d.newRequests} new request${d.newRequests === 1 ? '' : 's'} and ${d.pending} pending request${d.pending === 1 ? '' : 's'}.`}</Text>
        <View style={{ gap: 6 }}>
          {row(d.newRequests, `new request${d.newRequests === 1 ? '' : 's'} since your last visit`, '/requests?status=submitted', 'hot', 'bell')}
          {row(d.pending, `pending request${d.pending === 1 ? '' : 's'} waiting for you${d.changes ? ` (${d.changes} with customer changes)` : ''}`, '/requests?status=pending', 'warn', 'clock')}
          {row(d.approved, `quotation${d.approved === 1 ? '' : 's'} approved by customers — confirm the booking`, '/requests?status=quote_approved', 'good', 'check')}
          {row(d.awaitingCustomer, `quotation${d.awaitingCustomer === 1 ? '' : 's'} awaiting customer reply`, '/requests?status=quote_sent', '', 'bolt')}
          {row(d.newBookings, `new booking${d.newBookings === 1 ? '' : 's'} confirmed since your last visit`, '/bookings', 'good', 'star', 'calendar.view')}
          {row(d.todayEvents, `event${d.todayEvents === 1 ? '' : 's'} today`, '/calendar', 'hot', 'calendar', 'calendar.view')}
        </View>
        {d.latest?.length > 0 && <View style={{ gap: 4 }}><Muted>Latest requests</Muted>{d.latest.map((r: any) => <Pressable key={r.id} accessibilityRole="button" onPress={() => close(can('requests.view') ? `/requests/${r.id}` : undefined)} style={{ paddingVertical: 6 }}>
          <Text style={{ fontFamily: FONT.body, fontSize: 13, color: T.ink }}><Text style={{ fontFamily: FONT.bold }}>{r.customer_name}</Text> · {label(r.function_type)}</Text><Muted>{fmtDate(r.event_date)} · {r.guest_count} guests</Muted></Pressable>)}</View>}
        <Btn kind="primary" title="Go to dashboard" onPress={() => close()} />
      </Pressable></Pressable></Modal>;
}
