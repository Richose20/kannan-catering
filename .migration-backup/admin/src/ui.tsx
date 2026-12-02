import { useState, type ReactNode } from 'react';
import { label } from './api';
export const Err = ({ e }: { e: unknown }) => e ? <div className="alert err" role="alert">{(e as Error).message}</div> : null;
export const Loading = () => <div className="muted pad">Loading…</div>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Badge = ({ s }: { s: string }) => <span className={`badge b-${s}`}>{label(s)}</span>;
export const Card = ({ title, actions, children }: { title?: ReactNode; actions?: ReactNode; children: ReactNode }) =>
  <section className="card">{(title || actions) && <header><h3>{title}</h3><div className="row">{actions}</div></header>}{children}</section>;
export const Field = ({ l, children }: { l: string; children: ReactNode }) => <label className="field"><span>{l}</span>{children}</label>;
export function Modal({ title, onClose, children, cls }: { title: string; onClose: () => void; children: ReactNode; cls?: string }) {
  return <div className={`modal-bg ${cls ?? ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className={`modal ${cls ?? ''}`} role="dialog" aria-label={title}><header><h3>{title}</h3><button className="x" onClick={onClose} aria-label="Close">×</button></header>{children}</div></div>;
}
export function useAct() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<unknown>(null);
  const run = async <T,>(f: () => Promise<T>): Promise<T | undefined> => { setBusy(true); setErr(null); try { return await f(); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return { busy, err, run, setErr };
}
export const STATUSES = ['request_pending', 'quote_sent', 'approved', 'confirmed', 'completed', 'cancelled'];
export const SLOTS = ['morning', 'afternoon', 'evening'];

/** Selected menu: Tamil dish names (verbatim) with a Veg / Non-Veg marker and quantity. Collapses to a short summary in tables. */
export function MenuList({ items, max = 3, pkg }: { items: { nameTa: string; quantity: number; foodType: string; extra?: boolean }[]; max?: number; pkg?: string | null }) {
  const [open, setOpen] = useState(false);
  if (!items?.length && !pkg) return <span className="muted small">No dishes selected</span>;
  const shown = open ? items : items.slice(0, max);
  return <div className="menulist">{pkg && <div className="ta pkgname">{pkg}</div>}
    {shown.map((d, i) => <span key={i} className="ta mi"><i className={`fd ${d.foodType === 'non_veg' ? 'nv' : 'v'}`} title={d.foodType === 'non_veg' ? 'Non-Veg' : 'Veg'} />{d.nameTa}{d.quantity > 1 ? ` × ${d.quantity}` : ''}{d.extra ? ' (extra)' : ''}</span>)}
    {items.length > max && <button type="button" className="linkbtn" onClick={() => setOpen(!open)}>{open ? 'Show less' : `+${items.length - max} more`}</button>}</div>;
}
export const PrefBadge = ({ p }: { p?: string | null }) => p ? <span className={`pref pf-${p}`}>{p === 'non_veg' ? 'Non-Veg' : p === 'veg' ? 'Veg' : 'Veg + Non-Veg'}</span> : null;
