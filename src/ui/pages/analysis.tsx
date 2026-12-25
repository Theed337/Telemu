import { useEffect, useState } from 'react';
import { t, fmt, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { LapRow, SessionRow } from '../../core/storage';
import { segmentTimes } from '../../core/engine/segments';
import { coastMetres } from '../../core/engine/insights';
import type { Corner } from '../../core/engine/analysis';
import type { Sample } from '../../core/types';
import { Card, Table } from './common';
import { Chart } from './chart';

interface Compare { ref: Sample[]; cmp: Sample[]; delta: { d: number; dt: number }[]; corners: Corner[] }
type Opt = { id: number; label: string };
const REF = '#35e0c2', CMP = '#ffb020';

export function Analysis({ lang }: PageProps) {
  const [options, setOptions] = useState<Opt[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [ref, setRef] = useState(0), [cmp, setCmp] = useState(0);
  const [data, setData] = useState<Compare | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => { void call<SessionRow[]>('sessions').then((s) => { setSessions(s); if (s[0]) setPicked([s[0].id]); }); }, []);
  useEffect(() => {
    void Promise.all(picked.map((id) => call<LapRow[]>('laps', id).then((l) => l.filter((x) => x.time).map((x) => ({ id: x.id, label: `#${id} · ${t(lang, 'lap')} ${x.lap} · ${fmtTime(x.time)}` })))))
      .then((r) => setOptions(r.flat()));
  }, [picked, lang]);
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
      <Card title={t(lang, 'analysis')} tag={t(lang, 'calculated')} wide>
        {!sessions.length && <p>{t(lang, 'empty')}</p>}
        <div className="form">
          <label>{t(lang, 'pickSession')}<select multiple value={picked.map(String)} onChange={(e) => setPicked([...e.target.selectedOptions].map((o) => Number(o.value)))}>
            {sessions.map((s) => <option key={s.id} value={s.id}>#{s.id} {s.track} · {s.className} · {s.source}</option>)}</select></label>
          {select(ref, setRef, 'refLap')}{select(cmp, setCmp, 'cmpLap')}
        </div>
      </Card>
      {data && data.ref.length > 1 && data.cmp.length > 1 && <>
        <Card title={t(lang, 'w_map')}>
          <svg className="map" viewBox={`${x0 - r * 3} ${-z1 - r * 3} ${w + r * 6} ${h + r * 6}`}>
            {data.ref.slice(1).map((s, i) => {
              const a = data.ref[i], lost = data.delta.find((p) => p.d >= s.d), prev = data.delta.find((p) => p.d >= s.d - 50);
              const change = (lost?.dt ?? 0) - (prev?.dt ?? 0);
              return <line key={i} x1={a.x} y1={-a.z} x2={s.x} y2={-s.z} strokeWidth={r} strokeLinecap="round" stroke={change > 0.03 ? '#ff5a5f' : change < -0.03 ? '#3ddc84' : '#6b7480'} />;
            })}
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
