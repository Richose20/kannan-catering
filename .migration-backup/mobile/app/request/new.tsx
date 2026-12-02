import { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Redirect, useRouter, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInRight, FadeOutLeft, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Screen, Field, GoldButton, Chip, Tamil, Card, VegMark } from '../../src/components/ui';
import { DatePick } from '../../src/components/DatePick';
import { useMenu, estimate } from '../../src/store/menu';
import { useAuth, type User } from '../../src/store/auth';
import { api } from '../../src/lib/api';
import { C, F, inr } from '../../src/theme';

const FUNCS = [['wedding', 'Wedding'], ['reception', 'Reception'], ['engagement', 'Engagement'], ['seemantham', 'Seemantham'], ['birthday', 'Birthday'], ['corporate', 'Corporate'], ['other', 'Other']] as const;
const SLOTS = ['Morning', 'Afternoon', 'Evening'] as const;
const STEPS = ['You', 'Event', 'Food', 'Review'];

export default function NewRequest() {
  const user = useAuth((s) => s.user);
  if (!user) return <Redirect href="/(auth)/login" />;
  if (user.role !== 'customer') return <Redirect href="/(staff)" />;
  return <NewRequestForm user={user} />;
}

function NewRequestForm({ user }: { user: User }) {
  const { func: funcParam } = useLocalSearchParams<{ func?: string }>(); const r = useRouter(); const qc = useQueryClient();
  const { pkg, dishes, guests: g0, clear } = useMenu(); const list = Object.values(dishes);
  const [step, setStep] = useState(0); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [f, setF] = useState({ name: user.name, phone: user.phone, email: user.email ?? '', address: '', func: (FUNCS.some(([k]) => k === funcParam) ? funcParam : 'wedding') as string, date: '', slot: 'Morning' as string, time: '', venue: '', venueAddr: '', guests: String(g0), pref: (pkg?.foodType === 'non_veg' ? 'non_veg' : 'veg') as 'veg' | 'non_veg' | 'both', special: '', notes: '' });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const guests = Number(f.guests) || 0;
  const errors: Record<string, string> = {};
  if (f.name.trim().length < 2) errors.name = 'Enter your name';
  if (!/^[6-9]\d{9}$/.test(f.phone)) errors.phone = 'Enter a valid 10-digit mobile';
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) errors.email = 'Enter a valid email';
  if (!f.date) errors.date = 'Select the event date';
  if (f.venue.trim().length < 2) errors.venue = 'Enter the venue name';
  if (f.venueAddr.trim().length < 5) errors.venueAddr = 'Enter the venue address';
  if (guests < 10) errors.guests = 'Minimum 10 guests';
  const stepFields = [['name', 'phone', 'email'], ['date', 'venue', 'venueAddr', 'guests'], [], []];
  const [show, setShow] = useState(false);
  const bad = stepFields[step].filter((k) => errors[k]);
  const next = () => { if (bad.length) { setShow(true); return; } setShow(false); setStep(step + 1); };
  const e = estimate(pkg, list, guests);
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const res = await api('/requests', { method: 'POST', json: {
        customerName: f.name.trim(), customerPhone: f.phone, customerEmail: f.email || undefined, customerAddress: f.address || undefined, functionType: f.func,
        eventDate: f.date, eventTime: f.time ? `${f.slot} – ${f.time}` : f.slot, venueName: f.venue.trim(), venueAddress: f.venueAddr.trim(), guestCount: guests, foodPref: f.pref,
        packageId: pkg?.id ?? null, items: list.map((d) => ({ dishId: d.dishId, quantity: d.quantity, isExtra: d.isExtra })), specialInstructions: f.special || undefined, notes: f.notes || undefined } });
      clear(); qc.invalidateQueries({ queryKey: ['requests'] }); qc.invalidateQueries({ queryKey: ['notifs'] });
      r.replace({ pathname: '/request/[id]', params: { id: String(res.id), done: '1' } });
    } catch (x: any) { setErr(x.details ? Object.values(x.details).flat().join(' · ') : x.message); }
    setBusy(false);
  };
  const w = useSharedValue(0); w.value = withTiming((step + 1) / STEPS.length, { duration: 350 });
  const bar = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  const E = (k: string) => (show ? errors[k] : undefined);
  return (
    <Screen title="Catering request" back={() => (step ? setStep(step - 1) : r.back())} tint={C.maroon} padBottom={40}>
      <View style={{ maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>{STEPS.map((s, i) => <Text key={s} style={{ fontFamily: i === step ? F.bodyBold : F.body, fontSize: 12, color: i <= step ? C.maroon : C.inkSoft }}>{i + 1}. {s}</Text>)}</View>
        <View style={{ height: 6, backgroundColor: C.sandal, borderRadius: 3, marginBottom: 16 }}><Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: C.metallicGold }, bar]} /></View>
        <Animated.View key={step} entering={FadeInRight.springify().damping(18)} exiting={FadeOutLeft}>
          {step === 0 && <Card><Field label="Name" value={f.name} onChangeText={set('name')} error={E('name')} /><Field label="Mobile" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={10} error={E('phone')} /><Field label="Email (optional)" value={f.email} onChangeText={set('email')} autoCapitalize="none" error={E('email')} /><Field label="Your address (optional)" value={f.address} onChangeText={set('address')} multiline /></Card>}
          {step === 1 && <Card>
            <Text style={lbl}>Function</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>{FUNCS.map(([k, l]) => <Chip key={k} label={l} active={f.func === k} onPress={() => set('func')(k)} color={C.maroon} />)}</ScrollView>
            <Text style={lbl}>Event date</Text><DatePick value={f.date} onChange={set('date')} />{E('date') ? <Text style={errT}>{E('date')}</Text> : null}
            <Text style={lbl}>Time of day</Text><View style={{ flexDirection: 'row', marginBottom: 10 }}>{SLOTS.map((s) => <Chip key={s} label={s} active={f.slot === s} onPress={() => set('slot')(s)} color={C.maroon} />)}</View>
            <Field label="Exact time (optional)" value={f.time} onChangeText={set('time')} placeholder="e.g. 7:30 AM" />
            <Field label="Venue name" value={f.venue} onChangeText={set('venue')} error={E('venue')} /><Field label="Venue address" value={f.venueAddr} onChangeText={set('venueAddr')} multiline error={E('venueAddr')} />
            <Field label="Number of guests" value={f.guests} onChangeText={(v) => set('guests')(v.replace(/\D/g, ''))} keyboardType="number-pad" error={E('guests')} /></Card>}
          {step === 2 && <Card>
            <Text style={lbl}>Food preference</Text><View style={{ flexDirection: 'row', marginBottom: 14 }}>{([['veg', 'Veg'], ['non_veg', 'Non-Veg'], ['both', 'Both']] as const).map(([k, l]) => <Chip key={k} label={l} active={f.pref === k} onPress={() => set('pref')(k)} color={k === 'non_veg' ? C.maroon : C.deepGreen} />)}</View>
            <Text style={lbl}>Selected menu</Text>
            {pkg ? <Tamil size={16} bold>{pkg.nameTa}</Tamil> : null}{list.map((d) => <View key={d.dishId} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><VegMark type={d.foodType} size={12} /><Tamil size={14}>{d.nameTa} × {d.quantity}</Tamil></View>)}
            {!pkg && !list.length && <Text style={{ fontFamily: F.body, color: C.danger, fontSize: 12 }}>No menu selected. Go back to Menu and choose a package or dishes.</Text>}
            <View style={{ height: 14 }} /><Field label="Special instructions" value={f.special} onChangeText={set('special')} multiline /><Field label="Notes" value={f.notes} onChangeText={set('notes')} multiline /></Card>}
          {step === 3 && <Card>
            {[['Name', f.name], ['Mobile', f.phone], ['Function', f.func], ['Date', f.date], ['Time', f.time ? `${f.slot} – ${f.time}` : f.slot], ['Venue', `${f.venue}, ${f.venueAddr}`], ['Guests', String(guests)], ['Food', f.pref]].map(([k, v]) => <View key={k} style={{ flexDirection: 'row', paddingVertical: 4 }}><Text style={{ width: 80, fontFamily: F.body, color: C.inkSoft, fontSize: 12 }}>{k}</Text><Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 13, textTransform: 'capitalize' }}>{v}</Text></View>)}
            <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 10, paddingTop: 10 }}><Text style={{ fontFamily: F.display, fontSize: 26, color: C.deepGreen }}>{e.total ? `${inr(e.total)}${e.unpriced ? ' +' : ''}` : 'Quoted after review'}</Text><Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>Indicative only. You will receive a formal quotation to approve — no booking is made until we confirm it.</Text></View>
            {err ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginTop: 10 }}>{err}</Text> : null}</Card>}
        </Animated.View>
        <View style={{ marginTop: 16 }}>{step < 3 ? <GoldButton title="Next" onPress={next} disabled={step === 2 && !pkg && !list.length} /> : <GoldButton title="Submit request" onPress={submit} loading={busy} variant="green" />}</View>
      </View>
    </Screen>
  );
}
const lbl = { fontFamily: F.bodyMed, fontSize: 12, color: C.inkSoft, marginBottom: 6 } as const; const errT = { color: C.danger, fontSize: 11, marginTop: -8, marginBottom: 10 } as const;
