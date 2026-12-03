import nodemailer from 'nodemailer';
import { pool } from '../db/client.js';
import { config } from '../config.js';

const smtpReady = !!(config.smtp.host && config.smtp.from);
const transport = smtpReady ? nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465, auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined }) : null;
export const channels = { push: true, email: smtpReady };
/** Sends one e-mail (optionally with a PDF attached) and records it in the outbox. Returns false when SMTP is not configured. */
export async function sendMail(userId: number | null, to: string, subject: string, text: string, attachment?: { filename: string; content: Buffer }) {
  const ob = await pool.query(`insert into email_outbox (user_id, to_email, subject, body, status) values ($1,$2,$3,$4,'pending') returning id`, [userId, to, subject, text]);
  if (!transport) return { sent: false as const, reason: 'E-mail is not configured on the server (set SMTP_HOST and SMTP_FROM).' };
  try { await transport.sendMail({ from: config.smtp.from, to, subject, text, attachments: attachment ? [{ filename: attachment.filename, content: attachment.content, contentType: 'application/pdf' }] : [] });
    await pool.query(`update email_outbox set status='sent', sent_at=now() where id=$1`, [ob.rows[0].id]); return { sent: true as const }; }
  catch (e: any) { await pool.query(`update email_outbox set status='failed', error=$2 where id=$1`, [ob.rows[0].id, String(e?.message ?? e).slice(0, 300)]); return { sent: false as const, reason: 'The e-mail could not be sent: ' + String(e?.message ?? e).slice(0, 120) }; }
}

async function sendExpoPush(msgs: { to: string; title: string; body: string; data?: object }[]) {
  if (!msgs.length) return [] as { token: string; dead: boolean }[];
  const out: { token: string; dead: boolean }[] = [];
  for (let i = 0; i < msgs.length; i += 100) {
    const chunk = msgs.slice(i, i + 100);
    try {
      const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(chunk.map((m) => ({ ...m, sound: 'default' }))) });
      const j: any = await r.json();
      (j.data ?? []).forEach((t: any, k: number) => out.push({ token: chunk[k].to, dead: t.status === 'error' && t.details?.error === 'DeviceNotRegistered' }));
    } catch { /* network failure: leave undelivered, retried next tick */ throw new Error('push unreachable'); }
  }
  return out;
}

/** Delivers undelivered in-app notifications as push (Expo) and email (SMTP, when configured). Safe to call repeatedly. */
export async function flushNotifications(limit = 50) {
  const { rows } = await pool.query(`select n.id, n.user_id, n.title, n.body, n.request_id, u.email from notifications n join users u on u.id=n.user_id
    where n.delivered_at is null and n.created_at > now() - interval '2 days' order by n.id limit $1`, [limit]);
  if (!rows.length) return { delivered: 0 };
  const tokens = await pool.query(`select user_id, token from push_tokens where user_id = any($1::int[])`, [[...new Set(rows.map((r) => r.user_id))]]);
  const byUser = new Map<number, string[]>(); tokens.rows.forEach((t) => byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t.token]));
  const msgs = rows.flatMap((n) => (byUser.get(n.user_id) ?? []).map((to) => ({ to, title: n.title, body: n.body, data: { requestId: n.request_id } })));
  let results: { token: string; dead: boolean }[] = [];
  try { results = await sendExpoPush(msgs); } catch { return { delivered: 0, retry: true }; }
  const dead = results.filter((r) => r.dead).map((r) => r.token); if (dead.length) await pool.query(`delete from push_tokens where token = any($1::text[])`, [dead]);
  for (const n of rows) {
    if (n.email) {
      const ob = await pool.query(`insert into email_outbox (user_id, to_email, subject, body, status) values ($1,$2,$3,$4,$5) returning id`, [n.user_id, n.email, n.title, n.body, transport ? 'pending' : 'pending']);
      if (transport) {
        try {
          let att: any[] = []; if (n.title === 'Your quotation is ready' && n.request_id) { const { quotationPdfForRequest } = await import('./quotePdf.js'); const f = await quotationPdfForRequest(n.request_id).catch(() => null); if (f) att = [{ filename: f.name, content: f.pdf, contentType: 'application/pdf' }]; }
          if (n.title === 'Your invoice is ready' && n.request_id) { const { invoiceForBooking } = await import('./invoicePdf.js'); const bk = await pool.query(`select id from bookings where request_id=$1 and status='completed'`, [n.request_id]); const inv = bk.rows[0] ? await invoiceForBooking(bk.rows[0].id).catch(() => null) : null; if (inv) att = [{ filename: inv.name, content: await inv.pdf(), contentType: 'application/pdf' }]; }
          await transport.sendMail({ from: config.smtp.from, to: n.email, subject: `${n.title} — ${config.business.name}`, text: n.body, attachments: att }); await pool.query(`update email_outbox set status='sent', sent_at=now() where id=$1`, [ob.rows[0].id]); }
        catch (e: any) { await pool.query(`update email_outbox set status='failed', error=$2 where id=$1`, [ob.rows[0].id, String(e?.message ?? e).slice(0, 300)]); }
      }
    }
  }
  await pool.query(`update notifications set delivered_at = now() where id = any($1::int[])`, [rows.map((r) => r.id)]);
  return { delivered: rows.length };
}
export function startDispatcher() { const t = setInterval(() => flushNotifications().catch(() => {}), 15_000); t.unref(); return t; }
