export const STATUS: Record<string, { label: string; color: string; hint: string }> = {
  submitted: { label: 'Request received', color: '#B26A00', hint: 'Our team will review your request.' },
  under_review: { label: 'Under review', color: '#1565C0', hint: 'We are preparing your quotation.' },
  quote_sent: { label: 'Quote sent', color: '#6A1B9A', hint: 'Please review your quotation.' },
  changes_requested: { label: 'Changes requested', color: '#B26A00', hint: 'We are revising your quotation.' },
  quote_approved: { label: 'Quote approved', color: '#2E7D32', hint: 'Waiting for final confirmation from us.' },
  confirmed: { label: 'Booking confirmed', color: '#145A32', hint: 'Your date is booked.' },
  completed: { label: 'Completed', color: '#455A64', hint: 'Thank you for choosing us.' },
  cancelled: { label: 'Cancelled', color: '#B3261E', hint: '' },
};
export const FLOW = ['submitted', 'under_review', 'quote_sent', 'quote_approved', 'confirmed'];
