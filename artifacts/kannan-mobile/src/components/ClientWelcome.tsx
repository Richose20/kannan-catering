import { useEffect, useState } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { ZoomIn, FadeIn } from 'react-native-reanimated';
import { FlowerFall } from './FlowerFall';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { C, F } from '../theme';

let shownFor: number | null = null;   // once per sign-in on this device session

type Row = { id: number; status: string; functionType: string; eventDate: string };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const today = () => new Date().toISOString().slice(0, 10);

/** Greets the customer after sign-in with what matters right now: quotations, confirmed functions, next step. */
export function ClientWelcome() {
  const r = useRouter(); const user = useAuth((s) => s.user);
  const q = useQuery({ queryKey: ['requests'], queryFn: () => api<Row[]>('/requests'), enabled: !!user });
  const [open, setOpen] = useState(false);
  useEffect(() => { if (user && q.data && shownFor !== user.id) { shownFor = user.id; setOpen(true); } }, [user?.id, q.data]);
  if (!user || !open || !q.data) return null;

  const rows = q.data; const first = user.name.split(' ')[0];
  const waiting = rows.filter((x) => x.status === 'quote_sent');
  const changes = rows.filter((x) => x.status === 'changes_requested').length;
  const approved = rows.filter((x) => x.status === 'quote_approved').length;
  const review = rows.filter((x) => x.status === 'submitted' || x.status === 'under_review').length;
  const upcoming = rows.filter((x) => x.status === 'confirmed' && x.eventDate >= today()).sort((a, b) => a.eventDate.localeCompare(b.eventDate))[0];
  const lines: { icon: string; text: string; strong?: boolean }[] = [];
  if (waiting.length) lines.push({ icon: '📄', strong: true, text: `${plural(waiting.length, 'quotation')} ready for your approval. Please review and approve or ask for changes.` });
  if (upcoming) lines.push({ icon: '🎉', text: `Your ${upcoming.functionType} on ${upcoming.eventDate} is confirmed. We are preparing everything.` });
  if (approved) lines.push({ icon: '✅', text: `You approved ${plural(approved, 'quotation')}. Our team will confirm the booking shortly.` });
  if (changes) lines.push({ icon: '✏️', text: `We are revising ${plural(changes, 'quotation')} based on your requested changes.` });
  if (review) lines.push({ icon: '⏳', text: `${plural(review, 'request')} under review. Your quotation will arrive here soon.` });
  if (!lines.length) lines.push({ icon: '🍛', text: 'Planning a wedding, reception or any function? Choose your menu and request a quotation in a few taps.' });

  const cta = waiting.length ? { label: waiting.length === 1 ? 'Review quotation' : 'Open my requests', go: () => (waiting.length === 1 ? r.push(`/request/${waiting[0].id}`) : r.push('/(tabs)/requests')) }
    : rows.length ? { label: 'View my requests', go: () => r.push('/(tabs)/requests') } : { label: 'Plan my function', go: () => r.push('/request/new') };
  const close = (go?: () => void) => { setOpen(false); go?.(); };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => close()}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,25,20,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <Animated.View entering={ZoomIn.springify().damping(16)} style={{ width: '100%', maxWidth: 420, backgroundColor: '#FFFDF5', borderRadius: 26, padding: 22, borderWidth: 1, borderColor: '#E8D9A8' }}>
          <Text style={{ fontFamily: F.bodyBold, fontSize: 11, letterSpacing: 2, color: C.gold }}>KANNAN A TO Z CATERING</Text>
          <Text style={{ fontFamily: F.display, fontSize: 28, color: C.deepGreen, marginTop: 4 }}>{rows.length ? `Welcome back, ${first}!` : `Welcome, ${first}!`}</Text>
          <View style={{ marginTop: 12, gap: 10 }}>
            {lines.map((l, i) => <Animated.View key={i} entering={FadeIn.delay(180 + i * 120)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Text style={{ fontSize: 18 }}>{l.icon}</Text>
              <Text style={{ flex: 1, fontFamily: l.strong ? F.bodyBold : F.body, fontSize: 14, lineHeight: 20, color: C.ink }}>{l.text}</Text></Animated.View>)}
          </View>
          <Pressable accessibilityRole="button" onPress={() => close(cta.go)} style={{ marginTop: 18, backgroundColor: C.deepGreen, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}><Text style={{ fontFamily: F.bodyBold, color: '#FFE9A8', fontSize: 15 }}>{cta.label}</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => close()} style={{ marginTop: 6, paddingVertical: 10, alignItems: 'center' }}><Text style={{ fontFamily: F.bodyMed, color: C.inkSoft, fontSize: 13 }}>Not now</Text></Pressable>
        </Animated.View>
        <FlowerFall count={12} once />
      </View>
    </Modal>
  );
}
