import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FONT, T, get, imgUrl, inr, label, send, useAct } from '../kit';
import { AlertBox, B, Between, Btn, Check, Chips, Empty, Err, Field, H1, H4, Input, Loading, Muted, Rec, Row, Select, Sheet, Ta, askConfirm, PhotoField } from '../ui';
import { AdminPage } from '../Shell';

const num = (s: string) => (s === '' ? null : Number(s));
const parsePrice = (text: string) => {
  if (!text.trim()) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 100_000_000) throw new Error('Enter a valid price between ₹0 and ₹100,000,000.');
  return value;
};
const ImageField = PhotoField;
const Flags = ({ f, set }: { f: any; set: (k: string, v: any) => void }) => <Row wrap>{(['featured', 'popular', 'active'] as const).map((k) => <Check key={k} l={label(k)} value={f[k]} onChange={(v) => set(k, v)} />)}</Row>;

function DishForm({ d, cats, onClose }: { d: any | null; cats: any[]; onClose: () => void }) {
  const qc = useQueryClient(); const { busy, err, run } = useAct();
  // Preserve intermediate input such as "123." until the user saves.
  const [price, setPrice] = useState(d?.price == null ? '' : String(d.price));
  const [f, setF] = useState({ nameTa: d?.nameTa ?? '', foodType: d?.foodType ?? 'veg', categoryId: d?.categoryId ?? null, price: d?.price ?? null, imageUrl: d?.imageUrl ?? null, featured: !!d?.featured, popular: !!d?.popular, active: d?.active ?? true });
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  return <Sheet title={d ? 'Edit dish' : 'New dish'} onClose={onClose}>
    <Field l="Name (Tamil, as on the menu)"><Input ta value={f.nameTa} onChangeText={(x) => set('nameTa', x)} /></Field>
    <Field l="Type"><Select value={f.foodType} onChange={(x) => set('foodType', x)} options={[['veg', 'Veg'], ['non_veg', 'Non-veg']]} /></Field>
    <Field l="Category"><Select value={f.categoryId ? String(f.categoryId) : ''} onChange={(x) => set('categoryId', num(x))} options={[['', '—'], ...cats.map((c) => [String(c.id), c.nameEn] as [string, string])]} /></Field>
    <Field l="Price (₹, blank = priced on quotation)"><Input keyboardType="decimal-pad" value={price} onChangeText={setPrice} /></Field>
    <ImageField value={f.imageUrl} onChange={(u) => set('imageUrl', u)} /><Flags f={f} set={set} />
    <Err e={err} /><Row><Btn title="Cancel" onPress={onClose} />
      <Btn kind="primary" title="Save" disabled={busy || !f.nameTa.trim()} onPress={async () => { if (await run(() => { const body = { ...f, price: parsePrice(price) }; return d ? send('PATCH', `/admin/menu/dishes/${d.id}`, body) : send('POST', '/admin/menu/dishes', body); })) { qc.invalidateQueries({ queryKey: ['m-dishes'] }); onClose(); } }} /></Row>
  </Sheet>;
}

function PackageForm({ p, cats, onClose }: { p: any | null; cats: any[]; onClose: () => void }) {
  const qc = useQueryClient(); const { busy, err, run } = useAct();
  const [price, setPrice] = useState(p?.price == null ? '' : String(p.price));
  const dishes = useQuery({ queryKey: ['m-dishes'], queryFn: () => get<any[]>('/admin/menu/dishes') });
  const full = useQuery({ queryKey: ['m-pkg', p?.id], queryFn: () => get(`/admin/menu/packages/${p.id}`), enabled: !!p });
  const [f, setF] = useState({ code: p?.code ?? '', nameTa: p?.nameTa ?? '', categoryId: p?.categoryId ?? null, foodType: p?.foodType ?? 'veg', packageType: p?.packageType ?? 'fixed', priceBasis: p?.priceBasis ?? 'per_plate', price: p?.price ?? null, imageUrl: p?.imageUrl ?? null, featured: !!p?.featured, popular: !!p?.popular, active: p?.active ?? true });
  const [secs, setSecs] = useState<{ labelTa: string; headcount: number | null; dishIds: number[] }[] | null>(null);
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const sections = secs ?? full.data?.sections.map((s: any) => ({ labelTa: s.labelTa ?? '', headcount: s.headcount, dishIds: s.items.map((i: any) => i.dishId) })) ?? [];
  const upd = (i: number, patch: any) => setSecs(sections.map((s: any, j: number) => j === i ? { ...s, ...patch } : s));
  return <Sheet title={p ? `Edit package ${p.code}` : 'New package'} onClose={onClose}>
    <Field l="Code"><Input value={f.code} editable={!p} autoCapitalize="characters" onChangeText={(x) => set('code', x.toUpperCase())} placeholder="e.g. BF4" /></Field>
    <Field l="Menu type"><Select value={f.packageType} onChange={(x) => set('packageType', x)} options={[['fixed', 'Fixed menu'], ['custom', 'Custom menu'], ['hybrid', 'Hybrid (fixed + extras)']]} /></Field>
    <Field l="Food type"><Select value={f.foodType} onChange={(x) => set('foodType', x)} options={[['veg', 'Veg'], ['non_veg', 'Non-veg']]} /></Field>
    <Field l="Name (Tamil)"><Input ta value={f.nameTa} onChangeText={(x) => set('nameTa', x)} /></Field>
    <Field l="Category"><Select value={f.categoryId ? String(f.categoryId) : ''} onChange={(x) => set('categoryId', num(x))} options={[['', '—'], ...cats.map((c) => [String(c.id), c.nameEn] as [string, string])]} /></Field>
    <Field l="Price basis"><Select value={f.priceBasis} onChange={(x) => set('priceBasis', x)} options={[['per_plate', 'Per plate'], ['fixed', 'Fixed price']]} /></Field>
    <Field l="Price (₹)"><Input keyboardType="decimal-pad" value={price} onChangeText={setPrice} /></Field>
    <ImageField value={f.imageUrl} onChange={(u) => set('imageUrl', u)} /><Flags f={f} set={set} />
    <Err e={err} />
    <Btn kind="primary" title="Save package" disabled={busy || !f.code || !f.nameTa.trim()} onPress={async () => {
      const saved: any = await run(() => { const body = { ...f, price: parsePrice(price) }; return p ? send('PATCH', `/admin/menu/packages/${p.id}`, body) : send('POST', '/admin/menu/packages', body); }); if (!saved) return;
      if (secs) { if (!(await run(() => send('PUT', `/admin/menu/packages/${saved.id}/sections`, { sections: secs.map((s) => ({ labelTa: s.labelTa || null, headcount: s.headcount, dishIds: s.dishIds })) })))) return; }
      qc.invalidateQueries({ queryKey: ['m-pkgs'] }); qc.invalidateQueries({ queryKey: ['m-pkg'] }); onClose(); }} />
    {p && <><H4>Menu sections & dishes</H4>{full.isLoading && <Loading />}
      {sections.map((s: any, i: number) => <View key={i} style={{ backgroundColor: T.kpi, borderRadius: 14, padding: 10, gap: 8 }}>
        <Input ta placeholder="Section title (Tamil)" value={s.labelTa} onChangeText={(x) => upd(i, { labelTa: x })} />
        <Row><View style={{ flex: 1 }}><Input keyboardType="number-pad" placeholder="Headcount" value={s.headcount == null ? '' : String(s.headcount)} onChangeText={(x) => upd(i, { headcount: num(x) })} /></View>
          <Btn small kind="ghost" title="Remove section" onPress={() => setSecs(sections.filter((_: any, j: number) => j !== i))} /></Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{s.dishIds.map((id: number) => <Pressable key={id} accessibilityLabel="Remove dish" onPress={() => upd(i, { dishIds: s.dishIds.filter((x: number) => x !== id) })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.ivory, borderRadius: 99, borderWidth: 1, borderColor: T.line, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ta s={12}>{dishes.data?.find((d) => d.id === id)?.nameTa ?? `#${id}`}</Ta><Text style={{ fontFamily: FONT.bold, color: T.danger }}>×</Text></Pressable>)}</View>
        <Select ta title="Add dish" placeholder="Add dish…" value="" onChange={(x) => x && upd(i, { dishIds: [...s.dishIds, Number(x)] })} options={(dishes.data ?? []).filter((d) => d.active && !s.dishIds.includes(d.id)).map((d) => [String(d.id), d.nameTa])} /></View>)}
      <Btn kind="ghost" title="+ Add section" onPress={() => setSecs([...sections, { labelTa: '', headcount: null, dishIds: [] }])} />
      <Muted>Section changes are saved with “Save package”.</Muted></>}
  </Sheet>;
}

export default function MenuMgmt() {
  const qc = useQueryClient(); const [tab, setTab] = useState<'dishes' | 'packages'>('packages'); const [edit, setEdit] = useState<any>(undefined); const [filter, setFilter] = useState(''); const { err, run } = useAct(); const [info, setInfo] = useState('');
  const cats = useQuery({ queryKey: ['m-cats'], queryFn: () => get<any[]>('/admin/menu/categories') });
  const dishes = useQuery({ queryKey: ['m-dishes'], queryFn: () => get<any[]>('/admin/menu/dishes') });
  const pkgs = useQuery({ queryKey: ['m-pkgs'], queryFn: () => get<any[]>('/admin/menu/packages') });
  const list = tab === 'dishes' ? dishes : pkgs; const rows = (list.data ?? []).filter((x) => !filter || x.nameTa.includes(filter) || (x.code ?? '').toLowerCase().includes(filter.toLowerCase()));
  const del = (kind: 'dishes' | 'packages', x: any) => run(async () => { if (!(await askConfirm(`Delete "${x.nameTa}"? Items already used in requests are disabled instead.`, { ok: 'Delete', danger: true }))) return; const r: any = await send('DELETE', `/admin/menu/${kind}/${x.id}`); setInfo(r?.message ?? 'Deleted.'); qc.invalidateQueries({ queryKey: ['m-' + (kind === 'dishes' ? 'dishes' : 'pkgs')] }); });
  return <AdminPage perm="menu.manage" onRefresh={() => list.refetch()} refreshing={list.isRefetching}>
    <Between><H1>Menu management</H1><Btn kind="primary" title={`+ New ${tab === 'dishes' ? 'dish' : 'package'}`} onPress={() => setEdit(null)} /></Between>
    <Chips seg items={[['packages', `Packages (${pkgs.data?.length ?? '…'})`], ['dishes', `Dishes (${dishes.data?.length ?? '…'})`]]} value={tab} onChange={(x) => setTab(x as never)} />
    <Input placeholder="Filter by name or code" value={filter} onChangeText={setFilter} /><Err e={err} />{!!info && <AlertBox kind="info">{info}</AlertBox>}
    {list.isLoading ? <Loading /> : list.error ? <Err e={list.error} /> : !rows.length ? <Empty>Nothing found.</Empty> : rows.map((x) => <Rec key={x.id} dim={!x.active}>
      <Row style={{ alignItems: 'flex-start' }}>{x.imageUrl ? <Image source={{ uri: imgUrl(x.imageUrl)! }} style={{ width: 52, height: 52, borderRadius: 10 }} /> : <View style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: T.kpi }} />}
        <View style={{ flex: 1, gap: 2 }}>{tab === 'packages' && <B s={12} style={{ color: T.g3 }}>{x.code}</B>}<Ta bold s={14}>{x.nameTa}</Ta>
          <Muted>{x.foodType === 'veg' ? 'Veg' : 'Non-veg'}{x.packageType ? ` · ${label(x.packageType)}` : ''} · {x.price != null ? inr(x.price) + (x.priceBasis === 'per_plate' ? '/plate' : '') : 'On quotation'} · {x.active ? 'Active' : 'Disabled'}</Muted></View></Row>
      <Row><Btn small kind="ghost" title="Edit" onPress={() => setEdit(x)} /><Btn small kind="danger" title="Delete" onPress={() => del(tab, x)} /></Row></Rec>)}
    {edit !== undefined && (tab === 'dishes' ? <DishForm d={edit} cats={cats.data ?? []} onClose={() => setEdit(undefined)} /> : <PackageForm p={edit} cats={cats.data ?? []} onClose={() => setEdit(undefined)} />)}
  </AdminPage>;
}
