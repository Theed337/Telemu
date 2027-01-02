/** „Telemu-Setup“: Vorschläge, neue Setup-Datei und Lernfortschritt. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import { NEED_LAPS, cleanLaps, type Project } from '../../core/engine/setupCoach';
import { Card, Table } from './common';
import { TrackOptions } from './byTrack';
import { WISH_GROUPS, tips, type WishId } from '../../core/engine/setupWishes';
import { folderMatches } from '../../core/engine/setupNames';
import type { Preview } from '../../main/setupLearn';

export function SetupLearn({ lang, files, track }: { lang: Lang; files: string[]; track?: string }) {
  const [store, setStore] = useState<{ active: string; unknown?: string; missing?: { track: string; car: string } | null; waiting?: number; projects: Project[] }>({ active: '', projects: [] });
  const [setup, setSetup] = useState(''), [error, setError] = useState('');
  const [purpose, setPurpose] = useState('race'), [style, setStyle] = useState('normal');
  const [rain, setRain] = useState(true), [carry, setCarry] = useState(true);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
  const load = () => call<typeof store>('learnList').then(setStore);
  useEffect(() => { void load(); const timer = setInterval(load, 2000); return () => clearInterval(timer); }, []);
  const fail = (e: unknown) => setError(t(lang, /err_(setup|wish)_\w+/.exec(String(e))?.[0] ?? 'err_setup_write'));
  const run = (name: string, ...args: unknown[]) => call(name, ...args).then(() => { setError(''); return load(); }).catch(fail);
  const own = files.filter((f) => !/(^|[\\/])Telemu[ _]/.test(f));
  const create = () => call<Preview>('learnPreview', setup, purpose).then((p) => {
    if (!p.names.length) return setError(t(lang, 'err_setup_exists'));
    if (confirm(`${t(lang, 'learnCreateAsk', [p.folder])}\n\n${p.names.join('\n')}`)) void run('learnCreate', setup, purpose, style, rain, carry).then(() => setSetup(''));
  }).catch(fail);
  // offen ist die Strecke, auf der gerade gelernt wird, sonst die zuletzt angelegte
  const activeFolder = store.projects.find((p) => p.id === store.active)?.folder;
  const here = track ? store.projects.find((p) => folderMatches(p.folder, track))?.folder : undefined;
  const shown = here ?? activeFolder ?? store.projects.at(-1)?.folder;
  const folders = [...new Set(store.projects.map((p) => p.folder))].sort((a, b) => Number(b === shown) - Number(a === shown) || a.localeCompare(b));
  const entry = (p: Project) => {
        const active = p.id === store.active, laps = cleanLaps(p.status === 'testing' ? p.testLaps : p.baseLaps).length;
        const change = p.change && (
          <p>{t(lang, 'why_' + p.change.why, [p.change.value])}<br />
            <small>{Object.entries(p.change.keys).map(([k, v]) => `${k.replace('.', ' · ').replace('Setting', '')} ${v > 0 ? '+' : ''}${v}`).join(', ')}</small></p>);
        const hints = p.status === 'locked' ? [] : tips(p.status === 'testing' ? p.testLaps : p.baseLaps);
        const wish = (w: WishId) => void run('learnWish', p.id, w);
        return (
          <div key={p.id} className="props">
            <b>{t(lang, 'learn_' + p.weather)} · {t(lang, 'learn_' + p.purpose)}</b> <small>{p.out}</small>
            {!active && p.status !== 'ready' ? <p><small>{t(lang, 'learnPaused')}</small></p> : <>
              <p className={p.status === 'ready' ? 'msg warn' : ''}>{t(lang, 'learnStatus_' + p.status, [p.out, laps, NEED_LAPS])}</p>
              {p.note === 'conditions' && <p><small>{t(lang, 'learnConditions')}</small></p>}
              {change}
            </>}
            {hints.map((h) => <p key={h.id}><small>{t(lang, 'tip_' + h.id, [h.value])}</small> {h.id !== 'tyreHot' && h.id !== 'tyreCold' && <button onClick={() => wish(h.id as WishId)}>{t(lang, 'wish_' + h.id)}</button>}</p>)}
            {p.status !== 'locked' && <details>
              <summary>{t(lang, 'wishTitle')}</summary>
              {WISH_GROUPS.map(([group, ids]) => <div key={group} className="toolbar">
                <small>{t(lang, 'wishGroup_' + group)}</small>
                {ids.map((w) => <button key={w} title={t(lang, 'wishWhat_' + w)} onClick={() => wish(w)}>{t(lang, 'wish_' + w)}</button>)}
              </div>)}
              <p><small>{t(lang, 'wishNote')}</small></p>
            </details>}
            {!!p.wishes?.length && <div className="toolbar"><small>{t(lang, 'wishActive')}</small>
              {p.wishes.map((w, i) => <button key={i} title={t(lang, 'wishWhat_' + w.id)} disabled={p.status === 'locked'} onClick={() => void run('learnUnwish', p.id, i)}>{t(lang, 'wish_' + w.id)} ×</button>)}
            </div>}
            <div className="toolbar">
              {!active && !!store.unknown && <button onClick={() => void run('learnAction', p.id, 'use')}>{t(lang, 'learnUse')}</button>}
              {active && p.status !== 'locked' && p.status !== 'done' && <><small>{t(lang, 'learnFeel')}</small>
                {(['push', 'loose', 'ok'] as const).map((f) => <button key={f} className={p.feeling === f ? 'primary' : ''} onClick={() => void run('learnAction', p.id, f)}>{t(lang, 'feel_' + f)}</button>)}</>}
              {p.status === 'locked' || p.status === 'done' ? <button onClick={() => void run('learnAction', p.id, 'unlock')}>{t(lang, 'learnUnlock')}</button> : <button onClick={() => void run('learnAction', p.id, 'lock')}>{t(lang, 'learnLock')}</button>}
              <button className="danger" onClick={() => { if (confirm(t(lang, 'learnRemoveAsk'))) void run('learnRemove', p.id); }}>{t(lang, 'delete')}</button>
            </div>
            {!!p.log?.some((e) => e.why !== 'created') && <details>
              <summary>{t(lang, 'logLast', [when(p.log[p.log.length - 1].at)])}</summary>
              <Table head={[t(lang, 'cWhen'), t(lang, 'logWhy'), t(lang, 'logWhat')]} rows={p.log.slice(-6).reverse().map((e) => [when(e.at),
                ['created', 'locked', 'back', 'wish'].includes(e.why) ? t(lang, 'log_' + e.why) : t(lang, 'why_' + e.why, [e.value]), e.changes.join(', ') || '–'])} />
            </details>}
            {p.history.length > 0 && <Table head={[t(lang, 'learnChange'), t(lang, 'learnDelta'), t(lang, 'learnResult')]} rows={p.history.slice(-8).map((h) => [t(lang, 'step_' + h.id), `${h.delta > 0 ? '+' : ''}${h.delta.toFixed(3)} s`, t(lang, h.kept ? 'learnKept' : 'learnReverted')])} />}
          </div>);
        };
  return (
    <Card title={t(lang, 'learnTitle')} wide>
      <p>{t(lang, 'learnHelp')}</p>
      <div className="toolbar">
        <select value={setup} onChange={(e) => setSetup(e.target.value)}><option value="">{t(lang, 'learnBase')}</option><TrackOptions files={own} /></select>
        <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>{['race', 'quali'].map((x) => <option key={x} value={x}>{t(lang, 'learn_' + x)}</option>)}</select>
        <select value={style} onChange={(e) => setStyle(e.target.value)}>{['safe', 'normal', 'fast'].map((x) => <option key={x} value={x}>{t(lang, 'style_' + x)}</option>)}</select>
        <button className="primary" disabled={!setup} onClick={() => void create()}>{t(lang, 'learnCreate')}</button>
        <button onClick={() => void run('learnWait', !store.waiting)}>{t(lang, store.waiting ? 'cancel' : 'learnStandard')}</button>
      </div>
      <label className="row"><input type="checkbox" checked={rain} onChange={(e) => setRain(e.target.checked)} />{t(lang, 'learnRain')}</label>
      {store.projects.some((p) => p.wishes?.length) && <label className="row"><input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} />{t(lang, 'learnCarry')}</label>}
      {!!store.waiting && <p className="msg warn">{t(lang, 'learnWaiting')}</p>}
      {store.missing && !store.waiting && <p className="msg warn">{t(lang, 'learnMissing', [store.missing.track, store.missing.car])} <button onClick={() => void run('learnWait', true)}>{t(lang, 'learnStandard')}</button></p>}
      {store.unknown && <p><small>{t(lang, 'learnUnknown', [store.unknown])}</small></p>}
      {error && <p className="msg alert">{error}</p>}
      {folders.map((folder) => {
        const list = store.projects.filter((p) => p.folder === folder).sort((x, y) => x.weather.localeCompare(y.weather));
        const current = folder === shown, isOpen = opened[folder] ?? current;
        return (
          <section key={folder} className="track-group">
            <button className="track-head" aria-expanded={isOpen} onClick={() => setOpened({ ...opened, [folder]: !isOpen })}>
              <span>{isOpen ? '▾' : '▸'} {folder}</span><small>{list.map((p) => t(lang, 'learn_' + p.weather)).join(' · ')}{list.some((p) => p.id === store.active) ? ` · ${t(lang, 'learnHere')}` : ''}</small>
            </button>
            {isOpen && list.map(entry)}
          </section>);
      })}
    </Card>
  );
}
