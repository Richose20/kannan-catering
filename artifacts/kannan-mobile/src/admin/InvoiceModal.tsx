import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Share } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { get, inr, openPdf, send, useAct } from './kit';
import { AlertBox, Btn, Err, Input, Kpis, Loading, Muted, Row, Sheet } from './ui';

export default function InvoiceModal({ bookingId, justCompleted, onClose }: { bookingId: number; justCompleted?: boolean; onClose: () => void }) {
  const { err, busy, run } = useAct(); const [note, setNote] = useState(''); const [to, setTo] = useState('');
  const s = useQuery({ queryKey: ['inv-share', bookingId], queryFn: () => get<any>(`/admin/bookings/${bookingId}/invoice/share`), staleTime: 30_000 });
  const d = s.data;
  const view = () => run(() => openPdf(`/admin/bookings/${bookingId}/invoice`));
  return <Sheet title={justCompleted ? 'Event completed' : 'Invoice'} onClose={onClose}>
    {justCompleted && <AlertBox kind="ok">The event is marked completed and the customer was notified in the app. Now send the invoice:</AlertBox>}
    {s.isLoading ? <Loading /> : s.error ? <Err e={s.error} /> : d && <>
      <Kpis items={[['Invoice', d.invoiceNo], ['Total', inr(d.total)], ['Received', inr(d.paid)], ['Balance', inr(d.balance), d.balance > 0 ? 'dn' : 'up']]} />
      <Btn kind="primary" title="View / download PDF" disabled={busy} onPress={view} />
      <Row wrap><Btn kind="wa" title="WhatsApp" onPress={() => Linking.openURL(d.whatsapp)} />
        <Btn title="E-mail PDF" disabled={busy} onPress={() => run(async () => { const r = await send<any>('POST', `/admin/bookings/${bookingId}/invoice/email`, to ? { to } : {}); setNote(`E-mail with the invoice PDF sent to ${r.to}.`); })} />
        <Btn kind="ghost" title="SMS" onPress={() => Linking.openURL(d.sms)} /><Btn kind="ghost" title="Copy link" onPress={async () => { try { await Clipboard.setStringAsync(d.message); setNote('Message and PDF link copied.'); } catch { setNote(d.url); } }} />
      <Btn small kind="ghost" title="Share link" onPress={() => { void Share.share({ message: d.message }); }} /></Row>
      {!d.email && <Input placeholder="Customer e-mail" keyboardType="email-address" autoCapitalize="none" value={to} onChangeText={setTo} />}
      {!!note && <AlertBox kind="ok">{note}</AlertBox>}<Err e={err} />
      <Muted>The customer can also open this invoice in the app. The header (name, address, GSTIN, bank/UPI) comes from Settings → Business profile.{!d.emailConfigured ? ' E-mail needs SMTP set up on the server; WhatsApp, SMS and the link work now.' : ''}</Muted></>}
    <Btn title="Close" onPress={onClose} />
  </Sheet>;
}
