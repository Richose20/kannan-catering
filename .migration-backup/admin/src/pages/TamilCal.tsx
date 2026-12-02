import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get } from '../api';
import { Err, Loading } from '../ui';
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export default function TamilCal() {
  const now = new Date(); const [y, setY] = useState(now.getFullYear()); const [m, setM] = useState(now.getMonth() + 1);
  const q = useQuery({ queryKey: ['tcal', y, m], queryFn: () => get(`/admin/tamil-calendar?year=${y}&month=${m}`) });
  const step = (n: number) => { const d = new Date(y, m - 1 + n, 1); setY(d.getFullYear()); setM(d.getMonth() + 1); };
  const days: any[] = q.data?.days ?? []; const off = days.length ? (new Date(days[0].date + 'T00:00:00').getDay() + 6) % 7 : 0; const today = new Date().toISOString().slice(0, 10);
  const tm = [...new Set(days.map((d) => d.tamilMonth + '|' + d.tamilMonthTa))].map((s) => s.split('|'));
  return <div className="stack"><h1>Tamil Calendar</h1>
    <div className="between wrap"><div className="row"><button className="btn" onClick={() => step(-1)} aria-label="Previous">‹</button><button className="btn" onClick={() => { setY(now.getFullYear()); setM(now.getMonth() + 1); }}>Today</button><button className="btn" onClick={() => step(1)} aria-label="Next">›</button></div>
      <h2 className="calt">{MON[m - 1]} {y}{tm.length > 0 && <span className="ta small"> · {tm.map(([e, t]) => `${e} (${t})`).join(' / ')}</span>}</h2></div>
    {q.data?.note && <div className="alert info">{q.data.note}</div>}<Err e={q.error} />{q.isLoading && <Loading />}
    {days.length > 0 && <div className="month tamil">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="dow">{d}</div>)}{Array.from({ length: off }, (_, i) => <div key={'o' + i} className="cell other" />)}
      {days.map((d) => <div key={d.date} className={`cell ${d.date === today ? 'today' : ''}`}><div className="dn">{Number(d.date.slice(8))}<span className="tn ta">{d.tamilDay === 1 ? `${d.tamilMonthTa} 1` : d.tamilDay}</span></div>
        <div className="small ta">{d.tithiTa}</div><div className="small ta muted">{d.nakshatraTa}</div><div className="small muted">{d.paksha}</div></div>)}</div>}
    {days.length > 0 && <p className="muted small">Each cell: Gregorian date, Tamil day (month name on day 1), tithi, nakshatra (taken at sunrise) and paksha. Sunrise {days[0].sunrise}, sunset {days[0].sunset} on the 1st (Chennai).</p>}
  </div>;
}
