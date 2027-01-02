/** Runden-Film: zwei Pixel-Autos auf der Strecke, dazu Eingaben, Abstand und ein freies Diagramm. */
import { useEffect, useMemo, useState } from 'react';
import { t, fmtTime, type Lang } from '../i18n';
import type { Sample } from '../../core/types';
import type { Corner } from '../../core/engine/analysis';
import { heading, sampleAt } from '../../core/engine/replay';
import { Card } from './common';

const REF = '#35e0c2', OWN = '#ffb020';

/** Eigenes Pixel-Auto von oben, Nase nach rechts, 9×5 Kästchen. */
const PIXELS = ['.kk...kk.', 'bbbbbbbb.', 'bbwwbbbbb', 'bbbbbbbb.', '.kk...kk.'];
function PixelCar({ x, y, angle, color, size }: { x: number; y: number; angle: number; color: string; size: number }) {
  const u = size / 9;
  return <g transform={`translate(${x} ${y}) rotate(${angle}) translate(${-size / 2} ${-u * 2.5})`} shapeRendering="crispEdges">
    {PIXELS.flatMap((row, j) => [...row].map((c, i) => (c === '.' ? null : <rect key={`${i}.${j}`} x={i * u} y={j * u} width={u * 1.05} height={u * 1.05} fill={c === 'k' ? '#05070a' : c === 'w' ? '#dff6ff' : color} />)))}
  </g>;
}
const path = (s: Sample[]) => s.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${(-p.z).toFixed(1)}`).join('');

function Inputs({ lang, s, color, label }: { lang: Lang; s: Sample; color: string; label: string }) {
  return <div className="rp-hud" style={{ borderColor: color }}>
    <b style={{ color }}>{label}</b>
    <div className="rp-bar"><small>{t(lang, 'throttle')}</small><i><em style={{ width: `${s.th * 100}%`, background: '#3ddc84' }} /></i></div>
    <div className="rp-bar"><small>{t(lang, 'brake')}</small><i><em style={{ width: `${s.br * 100}%`, background: '#ff5a5f' }} /></i></div>
    <div className="rp-nums"><span><b>{s.g > 0 ? s.g : s.g < 0 ? 'R' : 'N'}</b><small>{t(lang, 'gear')}</small></span><span><b>{Math.round(s.v)}</b><small>km/h</small></span><span><b>{Math.round(s.rpm)}</b><small>rpm</small></span></div>
  </div>;
}

export function Replay({ lang, refLap, own, delta, corners }: { lang: Lang; refLap: Sample[]; own: Sample[]; delta: { d: number; dt: number }[]; corners: Corner[] }) {
  const end = Math.max(refLap[refLap.length - 1].t, own[own.length - 1].t);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [follow, setFollow] = useState(true);
  useEffect(() => { setTime(0); setPlaying(false); }, [refLap, own]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), frame = requestAnimationFrame(function step(now) {
      const gone = ((now - last) / 1000) * speed; last = now;
      setTime((x) => { if (x + gone >= end) { setPlaying(false); return end; } return x + gone; });
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, end]);

  const shape = useMemo(() => {
    const xs = refLap.map((s) => s.x), ys = refLap.map((s) => -s.z);
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
    // Bremsstellen der eigenen Runde als rote Stücke
    let brakes = '', on = false;
    for (const p of own) { if (p.br > 0.1) brakes += `${on ? 'L' : 'M'}${p.x.toFixed(1)} ${(-p.z).toFixed(1)}`; on = p.br > 0.1; }
    return { x, y, w, h, brakes, ref: path(refLap), own: path(own) };
  }, [refLap, own]);

  const me = sampleAt(own, time), ghost = sampleAt(refLap, time);
  const diff = [...delta].reverse().find((p) => p.d <= me.d)?.dt ?? 0;
  const metres = Math.round(me.d - ghost.d);
  const span = follow ? 140 : Math.max(shape.w, shape.h) * 1.1;
  const cx = follow ? me.x : shape.x + shape.w / 2, cy = follow ? -me.z : shape.y + shape.h / 2;
  const view = `${cx - span / 2} ${cy - span * 0.3} ${span} ${span * 0.6}`;
  const unit = span / 140;
  const now = corners.findIndex((c, i) => me.d >= c.from - 60 && me.d < (corners[i + 1]?.from ?? Infinity) - 60);
  const jump = (i: number) => { const c = corners[(i + corners.length) % corners.length]; setTime(Math.max(0, sampleAt(own, c.from - 80, 'd').t)); };
  const pad = Math.max(shape.w, shape.h) * 0.06;

  return (
    <Card title={t(lang, 'rpTitle')} wide>
      <p><span style={{ color: OWN }}>■ {t(lang, 'cmpLap')}</span> · <span style={{ color: REF }}>■ {t(lang, 'refLap')}</span> · <span style={{ color: '#ff5a5f' }}>■ {t(lang, 'brake')}</span></p>
      <div className="rp-stage">
        <svg className="rp-track" viewBox={view}>
          <path d={shape.ref} fill="none" stroke="#1c2633" strokeWidth={follow ? 16 : unit * 3} strokeLinejoin="round" strokeLinecap="round" />
          <path d={shape.own} fill="none" stroke={OWN} strokeWidth={unit * 0.8} />
          <path d={shape.brakes} fill="none" stroke="#ff5a5f" strokeWidth={unit * 1.8} />
          <path d={shape.ref} fill="none" stroke={REF} strokeWidth={unit * 0.8} strokeDasharray={`${unit * 3} ${unit * 2}`} />
          <PixelCar x={ghost.x} y={-ghost.z} angle={heading(refLap, time)} color={REF} size={follow ? 7 : unit * 6} />
          <PixelCar x={me.x} y={-me.z} angle={heading(own, time)} color={OWN} size={follow ? 7 : unit * 6} />
        </svg>
        <svg className="rp-mini" viewBox={`${shape.x - pad} ${shape.y - pad} ${shape.w + pad * 2} ${shape.h + pad * 2}`}>
          <path d={shape.ref} fill="none" stroke="#57606c" strokeWidth={pad / 2} />
          {corners.map((c, i) => { const p = sampleAt(refLap, c.from, 'd'); return <g key={c.n} onClick={() => jump(i)}>
            <circle cx={p.x} cy={-p.z} r={pad} fill={c.loss > 0.05 ? '#ff5a5f' : c.loss < -0.05 ? '#3ddc84' : '#6b7480'} />
            <text x={p.x} y={-p.z} fontSize={pad * 1.2} fill="#fff" textAnchor="middle" dominantBaseline="central">{c.n}</text></g>; })}
          <circle cx={me.x} cy={-me.z} r={pad * 0.7} fill="#fff" />
        </svg>
        <div className={'rp-delta ' + (diff > 0 ? 'bad' : 'good')}><b>{diff > 0 ? '+' : ''}{diff.toFixed(3)} s</b><small>{metres > 0 ? '+' : ''}{metres} m</small></div>
      </div>
      <div className="toolbar rp-controls">
        <button className="primary" onClick={() => { if (time >= end) setTime(0); setPlaying(!playing); }}>{playing ? '❚❚' : '▶'}</button>
        <input type="range" min={0} max={end} step={0.05} value={time} aria-label={t(lang, 'rpTime')} onChange={(e) => { setPlaying(false); setTime(Number(e.target.value)); }} />
        <b>{fmtTime(Math.max(0.001, time))}</b>
        {[0.25, 0.5, 1, 2].map((v) => <button key={v} className={speed === v ? 'active' : ''} onClick={() => setSpeed(v)}>{v}×</button>)}
        <button onClick={() => setFollow(!follow)}>{t(lang, follow ? 'rpAll' : 'rpFollow')}</button>
      </div>
      {!!corners.length && <div className="toolbar">
        <button onClick={() => jump(now <= 0 ? corners.length - 1 : now - 1)} aria-label={t(lang, 'rpPrev')}>‹</button>
        <span>{now < 0 ? t(lang, 'rpStart') : t(lang, 'rpCorner', [corners[now].n, corners.length])}{now >= 0 && <b className={corners[now].loss > 0.05 ? 'bad' : corners[now].loss < -0.05 ? 'good' : ''}> {corners[now].loss > 0 ? '+' : ''}{corners[now].loss.toFixed(3)} s</b>}</span>
        <button onClick={() => jump(now + 1)} aria-label={t(lang, 'rpNext')}>›</button>
      </div>}
      <div className="rp-huds"><Inputs lang={lang} s={me} color={OWN} label={t(lang, 'cmpLap')} /><Inputs lang={lang} s={ghost} color={REF} label={t(lang, 'refLap')} /></div>
    </Card>
  );
}

const CHANNELS = { d: 'rpDist', t: 'rpTime', v: 'speed', th: 'throttle', br: 'brake', st: 'steering', g: 'gear', rpm: 'rpm' } as const;
type Channel = keyof typeof CHANNELS;

/** Zwei beliebige Messwerte gegeneinander, beide Runden übereinander. */
export function FreeChart({ lang, refLap, own }: { lang: Lang; refLap: Sample[]; own: Sample[] }) {
  const [x, setX] = useState<Channel>('v'), [y, setY] = useState<Channel>('br');
  const all = [...refLap, ...own];
  const range = (k: Channel) => { const v = all.map((s) => s[k]); const min = Math.min(...v); return [min, Math.max(...v) - min || 1]; };
  const [x0, w] = range(x), [y0, h] = range(y);
  const dots = (s: Sample[]) => s.map((p) => `M${(((p[x] - x0) / w) * 600).toFixed(1)} ${(300 - ((p[y] - y0) / h) * 300).toFixed(1)}h0`).join('');
  const label = (k: Channel) => (k === 'rpm' ? 'RPM' : t(lang, CHANNELS[k]));
  const pick = (value: Channel, set: (c: Channel) => void, name: string) => <label className="row">{name} <select value={value} onChange={(e) => set(e.target.value as Channel)}>{(Object.keys(CHANNELS) as Channel[]).map((k) => <option key={k} value={k}>{label(k)}</option>)}</select></label>;
  const round = (v: number) => (Math.abs(v) < 10 ? v.toFixed(2) : String(Math.round(v)));
  return (
    <Card title={t(lang, 'fcTitle')} wide>
      <p>{t(lang, 'fcIntro')}</p>
      <div className="toolbar">{pick(x, setX, t(lang, 'fcX'))}{pick(y, setY, t(lang, 'fcY'))}</div>
      <svg className="fc" viewBox="-6 -6 612 312">
        <path d={dots(refLap)} stroke={REF} strokeWidth="4" strokeLinecap="square" opacity=".7" />
        <path d={dots(own)} stroke={OWN} strokeWidth="4" strokeLinecap="square" opacity=".7" />
      </svg>
      <p><small>{label(x)}: {round(x0)} … {round(x0 + w)} · {label(y)}: {round(y0)} … {round(y0 + h)}</small></p>
    </Card>
  );
}
