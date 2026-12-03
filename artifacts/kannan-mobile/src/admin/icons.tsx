// Native port of the uploaded admin icons.tsx (same 24px stroke paths).
import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const f = (c: string) => c;
const P = (c: string): Record<string, ReactNode> => ({
  dashboard: <><Rect x="3" y="3" width="8" height="8" rx="2.4" /><Rect x="13" y="3" width="8" height="5" rx="2.4" /><Rect x="13" y="10" width="8" height="11" rx="2.4" /><Rect x="3" y="13" width="8" height="8" rx="2.4" /></>,
  requests: <><Rect x="5" y="3.5" width="14" height="17.5" rx="3" /><Path d="M9 3.5h6v2.5H9z" /><Path d="M9 11h6M9 15h4" /></>,
  calendar: <><Rect x="3.5" y="5" width="17" height="15.5" rx="3.4" /><Path d="M3.5 10h17M8 3v4M16 3v4" /><Circle cx="8.5" cy="14.5" r=".9" fill={f(c)} /><Circle cx="12" cy="14.5" r=".9" fill={c} /><Circle cx="15.5" cy="14.5" r=".9" fill={c} /></>,
  tamil: <><Path d="M12 3c1.2 3 3 4.8 6 6-3 1.2-4.8 3-6 6-1.2-3-3-4.8-6-6 3-1.2 4.8-3 6-6z" /><Path d="M18 15.5c.5 1.4 1.1 2 2.5 2.5-1.4.5-2 1.1-2.5 2.5-.5-1.4-1.1-2-2.5-2.5 1.4-.5 2-1.1 2.5-2.5z" /></>,
  bookings: <><Path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.2a2 2 0 0 0 0 3.6V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.2a2 2 0 0 0 0-3.6z" /><Path d="m9.5 12 1.8 1.8 3.4-3.6" /></>,
  payments: <><Rect x="3" y="5.5" width="18" height="13" rx="3.4" /><Path d="M3 10h18" /><Path d="M7 15h3" /></>,
  expenses: <><Path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6z" /><Path d="M9 8.5h6M9 12h6" /></>,
  reports: <><Path d="M4 20.5h16" /><Rect x="5" y="11" width="3.4" height="7" rx="1.2" /><Rect x="10.3" y="6" width="3.4" height="12" rx="1.2" /><Rect x="15.6" y="9" width="3.4" height="9" rx="1.2" /></>,
  menu: <><Path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M5 3v7a2 2 0 0 0 2 2" /><Path d="M17 21V3c-2.4 1.6-3.5 4.3-3.5 7.5 0 1.6 1 2.5 2 2.5h1.5" /></>,
  customers: <><Circle cx="9" cy="8.5" r="3.4" /><Path d="M2.8 20c.4-3.5 3-5.5 6.2-5.5s5.8 2 6.2 5.5" /><Circle cx="17.2" cy="9.5" r="2.5" /><Path d="M17.5 14.6c2.3.1 3.7 1.7 4 4.4" /></>,
  settings: <><Path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><Circle cx="15" cy="7" r="2.2" /><Circle cx="9" cy="17" r="2.2" /></>,
  staff: <><Rect x="4" y="4" width="16" height="16.5" rx="3.4" /><Circle cx="12" cy="10.5" r="2.6" /><Path d="M7.5 17.5c.6-2 2.4-3 4.5-3s3.9 1 4.5 3" /></>,
  more: <><Circle cx="6" cy="12" r="1.5" fill={c} /><Circle cx="12" cy="12" r="1.5" fill={c} /><Circle cx="18" cy="12" r="1.5" fill={c} /></>,
  logout: <Path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M19 12H9" />,
  sun: <><Circle cx="12" cy="12" r="4" /><Path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></>,
  bell: <><Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><Path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  clock: <><Circle cx="12" cy="12" r="8.5" /><Path d="M12 7.5V12l3 2" /></>,
  check: <><Circle cx="12" cy="12" r="8.5" /><Path d="m8.5 12.3 2.4 2.4 4.6-5" /></>,
  star: <Path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4 6.9 19.2l1-5.6-4.1-4 5.7-.8z" />,
  users: <><Circle cx="9" cy="8.5" r="3.2" /><Path d="M3 19c.5-3.4 3-5 6-5s5.5 1.6 6 5" /><Circle cx="17" cy="9.5" r="2.4" /><Path d="M16.5 14.2c2.4 0 4 1.2 4.5 3.8" /></>,
  trend: <><Path d="M3.5 17 9 11.5l3.5 3.5 7.5-8" /><Path d="M15 7h5v5" /></>,
  percent: <><Path d="M18 6 6 18" /><Circle cx="7.5" cy="7.5" r="2.2" /><Circle cx="16.5" cy="16.5" r="2.2" /></>,
  plate: <><Path d="M4 15a8 8 0 0 1 16 0z" /><Path d="M2.5 18h19M12 7V5.5" /></>,
  bolt: <Path d="M13 3 5 13.5h6L10.5 21 19 10h-6z" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  chevron: <Path d="m9 6 6 6-6 6" />,
  back: <Path d="m15 6-6 6 6 6" />,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  money: <><Rect x="3" y="6.5" width="18" height="11" rx="3" /><Circle cx="12" cy="12" r="2.6" /></>,
  chart: <Path d="M5 20V11M12 20V5M19 20v-8" />,
  rupee: <Path d="M7 5h10M7 9h10M7 5c5 0 6 2 6 4s-1.5 4-6 4l7 6.5" />,
});
export const Icon = ({ n, size = 22, color = '#23231A' }: { n: string; size?: number; color?: string }) => {
  const p = P(color);
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">{p[n] ?? p.dashboard}</Svg>;
};
