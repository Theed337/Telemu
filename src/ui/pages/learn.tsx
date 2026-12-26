/** „Telemu-Setup“: Vorschläge, neue Setup-Datei und Lernfortschritt. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import { NEED_LAPS, cleanLaps, type Project } from '../../core/engine/setupCoach';
import { Card, Table } from './common';

export function SetupLearn({ lang, files }: { lang: Lang; files: string[] }) {
  const [store, setStore] = useState<{ active: string; projects: Project[] }>({ active: '', projects: [] });
  const [base, setBase] = useState(''), [purpose, setPurpose] = useState('race'), [error, setError] = useState('');
  const load = () => call<typeof store>('learnList').then(setStore);
  useEffect(() => { void load(); const timer = setInterval(load, 2000); return () => clearInterval(timer); }, []);
  const run = (name: string, ...args: unknown[]) => call(name, ...args).then(() => { setError(''); return load(); }).catch((e) => setError(t(lang, /err_setup_\w+/.exec(String(e))?.[0] ?? 'err_setup_write')));
  return (
    <Card title={t(lang, 'learnTitle')} wide>
      <p>{t(lang, 'learnHelp')}</p>
      <div className="toolbar">
        <select value={base} onChange={(e) => setBase(e.target.value)}><option value="">{t(lang, 'learnBase')}</option>{files.filter((f) => !/(^|[\\/])Telemu /.test(f)).map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <select value={purpose} onChange={(e) => setPurpose(e.target.value)}><option value="race">{t(lang, 'learn_race')}</option><option value="quali">{t(lang, 'learn_quali')}</option></select>
        <button className="primary" disabled={!base} onClick={() => void run('learnCreate', base, purpose)}>{t(lang, 'learnStart')}</button>
      </div>
      {error && <p className="msg alert">{error}</p>}
      {store.projects.map((p) => {
        const active = p.id === store.active, laps = cleanLaps(p.status === 'testing' ? p.testLaps : p.baseLaps).length;
        const change = p.change && (
          <p>{t(lang, 'why_' + p.change.why, [p.change.value])}<br />
            <small>{Object.entries(p.change.keys).map(([k, v]) => `${k.replace('.', ' · ').replace('Setting', '')} ${v > 0 ? '+' : ''}${v}`).join(', ')}</small></p>);
        return (
          <div key={p.id} className="props">
            <b>{p.out}</b> <small>{p.folder} · {t(lang, 'learn_' + p.purpose)} · {t(lang, 'learn_' + p.weather)}{p.track ? ` · ${p.track}` : ''}</small>
            {!active ? <p><small>{t(lang, 'learnPaused')}</small></p> : <>
              <p className={p.status === 'ready' ? 'msg warn' : ''}>{t(lang, 'learnStatus_' + p.status, [p.out, laps, NEED_LAPS])}</p>
              {p.note === 'conditions' && <p><small>{t(lang, 'learnConditions')}</small></p>}
              {change}
            </>}
            <div className="toolbar">
              {!active && <button onClick={() => void run('learnAction', p.id, 'use')}>{t(lang, 'learnUse')}</button>}
              {active && p.status === 'ready' && <button className="primary" onClick={() => void run('learnAction', p.id, 'loaded')}>{t(lang, 'learnLoaded')}</button>}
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
