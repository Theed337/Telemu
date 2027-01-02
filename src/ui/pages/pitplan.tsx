/** Boxenplan: vorab einstellen, Telemu trägt es ins Boxenmenü von LMU ein. */
import { useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { PIT_CHOICES, fitPitPlan, type PitItem, type PitPlanConfig } from '../../core/pitPlan';
import { Card } from './common';

interface Reply { error?: string; done?: { name: string; text: string }[]; missed?: PitItem[]; rows?: { name: string; text: string }[]; ok?: boolean }

export function PitPlanCard({ state, lang, refresh }: PageProps) {
  const c = fitPitPlan(state.settings.pitPlan);
  const set = (patch: Partial<PitPlanConfig>) => void call('setSettings', { pitPlan: { ...c, ...patch } }).then(refresh);
  const [reply, setReply] = useState<Reply | null>(null);
  const run = (what: 'pitPlanApply' | 'pitMenuShow') => { setReply(null); void call<Reply>(what).then(setReply); };
  const pick = (k: keyof typeof PIT_CHOICES) => (
    <div className="toolbar"><small className="pk">{t(lang, 'pp_' + k)}</small>
      {PIT_CHOICES[k].map((v) => <button key={v} className={c[k] === v ? 'primary' : ''} aria-pressed={c[k] === v} onClick={() => set({ [k]: v })}>{t(lang, `pp_${k}_${v}`)}</button>)}</div>
  );
  return (
    <Card title={t(lang, 'pp_title')} wide>
      <p>{t(lang, 'pp_help')}</p>
      <label className="row"><input type="checkbox" checked={c.on} onChange={(e) => set({ on: e.target.checked })} />{t(lang, 'pp_on')}</label>
      <label className="row"><input type="checkbox" checked={c.auto} disabled={!c.on} onChange={(e) => set({ auto: e.target.checked })} />{t(lang, 'pp_auto')}</label>
      {pick('energy')}
      {c.energy === 'fixed' && <label className="row">{t(lang, 'pp_fixedLabel')} <input type="range" min={5} max={100} step={5} value={c.fixed} onChange={(e) => set({ fixed: Number(e.target.value) })} /> {c.fixed} %</label>}
      {pick('tyres')}
      {c.tyres !== 'keep' && c.tyres !== 'none' && pick('compound')}
      {pick('repair')}
      <div className="toolbar">
        <button className="primary" disabled={!c.on} onClick={() => run('pitPlanApply')}>{t(lang, 'pp_apply')}</button>
        <button onClick={() => run('pitMenuShow')}>{t(lang, 'pp_show')}</button>
      </div>
      {reply?.error && <p><b>{t(lang, reply.error)}</b></p>}
      {reply?.done && <p><b>{t(lang, reply.ok ? 'pp_set' : 'pp_failed')}</b> {reply.done.map((d) => `${d.name}: ${d.text}`).join(' · ')}</p>}
      {!!reply?.missed?.length && <p className="bad">{t(lang, 'pp_missed', [reply.missed.map((m) => t(lang, 'pp_' + m)).join(', ')])}</p>}
      {reply?.rows && <ul>{reply.rows.map((r) => <li key={r.name}>{r.name}: <b>{r.text}</b></li>)}</ul>}
      <p><small>{t(lang, 'pp_note')}</small></p>
    </Card>
  );
}
