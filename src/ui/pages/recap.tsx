/** Rückblick als Story mit teilbarem Bild, darunter die Erfolge. */
import { useEffect, useState } from 'react';
import { fmtTime, t } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Achievement, Recap } from '../../core/engine/recap';
import { Card } from './common';

interface Reply { periods: string[]; recap: Recap; achievements: Achievement[] }
interface Slide { color: string; top: string; big: string; bottom: string }
const COLORS = ['#35e0c2', '#ffb020', '#ff5fa2', '#8b7bff', '#3ddc84', '#ff6b4a', '#4ab8ff'];

const periodName = (lang: 'de' | 'en', p: string) => p === 'all' ? t(lang, 'rc_all') : p.length === 4 ? p : new Date(p + '-15').toLocaleDateString(lang, { month: 'long', year: 'numeric' });
const date = (lang: string, d: string) => new Date(d + 'T12:00').toLocaleDateString(lang);
const car = (name: string) => name.replace(/\s*#\d+.*$/, '');

function slides(lang: 'de' | 'en', r: Recap): Slide[] {
  const out: Omit<Slide, 'color'>[] = [{ top: t(lang, 'rc_intro'), big: periodName(lang, r.period), bottom: t(lang, 'rc_go') },
    { top: t(lang, 'rc_youDrove'), big: `${Math.round(r.km).toLocaleString(lang)} km`, bottom: t(lang, 'rc_kmSub', [(r.km / 13.626).toFixed(0)]) },
    { top: t(lang, 'rc_time'), big: r.sec >= 5400 ? `${(r.sec / 3600).toFixed(1)} h` : `${Math.round(r.sec / 60)} min`, bottom: t(lang, 'rc_timeSub', [r.laps, r.sessions, r.days]) }];
  if (r.topTrack) out.push({ top: t(lang, 'rc_track'), big: r.topTrack.name, bottom: t(lang, 'rc_trackSub', [r.topTrack.laps, r.topTrack.best ? fmtTime(r.topTrack.best) : '–']) });
  if (r.topCar) out.push({ top: t(lang, 'rc_car'), big: car(r.topCar.name), bottom: t(lang, 'rc_carSub', [r.topCar.laps, r.cars]) });
  if (r.improved) out.push({ top: t(lang, 'rc_improved'), big: `−${r.improved.gain.toFixed(2)} s`, bottom: `${r.improved.track}: ${fmtTime(r.improved.from)} → ${fmtTime(r.improved.to)}` });
  if (r.bigDay) out.push({ top: t(lang, 'rc_day'), big: date(lang, r.bigDay.date), bottom: t(lang, 'rc_daySub', [r.bigDay.laps, Math.round(r.bigDay.km)]) });
  if (r.type) out.push({ top: t(lang, 'rc_type'), big: t(lang, 'rc_type_' + r.type), bottom: r.clean !== null ? t(lang, 'rc_clean', [Math.round(r.clean * 100)]) : '' });
  return out.map((s, i) => ({ ...s, color: COLORS[i % COLORS.length] }));
}

/** Zusammenfassung als Bild zum Speichern und Teilen */
function picture(lang: 'de' | 'en', r: Recap, done: number) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d')!;
  g.fillStyle = '#070a0e'; g.fillRect(0, 0, 1080, 1350);
  COLORS.forEach((col, i) => { g.fillStyle = col; g.fillRect(80 + i * 132, 70, 120, 18); });
  const text = (s: string, y: number, size: number, color: string, x = 80) => {
    g.fillStyle = color;
    for (let px = size; px > 14; px -= 2) { g.font = `bold ${px}px "Segoe UI", sans-serif`; if (g.measureText(s).width <= 1080 - x - 80) break; }
    g.fillText(s, x, y);
  };
  text('TELEMU', 180, 60, '#35e0c2'); text(`${t(lang, 'rc_title')} ${periodName(lang, r.period)}`, 260, 54, '#fff');
  const rows: [string, string][] = [
    [t(lang, 'rc_youDrove'), `${Math.round(r.km).toLocaleString(lang)} km · ${r.laps} ${t(lang, 'laps')}`],
    [t(lang, 'rc_track'), r.topTrack?.name ?? '–'], [t(lang, 'rc_car'), r.topCar ? car(r.topCar.name) : '–'],
    [t(lang, 'rc_improved'), r.improved ? `−${r.improved.gain.toFixed(2)} s · ${r.improved.track}` : '–'],
    [t(lang, 'rc_type'), r.type ? t(lang, 'rc_type_' + r.type) : '–'], [t(lang, 'rc_ach'), String(done)]];
  rows.forEach(([k, v], i) => { text(k, 380 + i * 155, 32, COLORS[i]); text(v, 440 + i * 155, 58, '#fff'); });
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `Telemu Rueckblick ${r.period}.png`; a.click();
}

export function RecapPage({ lang, snap }: PageProps) {
  const [period, setPeriod] = useState('');
  const [data, setData] = useState<Reply | null>(null);
  const [at, setAt] = useState(-1);
  const driven = snap?.laps.length ?? 0;
  useEffect(() => { void call<Reply>('recap', period).then(setData); }, [period, driven]);
  const list = data?.recap.laps ? slides(lang, data.recap) : [];
  useEffect(() => {
    if (at < 0 || at >= list.length - 1) return;
    const timer = setTimeout(() => setAt(at + 1), 4500);
    return () => clearTimeout(timer);
  }, [at, list.length]);
  if (!data) return null;
  if (!data.periods.length) return <Card title={t(lang, 'recap')} wide><p>{t(lang, 'empty')}</p></Card>;
  const a = data.achievements, done = a.filter((x) => x.done).length, slide = list[at];
  // je Erfolg nur die höchste geschaffte und die nächste offene Stufe
  const shown = a.filter((x) => x.done ? !a.some((y) => y.id === x.id && y.tier > x.tier && y.done) : !a.some((y) => y.id === x.id && y.tier < x.tier && !y.done));
  return (
    <div className="cards">
      <Card title={t(lang, 'rc_title')} wide>
        <div className="toolbar">
          <select value={data.recap.period} onChange={(e) => { setPeriod(e.target.value); setAt(-1); }}>{data.periods.map((p) => <option key={p} value={p}>{periodName(lang, p)}</option>)}</select>
          <button className="primary" disabled={!list.length} onClick={() => setAt(0)}>▶ {t(lang, 'rc_start')}</button>
          <button disabled={!list.length} onClick={() => picture(lang, data.recap, done)}>{t(lang, 'rc_picture')}</button>
        </div>
        {slide && <div className="story" style={{ background: slide.color }} onClick={() => setAt(at + 1 < list.length ? at + 1 : -1)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Escape') setAt(-1); else if (e.key === 'ArrowLeft') setAt(Math.max(0, at - 1)); else setAt(at + 1 < list.length ? at + 1 : -1); }}>
          <div className="story-bars">{list.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>
          <div className="story-body" key={at}><p>{slide.top}</p><strong>{slide.big}</strong><p>{slide.bottom}</p></div>
        </div>}
      </Card>
      <Card title={`${t(lang, 'rc_ach')} · ${done} / ${a.length}`} wide>
        <div className="achs">{shown.map((x) => (
          <div key={x.id + x.tier} className={'ach' + (x.done ? ' done' : '')}>
            <b>{x.done ? '★' : '☆'} {t(lang, 'ac_' + x.id)}{a.filter((y) => y.id === x.id).length > 1 ? ' ' + 'I'.repeat(x.tier).replace('IIII', 'IV') : ''}</b>
            <span>{t(lang, 'ad_' + x.id, [x.goal])}</span>
            {x.done ? <small>{date(lang, x.done)}</small> : <><progress value={x.value} max={x.goal} /><small>{x.id === 'steady' ? '' : `${Math.floor(x.value)} / ${x.goal}`}</small></>}
          </div>
        ))}</div>
      </Card>
    </div>
  );
}
