import { config } from '../config.js';
import { getFlag, setFlag } from './flags.js';
/* Business details printed in the header of every quotation, invoice and receipt. Edited by the admin in Settings → Business profile.
   The Kannan A to Z logo is always printed (original artwork, never changed); everything else here is editable text. */
export type Business = { name: string; tagline: string; address: string; phone: string; whatsapp: string; email: string; website: string; gstin: string; fssai: string;
  bankName: string; accountName: string; accountNo: string; ifsc: string; upi: string; quotationFooter: string; invoiceNotes: string; invoiceTerms: string };
export const BUSINESS_KEYS = ['name', 'tagline', 'address', 'phone', 'whatsapp', 'email', 'website', 'gstin', 'fssai', 'bankName', 'accountName', 'accountNo', 'ifsc', 'upi', 'quotationFooter', 'invoiceNotes', 'invoiceTerms'] as const;
export const defaults = (): Business => ({ name: config.business.name, tagline: 'Premium South Indian Wedding Catering', address: config.business.address, phone: config.business.phone, whatsapp: '', email: config.business.email, website: '', gstin: '', fssai: config.business.fssai,
  bankName: '', accountName: '', accountNo: '', ifsc: '', upi: '', quotationFooter: '', invoiceNotes: 'Thank you for choosing us for your celebration!', invoiceTerms: 'Balance, if any, is payable on receipt of this invoice.' });
export async function getBusiness(): Promise<Business> {
  let saved: any = {}; try { saved = JSON.parse((await getFlag('business_profile')) ?? '{}'); } catch { /* ignore */ }
  const d = defaults(); const out: any = { ...d };
  for (const k of BUSINESS_KEYS) if (typeof saved[k] === 'string') out[k] = saved[k];
  if (!String(out.name).trim()) out.name = d.name;
  return out;
}
export async function saveBusiness(p: Partial<Business>) { const cur = await getBusiness(); const next: any = { ...cur }; for (const k of BUSINESS_KEYS) if (typeof (p as any)[k] === 'string') next[k] = (p as any)[k].trim(); await setFlag('business_profile', JSON.stringify(next)); return getBusiness(); }
