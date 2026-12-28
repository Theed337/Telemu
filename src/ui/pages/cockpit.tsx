/** Zweitbildschirm: vorhandenes Dashboard und darunter Discord, Spotify oder Browser. */
import { useEffect, useRef, useState } from 'react';
import { call, onSnapshot, type AppState, type PageProps } from '../bridge';
import { t } from '../i18n';
import { dashHtml } from '../widgets';
import type { DashDesign } from '../../core/dash';
import { DASH_SHARE, LAYOUTS, type CockpitSettings, type CockpitSlot } from '../../core/cockpit';
import type { Snapshot } from '../../core/core';
import { Card } from './common';

interface Source { id: string; name: string; thumb: string }

/** Live-Bild eines fremden Fensters. Es wird nur angezeigt, nicht gespeichert oder übertragen. */
function Mirror({ slot, lang }: { slot: CockpitSlot; lang: PageProps['lang'] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [found, setFound] = useState('');
  const [lost, setLost] = useState(0);
  useEffect(() => {
    let off = false;
    const find = () => void call<string>('cockpitResolve', slot).then((id) => { if (!off) setFound(id); });
    find();
    const timer = setInterval(() => { if (!found) find(); }, 5000);
    return () => { off = true; clearInterval(timer); };
  }, [slot.id, slot.name, found, lost]);
  useEffect(() => {
    if (!found) return;
    let stream: MediaStream | null = null, off = false;
    void navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: found, maxWidth: 1920, maxHeight: 1200, maxFrameRate: 30 } } as MediaTrackConstraints }).then((m) => {
      if (off) { m.getTracks().forEach((x) => x.stop()); return; }
      stream = m;
      // Fenster geschlossen: neu suchen
      m.getVideoTracks()[0].onended = () => { setFound(''); setLost((n) => n + 1); };
      video.current!.srcObject = m;
      void video.current!.play();
    }).catch(() => setTimeout(() => { if (!off) setFound(''); }, 3000));
    return () => { off = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [found]);
  return (
    <div className="cp-slot">
      {found ? <video ref={video} muted /> : <p>{t(lang, 'cpMissing', [slot.name])}</p>}
    </div>
  );
}

export function CockpitScreen() {
  const [state, setState] = useState<AppState | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  useEffect(() => {
    const refresh = () => void call<AppState>('state').then(setState);
    refresh();
    const timer = setInterval(refresh, 1000);
    const off = onSnapshot(setSnap);
    return () => { clearInterval(timer); off(); };
  }, []);
  if (!state) return null;
  const c = state.settings.cockpit, lang = state.settings.lang;
  const slots = c.slots.filter((x): x is CockpitSlot => !!x);
  const share = slots.length ? DASH_SHARE[c.layout] : 1;
  // dasselbe Dashboard wie unter „Lenkrad-Dash“, samt eigener Bilder
  const html = share ? dashHtml(state.settings.wheelDash as DashDesign, snap, lang, (snap as { wheelPage?: number } | null)?.wheelPage ?? 0, (key) => state.settings.images[key] ?? '') : '';
  return (
    <div className="cp">
      {share > 0 && <div className="cp-dash" style={{ height: `${share * 100}%` }} dangerouslySetInnerHTML={{ __html: html }} />}
      {share < 1 && <div className="cp-media">{slots.map((s, i) => (c.real
        ? <div key={i + s.name} className="cp-slot"><p>{s.name}</p></div>
        : <Mirror key={i + s.name} slot={s} lang={lang} />))}</div>}
    </div>
  );
}

export function CockpitPage({ state, lang, refresh }: PageProps) {
  const c = state.settings.cockpit;
  const set = (patch: Partial<CockpitSettings>) => void call('setSettings', { cockpit: { ...c, ...patch } }).then(refresh);
  const [displays, setDisplays] = useState<string[]>([]);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const load = () => call<Source[]>('camSources').then(async (first) => {
    // Windows liefert beim ersten Aufruf gelegentlich eine leere Liste
    const list = first.length ? first : await new Promise((ok) => setTimeout(ok, 700)).then(() => call<Source[]>('camSources'));
    setSources(list.filter((x) => x.id.startsWith('window:') && !x.name.startsWith('Telemu')));
  });
  useEffect(() => { void call<string[]>('displays').then(setDisplays); void load(); }, []);
  const choose = (i: number, id: string) => {
    const src = sources?.find((x) => x.id === id);
    void call('cockpitPick', i, src ? { id: src.id, name: src.name } : null).then(refresh);
  };
  return (
    <div className="cards">
      <Card title={t(lang, 'cockpit')} wide>
        <p>{t(lang, 'cpIntro')}</p>
        <div className="toolbar">
          <select value={c.display} onChange={(e) => set({ display: Number(e.target.value) })}>
            <option value={-1}>{t(lang, 'cpWindow')}</option>
            {displays.map((d, i) => <option key={d} value={i}>{t(lang, 'cpDisplay', [d])}</option>)}
          </select>
          <button className={c.on ? '' : 'primary'} onClick={() => set({ on: !c.on })}>{t(lang, c.on ? 'cpOff' : 'cpOn')}</button>
        </div>
        <div className="toolbar">
          {LAYOUTS.map((x) => <button key={x} className={c.layout === x ? 'primary' : ''} onClick={() => set({ layout: x })}>{t(lang, 'cp_' + x)}</button>)}
          <small>{t(lang, 'cpKeys')}</small>
        </div>
      </Card>
      <Card title={t(lang, 'cpWindows')} wide>
        <p>{t(lang, 'cpWindowsHelp')}</p>
        <div className="toolbar">
          <button className={c.real ? 'primary' : ''} onClick={() => set({ real: true })}>{t(lang, 'cpReal')}</button>
          <button className={c.real ? '' : 'primary'} onClick={() => set({ real: false })}>{t(lang, 'cpView')}</button>
        </div>
        {[0, 1].map((i) => {
          const slot = c.slots[i] ?? null;
          const current = sources?.find((x) => x.id === slot?.id) ?? sources?.find((x) => x.name === slot?.name);
          return (
            <div key={i} className="toolbar">
              <small>{t(lang, 'cpSlot', [i + 1])}</small>
              <select value={current?.id ?? (slot ? 'saved' : '')} onChange={(e) => choose(i, e.target.value)}>
                <option value="">{t(lang, 'cpNone')}</option>
                {slot && !current && <option value="saved">{slot.name}</option>}
                {sources?.map((x) => <option key={x.id} value={x.id}>{x.name.slice(0, 80)}</option>)}
              </select>
              {current && <img className="cp-thumb" src={current.thumb} alt="" />}
            </div>
          );
        })}
        <div className="toolbar">
          <button onClick={() => void load()}>{t(lang, 'cpReload')}</button>
          {c.real && <button disabled={!c.on} onClick={() => void call<string[]>('cockpitArrange').then(setMissing)}>{t(lang, 'cpArrange')}</button>}
        </div>
        {missing.map((x) => <p key={x} className="bad">{t(lang, 'cpMissing', [x])}</p>)}
        <p><small>{t(lang, c.real ? 'cpLimitsReal' : 'cpLimits')}</small></p>
      </Card>
    </div>
  );
}
