// Native port of the uploaded admin ui.tsx + dialog.tsx primitives, styled from luxe.css.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, ActivityIndicator, Modal as RNModal, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps, type ViewStyle, type TextStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { KeyboardAwareScrollViewCompat } from '../components/KeyboardAwareScrollViewCompat';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BADGE, FONT, T, TONE, imgUrl, iso, label, pickAndUpload, shadow } from './kit';
import { Icon } from './icons';

export const Tx = ({ children, s, n, style }: { children: ReactNode; s?: number; n?: number; style?: TextStyle | TextStyle[] }) =>
  <Text numberOfLines={n} style={[{ fontFamily: FONT.body, fontSize: s ?? 14, color: T.ink }, style as TextStyle]}>{children}</Text>;
export const Muted = ({ children, s = 12, style }: { children: ReactNode; s?: number; style?: TextStyle }) => <Tx s={s} style={[{ color: T.soft }, style ?? {}]}>{children}</Tx>;
export const B = ({ children, s, style }: { children: ReactNode; s?: number; style?: TextStyle }) => <Tx s={s} style={[{ fontFamily: FONT.bold }, style ?? {}]}>{children}</Tx>;
export const Ta = ({ children, s = 14, bold, style }: { children: ReactNode; s?: number; bold?: boolean; style?: TextStyle }) => <Text style={[{ fontFamily: bold ? FONT.taB : FONT.ta, fontSize: s, color: T.ink, lineHeight: s * 1.5 }, style ?? {}]}>{children}</Text>;
export const H1 = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: FONT.display, fontSize: 28, color: T.g1, lineHeight: 34 }}>{children}</Text>;
export const H4 = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: T.g1, marginTop: 12, marginBottom: 6 }}>{children}</Text>;
export const Row = ({ children, style, wrap }: { children: ReactNode; style?: ViewStyle; wrap?: boolean }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
export const Between = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;

export const Err = ({ e }: { e: unknown }) => e ? <AlertBox kind="err">{(e as Error).message}</AlertBox> : null;
export function AlertBox({ kind, children }: { kind: 'err' | 'ok' | 'info'; children: ReactNode }) {
  const c = { err: ['rgba(255,69,58,0.12)', '#C42A22'], ok: ['rgba(48,209,88,0.15)', '#0E7A33'], info: ['rgba(201,162,39,0.12)', '#5C4B12'] }[kind];
  return <View accessibilityRole="alert" style={{ backgroundColor: c[0], borderRadius: 14, padding: 12, marginVertical: 4 }}>{typeof children === 'string' ? <Tx s={13} style={{ color: c[1] }}>{children}</Tx> : children}</View>;
}
/** Skeleton loading (no spinners). */
export const Loading = () => <View style={{ gap: 10, padding: 6 }}>{[0.9, 0.7, 0.8].map((w, i) => <View key={i} style={{ height: 14, width: `${w * 100}%`, borderRadius: 7, backgroundColor: 'rgba(201,162,39,0.16)' }} />)}</View>;
export const Empty = ({ children }: { children: ReactNode }) => <View style={{ padding: 18, alignItems: 'center', borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: T.line }}><Muted s={13} style={{ textAlign: 'center' }}>{children}</Muted></View>;
export const Badge = ({ s }: { s: string }) => { const c = BADGE[s] ?? ['#EEE', T.ink]; return <View style={{ backgroundColor: c[0], borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}><Text style={{ fontFamily: FONT.bold, fontSize: 11, color: c[1] }}>{label(s)}</Text></View>; };
export const PrefBadge = ({ p }: { p?: string | null }) => {
  if (!p) return null; const c = { veg: ['rgba(46,139,87,0.14)', '#1F6B3C'], non_veg: ['rgba(200,111,123,0.17)', '#A23C49'], both: ['rgba(227,163,59,0.2)', '#8F5C0B'] }[p] ?? ['#EEE', T.ink];
  return <View style={{ backgroundColor: c[0], borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' }}><Text style={{ fontFamily: FONT.bold, fontSize: 11, color: c[1] }}>{p === 'non_veg' ? 'Non-Veg' : p === 'veg' ? 'Veg' : 'Veg + Non-Veg'}</Text></View>;
};
export const FoodDot = ({ t }: { t: string }) => { const c = t === 'non_veg' ? '#C0463B' : '#2E8B57'; return <View style={{ width: 10, height: 10, borderRadius: 2, borderWidth: 1.5, borderColor: c, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c }} /></View>; };

export const Card = ({ title, actions, children, style }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; style?: ViewStyle }) =>
  <View style={[{ backgroundColor: T.ivory, borderWidth: 1, borderColor: T.line, borderRadius: 22, padding: 16, gap: 8 }, shadow, style]}>
    {(title || actions) && <Between style={{ marginBottom: 4 }}>{typeof title === 'string' ? <Text style={{ fontFamily: FONT.bold, fontSize: 17, color: T.g1, flexShrink: 1 }}>{title}</Text> : title}{actions ? <Row wrap>{actions}</Row> : null}</Between>}{children}</View>;
export const Panel = ({ title, icon, right, children }: { title: string; icon?: string; right?: ReactNode; children: ReactNode }) =>
  <View style={[{ backgroundColor: T.ivory, borderWidth: 1, borderColor: T.line, borderRadius: 20, padding: 14 }, shadow]}>
    <Between style={{ marginBottom: 12 }}><Row style={{ flexShrink: 1 }}>{icon && <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: 'rgba(31,107,60,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon n={icon} size={16} color={T.g3} /></View>}<Text style={{ fontFamily: FONT.bold, fontSize: 15.5, color: T.ink, flexShrink: 1 }}>{title}</Text></Row>{right}</Between>{children}</View>;

type BK = 'default' | 'primary' | 'ghost' | 'danger' | 'wa';
export function Btn({ title, onPress, kind = 'default', disabled, small, style, icon }: { title: string; onPress: () => void; kind?: BK; disabled?: boolean; small?: boolean; style?: ViewStyle; icon?: string }) {
  const bg = { default: T.ivory, primary: T.g2, ghost: 'transparent', danger: 'rgba(255,69,58,0.12)', wa: '#25D366' }[kind];
  const fg = { default: T.ink, primary: '#fff', ghost: T.g3, danger: '#E5352B', wa: '#073B1C' }[kind];
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [{ minHeight: small ? 34 : 42, paddingHorizontal: small ? 12 : 16, borderRadius: 12, backgroundColor: bg, borderWidth: kind === 'default' ? 1 : 0, borderColor: T.line, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, kind === 'primary' && { shadowColor: '#0B3B21', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 3 }, style]}>
    {icon && <Icon n={icon} size={16} color={fg} />}<Text style={{ fontFamily: FONT.bold, fontSize: small ? 12.5 : 14, color: fg }}>{title}</Text></Pressable>;
}
export const LinkTx = ({ title, onPress }: { title: string; onPress: () => void }) => <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}><Text style={{ fontFamily: FONT.bold, fontSize: 13, color: T.g3 }}>{title}</Text></Pressable>;

export const Field = ({ l, children, style }: { l: string; children: ReactNode; style?: ViewStyle }) => <View style={[{ gap: 4, flexGrow: 1, flexBasis: 150 }, style]}><Text style={{ fontFamily: FONT.med, fontSize: 12, color: T.soft }}>{l}</Text>{children}</View>;
const box: ViewStyle = { minHeight: 44, borderWidth: 1, borderColor: T.line, borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 12, justifyContent: 'center' };
export const Input = (p: TextInputProps & { ta?: boolean }) => <TextInput placeholderTextColor="#A9A28A" {...p}
  style={[box as TextStyle, { fontFamily: p.ta ? FONT.ta : FONT.body, fontSize: 14, color: T.ink, opacity: p.editable === false ? 0.6 : 1 }, p.multiline ? { minHeight: 84, paddingTop: 10, textAlignVertical: 'top' } : null, p.style as TextStyle]} />;
export const Check = ({ l, value, onChange, disabled }: { l: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) =>
  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value, disabled }} disabled={disabled} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, opacity: disabled ? 0.5 : 1 }}>
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: value ? T.g2 : T.line, backgroundColor: value ? T.g2 : '#fff', alignItems: 'center', justifyContent: 'center' }}>{value && <Icon n="check" size={14} color="#fff" />}</View><Tx s={13}>{l}</Tx></Pressable>;

/** Bottom sheet modal (replaces .modal). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ins = useSafeAreaInsets();
  return <RNModal transparent animationType="slide" visible onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,46,25,0.38)' }}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ maxHeight: '92%', backgroundColor: T.ivory, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingBottom: ins.bottom + 12 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(110,100,60,0.25)', marginTop: 8 }} />
        <Between style={{ paddingHorizontal: 18, paddingVertical: 10 }}><Text style={{ fontFamily: FONT.bold, fontSize: 17, color: T.g1, flex: 1 }}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(120,110,150,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon n="close" size={16} color={T.soft} /></Pressable></Between>
        <KeyboardAwareScrollViewCompat bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18, gap: 10 }}>{children}</KeyboardAwareScrollViewCompat>
      </View></View></RNModal>;
}

/** <select> equivalent. */
export function Select({ value, options, onChange, disabled, placeholder = 'Select', ta, title }: { value: string; options: [string, string][]; onChange: (v: string) => void; disabled?: boolean; placeholder?: string; ta?: boolean; title?: string }) {
  const [open, setOpen] = useState(false); const [q, setQ] = useState('');
  const cur = options.find(([v]) => v === value)?.[1];
  const list = useMemo(() => options.filter(([, l]) => !q || l.toLowerCase().includes(q.toLowerCase())), [options, q]);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={title ?? placeholder} disabled={disabled} onPress={() => { setQ(''); setOpen(true); }} style={[box, { flexDirection: 'row', alignItems: 'center', opacity: disabled ? 0.6 : 1 }]}>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: ta ? FONT.ta : FONT.body, fontSize: 14, color: cur ? T.ink : '#A9A28A' }}>{cur ?? placeholder}</Text><View style={{ transform: [{ rotate: '90deg' }] }}><Icon n="chevron" size={14} color={T.soft} /></View></Pressable>
    {open && <Sheet title={title ?? placeholder} onClose={() => setOpen(false)}>
      {options.length > 12 && <Input placeholder="Search" value={q} onChangeText={setQ} />}
      {list.map(([v, l]) => <Pressable key={v} accessibilityRole="button" onPress={() => { onChange(v); setOpen(false); }} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: v === value ? 'rgba(31,107,60,0.12)' : 'transparent' }}>
        <Text style={{ fontFamily: ta ? FONT.ta : v === value ? FONT.bold : FONT.body, fontSize: 14, color: v === value ? T.g1 : T.ink }}>{l}</Text></Pressable>)}
    </Sheet>}</>;
}

/** <input type="date|time"> equivalent; value is YYYY-MM-DD or HH:MM. */
export function DateInput({ value, onChange, mode = 'date', max, disabled, placeholder, allowClear }: { value: string; onChange: (v: string) => void; mode?: 'date' | 'time'; max?: string; disabled?: boolean; placeholder?: string; allowClear?: boolean }) {
  const [show, setShow] = useState(false);
  if (Platform.OS === 'web') return <Input editable={!disabled} value={value} placeholder={placeholder ?? (mode === 'date' ? 'YYYY-MM-DD' : 'HH:MM')} onChangeText={onChange} />;
  const d = mode === 'date' ? (value ? new Date(value + 'T00:00:00') : new Date()) : (() => { const x = new Date(); const [h, m] = (value || '09:00').split(':').map(Number); x.setHours(h || 0, m || 0, 0, 0); return x; })();
  const out = (x: Date) => mode === 'date' ? iso(x) : `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
  const disp = !value ? (placeholder ?? (mode === 'date' ? 'Select date' : 'Select time')) : mode === 'date' ? new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : value;
  const picker = <DateTimePicker value={d} mode={mode} display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : 'default'} maximumDate={max ? new Date(max + 'T00:00:00') : undefined}
    onChange={(e, x) => { if (Platform.OS === 'android') setShow(false); if (e.type === 'set' && x) onChange(out(x)); }} />;
  return <>
    <Row><Pressable accessibilityRole="button" accessibilityLabel={disp} disabled={disabled} onPress={() => setShow(true)} style={[box, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: disabled ? 0.6 : 1 }]}>
      <Icon n={mode === 'date' ? 'calendar' : 'clock'} size={16} color={T.soft} /><Text style={{ fontFamily: FONT.body, fontSize: 14, color: value ? T.ink : '#A9A28A' }}>{disp}</Text></Pressable>
      {allowClear && !!value && !disabled && <Pressable accessibilityRole="button" accessibilityLabel="Clear date" onPress={() => onChange('')} style={{ padding: 8 }}><Icon n="close" size={14} color={T.soft} /></Pressable>}</Row>
    {show && (Platform.OS === 'ios' ? <Sheet title={mode === 'date' ? 'Choose date' : 'Choose time'} onClose={() => setShow(false)}>{picker}<Btn kind="primary" title="Done" onPress={() => setShow(false)} /></Sheet> : picker)}</>;
}

/** .chipbar / .seg / .tabs */
export function Chips({ items, value, onChange, seg }: { items: [string, string][]; value: string; onChange: (v: string) => void; seg?: boolean }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[{ gap: 6, paddingVertical: 2 }, seg && { backgroundColor: 'rgba(201,162,39,0.14)', borderRadius: 12, padding: 3 }]}>
    {items.map(([k, l]) => { const on = value === k; return <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(k)}
      style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: seg ? 12 : 13, borderRadius: seg ? 9 : 99, borderWidth: seg ? 0 : 1, borderColor: on ? T.g2 : T.line, backgroundColor: on ? T.g2 : seg ? 'transparent' : T.ivory }}>
      <Text style={{ fontFamily: FONT.bold, fontSize: 12.5, color: on ? '#fff' : T.soft }}>{l}</Text></Pressable>; })}
  </ScrollView>;
}
/** .kpis / .kpis4 */
export const Kpis = ({ items }: { items: [string, ReactNode, ('up' | 'dn' | null)?][] }) =>
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{items.map(([l, v, t], i) => <View key={i} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: T.kpi, borderRadius: 14, padding: 10, gap: 2 }}>
    <Text style={{ fontFamily: FONT.med, fontSize: 11.5, color: T.soft }}>{l}</Text>{typeof v === 'string' || typeof v === 'number' ? <Text style={{ fontFamily: FONT.bold, fontSize: 16, color: t === 'up' ? T.up : t === 'dn' ? T.dn : T.ink }}>{v}</Text> : v}</View>)}</View>;
/** <dl> */
export const DL = ({ rows }: { rows: [string, ReactNode][] }) => <View style={{ gap: 8 }}>{rows.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', gap: 10 }}><Muted s={12} style={{ width: 84 }}>{k}</Muted><View style={{ flex: 1 }}>{typeof v === 'string' || typeof v === 'number' ? <Tx s={13.5}>{v}</Tx> : v}</View></View>)}</View>;
/** Table row rendered as a mobile record (original rcards / tables on narrow screens). */
export const Rec = ({ children, onPress, dim }: { children: ReactNode; onPress?: () => void; dim?: boolean }) =>
  <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [{ backgroundColor: T.ivory, borderRadius: 16, borderWidth: 1, borderColor: T.line, padding: 12, gap: 6, opacity: dim ? 0.55 : pressed ? 0.85 : 1 }]}>{children}</Pressable>;
export const Tone = ({ tone, children }: { tone: string; children: ReactNode }) => <Text style={{ fontFamily: FONT.bold, fontSize: 11, color: TONE[tone]?.[0] ?? T.soft }}>{children}</Text>;

export function MenuList({ items, max = 3, pkg }: { items?: { nameTa: string; quantity: number; foodType: string; extra?: boolean }[]; max?: number; pkg?: string | null }) {
  const [open, setOpen] = useState(false); const list = items ?? [];
  if (!list.length && !pkg) return <Muted>No dishes selected</Muted>;
  const shown = open ? list : list.slice(0, max);
  return <View style={{ gap: 3 }}>{pkg ? <Ta bold s={13} style={{ color: T.g1 }}>{pkg}</Ta> : null}
    {shown.map((d, i) => <Row key={i} style={{ gap: 6 }}><FoodDot t={d.foodType} /><Ta s={12.5} style={{ flexShrink: 1 }}>{d.nameTa}{d.quantity > 1 ? ` × ${d.quantity}` : ''}{d.extra ? ' (extra)' : ''}</Ta></Row>)}
    {list.length > max && <LinkTx title={open ? 'Show less' : `+${list.length - max} more`} onPress={() => setOpen(!open)} />}</View>;
}

/* ---- dialog.tsx: in-app confirm / prompt ---- */
type Req = { kind: 'confirm' | 'prompt'; title: string; message?: string; ok: string; danger?: boolean; min?: number; placeholder?: string; resolve: (v: any) => void };
let push: ((r: Req) => void) | null = null;
export const askConfirm = (message: string, o: { title?: string; ok?: string; danger?: boolean } = {}) =>
  new Promise<boolean>((resolve) => push ? push({ kind: 'confirm', title: o.title ?? 'Please confirm', message, ok: o.ok ?? 'Yes, continue', danger: o.danger, resolve }) : resolve(false));
export const askPrompt = (message: string, o: { title?: string; ok?: string; min?: number; placeholder?: string } = {}) =>
  new Promise<string | null>((resolve) => push ? push({ kind: 'prompt', title: o.title ?? 'Details needed', message, ok: o.ok ?? 'Continue', min: o.min ?? 3, placeholder: o.placeholder, resolve }) : resolve(null));
export function DialogHost() {
  const [q, setQ] = useState<Req[]>([]); const [text, setText] = useState('');
  useEffect(() => { push = (r) => { setText(''); setQ((x) => [...x, r]); }; return () => { push = null; }; }, []);
  const cur = q[0]; if (!cur) return null;
  const done = (v: any) => { cur.resolve(v); setQ((x) => x.slice(1)); setText(''); };
  const bad = cur.kind === 'prompt' && text.trim().length < (cur.min ?? 1);
  return <RNModal transparent animationType="fade" visible onRequestClose={() => done(cur.kind === 'confirm' ? false : null)}>
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: 'rgba(8,46,25,0.4)', justifyContent: 'center', padding: 22 }}>
      <View accessibilityRole="alert" style={[{ backgroundColor: T.ivory, borderRadius: 22, padding: 18, gap: 12 }, shadow]}>
        <Text style={{ fontFamily: FONT.bold, fontSize: 17, color: T.g1 }}>{cur.title}</Text>{cur.message ? <Tx s={14}>{cur.message}</Tx> : null}
        {cur.kind === 'prompt' && <Input autoFocus value={text} placeholder={cur.placeholder} onChangeText={setText} />}
        <Row style={{ justifyContent: 'flex-end' }}><Btn title="Cancel" onPress={() => done(cur.kind === 'confirm' ? false : null)} />
          <Btn kind={cur.danger ? 'danger' : 'primary'} title={cur.ok} disabled={bad} onPress={() => done(cur.kind === 'confirm' ? true : text.trim())} /></Row>
      </View></KeyboardAvoidingView></RNModal>;
}
export { ActivityIndicator };

/** Original ImageField: thumbnail + choose photo (JPEG/PNG/WebP, max 3 MB) + remove, with inline errors. */
export function PhotoField({ l = 'Photo (JPEG/PNG/WebP, max 3 MB)', value, onChange }: { l?: string; value: string | null; onChange: (u: string | null) => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<unknown>(null);
  const pick = async () => { setBusy(true); setErr(null); try { const u = await pickAndUpload(); if (u) onChange(u); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return <Field l={l}><Row wrap>{value ? <Image source={{ uri: imgUrl(value)! }} style={{ width: 56, height: 56, borderRadius: 10 }} accessibilityLabel="Attached photo" /> : null}
    <Btn small title={busy ? 'Uploading…' : value ? 'Change photo' : 'Choose photo'} icon="plus" disabled={busy} onPress={pick} />
    {value ? <Btn small kind="ghost" title="Remove" onPress={() => onChange(null)} /> : null}</Row><Err e={err} /></Field>;
}
