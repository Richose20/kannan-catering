import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from './api';
export type Pkg = { id: number; code: string; nameTa: string; foodType: 'veg' | 'non_veg'; priceBasis: 'per_plate' | 'fixed'; price: number | null; featured: boolean; popular: boolean; categoryCode: string | null; categoryName: string | null; imageUrl: string | null };
export type Dish = { id: number; nameTa: string; foodType: 'veg' | 'non_veg'; price: number | null; categoryCode: string | null; categoryName: string | null; imageUrl: string | null; packageCount: number };
export type Cat = { id: number; code: string; nameEn: string; nameTa: string | null };
const qs = (o: Record<string, string | undefined>) => { const p = Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&'); return p ? '?' + p : ''; };
export const useCategories = () => useQuery({ queryKey: ['cats'], queryFn: () => api<Cat[]>('/menu/categories'), staleTime: Infinity });
export const usePackages = (o: { type?: string; category?: string; q?: string; featured?: string } = {}) => useQuery({ queryKey: ['pkgs', o], queryFn: () => api<Pkg[]>('/menu/packages' + qs(o)), placeholderData: keepPreviousData });
export const useDishes = (o: { type?: string; category?: string; q?: string; popular?: string; limit?: string } = {}) => useQuery({ queryKey: ['dishes', o], queryFn: () => api<Dish[]>('/menu/dishes' + qs(o)), placeholderData: keepPreviousData });
