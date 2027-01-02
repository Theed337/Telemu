import { FreeChart, Replay } from './replay';
import { useEffect, useState } from 'react';
import { t, fmt, fmtTime, fmtDate } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { LapRow, SessionRow } from '../../core/storage';
import { segmentTimes } from '../../core/engine/segments';
import { coastMetres } from '../../core/engine/insights';
import type { Corner } from '../../core/engine/analysis';
import type { Sample } from '../../core/types';
import { Card, Table } from './common';
import { Chart } from './chart';
import { tipText } from '../widgets';
import { CommunityLaps } from './shared';
import { CalcLapCard } from './calclap';
import type { Tip } from '../../core/engine/coach';
import type { Steady } from '../../core/engine/consistency';

interface Compare { ref: Sample[]; cmp: Sample[]; delta: { d: number; dt: number }[]; corners: Corner[] }
type Opt = { id: number; label: string };
interface Help { refId: number; lapId: number; lapSession: number; refTime: number; lapTime: number; refName: string; tips: Tip[]; ideal: { time: number; gain: number; laps: number } | null;
  corners: { n: number; d: number; dir: 'left' | 'right' | ''; gear: number; kmh: number; started: string; time: number | null }[] }
const REF = '#35e0c2', CMP = '#ffb020';

export function Analysis({ lang, state, refresh, snap }: PageProps) {
  const line = state.settings.overlays.line;
  const toggle = (id: string) => call('setSettings', { overlays: { ...state.settings.overlays, [id]: { ...state.settings.overlays[id], on: !state.settings.overlays[id]?.on } } }).then(refresh);
  const [options, setOptions] = useState<Opt[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [ref, setRef] = useState(0), [cmp, setCmp] = useState(0);
  const [data, setData] = useState<Compare | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [help, setHelp] = useState<Help | null>(null);
  const [sessionId, setSessionId] = useState(0);
  const [msg, setMsg] = useState('');
  const load = () => call<SessionRow[]>('sessions').then((s) => {
    setSessions(s);
    const own = s.find((x) => x.best && x.source !== 'reference') ?? s.find((x) => x.laps && x.source !== 'reference');
    if (own) { setSessionId(own.id); setPicked([own.id]); }
  });
  useEffect(() => { void load(); }, []);
  const [steady, setSteady] = useState<{ track: string; rows: Steady[] } | null>(null);
  useEffect(() => { setSteady(null); if (sessionId) void call<{ track: string; rows: Steady[] } | null>('consistency', sessionId).then(setSteady); }, [sessionId]);
  const train = (d: number | null) => {
    const focus = { ...state.settings.focus };
    if (d === null) delete focus[steady!.track]; else focus[steady!.track] = d;
    void call('setSettings', d === null ? { focus } : { focus, coachVoice: true }).then(refresh);
  };
  // Coach: beste und letzte Runde gleich vergleichen, ohne dass man etwas wählen muss
  useEffect(() => {
    if (!sessionId) return;
    void call<Help | null>('coachFor', sessionId).then((h) => { setHelp(h); if (h && h.refId !== h.lapId) { setPicked((now) => (now.includes(h.lapSession) ? now : [...now, h.lapSession])); setRef(h.refId); setCmp(h.lapId); } });
  }, [sessionId, sessions]);
  // je Strecke und Klasse die neueste eigene Sitzung mit Zeit; dafür gelten Bestwerte und Coach
  const combos = [...new Map(sessions.filter((s) => s.laps && s.source !== 'reference' && s.source !== 'imported').reverse()
    .sort((a, b) => Number(!!a.best) - Number(!!b.best)).map((s) => [`${s.track}|${s.className}|${s.source === 'demo'}`, s])).values()].sort((a, b) => b.id - a.id);
  const shown = sessions.find((s) => s.id === sessionId);
  const where = shown ? `${shown.track} · ${shown.className}` : '';
  const showTrack = (id: number) => { setHelp(null); setData(null); setRef(0); setCmp(0); setCursor(null); setPicked([id]); setSessionId(id); };
  const removePicked = async () => {
    if (!confirm(t(lang, 'confirmDeleteN', [picked.length]))) return;
    for (const id of picked) await call('deleteSession', id);
    setPicked([]); setRef(0); setCmp(0); setData(null); setHelp(null); setSessionId(0);
    await load();
  };
  const importLap = () => call<string | null>('lapImport').then((track) => { if (track) { setMsg(t(lang, 'lapLoaded', [track])); void load(); } })
    .catch((e) => setMsg(t(lang, /err_\w+/.exec(String(e?.message ?? e))?.[0] ?? 'err_lapfile')));
  useEffect(() => {
    void Promise.all(picked.map((id) => call<LapRow[]>('laps', id).then((l) => l.filter((x) => x.time).map((x) => ({ id: x.id, label: `${fmtDate(lang, sessions.find((v) => v.id === id)?.started)} · ${t(lang, 'lap')} ${x.lap} · ${fmtTime(x.time)}` })))))
      .then(async (r) => {
        // Referenzrunden anderer stehen immer mit zur Wahl
        const extra = await Promise.all(sessions.filter((s) => s.source === 'reference' && !picked.includes(s.id)).map((s) => call<LapRow[]>('laps', s.id).then((l) => l.map((x) => ({ id: x.id, label: `${s.vehicle} · ${fmtTime(x.time)}` })))));
        setOptions([...r.flat(), ...extra.flat()]);
      });
  }, [picked, lang, sessions]);
  useEffect(() => { setData(null); if (ref && cmp) void call<Compare>('compare', ref, cmp).then(setData); }, [ref, cmp]);

  const maxD = data ? Math.max(data.ref.at(-1)?.d ?? 1, data.cmp.at(-1)?.d ?? 1) : 1;
  const series = (k: keyof Sample) => [{ color: REF, points: data!.ref.map((s) => [s.d, s[k]] as [number, number]) }, { color: CMP, points: data!.cmp.map((s) => [s.d, s[k]] as [number, number]) }];
  const chart = (title: string, k: keyof Sample) => <Chart title={title} series={series(k)} cursor={cursor} onCursor={setCursor} maxD={maxD} />;
  const near = (s: Sample[]) => s.reduce((a, b) => (Math.abs(b.d - (cursor ?? 0)) < Math.abs(a.d - (cursor ?? 0)) ? b : a), s[0]);
  const select = (value: number, set: (n: number) => void, label: string) => (
    <label>{t(lang, label)}<select value={value} onChange={(e) => set(Number(e.target.value))}><option value={0}>–</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
  );
  const xs = data?.ref.map((s) => s.x) ?? [], zs = data?.ref.map((s) => s.z) ?? [];
  const x0 = Math.min(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), w = Math.max(...xs) - x0, h = z1 - z0, r = Math.max(w, h) / 80;
  return (
    <div className="cards">
      {!!combos.length && <div className="toolbar" style={{ gridColumn: '1 / -1' }}>
        <label className="row">{t(lang, 'trackPick')} <select value={combos.some((s) => s.id === sessionId) ? sessionId : ''} onChange={(e) => showTrack(Number(e.target.value))}>
          {combos.map((s) => <option key={s.id} value={s.id}>{s.track} · {s.className}{s.source === 'demo' ? ` · ${t(lang, 'src_demo')}` : ''}</option>)}</select></label>
      </div>}
      <CalcLapCard lang={lang} snap={snap} sessionId={sessionId} where={where} />
      {!!help?.corners.length && <Card title={`${t(lang, 'bestCorners')} · ${where}`} wide>
        <Table head={[t(lang, 'bcCorner'), t(lang, 'bcBrake'), t(lang, 'bcGear'), t(lang, 'bcSpeed'), t(lang, 'bcFrom')]} rows={help.corners.map((c) => [
          `${c.n}${c.dir ? ` · ${t(lang, 'say_' + c.dir)}` : ''}`, `${c.d} m`, c.gear, `${c.kmh} km/h`,
          c.started ? `${new Date(c.started).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })}${c.time ? ` · ${fmtTime(c.time)}` : ''}` : '–'])} />
        <p><small>{t(lang, 'bcNote')}</small></p>
      </Card>}
      {!!steady?.rows.length && <Card title={`${t(lang, 'steady')} · ${where}`} tag={t(lang, 'calculated')} wide>
        <Table head={[t(lang, 'bcCorner'), t(lang, 'bcBrake'), t(lang, 'stSpread'), t(lang, 'stLoss'), '']} rows={steady.rows.slice(0, 8).map((c) => {
          const on = state.settings.focus[steady.track] === c.d;
          return [c.n, `${c.d} m`, `± ${c.spread} m`, `${c.loss.toFixed(2)} s`,
            <button className={on ? 'primary' : ''} onClick={() => train(on ? null : c.d)}>{t(lang, on ? 'stStop' : 'stTrain')}</button>];
        })} />
        <p><small>{t(lang, 'stNote')}</small></p>
      </Card>}
      <Card title={where ? `${t(lang, 'coach')} · ${where}` : t(lang, 'coach')} tag={t(lang, 'calculated')} wide>
        {!help && <p>{t(lang, 'coachWait')}</p>}
        {help && <>
          <p>{t(lang, 'coachVs', [fmtTime(help.lapTime), fmtTime(help.refTime)])}{help.refName && ` · ${help.refName}`}</p>
          {help.ideal && <p><b>{t(lang, 'idealInfo', [fmtTime(help.ideal.time), help.ideal.laps])}</b> · {t(lang, 'idealGain', [help.ideal.gain.toFixed(2)])}</p>}
          {!help.tips.length && <p>{t(lang, 'coachBest')}</p>}
          <div className="coach-tips">{help.tips.slice(0, 5).map((x) => (
            <div key={x.n} className={cursor === x.d ? 'sel' : ''} onClick={() => setCursor(x.d)}>
              <i>{x.n}</i><span>{tipText(lang, x)}</span><b>+{x.loss.toFixed(2)} s</b>
            </div>
          ))}</div>
        </>}
        <p>
          <button className="primary" onClick={() => call('popout', 'coach')}>{t(lang, 'coachOverlay')}</button>{' '}
          <button className="primary" onClick={() => call('popout', 'brake')}>{t(lang, 'brakeOverlay')}</button>{' '}
          <button onClick={importLap}>{t(lang, 'lapImport')}</button>{' '}
          <button disabled={!cmp} onClick={() => { const s = sessions.find((x) => picked.includes(x.id)); if (s) void call('lapExport', cmp, s.id); }}>{t(lang, 'lapExport')}</button>
        </p>
        <label className="row"><input type="checkbox" checked={!!line?.on} onChange={() => toggle('line')} />{t(lang, 'lineToggle')}</label>
        <label className="row"><input type="checkbox" checked={!!state.settings.overlays.offset?.on} onChange={() => toggle('offset')} />{t(lang, 'offToggle')}</label>
        <label className="row"><input type="checkbox" checked={state.settings.lineHint} onChange={(e) => void call('setSettings', { lineHint: e.target.checked }).then(refresh)} />{t(lang, 'offInside')}</label>
        <p><small>{t(lang, 'lineToggleHint')}</small></p>
        {msg && <p>{msg}</p>}
        <p><small>{t(lang, 'soundWhere')}</small></p>
      </Card>
      <CommunityLaps lang={lang} onLoaded={() => void load()} />
      <Card title={t(lang, 'analysis')} tag={t(lang, 'calculated')} wide>
        {!sessions.length && <p>{t(lang, 'empty')}</p>}
        <div className="form">
          <label style={{ gridColumn: '1 / -1' }}>{t(lang, 'pickSession')}<select multiple size={8} value={picked.map(String)} onChange={(e) => setPicked([...e.target.selectedOptions].map((o) => Number(o.value)))}>
            {sessions.map((s) => <option key={s.id} value={s.id}>{fmtDate(lang, s.started)} · {s.track} · {s.className} · {t(lang, 'sess_' + s.type)} · {t(lang, 'lapsN', [s.laps])}{s.best ? ` · ${fmtTime(s.best)}` : ''}{s.source !== 'live' ? ` · ${t(lang, 'src_' + s.source)}` : ''}</option>)}</select></label>
          {select(ref, setRef, 'refLap')}{select(cmp, setCmp, 'cmpLap')}
        </div>
        {!!picked.length && <p><button className="danger" onClick={() => void removePicked()}>{t(lang, 'deleteMarked', [picked.length])}</button></p>}
      </Card>
      {data && data.ref.length > 1 && data.cmp.length > 1 && <>
        <Replay lang={lang} refLap={data.ref} own={data.cmp} delta={data.delta} corners={data.corners} />
        <FreeChart lang={lang} refLap={data.ref} own={data.cmp} />
        <Card title={t(lang, 'w_map')}>
          <svg className="map" viewBox={`${x0 - r * 3} ${-z1 - r * 3} ${w + r * 6} ${h + r * 6}`}>
            {data.ref.slice(1).map((s, i) => {
              const a = data.ref[i], lost = data.delta.find((p) => p.d >= s.d), prev = data.delta.find((p) => p.d >= s.d - 50);
              const change = (lost?.dt ?? 0) - (prev?.dt ?? 0);
              return <line key={i} x1={a.x} y1={-a.z} x2={s.x} y2={-s.z} strokeWidth={r} strokeLinecap="round" stroke={change > 0.03 ? '#ff5a5f' : change < -0.03 ? '#3ddc84' : '#6b7480'} />;
            })}
            {help?.tips.slice(0, 5).map((x) => (
              <g key={x.n} onClick={() => setCursor(x.d)}>
                <circle cx={x.x} cy={-x.z} r={r * 2.6} fill="#ff5a5f" />
                <text x={x.x} y={-x.z} fontSize={r * 3} fill="#fff" textAnchor="middle" dominantBaseline="central">{x.n}</text>
              </g>
            ))}
            {cursor !== null && <circle cx={near(data.ref).x} cy={-near(data.ref).z} r={r * 2} fill="#fff" />}
          </svg>
        </Card>
        <Card title={`${t(lang, 'refLap')} (■) / ${t(lang, 'cmpLap')} (■)`}>
          <p><span style={{ color: REF }}>■ {t(lang, 'refLap')}</span> · <span style={{ color: CMP }}>■ {t(lang, 'cmpLap')}</span></p>
          <p>{t(lang, 'coast', [fmt(coastMetres(data.ref), 0), fmt(coastMetres(data.cmp), 0)])}</p>
          <Chart title={t(lang, 'deltaS')} series={[{ color: '#fff', points: data.delta.map((p) => [p.d, p.dt]) }]} cursor={cursor} onCursor={setCursor} maxD={maxD} />
          {chart(t(lang, 'speed'), 'v')}{chart(t(lang, 'throttle'), 'th')}{chart(t(lang, 'brake'), 'br')}{chart(t(lang, 'steering'), 'st')}{chart(t(lang, 'gear'), 'g')}{chart('RPM', 'rpm')}
        </Card>
        <Card title={t(lang, 'segments')} wide>
          {(() => {
            const from = Math.max(data.ref[0].d, data.cmp[0].d), to = Math.min(data.ref.at(-1)!.d, data.cmp.at(-1)!.d);
            const a = segmentTimes(data.ref, from, to), b = segmentTimes(data.cmp, from, to);
            const best = a.reduce((sum, x, i) => sum + Math.min(x, b[i]), 0);
            return <>
              <Table head={['#', t(lang, 'refLap'), t(lang, 'cmpLap'), 'Δ']}
                rows={a.map((x, i) => [i + 1, x.toFixed(3), b[i].toFixed(3), <span className={b[i] - x > 0.05 ? 'bad' : b[i] - x < -0.05 ? 'good' : ''}>{(b[i] > x ? '+' : '') + (b[i] - x).toFixed(3)}</span>])} />
              <p>{t(lang, 'bestCombined', [fmtTime(best)])}</p>
            </>;
          })()}
        </Card>
        <Card title={t(lang, 'corner')} wide>
          <p>{t(lang, 'ruleBased')}</p>
          <Table head={['#', 'm', t(lang, 'loss'), t(lang, 'brakePoint'), t(lang, 'apex'), t(lang, 'gas'), t(lang, 'advice')]}
            rows={data.corners.map((c) => [c.n, fmt(c.from, 0), <span className={c.loss > 0.05 ? 'bad' : c.loss < -0.05 ? 'good' : ''}>{(c.loss > 0 ? '+' : '') + c.loss.toFixed(3)}</span>, fmt(c.brakeDiff, 0), fmt(c.minSpeedDiff, 1), fmt(c.throttleDiff, 0), c.findings.map((f) => t(lang, f)).join(', ')])} />
        </Card>
      </>}
    </div>
  );
}
