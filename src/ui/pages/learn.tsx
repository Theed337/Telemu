/** „Telemu-Setup“: Vorschläge, neue Setup-Datei und Lernfortschritt. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import { NEED_LAPS, cleanLaps, type Project } from '../../core/engine/setupCoach';
import { Card, Table } from './common';
import type { Preview } from '../../main/setupLearn';

export function SetupLearn({ lang, files }: { lang: Lang; files: string[] }) {
  const [store, setStore] = useState<{ active: string; unknown?: string; missing?: { track: string; car: string } | null; waiting?: number; projects: Project[] }>({ active: '', projects: [] });
  const [setup, setSetup] = useState(''), [error, setError] = useState('');
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
  const load = () => call<typeof store>('learnList').then(setStore);
  useEffect(() => { void load(); const timer = setInterval(load, 2000); return () => clearInterval(timer); }, []);
  const fail = (e: unknown) => setError(t(lang, /err_setup_\w+/.exec(String(e))?.[0] ?? 'err_setup_write'));
  const run = (name: string, ...args: unknown[]) => call(name, ...args).then(() => { setError(''); return load(); }).catch(fail);
  const own = files.filter((f) => !/(^|[\\/])Telemu[ _]/.test(f));
  const create = () => call<Preview>('learnPreview', setup).then((p) => {
    if (!p.names.length) return setError(t(lang, 'err_setup_exists'));
    if (confirm(`${t(lang, 'learnCreateAsk', [p.folder])}\n\n${p.names.join('\n')}`)) void run('learnCreate', setup).then(() => setSetup(''));
  }).catch(fail);
  return (
    <Card title={t(lang, 'learnTitle')} wide>
      <p>{t(lang, 'learnHelp')}</p>
      <div className="toolbar">
        <select value={setup} onChange={(e) => setSetup(e.target.value)}><option value="">{t(lang, 'learnBase')}</option>{own.map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <button className="primary" disabled={!setup} onClick={() => void create()}>{t(lang, 'learnCreate')}</button>
        <button onClick={() => void run('learnWait', !store.waiting)}>{t(lang, store.waiting ? 'cancel' : 'learnStandard')}</button>
      </div>
      {!!store.waiting && <p className="msg warn">{t(lang, 'learnWaiting')}</p>}
      {store.missing && !store.waiting && <p className="msg warn">{t(lang, 'learnMissing', [store.missing.track, store.missing.car])} <button onClick={() => void run('learnWait', true)}>{t(lang, 'learnStandard')}</button></p>}
      {store.unknown && <p><small>{t(lang, 'learnUnknown', [store.unknown])}</small></p>}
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
              {active && p.status !== 'locked' && p.status !== 'done' && <><small>{t(lang, 'learnFeel')}</small>
                {(['push', 'loose', 'ok'] as const).map((f) => <button key={f} className={p.feeling === f ? 'primary' : ''} onClick={() => void run('learnAction', p.id, f)}>{t(lang, 'feel_' + f)}</button>)}</>}
              {p.status === 'locked' || p.status === 'done' ? <button onClick={() => void run('learnAction', p.id, 'unlock')}>{t(lang, 'learnUnlock')}</button> : <button onClick={() => void run('learnAction', p.id, 'lock')}>{t(lang, 'learnLock')}</button>}
              <button className="danger" onClick={() => { if (confirm(t(lang, 'learnRemoveAsk'))) void run('learnRemove', p.id); }}>{t(lang, 'delete')}</button>
            </div>
            {!!p.log?.length && <>
              <p><b>{t(lang, 'logLast', [when(p.log[p.log.length - 1].at)])}</b></p>
              <Table head={[t(lang, 'cWhen'), t(lang, 'logWhy'), t(lang, 'logWhat')]} rows={p.log.slice(-6).reverse().map((e) => [when(e.at),
                ['created', 'locked', 'back'].includes(e.why) ? t(lang, 'log_' + e.why) : t(lang, 'why_' + e.why, [e.value]), e.changes.join(', ') || '–'])} />
            </>}
            {p.history.length > 0 && <Table head={[t(lang, 'learnChange'), t(lang, 'learnDelta'), t(lang, 'learnResult')]} rows={p.history.slice(-8).map((h) => [t(lang, 'step_' + h.id), `${h.delta > 0 ? '+' : ''}${h.delta.toFixed(3)} s`, t(lang, h.kept ? 'learnKept' : 'learnReverted')])} />}
          </div>);
      })}
    </Card>
  );
}
