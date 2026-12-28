/** Zweitbildschirm: vorhandenes Dashboard und darunter Discord, Spotify oder Browser. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { CanvasEditor, smallImage } from '../canvas';
import { ICONS } from '../icons';
import type { FoundApp } from '../../core/appList';
import { KEY_PRESETS, MAX_PAGES, STYLES, THEMES, fitDesign, fitItem, freeSlot, keyItem, keyPage, touchStart, type DashItem } from '../../core/dash';
import { DECK_KINDS, MEDIA_KEYS, TELE_CMDS, parseAction, type DeckKind } from '../../core/deck';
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

/** Das Dashboard selbst: Antippen auswerten und melden, wo die Webfenster liegen. */
function Dash({ html, page, share }: { html: string; page: number; share: number }) {
  const box = useRef<HTMLDivElement>(null), sent = useRef({ key: '', at: 0 });
  useEffect(() => {
    const rects = [...box.current!.querySelectorAll<HTMLElement>('[data-web]')].map((el) => { const r = el.getBoundingClientRect(); return { id: Number(el.dataset.web), x: r.x, y: r.y, width: r.width, height: r.height }; });
    const key = page + JSON.stringify(rects);
    // auch ohne Änderung gelegentlich melden, damit eine geänderte Adresse ankommt
    if (key === sent.current.key && Date.now() - sent.current.at < 2000) return;
    sent.current = { key, at: Date.now() };
    void call('deckViews', page, rects);
  });
  // Die Kacheln werden laufend neu gezeichnet: deshalb schon beim Aufsetzen des Fingers auslösen
  const tap = (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-key],[data-media]');
    if (!el) return;
    e.preventDefault();
    el.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 250);
    if (el.dataset.media) void call('deckMedia', el.dataset.media);
    else void call('deckPress', page, Number(el.dataset.key));
  };
  return <div ref={box} className="cp-dash" style={{ height: `${share * 100}%` }} onPointerDown={tap} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Eigenes Layout fürs Touch-Display, mit demselben Editor wie beim Lenkrad-Dash. */
function TouchCard({ state, lang, snap, refresh }: PageProps) {
  const [design, setDesign] = useState<DashDesign | null>(() => (state.settings.touchDash ? fitDesign(state.settings.touchDash) : null));
  const [page, setPage] = useState(0), [selected, select] = useState(0);
  const store = (next: DashDesign | null) => { setDesign(next); void call('setSettings', { touchDash: next }).then(refresh); };
  const create = () => { setPage(0); select(0); store(fitDesign(touchStart(state.settings.wheelDash as DashDesign))); };
  const latest = useRef(design);
  latest.current = design;
  const [apps, setApps] = useState<FoundApp[] | null>(null), [find, setFind] = useState('');
  /** Taste auf den nächsten freien Platz legen; ist die Seite voll, kommt eine neue dazu. */
  const addKey = (text: string, action: string, icon: string, image?: string) => {
    const d = latest.current!;
    let no = Math.min(page, d.pages.length - 1), at = freeSlot(d.pages[no].items, 2, 2), pages = d.pages;
    if (!at) {
      if (pages.length >= MAX_PAGES) return;
      no = pages.length; pages = [...pages, { name: String(no + 1), items: [] }]; at = { x: 0, y: 0 };
    }
    const id = pages[no].items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const item = fitItem({ ...keyItem(id, at.x, at.y, [text, action, icon]), ...(image ? { image, icon: undefined } : {}) });
    const next = { ...d, pages: pages.map((p, n) => (n === no ? { ...p, items: [...p.items, item] } : p)) };
    latest.current = next; store(next); setPage(no); select(id);
  };
  const addApp = async (a: FoundApp) => { const image = await call<string>('deckIcon', a.path); addKey(a.name.slice(0, 24), a.action, 'flag', image || undefined); };
  const extra = (item: DashItem, patch: (p: Partial<DashItem>) => void) => {
    const typing = (e: { stopPropagation: () => void }) => e.stopPropagation();
    if (item.field === 'web') return <label>{t(lang, 'deckAddress')}<input value={item.action ?? ''} placeholder="https://streamkit.discord.com/overlay/voice/…" onChange={(e) => patch({ action: e.target.value })} onKeyDown={typing} /></label>;
    if (item.field !== 'key') return null;
    const at = item.action?.indexOf(':') ?? -1;
    const kind = (at > 0 ? item.action!.slice(0, at) : 'keys') as DeckKind, value = at > 0 ? item.action!.slice(at + 1) : '';
    const put = (k: string, v: string) => patch({ action: `${k}:${v}` });
    return <>
      <label>{t(lang, 'deckDoes')}<select value={kind} onChange={(e) => put(e.target.value, e.target.value === 'media' ? 'playpause' : e.target.value === 'tele' ? 'page' : '')}>{DECK_KINDS.map((k) => <option key={k} value={k}>{t(lang, 'deck_' + k)}</option>)}</select></label>
      {kind === 'media' || kind === 'tele'
        ? <label>{t(lang, 'deckWhich')}<select value={value} onChange={(e) => put(kind, e.target.value)}>{(kind === 'media' ? Object.keys(MEDIA_KEYS) : [...TELE_CMDS]).map((v) => <option key={v} value={v}>{t(lang, `deck_${kind}_${v}`)}</option>)}</select></label>
        : <label>{t(lang, 'deck_v_' + kind)}<input value={value} onChange={(e) => put(kind, e.target.value)} onKeyDown={typing} /></label>}
      {kind === 'app' && <button onClick={() => void call<string>('deckPickApp').then((p) => { if (p) put('app', p); })}>{t(lang, 'deckChoose')}</button>}
      {!!value && !parseAction(item.action) && <p className="bad">{t(lang, 'deckBad')}</p>}
      <label>{t(lang, 'deckSymbol')}<select value={item.image ? '' : item.icon ?? ''} onChange={(e) => patch({ icon: e.target.value, image: undefined })}><option value="">–</option>{ICONS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      <label className="filebtn">{t(lang, 'deckPicture')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void smallImage(f, 256).then((d) => call<string>('imageAdd', d)).then((key) => patch({ image: key })); }} /></label>
    </>;
  };
  return (
    <Card title={t(lang, 'deck')} wide>
      <p>{t(lang, 'deckIntro')}</p>
      {!design && <button className="primary" onClick={create}>{t(lang, 'deckCreate')}</button>}
      {design && <>
        <div className="toolbar">
          {design.pages.map((p, n) => <button key={n} className={n === page ? 'primary' : ''} onClick={() => { setPage(n); select(0); }}>{p.name}</button>)}
          {design.pages.length < MAX_PAGES && <button onClick={() => { store({ ...design, pages: [...design.pages, { name: String(design.pages.length + 1), items: [] }] }); setPage(design.pages.length); select(0); }}>+</button>}
          {design.pages.length > 1 && <button className="danger" onClick={() => { if (confirm(t(lang, 'deckDropPage'))) { store({ ...design, pages: design.pages.filter((_, n) => n !== page) }); setPage(0); select(0); } }}>{t(lang, 'delete')}</button>}
          <button onClick={() => { if (confirm(t(lang, 'deckResetAsk'))) create(); }}>{t(lang, 'deckReset')}</button>
          <button onClick={() => { if (confirm(t(lang, 'deckResetAsk'))) store(null); }}>{t(lang, 'deckOff')}</button>
        </div>
        <div className="toolbar"><small>{t(lang, 'dashColors')}</small>
          {THEMES.map((k) => <button key={k} className={'swatch wdash th-' + k + (design.theme === k ? ' on' : '')} onClick={() => store({ ...design, theme: k, bg: '' })}><i />{t(lang, 'th_' + k)}</button>)}</div>
        <div className="toolbar"><small>{t(lang, 'dashStyleLabel')}</small>
          {STYLES.map((k) => <button key={k} className={design.style === k ? 'primary' : ''} onClick={() => store({ ...design, style: k })}>{t(lang, 'st_' + k)}</button>)}
          <label className="row">{t(lang, 'dashBg')}<input type="color" value={design.bg || '#000000'} onChange={(e) => store({ ...design, bg: e.target.value })} /></label></div>
        <div className="toolbar">
          <button className="primary" onClick={() => { if (apps) setApps(null); else void call<FoundApp[]>('deckApps').then(setApps); }}>{t(lang, 'deckAddApp')}</button>
          <select value="" onChange={(e) => { const k = KEY_PRESETS[Number(e.target.value)]; if (e.target.value && k) addKey(...k); }}><option value="">{t(lang, 'deckAddKey')}</option>{KEY_PRESETS.map((k, n) => <option key={k[0]} value={n}>{k[0]}</option>)}</select>
          {design.pages.length < MAX_PAGES && <button onClick={() => { store({ ...design, pages: [...design.pages, keyPage(t(lang, 'deckKeys'))] }); setPage(design.pages.length); select(0); }}>{t(lang, 'deckKeyPage')}</button>}
        </div>
        {apps && <div className="applist">
          <input value={find} placeholder={t(lang, 'deckSearch')} onChange={(e) => setFind(e.target.value)} />
          {!apps.length && <p>{t(lang, 'deckNoApps')}</p>}
          <div>{apps.filter((a) => a.name.toLowerCase().includes(find.toLowerCase())).map((a) => <button key={a.path} onClick={() => void addApp(a)}>+ {a.name}</button>)}</div>
        </div>}
        <CanvasEditor deck design={design} page={Math.min(page, design.pages.length - 1)} images={state.settings.images} snap={snap} lang={lang} selected={selected} select={select} onChange={store} extra={extra} />
        <p><small>{t(lang, 'deckHelp')}</small></p>
      </>}
    </Card>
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
  // „Nur Apps“: Webfenster ausblenden, sonst lägen sie über den angelegten Programmen
  const hidden = !!state && state.settings.cockpit.slots.some(Boolean) && DASH_SHARE[state.settings.cockpit.layout] === 0;
  useEffect(() => { if (hidden) void call('deckViews', 0, []); }, [hidden]);
  if (!state) return null;
  const c = state.settings.cockpit, lang = state.settings.lang;
  const slots = c.slots.filter((x): x is CockpitSlot => !!x);
  const share = slots.length ? DASH_SHARE[c.layout] : 1;
  // dasselbe Dashboard wie unter „Lenkrad-Dash“, samt eigener Bilder
  // eigenes Touch-Layout, falls angelegt
  const pages = snap as { wheelPage?: number; touchPage?: number } | null;
  const design = (state.settings.touchDash ?? state.settings.wheelDash) as DashDesign;
  const page = (state.settings.touchDash ? pages?.touchPage : pages?.wheelPage) ?? 0;
  const html = share ? dashHtml(design, snap, lang, page, (key) => state.settings.images[key] ?? '') : '';
  return (
    <div className="cp">
      {share > 0 && <Dash html={html} page={page} share={share} />}
      {share < 1 && <div className="cp-media">{slots.map((s, i) => (c.real
        ? <div key={i + s.name} className="cp-slot"><p>{s.name}</p></div>
        : <Mirror key={i + s.name} slot={s} lang={lang} />))}</div>}
    </div>
  );
}

export function CockpitPage(props: PageProps) {
  const { state, lang, refresh } = props;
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
      <TouchCard {...props} />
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
