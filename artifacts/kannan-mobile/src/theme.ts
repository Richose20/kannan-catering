import { Platform } from 'react-native';

export const C = {
  deepGreen: '#145A32', green: '#2E7D32', maroon: '#800000', deepRed: '#9B111E',
  gold: '#C8A951', metallicGold: '#D4AF37', cream: '#FFF8E1', sandal: '#F5E6C8',
  ink: '#2B1B12', inkSoft: '#6B5545', line: '#E6D3A8', white: '#FFFFFF', danger: '#B3261E',
};
// The native "System" face is San Francisco on Apple devices. Android keeps
// its native sans-serif faces; the browser uses its platform system font.
const system = Platform.select({ ios: 'System', android: undefined, web: 'system-ui' });
const systemMedium = Platform.select({ ios: 'System', android: 'sans-serif-medium', web: 'system-ui' });
const systemBold = Platform.select({ ios: 'System', android: 'sans-serif-bold', web: 'system-ui' });
export const F = {
  serif: systemBold, serifSemi: systemMedium, display: systemBold, displaySemi: systemMedium,
  body: system, bodyMed: systemMedium, bodyBold: systemBold,
  tamil: system, tamilBold: systemBold,
};
export const shadow = { shadowColor: '#5B3A00', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 };
export const themeFor = (t: 'veg' | 'non_veg') =>
  t === 'veg' ? { main: C.deepGreen, accent: C.green, tint: '#E8F3E4', label: 'Veg' } : { main: C.maroon, accent: C.deepRed, tint: '#F7E4E1', label: 'Non-Veg' };
export const inr = (n: number | null | undefined) => (n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN'));
