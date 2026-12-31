import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { readDevices } from '../devices';
import { RIG_MAP, readInputs } from '../../core/rig';
import { MOMENTS } from '../../core/engine/moments';
import { findGame, recState, saveMoment, startRec, stopRec, subscribeRec, vertical } from '../clips';
import type { ClipFile } from '../../main/clips';
import { Card, Table } from './common';

const buttons = () => readInputs(readDevices(), RIG_MAP).pressed;
const mime = (id: string) => (id.endsWith('.mp4') ? 'video/mp4' : 'video/webm');

export function ClipsPage({ lang, state, snap, refresh }: PageProps) {
  const c = state.settings.clips;
  const set = (patch: object) => call('setSettings', { clips: { ...c, ...patch } }).then(refresh);
  const rec = useSyncExternalStore(subscribeRec, () => recState);
  const [list, setList] = useState<ClipFile[]>([]), [windows, setWindows] = useState<string[]>([]);
  const [play, setPlay] = useState<{ id: string; url: string } | null>(null);
  const [title, setTitle] = useState(''), [crop, setCrop] = useState(false), [work, setWork] = useState('');
  const [learn, setLearn] = useState(false), held = useRef<string[]>([]);
  const load = () => call<ClipFile[]>('clipList').then(setList);
  useEffect(() => { void load(); }, [rec.saved]);
  useEffect(() => { void call<{ name: string }[]>('camSources', false).then((w) => setWindows(w.map((x) => x.name).filter((n) => !n.startsWith('Telemu')))); }, []);
  useEffect(() => () => { if (play) URL.revokeObjectURL(play.url); }, [play]);
  useEffect(() => {
    if (!learn) return;
    held.current = buttons();
    const timer = setInterval(() => {
      const now = buttons(), fresh = now.find((b) => !held.current.includes(b));
      held.current = now;
      if (fresh) { void set({ button: fresh }); setLearn(false); }
    }, 40);
    return () => clearInterval(timer);
  }, [learn]);

  const open = async (id: string) => setPlay({ id, url: URL.createObjectURL(new Blob([await call<Uint8Array>('clipRead', id) as BlobPart], { type: mime(id) })) });
  // Probe ohne Fahrt: 8 s des gewählten Fensters aufnehmen
  const probe = async () => {
    setWork(t(lang, 'clProbing'));
    if (!await findGame(c.source)) { setWork(t(lang, 'clNoWindow')); return; }
    const wasOn = recState.on;
    if (!wasOn) await startRec(c.source, c.audio);
    await new Promise((ok) => setTimeout(ok, 3000));
    saveMoment('manual', 'Probe', c.maxGB);
    await new Promise((ok) => setTimeout(ok, 7000));
    if (!wasOn && !snap?.frame.session) stopRec();
    setWork(''); void load();
  };
  const exportVertical = async (id: string) => {
    setWork(t(lang, 'clWorking'));
    try {
      const out = await vertical(await call<Uint8Array>('clipRead', id), mime(id), title, crop);
      await call('clipSaveAs', `Telemu Clip hochkant.${out.type.includes('mp4') ? 'mp4' : 'webm'}`, new Uint8Array(await out.arrayBuffer()));
      setWork('');
    } catch (e) { setWork(String((e as Error).message ?? e)); }
  };

  return (
    <div className="cards stack">
      <Card title={t(lang, 'clips')} wide>
        <label className="row"><input type="checkbox" checked={c.on} onChange={(e) => void set({ on: e.target.checked })} /><b>{t(lang, 'clOn')}</b></label>
        <p><small>{t(lang, 'clNote')}</small></p>
        <p>{rec.on ? `● ${t(lang, rec.busy ? 'clSaving' : 'clRunning')}` : t(lang, 'clIdle')}{rec.error && <span className="bad"> {rec.error === 'window' ? t(lang, 'clNoWindow') : rec.error}</span>}</p>
        <label>{t(lang, 'clSource')}<select value={c.source} onChange={(e) => void set({ source: e.target.value })}>
          <option value="">{t(lang, 'clAuto')}</option>{[...new Set([...windows, ...(c.source ? [c.source] : [])])].map((w) => <option key={w} value={w}>{w}</option>)}</select></label>
        <label className="row"><input type="checkbox" checked={c.audio} onChange={(e) => void set({ audio: e.target.checked })} />{t(lang, 'clAudio')}</label>
        <div className="toolbar"><small>{t(lang, 'clButton')}</small><b>{c.button ? `#${Number(c.button.split('|').pop()) + 1}` : '–'}</b>
          <button className={learn ? 'primary' : ''} onClick={() => setLearn(!learn)}>{t(lang, learn ? 'mfdPress' : 'mfdLearn')}</button>
          <button disabled={!c.button} onClick={() => void set({ button: '' })}>×</button></div>
        <p><small>{t(lang, 'clKeys')}</small></p>
        <p>{t(lang, 'clKinds')}</p>
        <div className="toolbar">{MOMENTS.map((k) => <label key={k} className="row"><input type="checkbox" checked={c.kinds.includes(k)}
          onChange={(e) => void set({ kinds: e.target.checked ? [...c.kinds, k] : c.kinds.filter((x) => x !== k) })} />{t(lang, 'cl_' + k)}</label>)}</div>
        <label>{t(lang, 'clMax')}<select value={c.maxGB} onChange={(e) => void set({ maxGB: Number(e.target.value) })}>{[1, 2, 5, 10, 20].map((n) => <option key={n} value={n}>{n} GB</option>)}</select></label>
        <div className="toolbar"><button className="primary" disabled={!!work} onClick={probe}>{t(lang, 'clProbe')}</button><button onClick={() => call('clipFolder')}>{t(lang, 'clFolder')}</button></div>
        {work && <p>{work}</p>}
      </Card>
      {play && <Card title={t(lang, 'clWatch')} wide>
        <video src={play.url} controls autoPlay style={{ width: '100%', maxHeight: 420, background: '#000' }} />
        <label>{t(lang, 'clTitle')}<input value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="row"><input type="checkbox" checked={crop} onChange={(e) => setCrop(e.target.checked)} />{t(lang, 'clCrop')}</label>
        <div className="toolbar">
          <button className="primary" disabled={!!work} onClick={() => exportVertical(play.id)}>{t(lang, 'clVertical')}</button>
          <button onClick={() => call('clipExport', play.id)}>{t(lang, 'clSaveFile')}</button>
          <button onClick={() => setPlay(null)}>{t(lang, 'clClose')}</button>
        </div>
      </Card>}
      <Card title={t(lang, 'clList')} wide>
        {!list.length ? <p>{t(lang, 'clNone')}</p> : <Table head={[t(lang, 'date'), t(lang, 'clKind'), t(lang, 'track'), 'MB', '']} rows={list.map((x) => [
          new Date(x.at).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' }), t(lang, 'cl_' + x.kind), x.track, (x.size / 1e6).toFixed(0),
          <div className="toolbar"><button onClick={() => void open(x.id)}>{t(lang, 'clWatch')}</button>
            <button className="danger" onClick={() => { if (confirm(t(lang, 'clDelete'))) void call('clipDelete', x.id).then(() => { if (play?.id === x.id) setPlay(null); return load(); }); }}>✕</button></div>])} />}
      </Card>
    </div>
  );
}
