import { useEffect, useState } from 'react';
/* In-app replacements for window.confirm / window.prompt (those are blocked inside embedded/sandboxed pages, which made buttons look dead). */
type Req = { kind: 'confirm' | 'prompt'; title: string; message?: string; ok: string; danger?: boolean; min?: number; placeholder?: string; resolve: (v: any) => void };
let push: ((r: Req) => void) | null = null;
export const askConfirm = (message: string, o: { title?: string; ok?: string; danger?: boolean } = {}) =>
  new Promise<boolean>((resolve) => push ? push({ kind: 'confirm', title: o.title ?? 'Please confirm', message, ok: o.ok ?? 'Yes, continue', danger: o.danger, resolve }) : resolve(window.confirm(message)));
export const askPrompt = (message: string, o: { title?: string; ok?: string; min?: number; placeholder?: string } = {}) =>
  new Promise<string | null>((resolve) => push ? push({ kind: 'prompt', title: o.title ?? 'Details needed', message, ok: o.ok ?? 'Continue', min: o.min ?? 3, placeholder: o.placeholder, resolve }) : resolve(window.prompt(message)));

export function DialogHost() {
  const [q, setQ] = useState<Req[]>([]); const [text, setText] = useState('');
  useEffect(() => { push = (r) => { setText(''); setQ((x) => [...x, r]); }; return () => { push = null; }; }, []);
  const cur = q[0]; if (!cur) return null;
  const done = (v: any) => { cur.resolve(v); setQ((x) => x.slice(1)); setText(''); };
  const bad = cur.kind === 'prompt' && text.trim().length < (cur.min ?? 1);
  return <div className="modal-bg dlg" role="alertdialog" aria-modal="true" aria-label={cur.title} onKeyDown={(e) => e.key === 'Escape' && done(cur.kind === 'confirm' ? false : null)}>
    <div className="modal dlgbox"><header><h3>{cur.title}</h3></header>
      {cur.message && <p style={{ margin: '4px 0 12px', whiteSpace: 'pre-wrap' }}>{cur.message}</p>}
      {cur.kind === 'prompt' && <input autoFocus value={text} placeholder={cur.placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !bad && done(text.trim())} style={{ width: '100%', marginBottom: 12 }} />}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={() => done(cur.kind === 'confirm' ? false : null)}>Cancel</button>
        <button autoFocus={cur.kind === 'confirm'} className={`btn ${cur.danger ? 'danger' : 'primary'}`} disabled={bad} onClick={() => done(cur.kind === 'confirm' ? true : text.trim())}>{cur.ok}</button></div></div></div>;
}
