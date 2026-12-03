// Tamil panchangam computed from astronomy (astronomy-engine), for Chennai. Nothing here is hard-coded per date.
//  • Month: Sun's sidereal sign (Lahiri ayanamsa) at local sunset. A new Tamil month starts on the civil day whose sunset follows the sankranti.
//  • Tithi / Nakshatra / Paksha: taken at local sunrise.
// Values are computed, not read from a printed panchangam. Boundaries (sankranti, tithi change) can differ by a day from a printed
// almanac when they fall within minutes of sunrise or sunset, so treat as a planning aid and verify auspicious dates.
import * as A from 'astronomy-engine';
const OBS = new A.Observer(13.0827, 80.2707, 6);        // Chennai
const IST = 5.5 * 3600e3;
export const MONTHS = [
  ['Chithirai', 'சித்திரை'], ['Vaikasi', 'வைகாசி'], ['Aani', 'ஆனி'], ['Aadi', 'ஆடி'], ['Aavani', 'ஆவணி'], ['Purattasi', 'புரட்டாசி'],
  ['Aippasi', 'ஐப்பசி'], ['Karthigai', 'கார்த்திகை'], ['Margazhi', 'மார்கழி'], ['Thai', 'தை'], ['Maasi', 'மாசி'], ['Panguni', 'பங்குனி'],
] as const;
export const NAKSHATRAS = [
  ['Ashwini', 'அசுவினி'], ['Bharani', 'பரணி'], ['Karthigai', 'கார்த்திகை'], ['Rohini', 'ரோகிணி'], ['Mirugaseerisham', 'மிருகசீரிடம்'], ['Thiruvathirai', 'திருவாதிரை'],
  ['Punarpoosam', 'புனர்பூசம்'], ['Poosam', 'பூசம்'], ['Ayilyam', 'ஆயில்யம்'], ['Magam', 'மகம்'], ['Pooram', 'பூரம்'], ['Uthiram', 'உத்திரம்'], ['Hastham', 'அஸ்தம்'],
  ['Chithirai', 'சித்திரை'], ['Swathi', 'சுவாதி'], ['Visakam', 'விசாகம்'], ['Anusham', 'அனுஷம்'], ['Kettai', 'கேட்டை'], ['Moolam', 'மூலம்'], ['Pooradam', 'பூராடம்'],
  ['Uthiradam', 'உத்திராடம்'], ['Thiruvonam', 'திருவோணம்'], ['Avittam', 'அவிட்டம்'], ['Sathayam', 'சதயம்'], ['Poorattathi', 'பூரட்டாதி'], ['Uthirattathi', 'உத்திரட்டாதி'], ['Revathi', 'ரேவதி'],
] as const;
export const TITHIS = [
  ['Prathamai', 'பிரதமை'], ['Dwithiyai', 'துவிதியை'], ['Thrithiyai', 'திருதியை'], ['Chathurthi', 'சதுர்த்தி'], ['Panchami', 'பஞ்சமி'], ['Shashti', 'சஷ்டி'], ['Sapthami', 'சப்தமி'],
  ['Ashtami', 'அஷ்டமி'], ['Navami', 'நவமி'], ['Dasami', 'தசமி'], ['Ekadasi', 'ஏகாதசி'], ['Dwadasi', 'துவாதசி'], ['Thrayodasi', 'திரயோதசி'], ['Chathurdasi', 'சதுர்த்தசி'],
] as const;

const ayanamsa = (t: Date) => 23.853 + 0.013969 * ((t.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5 / 365.25);   // Lahiri
const norm = (x: number) => ((x % 360) + 360) % 360;
const sunLon = (t: Date) => A.SunPosition(t).elon;
const moonLon = (t: Date) => A.EclipticGeoMoon(t).lon;

/** Civil date in IST -> UTC instants for local midnight. */
const istMidnight = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d) - IST);
function riseSet(y: number, m: number, d: number) {
  const start = istMidnight(y, m, d);
  const sr = A.SearchRiseSet(A.Body.Sun, OBS, +1, start, 1)?.date ?? new Date(start.getTime() + 6 * 3600e3);
  const ss = A.SearchRiseSet(A.Body.Sun, OBS, -1, start, 1)?.date ?? new Date(start.getTime() + 18 * 3600e3);
  return { sr, ss };
}
const signAtSunset = (y: number, m: number, d: number) => { const { ss } = riseSet(y, m, d); return Math.floor(norm(sunLon(ss) - ayanamsa(ss)) / 30); };
const addDays = (y: number, m: number, d: number, n: number) => { const t = new Date(Date.UTC(y, m - 1, d + n)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()] as const; };

export type TamilDay = {
  date: string; tamilMonth: string; tamilMonthTa: string; tamilDay: number; tithi: string; tithiTa: string; paksha: 'Shukla' | 'Krishna'; pakshaTa: string;
  nakshatra: string; nakshatraTa: string; sunrise: string; sunset: string; weekday: string;
};
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hhmm = (d: Date) => new Date(d.getTime() + IST).toISOString().slice(11, 16);

export function tamilDay(y: number, m: number, d: number): TamilDay {
  const sign = signAtSunset(y, m, d);
  let n = 1, [py, pm, pd] = addDays(y, m, d, -1);
  while (n < 33 && signAtSunset(py, pm, pd) === sign) { n++; [py, pm, pd] = addDays(py, pm, pd, -1); }
  const { sr, ss } = riseSet(y, m, d);
  const elong = norm(moonLon(sr) - sunLon(sr)), tn = Math.floor(elong / 12) + 1;           // 1..30
  const idx = (tn - 1) % 15, isFull = tn === 15, isNew = tn === 30;
  const [tith, tithTa] = isFull ? ['Pournami', 'பௌர்ணமி'] : isNew ? ['Amavasai', 'அமாவாசை'] : TITHIS[idx];
  const nk = NAKSHATRAS[Math.floor(norm(moonLon(sr) - ayanamsa(sr)) / (360 / 27))];
  return {
    date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, tamilMonth: MONTHS[sign][0], tamilMonthTa: MONTHS[sign][1], tamilDay: n,
    tithi: tith, tithiTa: tithTa, paksha: tn <= 15 ? 'Shukla' : 'Krishna', pakshaTa: tn <= 15 ? 'வளர்பிறை' : 'தேய்பிறை',
    nakshatra: nk[0], nakshatraTa: nk[1], sunrise: hhmm(sr), sunset: hhmm(ss), weekday: WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
  };
}
export function tamilMonthGrid(year: number, month: number): TamilDay[] {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => tamilDay(year, month, i + 1));
}
