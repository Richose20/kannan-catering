export const C = {
  deepGreen: '#145A32', green: '#2E7D32', maroon: '#800000', deepRed: '#9B111E',
  gold: '#C8A951', metallicGold: '#D4AF37', cream: '#FFF8E1', sandal: '#F5E6C8',
  ink: '#2B1B12', inkSoft: '#6B5545', line: '#E6D3A8', white: '#FFFFFF', danger: '#B3261E',
};
export const F = {
  serif: 'PlayfairDisplay_700Bold', serifSemi: 'PlayfairDisplay_600SemiBold', display: 'PlayfairDisplay_700Bold', displaySemi: 'PlayfairDisplay_600SemiBold',
  body: 'Poppins_400Regular', bodyMed: 'Poppins_500Medium', bodyBold: 'Poppins_600SemiBold',
  tamil: 'NotoSansTamil_500Medium', tamilBold: 'NotoSansTamil_700Bold',
};
export const shadow = { shadowColor: '#5B3A00', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 };
export const themeFor = (t: 'veg' | 'non_veg') =>
  t === 'veg' ? { main: C.deepGreen, accent: C.green, tint: '#E8F3E4', label: 'Veg' } : { main: C.maroon, accent: C.deepRed, tint: '#F7E4E1', label: 'Non-Veg' };
export const inr = (n: number | null | undefined) => (n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN'));
