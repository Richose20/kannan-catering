import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, upload, imgUrl, inr, label } from '../api';
import { Card, Empty, Err, Field, Loading, Modal, useAct } from '../ui';
import { askConfirm } from '../dialog';

function ImageField({ value, onChange }: { value: string | null; onChange: (u: string | null) => void }) {
  const { busy, err, run } = useAct();
  return <Field l="Photo (JPEG/PNG/WebP, max 3 MB)"><div className="inline">{value && <img className="thumb" src={imgUrl(value)!} alt="" />}
    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => onChange(await upload(f))); }} />
    {value && <button type="button" className="btn ghost" onClick={() => onChange(null)}>Remove</button>}</div><Err e={err} /></Field>;
}
const num = (s: string) => (s === '' ? null : Number(s));

function DishForm({ d, cats, onClose }: { d: any | null; cats: any[]; onClose: () => void }) {
  const qc = useQueryClient(); const { busy, err, run } = useAct();
  const [f, setF] = useState({ nameTa: d?.nameTa ?? '', foodType: d?.foodType ?? 'veg', categoryId: d?.categoryId ?? null, price: d?.price ?? null, imageUrl: d?.imageUrl ?? null, featured: !!d?.featured, popular: !!d?.popular, active: d?.active ?? true });
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  return <Modal title={d ? 'Edit dish' : 'New dish'} onClose={onClose}>
    <Field l="Name (Tamil, as on the menu)"><input className="ta" value={f.nameTa} onChange={(e) => set('nameTa', e.target.value)} /></Field>
    <div className="form3"><Field l="Type"><select value={f.foodType} onChange={(e) => set('foodType', e.target.value)}><option value="veg">Veg</option><option value="non_veg">Non-veg</option></select></Field>
      <Field l="Category"><select value={f.categoryId ?? ''} onChange={(e) => set('categoryId', num(e.target.value))}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}</select></Field>
      <Field l="Price (₹, blank = priced on quotation)"><input type="number" min={0} step="any" value={f.price ?? ''} onChange={(e) => set('price', num(e.target.value))} /></Field></div>
    <ImageField value={f.imageUrl} onChange={(u) => set('imageUrl', u)} />
    <div className="row wrap">{(['featured', 'popular', 'active'] as const).map((k) => <label key={k} className="check"><input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {label(k)}</label>)}</div>
    <Err e={err} /><div className="row"><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy || !f.nameTa.trim()} onClick={async () => { if (await run(() => d ? api('PATCH', `/admin/menu/dishes/${d.id}`, f) : api('POST', '/admin/menu/dishes', f))) { qc.invalidateQueries({ queryKey: ['m-dishes'] }); onClose(); } }}>Save</button></div>
  </Modal>;
}

function PackageForm({ p, cats, onClose }: { p: any | null; cats: any[]; onClose: () => void }) {
  const qc = useQueryClient(); const { busy, err, run } = useAct();
  const dishes = useQuery({ queryKey: ['m-dishes'], queryFn: () => get<any[]>('/admin/menu/dishes') });
  const full = useQuery({ queryKey: ['m-pkg', p?.id], queryFn: () => get(`/admin/menu/packages/${p.id}`), enabled: !!p });
  const [f, setF] = useState({ code: p?.code ?? '', nameTa: p?.nameTa ?? '', categoryId: p?.categoryId ?? null, foodType: p?.foodType ?? 'veg', packageType: p?.packageType ?? 'fixed', priceBasis: p?.priceBasis ?? 'per_plate', price: p?.price ?? null, imageUrl: p?.imageUrl ?? null, featured: !!p?.featured, popular: !!p?.popular, active: p?.active ?? true });
  const [secs, setSecs] = useState<{ labelTa: string; headcount: number | null; dishIds: number[] }[] | null>(null);
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const sections = secs ?? full.data?.sections.map((s: any) => ({ labelTa: s.labelTa ?? '', headcount: s.headcount, dishIds: s.items.map((i: any) => i.dishId) })) ?? [];
  const upd = (i: number, patch: any) => setSecs(sections.map((s: any, j: number) => j === i ? { ...s, ...patch } : s));
  return <Modal title={p ? `Edit package ${p.code}` : 'New package'} onClose={onClose}>
    <div className="form3"><Field l="Code"><input value={f.code} disabled={!!p} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="e.g. BF4" /></Field>
      <Field l="Menu type"><select value={f.packageType} onChange={(e) => set('packageType', e.target.value)}><option value="fixed">Fixed menu</option><option value="custom">Custom menu</option><option value="hybrid">Hybrid (fixed + extras)</option></select></Field>
      <Field l="Food type"><select value={f.foodType} onChange={(e) => set('foodType', e.target.value)}><option value="veg">Veg</option><option value="non_veg">Non-veg</option></select></Field></div>
    <Field l="Name (Tamil)"><input className="ta" value={f.nameTa} onChange={(e) => set('nameTa', e.target.value)} /></Field>
    <div className="form3"><Field l="Category"><select value={f.categoryId ?? ''} onChange={(e) => set('categoryId', num(e.target.value))}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}</select></Field>
      <Field l="Price basis"><select value={f.priceBasis} onChange={(e) => set('priceBasis', e.target.value)}><option value="per_plate">Per plate</option><option value="fixed">Fixed price</option></select></Field>
      <Field l="Price (₹)"><input type="number" min={0} step="any" value={f.price ?? ''} onChange={(e) => set('price', num(e.target.value))} /></Field></div>
    <ImageField value={f.imageUrl} onChange={(u) => set('imageUrl', u)} />
    <div className="row wrap">{(['featured', 'popular', 'active'] as const).map((k) => <label key={k} className="check"><input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {label(k)}</label>)}</div>
    <Err e={err} />
    <div className="row"><button className="btn primary" disabled={busy || !f.code || !f.nameTa.trim()} onClick={async () => {
      const saved = await run(() => p ? api('PATCH', `/admin/menu/packages/${p.id}`, f) : api('POST', '/admin/menu/packages', f)); if (!saved) return;
      if (secs) { if (!(await run(() => api('PUT', `/admin/menu/packages/${saved.id}/sections`, { sections: secs.map((s) => ({ labelTa: s.labelTa || null, headcount: s.headcount, dishIds: s.dishIds })) })))) return; }
      qc.invalidateQueries({ queryKey: ['m-pkgs'] }); qc.invalidateQueries({ queryKey: ['m-pkg'] }); onClose(); }}>Save package</button></div>
    {p && <><h4>Menu sections &amp; dishes</h4>{full.isLoading && <Loading />}
      {sections.map((s: any, i: number) => <div className="subcard" key={i}>
        <div className="inline"><input className="ta" placeholder="Section title (Tamil)" value={s.labelTa} onChange={(e) => upd(i, { labelTa: e.target.value })} /><input type="number" placeholder="Headcount" style={{ maxWidth: 120 }} value={s.headcount ?? ''} onChange={(e) => upd(i, { headcount: num(e.target.value) })} />
          <button className="btn ghost" onClick={() => setSecs(sections.filter((_: any, j: number) => j !== i))}>Remove section</button></div>
        <ul className="chips">{s.dishIds.map((id: number) => <li key={id} className="ta">{dishes.data?.find((d) => d.id === id)?.nameTa ?? `#${id}`} <button className="x" aria-label="Remove dish" onClick={() => upd(i, { dishIds: s.dishIds.filter((x: number) => x !== id) })}>×</button></li>)}</ul>
        <select className="ta" value="" onChange={(e) => e.target.value && upd(i, { dishIds: [...s.dishIds, Number(e.target.value)] })}><option value="">Add dish…</option>{dishes.data?.filter((d) => d.active && !s.dishIds.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.nameTa}</option>)}</select></div>)}
      <button className="btn ghost" onClick={() => setSecs([...sections, { labelTa: '', headcount: null, dishIds: [] }])}>+ Add section</button>
      <p className="muted small">Section changes are saved with “Save package”.</p></>}
  </Modal>;
}

export default function MenuMgmt() {
  const qc = useQueryClient(); const [tab, setTab] = useState<'dishes' | 'packages'>('packages'); const [edit, setEdit] = useState<any>(undefined); const [filter, setFilter] = useState(''); const { err, run } = useAct(); const [info, setInfo] = useState('');
  const cats = useQuery({ queryKey: ['m-cats'], queryFn: () => get<any[]>('/admin/menu/categories') });
  const dishes = useQuery({ queryKey: ['m-dishes'], queryFn: () => get<any[]>('/admin/menu/dishes') });
  const pkgs = useQuery({ queryKey: ['m-pkgs'], queryFn: () => get<any[]>('/admin/menu/packages') });
  const list = (tab === 'dishes' ? dishes : pkgs); const rows = (list.data ?? []).filter((x) => !filter || x.nameTa.includes(filter) || (x.code ?? '').toLowerCase().includes(filter.toLowerCase()));
  const del = (kind: 'dishes' | 'packages', x: any) => run(async () => { if (!(await askConfirm(`Delete "${x.nameTa}"? Items already used in requests are disabled instead.`, { ok: 'Delete', danger: true }))) return; const r = await api('DELETE', `/admin/menu/${kind}/${x.id}`); setInfo(r.message ?? 'Deleted.'); qc.invalidateQueries({ queryKey: ['m-' + (kind === 'dishes' ? 'dishes' : 'pkgs')] }); });
  return <div className="stack"><div className="between wrap"><h1>Menu management</h1><button className="btn primary" onClick={() => setEdit(null)}>+ New {tab === 'dishes' ? 'dish' : 'package'}</button></div>
    <div className="tabs"><button className={tab === 'packages' ? 'on' : ''} onClick={() => setTab('packages')}>Packages ({pkgs.data?.length ?? '…'})</button><button className={tab === 'dishes' ? 'on' : ''} onClick={() => setTab('dishes')}>Dishes ({dishes.data?.length ?? '…'})</button></div>
    <input placeholder="Filter by name or code" value={filter} onChange={(e) => setFilter(e.target.value)} /><Err e={err} />{info && <div className="alert info">{info}</div>}
    {list.isLoading ? <Loading /> : list.error ? <Err e={list.error} /> : !rows.length ? <Empty>Nothing found.</Empty> :
      <div className="tablewrap"><table><thead><tr><th></th>{tab === 'packages' && <th>Code</th>}<th>Name</th><th>Type</th><th className="r">Price</th><th>Status</th><th></th></tr></thead><tbody>
        {rows.map((x) => <tr key={x.id} className={x.active ? '' : 'dim'}><td>{x.imageUrl ? <img className="thumb" src={imgUrl(x.imageUrl)!} alt="" /> : <span className="thumb ph" />}</td>{tab === 'packages' && <td>{x.code}</td>}<td className="ta">{x.nameTa}</td>
          <td>{x.foodType === 'veg' ? 'Veg' : 'Non-veg'}{x.packageType && ` · ${label(x.packageType)}`}</td><td className="r">{x.price != null ? inr(x.price) + (x.priceBasis === 'per_plate' ? '/plate' : '') : 'On quotation'}</td><td>{x.active ? 'Active' : 'Disabled'}</td>
          <td className="nowrap"><button className="btn ghost" onClick={() => setEdit(x)}>Edit</button><button className="btn ghost" onClick={() => del(tab, x)}>Delete</button></td></tr>)}</tbody></table></div>}
    {edit !== undefined && (tab === 'dishes' ? <DishForm d={edit} cats={cats.data ?? []} onClose={() => setEdit(undefined)} /> : <PackageForm p={edit} cats={cats.data ?? []} onClose={() => setEdit(undefined)} />)}
  </div>;
}
