import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, get, inr, openPdf } from './api';
import { Err, Loading, Modal, useAct } from './ui';

/** Send / view the invoice of a completed event: WhatsApp, e-mail with PDF attached, SMS, copy link, or open the PDF. */
export default function InvoiceModal({ bookingId, justCompleted, onClose }: { bookingId: number; justCompleted?: boolean; onClose: () => void }) {
  const { err, busy, run } = useAct(); const [note, setNote] = useState(''); const [to, setTo] = useState('');
  const s = useQuery({ queryKey: ['inv-share', bookingId], queryFn: () => get<any>(`/admin/bookings/${bookingId}/invoice/share`), staleTime: 30_000 });
  const d = s.data;
  const copy = async () => { try { await navigator.clipboard.writeText(d.message); setNote('Message and PDF link copied.'); } catch { setNote(d.url); } };
  return <Modal title={justCompleted ? 'Event completed ✓' : 'Invoice'} onClose={onClose}>
    {justCompleted && <div className="alert ok">The event is marked completed and the customer was notified in the app. Now send the invoice:</div>}
    {s.isLoading ? <Loading /> : s.error ? <Err e={s.error} /> : d && <>
      <div className="kpis4" style={{ marginBottom: 10 }}><div><span>Invoice</span><b style={{ fontSize: 14 }}>{d.invoiceNo}</b></div><div><span>Total</span><b>{inr(d.total)}</b></div><div><span>Received</span><b>{inr(d.paid)}</b></div><div><span>Balance</span><b className={d.balance > 0 ? 'dn' : 'up'}>{inr(d.balance)}</b></div></div>
      <div className="sharebar" role="group" aria-label="Send invoice">
        <button className="btn primary" disabled={busy} onClick={() => run(() => openPdf(`/admin/bookings/${bookingId}/invoice`))}>View / download PDF</button>
        <a className="btn wa" href={d.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
        <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await api<any>('POST', `/admin/bookings/${bookingId}/invoice/email`, to ? { to } : {}); setNote(`E-mail with the invoice PDF sent to ${r.to}.`); })}>E-mail PDF</button>
        {!d.email && <input type="email" placeholder="Customer e-mail" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 220 }} aria-label="Customer e-mail" />}
        <a className="btn ghost" href={d.sms}>SMS</a><button className="btn ghost" onClick={copy}>Copy link</button></div>
      {note && <div className="alert ok">{note}</div>}<Err e={err} />
      <p className="muted small">The customer can also open this invoice in the app. The header (name, address, GSTIN, bank/UPI) comes from Settings → Business profile.{!d.emailConfigured && ' E-mail needs SMTP set up on the server; WhatsApp, SMS and the link work now.'}</p></>}
    <div className="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}><button className="btn" onClick={onClose}>Close</button></div></Modal>;
}
