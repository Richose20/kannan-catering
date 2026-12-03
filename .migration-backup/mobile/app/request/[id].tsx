import { useEffect, useState } from 'react';
import { View, Text, Pressable, TextInput, Linking, Platform, Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, {FadeIn, ZoomIn } from 'react-native-reanimated';
import { Screen, Card, Tamil, VegMark, Empty, GoldButton } from '../../src/components/ui';
import { FlowerFall } from '../../src/components/FlowerFall';
import { Skeleton } from '../../src/components/Motifs';
import { api } from '../../src/lib/api';
import { STATUS, FLOW } from '../../src/lib/status';
import { C, F, inr } from '../../src/theme';

const SEEN = new Set<string>();
export default function RequestDetail() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>(); const r = useRouter();
  const q = useQuery({ queryKey: ['request', id], queryFn: () => api<any>(`/requests/${id}`), refetchInterval: 12_000 }); const d = q.data;
  const qc = useQueryClient(); const [note, setNote] = useState(''); const [asking, setAsking] = useState(false); const [err, setErr] = useState('');
  const respond = useMutation({ mutationFn: (b: { action: 'approve' | 'changes'; note?: string }) => api(`/requests/${id}/quotation/respond`, { method: 'POST', json: b }),
    onSuccess: () => { setAsking(false); setNote(''); setErr(''); qc.invalidateQueries({ queryKey: ['request', id] }); qc.invalidateQueries({ queryKey: ['requests'] }); }, onError: (e: any) => setErr(e.message ?? 'Something went wrong') });
  const openLink = async (path: string) => {
    const w = Platform.OS === 'web' ? window.open('', '_blank') : null;   // opened synchronously so popup blockers allow it
    try { const { url } = await api<{ url: string }>(path, { method: 'POST' }); if (w) w.location.href = url; else if (Platform.OS === 'web') window.location.href = url; else await Linking.openURL(url); setErr(''); }
    catch { w?.close(); setErr('Could not open the document. Please try again.'); }
  };
  /** Share the quotation PDF (24-hour link) through any app on the phone — WhatsApp, e-mail, messages. */
  const sharePdf = async (via?: 'whatsapp') => {
    try {
      const { url } = await api<{ url: string }>(`/requests/${id}/quotation/pdf-link?share=1`, { method: 'POST' });
      const message = `Kannan A to Z Catering — quotation ${d?.quotation?.quoteNo ?? ''} for ${d?.requestNo ?? 'my event'}. View / download the PDF (valid 24 hours): ${url}`;
      if (via === 'whatsapp') { const wa = `whatsapp://send?text=${encodeURIComponent(message)}`; try { if (Platform.OS === 'web') throw new Error('web'); await Linking.openURL(wa); } catch { await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`); } }
      else if (Platform.OS === 'web' && !(navigator as any).share) { await (navigator as any).clipboard?.writeText(message); setErr('Link copied. Paste it into any chat or e-mail.'); }
      else if (Platform.OS === 'web') await (navigator as any).share({ text: message }); else await Share.share({ message });
      if (via !== 'whatsapp' && Platform.OS !== 'web') setErr('');
    } catch { setErr('Could not prepare the PDF to share. Please try again.'); }
  };
  const shareInvoice = async (via?: 'whatsapp') => {
    try {
      const { url } = await api<{ url: string }>(`/requests/${id}/invoice-link?share=1`, { method: 'POST' });
      const message = `Kannan A to Z Catering — invoice for ${d?.requestNo ?? 'my event'}. View / download the PDF (valid 24 hours): ${url}`;
      if (via === 'whatsapp') { const wa = `whatsapp://send?text=${encodeURIComponent(message)}`; try { if (Platform.OS === 'web') throw new Error('web'); await Linking.openURL(wa); } catch { await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`); } }
      else if (Platform.OS === 'web' && !(navigator as any).share) { await (navigator as any).clipboard?.writeText(message); setErr('Link copied. Paste it into any chat or e-mail.'); }
      else if (Platform.OS === 'web') await (navigator as any).share({ text: message }); else await Share.share({ message });
    } catch { setErr('Could not prepare the invoice. Please try again.'); }
  };
  const openInvoice = () => openLink(`/requests/${id}/invoice-link`);
  const openPdf = () => openLink(`/requests/${id}/quotation/pdf-link`);
  const openReceipt = (pid: number) => openLink(`/requests/${id}/payments/${pid}/receipt-link`);
  const qt = d?.quotation; const canRespond = qt && qt.status === 'sent' && d.status === 'quote_sent';
  const idx = d ? FLOW.indexOf(d.status) : 0;
  // Shower of flowers right after submitting, and the first time the customer sees the admin's confirmation.
  const [celebrate, setCelebrate] = useState(!!done); const [justConfirmed, setJustConfirmed] = useState(false);
  useEffect(() => { const k = `${id}:confirmed`; if (d?.status === 'confirmed' && !SEEN.has(k)) { SEEN.add(k); setCelebrate(true); setJustConfirmed(true); } }, [d?.status]);
  return (
    <View style={{ flex: 1 }}>
      <Screen title="Request" back={() => (done ? r.replace('/(tabs)/requests') : r.back())} tint={C.maroon}>
        {q.isLoading ? <Skeleton h={200} /> : q.isError || !d ? <Empty title="Request not found" /> : <View style={{ maxWidth: 640, width: '100%', alignSelf: 'center' }}>
          {done && <Animated.View entering={FadeIn.duration(300)} style={{ alignItems: 'center', marginBottom: 14 }}><View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.deepGreen, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.metallicGold }}><Text style={{ color: '#FFE9A8', fontSize: 44 }}>✓</Text></View><Text style={{ fontFamily: F.display, fontSize: 28, color: C.deepGreen, marginTop: 8 }}>Request submitted</Text></Animated.View>}
          {justConfirmed && <Animated.View entering={FadeIn.duration(300)} style={{ backgroundColor: C.deepGreen, borderRadius: 18, padding: 16, marginBottom: 12, alignItems: 'center' }}><Text style={{ fontFamily: F.display, fontSize: 24, color: '#FFE9A8', textAlign: 'center' }}>Your booking is confirmed!</Text><Text style={{ fontFamily: F.body, fontSize: 13, color: '#FFF8E1', textAlign: 'center', marginTop: 4 }}>Thank you for choosing Kannan A to Z Catering. We will take care of every detail of your {d.functionType} on {d.eventDate}.</Text></Animated.View>}
          <Card><Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>REQUEST ID</Text><Text selectable style={{ fontFamily: F.display, fontSize: 28, color: C.maroon }}>{d.requestNo}</Text>
            <View style={{ alignSelf: 'flex-start', backgroundColor: STATUS[d.status].color, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 }}><Text style={{ color: '#fff', fontFamily: F.bodyBold, fontSize: 12 }}>{STATUS[d.status].label}</Text></View>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft, marginTop: 6 }}>{STATUS[d.status].hint}</Text></Card>
          <Card delay={80} style={{ marginTop: 12 }}><Text style={h}>Progress</Text>
            {FLOW.map((s, i) => <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 }}><View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: i <= idx ? C.deepGreen : C.sandal, borderWidth: 1.2, borderColor: i <= idx ? C.metallicGold : C.line, alignItems: 'center', justifyContent: 'center' }}>{i <= idx && <Text style={{ color: '#fff', fontSize: 11 }}>✓</Text>}</View><Text style={{ fontFamily: i === idx ? F.bodyBold : F.body, fontSize: 13, color: i <= idx ? C.ink : C.inkSoft }}>{STATUS[s].label}</Text></View>)}</Card>
          <Card delay={160} style={{ marginTop: 12 }}><Text style={h}>Event</Text>
            {[['Function', d.functionType], ['Date', d.eventDate], ['Time', d.eventTime], ['Venue', `${d.venueName}, ${d.venueAddress}`], ['Guests', d.guestCount], ['Food', d.foodPref]].map(([k, v]) => <View key={String(k)} style={{ flexDirection: 'row', paddingVertical: 3 }}><Text style={{ width: 80, fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{k}</Text><Text style={{ flex: 1, fontFamily: F.bodyMed, fontSize: 13, textTransform: 'capitalize' }}>{String(v)}</Text></View>)}</Card>
          {qt && <Card delay={200} style={{ marginTop: 12 }}><Text style={h}>Quotation</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{qt.quoteNo} · Version {qt.version}{qt.validUntil ? ` · Valid until ${qt.validUntil}` : ''}</Text>
            {[['Menu', qt.menuAmount], ['Additional', qt.additionalTotal], ['Service charge', qt.serviceAmount], ['Discount', -Number(qt.discountAmount)]].filter(([, v]) => Number(v) !== 0).map(([k, v]) => <View key={String(k)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}><Text style={{ fontFamily: F.body, fontSize: 13 }}>{k}</Text><Text style={{ fontFamily: F.bodyMed, fontSize: 13 }}>{inr(Number(v))}</Text></View>)}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: C.line, marginTop: 6, paddingTop: 6 }}><Text style={{ fontFamily: F.bodyBold, fontSize: 14, color: C.maroon }}>Grand total</Text><Text style={{ fontFamily: F.display, fontSize: 24, color: C.deepGreen }}>{inr(Number(qt.grandTotal))}</Text></View>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>Advance {inr(Number(qt.advanceAmount))} · Balance {inr(Number(qt.balanceAmount))}</Text>
            {qt.notes ? <Text style={{ fontFamily: F.body, fontSize: 12, marginTop: 6 }}>{qt.notes}</Text> : null}
            {qt.customerNote ? <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft, marginTop: 6 }}>Your note: {qt.customerNote}</Text> : null}
            <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              <Pressable accessibilityRole="button" onPress={openPdf}><Text style={{ fontFamily: F.bodyBold, color: C.maroon, fontSize: 13 }}>Download quotation PDF</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => sharePdf()}><Text style={{ fontFamily: F.bodyBold, color: C.maroon, fontSize: 13 }}>Share</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => sharePdf('whatsapp')}><Text style={{ fontFamily: F.bodyBold, color: '#1E8E4E', fontSize: 13 }}>WhatsApp</Text></Pressable></View>
            {canRespond && !asking && <View style={{ gap: 8, marginTop: 10 }}><GoldButton title="Approve quotation" variant="green" loading={respond.isPending} onPress={() => respond.mutate({ action: 'approve' })} /><GoldButton title="Request changes" variant="ghost" onPress={() => setAsking(true)} /></View>}
            {canRespond && asking && <View style={{ gap: 8, marginTop: 10 }}><TextInput value={note} onChangeText={setNote} multiline placeholder="What would you like changed?" style={{ borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 10, minHeight: 80, fontFamily: F.body, backgroundColor: '#fff' }} /><GoldButton title="Send request" loading={respond.isPending} disabled={note.trim().length < 3} onPress={() => respond.mutate({ action: 'changes', note: note.trim() })} /><GoldButton title="Cancel" variant="ghost" onPress={() => setAsking(false)} /></View>}
            {err ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginTop: 6 }}>{err}</Text> : null}</Card>}
          {d.paymentSummary && <Card delay={230} style={{ marginTop: 12 }}><Text style={h}>Payments</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontFamily: F.body, fontSize: 13 }}>Paid</Text><Text style={{ fontFamily: F.bodyBold, fontSize: 13, color: C.deepGreen }}>{inr(d.paymentSummary.paid)}</Text></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontFamily: F.body, fontSize: 13 }}>Balance due</Text><Text style={{ fontFamily: F.bodyBold, fontSize: 13, color: d.paymentSummary.balance > 0 ? C.maroon : C.deepGreen }}>{inr(d.paymentSummary.balance)}</Text></View>
            {d.paymentSummary.payments.map((p: any) => <Pressable key={p.id} accessibilityRole="button" onPress={() => openReceipt(p.id)} style={{ paddingVertical: 6, borderTopWidth: 0.5, borderColor: C.line, marginTop: 6 }}><Text style={{ fontFamily: F.bodyMed, fontSize: 12 }}>{p.receiptNo} · {inr(Number(p.amount))} · {p.method === 'upi' ? 'UPI' : String(p.method).replace('_', ' ')} · {p.paidOn}</Text><Text style={{ fontFamily: F.bodyBold, fontSize: 12, color: C.maroon }}>View receipt</Text></Pressable>)}
            {!d.paymentSummary.payments.length && <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft, marginTop: 4 }}>No payments recorded yet. Payments are recorded by our team when received.</Text>}</Card>}
          {d.booking && <Card delay={220} style={{ marginTop: 12 }}><Text style={h}>Booking</Text><Text style={{ fontFamily: F.bodyBold, fontSize: 14 }}>{d.booking.bookingNo}</Text><Text style={{ fontFamily: F.body, fontSize: 13, textTransform: 'capitalize' }}>{d.booking.eventDate} · {d.booking.slot}</Text></Card>}
          {d.status === 'completed' && d.booking && <Card delay={225} style={{ marginTop: 12 }}><Text style={h}>Invoice</Text><Text style={{ fontFamily: F.body, fontSize: 13, color: C.inkSoft }}>Your event is completed. Thank you for celebrating with us!</Text>
            <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              <Pressable accessibilityRole="button" onPress={openInvoice}><Text style={{ fontFamily: F.bodyBold, color: C.maroon, fontSize: 13 }}>Download invoice PDF</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => shareInvoice()}><Text style={{ fontFamily: F.bodyBold, color: C.maroon, fontSize: 13 }}>Share</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => shareInvoice('whatsapp')}><Text style={{ fontFamily: F.bodyBold, color: '#1E8E4E', fontSize: 13 }}>WhatsApp</Text></Pressable></View></Card>}
          <Card delay={240} style={{ marginTop: 12 }}><Text style={h}>Selected menu</Text>{d.package && <Tamil size={16} bold color={C.maroon}>{d.package.nameTa}</Tamil>}
            {d.items.map((i: any) => <View key={i.id} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><VegMark type={i.foodType} size={12} /><Tamil size={14}>{i.nameTa} × {i.quantity}</Tamil></View>)}
            <Text style={{ fontFamily: F.display, fontSize: 24, color: C.deepGreen, marginTop: 8 }}>{d.estimatedTotal ? `${inr(Number(d.estimatedTotal))} (estimate)` : 'Quoted after review'}</Text><Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>{d.estimateNote}</Text></Card>
          <Card delay={320} style={{ marginTop: 12 }}><Text style={h}>History</Text>{d.history.map((x: any) => <Text key={x.id} style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft, paddingVertical: 2 }}>{new Date(x.createdAt).toLocaleString()} — {STATUS[x.status].label}</Text>)}</Card>
        </View>}
      </Screen>
      {celebrate ? <FlowerFall count={28} once /> : null}
    </View>
  );
}
const h = { fontFamily: F.display, fontSize: 22, color: C.maroon, marginBottom: 6 } as const;
