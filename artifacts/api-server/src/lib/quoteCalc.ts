import { z } from 'zod';
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const quoteInput = z.object({
  pricingMode: z.enum(['per_plate', 'per_guest', 'fixed_package', 'custom']),
  rate: z.number().min(0).max(100_000_000),               // per plate / per guest / package price / custom total
  guests: z.number().int().min(1).max(50_000),
  additionalCharges: z.array(z.object({ description: z.string().trim().min(1).max(120), amount: z.number().min(0).max(100_000_000) })).max(30).default([]),
  serviceType: z.enum(['percent', 'fixed']).default('percent'), serviceValue: z.number().min(0).max(100_000_000).default(0),
  discountType: z.enum(['percent', 'fixed']).default('fixed'), discountValue: z.number().min(0).max(100_000_000).default(0),
  advanceType: z.enum(['percent', 'fixed']).default('percent'), advanceValue: z.number().min(0).max(100_000_000).default(0),
  notes: z.string().trim().max(2000).optional(), terms: z.string().trim().max(4000).optional(),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
}).refine((v) => !(v.serviceType === 'percent' && v.serviceValue > 100) && !(v.discountType === 'percent' && v.discountValue > 100) && !(v.advanceType === 'percent' && v.advanceValue > 100), { message: 'Percentages cannot exceed 100' });
export type QuoteInput = z.infer<typeof quoteInput>;

/** menu = rate x guests (per plate / per guest) | rate (fixed package / custom).  subtotal = menu + extras.
 *  service = % or fixed of subtotal.  discount = % or fixed of subtotal.  grand = subtotal + service - discount.  balance = grand - advance. */
export function calcQuote(q: QuoteInput) {
  const menuAmount = r2(q.pricingMode === 'per_plate' || q.pricingMode === 'per_guest' ? q.rate * q.guests : q.rate);
  const additionalTotal = r2(q.additionalCharges.reduce((s, c) => s + c.amount, 0));
  const subtotal = r2(menuAmount + additionalTotal);
  const serviceAmount = r2(q.serviceType === 'percent' ? (subtotal * q.serviceValue) / 100 : q.serviceValue);
  const discountAmount = Math.min(subtotal + serviceAmount, r2(q.discountType === 'percent' ? (subtotal * q.discountValue) / 100 : q.discountValue));
  const grandTotal = r2(subtotal + serviceAmount - discountAmount);
  const advanceAmount = Math.min(grandTotal, r2(q.advanceType === 'percent' ? (grandTotal * q.advanceValue) / 100 : q.advanceValue));
  return { menuAmount, additionalTotal, subtotal, serviceAmount, discountAmount, grandTotal, advanceAmount, balanceAmount: r2(grandTotal - advanceAmount) };
}
