import { useState } from 'react';
import { t, fmtClock } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { TeamInput, TeamPlan } from '../../core/engine/teamPlan';
import { Card, Table } from './common';

const fields: [Exclude<keyof TeamInput, 'drivers'>, string][] = [['raceMin', 'duration'], ['lapTime', 'lapTime'], ['lapsPerStint', 'lapsPerStint'], ['pitSec', 'pitSec'], ['maxInRow', 'maxInRow'], ['minDriveMin', 'minDrive'], ['maxDriveMin', 'maxDrive']];
const initial: TeamInput = { raceMin: 360, lapTime: 210, lapsPerStint: 12, pitSec: 60, maxInRow: 2, minDriveMin: 0, maxDriveMin: 0, drivers: [{ name: 'Fahrer 1', offset: 0 }, { name: 'Fahrer 2', offset: 0 }] };
/** Der Plan kann von einem Teammitglied stammen: nur übernehmen, was die richtige Form hat. */
function load(lang: PageProps['lang']): TeamInput {
  const start = { ...initial, drivers: [1, 2].map((n) => ({ name: `${t(lang, 'driver')} ${n}`, offset: 0 })) };
  try {
    const saved = JSON.parse(localStorage.getItem('team') ?? '{}') ?? {};
    const out: TeamInput = { ...start };
    for (const [k] of fields) if (Number.isFinite(saved[k])) out[k] = saved[k];
    const drivers = Array.isArray(saved.drivers) ? saved.drivers.filter((d: any) => typeof d?.name === 'string' && Number.isFinite(d.offset)).slice(0, 12) : [];
    if (drivers.length) out.drivers = drivers;
    return out;
  } catch { return start; }
}

export function Team({ lang }: PageProps) {
  const [input, setInput] = useState<TeamInput>(() => load(lang));
  const [plan, setPlan] = useState<TeamPlan | null | undefined>(undefined);
  const [start, setStart] = useState(() => localStorage.getItem('teamStart') ?? '19:00');
  const [copied, setCopied] = useState(false);
  /** Uhrzeit zu einer Zeit ab Rennstart */
  const clock = (sec: number) => {
    const [h, m] = start.split(':').map(Number), total = Math.round((h * 3600 + m * 60 + sec) / 60);
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };
  const copy = (p: TeamPlan) => {
    const lines = p.stints.map((s) => `${String(s.n).padStart(2)}  ${clock(s.startAt)}–${clock(s.startAt + s.duration)}  ${p.totals[s.driver].name}  (${s.laps} ${t(lang, 'laps')})`);
    void navigator.clipboard.writeText('```\n' + lines.join('\n') + '\n```').then(() => setCopied(true));
  };
  const change = (next: TeamInput) => { setInput(next); setPlan(undefined); setCopied(false); try { localStorage.setItem('team', JSON.stringify(next)); } catch { /* nicht gespeichert */ } };
  const driver = (i: number, patch: object) => change({ ...input, drivers: input.drivers.map((d, k) => (k === i ? { ...d, ...patch } : d)) });
  return (
    <div className="cards">
      <Card title={t(lang, 'team')} tag={t(lang, 'estimated')} wide>
        <div className="form">
          <label>{t(lang, 'raceStart')}<input type="time" value={start} onChange={(e) => { setStart(e.target.value || '00:00'); setCopied(false); try { localStorage.setItem('teamStart', e.target.value); } catch { /* nicht gespeichert */ } }} /></label>
          {fields.map(([k, label]) => <label key={k}>{t(lang, label)}<input type="number" min="0" step="any" value={input[k]} onChange={(e) => change({ ...input, [k]: Number(e.target.value) })} /></label>)}
        </div>
        <Table head={[t(lang, 'driver'), t(lang, 'offset'), '']} rows={input.drivers.map((d, i) => [
          <input value={d.name} onChange={(e) => driver(i, { name: e.target.value })} />,
          <input type="number" step="0.1" value={d.offset} onChange={(e) => driver(i, { offset: Number(e.target.value) })} />,
          input.drivers.length > 1 ? <button onClick={() => change({ ...input, drivers: input.drivers.filter((_, k) => k !== i) })}>✕</button> : '',
        ])} />
        <button onClick={() => change({ ...input, drivers: [...input.drivers, { name: `${t(lang, 'driver')} ${input.drivers.length + 1}`, offset: 0 }] })}>{t(lang, 'addDriver')}</button>
        <button className="primary" onClick={() => call<TeamPlan | null>('planTeam', input).then(setPlan)}>{t(lang, 'plan')}</button>
        {plan === null && <p>{t(lang, 'noResult')}</p>}
      </Card>
      {plan && <Card title={t(lang, 'plan')} wide>
        {plan.warnings.map((w, i) => <div key={i} className="msg warn">{w.driver}: {t(lang, w.id)}</div>)}
        <Table head={[t(lang, 'driver'), t(lang, 'driveTime'), t(lang, 'laps'), t(lang, 'stintsN')]} rows={plan.totals.map((d) => [d.name, fmtClock(d.driveSec), d.laps, d.stints])} />
        <Table head={[t(lang, 'stint'), t(lang, 'start'), t(lang, 'driver'), t(lang, 'laps'), t(lang, 'driveTime')]} rows={plan.stints.map((s) => [s.n, `${clock(s.startAt)} (+${fmtClock(s.startAt)})`, plan.totals[s.driver].name, s.laps, fmtClock(s.duration)])} />
        <button onClick={() => copy(plan)}>{t(lang, copied ? 'copied' : 'copyDiscord')}</button>
      </Card>}
    </div>
  );
}
