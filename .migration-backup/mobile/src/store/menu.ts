import { create } from 'zustand';
// "Selected menu": the customer's package + extra/custom dishes, kept until the request is submitted.
export type SelDish = { dishId: number; nameTa: string; foodType: 'veg' | 'non_veg'; price: number | null; quantity: number; isExtra: boolean };
export type SelPackage = { id: number; nameTa: string; price: number | null; priceBasis: 'per_plate' | 'fixed'; foodType: 'veg' | 'non_veg' };
type S = {
  pkg: SelPackage | null; dishes: Record<number, SelDish>; guests: number;
  setPackage: (p: SelPackage | null) => void; addDish: (d: Omit<SelDish, 'quantity'>) => void; setQty: (id: number, q: number) => void;
  removeDish: (id: number) => void; setGuests: (n: number) => void; clear: () => void;
};
export const useMenu = create<S>((set) => ({
  pkg: null, dishes: {}, guests: 100,
  setPackage: (pkg) => set({ pkg }),
  addDish: (d) => set((s) => ({ dishes: { ...s.dishes, [d.dishId]: { ...d, quantity: (s.dishes[d.dishId]?.quantity ?? 0) + 1 } } })),
  setQty: (id, q) => set((s) => { const dishes = { ...s.dishes }; if (q <= 0) delete dishes[id]; else dishes[id] = { ...dishes[id], quantity: Math.min(q, 1000) }; return { dishes }; }),
  removeDish: (id) => set((s) => { const dishes = { ...s.dishes }; delete dishes[id]; return { dishes }; }),
  setGuests: (guests) => set({ guests }),
  clear: () => set({ pkg: null, dishes: {}, guests: 100 }),
}));
export const estimate = (pkg: SelPackage | null, dishes: SelDish[], guests: number) => {
  let total = pkg?.price ? pkg.price * (pkg.priceBasis === 'per_plate' ? guests : 1) : 0, unpriced = !pkg && dishes.length > 0;
  for (const d of dishes) { if (d.price) total += d.price * d.quantity; else unpriced = true; }
  return { total, unpriced, hasAny: !!pkg || dishes.length > 0 };
};
