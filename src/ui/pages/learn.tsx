/** „Telemu-Setup“: Vorschläge, neue Setup-Datei und Lernfortschritt. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import { NEED_LAPS, cleanLaps, type Project } from '../../core/engine/setupCoach';
import { Card, Table } from './common';
import type { Offer } from '../../main/setupLearn';

export function SetupLearn({ lang, files }: { lang: Lang; files: string[] }) {
  const [store, setStore] = useState<{ active: string; paused?: boolean; unknown?: string; projects: Project[] }>({ active: '', projects: [] });
  const [purpose, setPurpose] = useState<'race' | 'quali'>('race'), [offers, setOffers] = useState<Offer[]>([]), [error, setError] = useState('');
  // Auswahl je Strecke und Auto: abgewählt und eigene Vorlagen
  const [off, setOff] = useState<Record<string, boolean>>({}), [picked, setPicked] = useState<Record<string, string>>({});
  const load = () => call<typeof store>('learnList').then(setStore);
  useEffect(() => { void load(); const timer = setInterval(load, 2000); return () => clearInterval(timer); }, []);
  const refresh = () => call<Offer[]>('learnOffers', purpose).then(setOffers).catch(() => setOffers([]));
  useEffect(() => { void refresh(); }, [files.join('|'), purpose, store.projects.length]);
  const run = (name: string, ...args: unknown[]) => call(name, ...args).then(() => { setError(''); return load(); }).catch((e) => setError(t(lang, /err_setup_\w+/.exec(String(e))?.[0] ?? 'err_setup_write')));
  const key = (o: Offer) => `${o.folder}|${o.car}`;
  const open = offers.filter((o) => !o.exists), chosen = open.filter((o) => !off[key(o)]);
  const base = (o: Offer, w: 'dry' | 'wet'): string => picked[`${key(o)}|${w}`] ?? (w === 'wet' ? base(o, 'dry') : o.bases.find((b) => (purpose === 'quali' ? /(_q|quali)\b|_q\./i : /(_r|rennen|race)\b|_r\./i).test(b)) ?? o.bases[0]);
  const create = () => {
    const list = chosen.flatMap((o) => o.names.map((n) => `${o.folder}: ${n}`));
    if (!confirm(`${t(lang, 'learnCreateAsk', [list.length])}\n\n${list.join('\n')}`)) return;
    void run('learnCreate', chosen.map((o) => ({ folder: o.folder, car: o.car, dry: base(o, 'dry'), wet: base(o, 'wet'), purpose }))).then(refresh);
  };
  const select = (o: Offer, w: 'dry' | 'wet') => (
    <label>{t(lang, w === 'dry' ? 'learnBaseDry' : 'learnBaseWet')}<select value={base(o, w)} onChange={(e) => setPicked({ ...picked, [`${key(o)}|${w}`]: e.target.value })}>{o.bases.map((b) => <option key={b} value={b}>{b}</option>)}</select></label>);
  return (
    <Card title={t(lang, 'learnTitle')} wide>
      <p>{t(lang, 'learnHelp')}</p>
      <div className="toolbar">
        <select value={purpose} onChange={(e) => setPurpose(e.target.value as 'race' | 'quali')}><option value="race">{t(lang, 'learn_race')}</option><option value="quali">{t(lang, 'learn_quali')}</option></select>
        {store.projects.length > 0 && <button onClick={() => void run('learnPause', !store.paused)}>{t(lang, store.paused ? 'learnResume' : 'learnStop')}</button>}
      </div>
      {!offers.length && <p>{t(lang, 'learnNoBase')}</p>}
      {open.map((o) => (
        <div key={key(o)} className="props">
          <label style={{ display: 'flex', flexDirection: 'row', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={!off[key(o)]} onChange={(e) => setOff({ ...off, [key(o)]: !e.target.checked })} /> <b>{o.folder} · {o.car}</b></label>
          {o.bases.length > 1 && <div className="form">{select(o, 'dry')}{select(o, 'wet')}</div>}
          <small>{o.names.join(', ')}{o.bases.length === 1 ? ` ← ${o.bases[0]}` : ''}</small>
        </div>))}
      {open.length > 0 && <div className="toolbar"><button className="primary" disabled={!chosen.length} onClick={create}>{t(lang, 'learnCreate')}</button></div>}
      {offers.length > 0 && <p><small>{t(lang, 'learnMissing')}</small></p>}
      {store.paused && <p className="msg warn">{t(lang, 'learnStopped')}</p>}
      {store.unknown && <p className="msg warn">{t(lang, 'learnUnknown', [store.unknown])}</p>}
      {error && <p className="msg alert">{error}</p>}
      {store.projects.map((p) => {
        const active = p.id === store.active, laps = cleanLaps(p.status === 'testing' ? p.testLaps : p.baseLaps).length;
        const change = p.change && (
          <p>{t(lang, 'why_' + p.change.why, [p.change.value])}<br />
            <small>{Object.entries(p.change.keys).map(([k, v]) => `${k.replace('.', ' · ').replace('Setting', '')} ${v > 0 ? '+' : ''}${v}`).join(', ')}</small></p>);
        return (
          <div key={p.id} className="props">
            <b>{p.out}</b> <small>{p.folder} · {t(lang, 'learn_' + p.purpose)} · {t(lang, 'learn_' + p.weather)}{p.track ? ` · ${p.track}` : ''}</small>
            {!active && p.status !== 'ready' ? <p><small>{t(lang, 'learnPaused')}</small></p> : <>
              <p className={p.status === 'ready' ? 'msg warn' : ''}>{t(lang, 'learnStatus_' + p.status, [p.out, laps, NEED_LAPS])}</p>
              {p.note === 'conditions' && <p><small>{t(lang, 'learnConditions')}</small></p>}
              {change}
            </>}
            <div className="toolbar">
              {!active && !!store.unknown && <button onClick={() => void run('learnAction', p.id, 'use')}>{t(lang, 'learnUse')}</button>}
              {p.status === 'ready' && <button className="primary" onClick={() => void run('learnAction', p.id, 'loaded')}>{t(lang, 'learnLoaded')}</button>}
              {active && p.status !== 'locked' && p.status !== 'done' && <><small>{t(lang, 'learnFeel')}</small>
                {(['push', 'loose', 'ok'] as const).map((f) => <button key={f} className={p.feeling === f ? 'primary' : ''} onClick={() => void run('learnAction', p.id, f)}>{t(lang, 'feel_' + f)}</button>)}</>}
              {p.status === 'locked' || p.status === 'done' ? <button onClick={() => void run('learnAction', p.id, 'unlock')}>{t(lang, 'learnUnlock')}</button> : <button onClick={() => void run('learnAction', p.id, 'lock')}>{t(lang, 'learnLock')}</button>}
              <button className="danger" onClick={() => { if (confirm(t(lang, 'learnRemoveAsk'))) void run('learnRemove', p.id); }}>{t(lang, 'delete')}</button>
            </div>
            {p.history.length > 0 && <Table head={[t(lang, 'learnChange'), t(lang, 'learnDelta'), t(lang, 'learnResult')]} rows={p.history.slice(-8).map((h) => [t(lang, 'step_' + h.id), `${h.delta > 0 ? '+' : ''}${h.delta.toFixed(3)} s`, t(lang, h.kept ? 'learnKept' : 'learnReverted')])} />}
          </div>);
      })}
    </Card>
  );
}
