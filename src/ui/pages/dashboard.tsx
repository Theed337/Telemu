/** Baukasten-Dashboard: Kacheln hinzufügen, entfernen, frei verschieben und in der Größe ändern. */
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { arrange, clamp, flow, type Box } from '../../core/layout';
import { t, fmt, fmtTime, fmtClock } from '../i18n';
import { call, type PageProps } from '../bridge';
import { widgets } from '../widgets';
import { HelpDialog } from '../help';
import { TILES } from '../helptext';
import { TyreAdviceView, boxText } from './tyres';
import { Card, Icon, Stat, Table } from './common';
import { TILE_ICON } from '../icons';

// Standardhöhen in Rasterzeilen (30 px)
const HEIGHTS: Record<string, number> = { controls: 14, car: 18, engine: 16, chassis: 14, live: 11, status: 6, spotter: 5, timing: 12, map: 12, live_tyres: 13, dash: 12, fuel: 12, lap: 6, inputs: 6, weather: 7, saving: 5, duel: 7, tyres: 11, relative: 9, trend: 8, chart_tyres: 8, chart_pressure: 8, chart_brakes: 8, chart_env: 8, chart_fuel: 8, standings: 12, recommend: 9, wear: 11, energy: 11, coast: 10, sectors: 7, classbest: 9 };
const NEW = ['car', 'engine', 'live', 'chassis'];
const sized = (id: string, w: number) => ({ id, w, h: HEIGHTS[id] ?? 10 });
const tiles = (s: string): Box[] => flow(s.split(' ').map((x) => { const [id, w] = x.split(':'); return sized(id, Number(w)); }));
const PRESETS: Record<string, Box[]> = {
  race: tiles('status:12 timing:4 map:4 live_tyres:4 car:6 engine:6 controls:6 live:6 spotter:12 recommend:4 energy:4 wear:4 sectors:4 coast:4 classbest:4 dash:4 fuel:4 engineer:4 laps:8 chassis:4 tyres:6 relative:6 duel:6 trend:6 chart_tyres:6 chart_pressure:6 chart_brakes:4 chart_env:4 chart_fuel:4 weather:4 standings:8'),
  practice: tiles('status:12 timing:4 laps:8 car:6 chassis:6 engine:6 live:6 controls:4 sectors:4 coast:4 wear:4 energy:4 inputs:4 live_tyres:4 chart_tyres:6 chart_pressure:6 chart_brakes:6 chart_fuel:6 tyres:8 fuel:4 map:6 engineer:6'),
  wall: tiles('standings:8 map:4 session:4 fuel:4 saving:4 recommend:4 classbest:4 energy:4 trend:6 weather:6'),
};
// Kacheln, die aus den Overlay-Widgets stammen
const HTML: Record<string, string> = { dash: 'dash', inputs: 'inputs', relative: 'relative', map: 'map', radar: 'radar', chart_tyres: 'chart_tyres', chart_pressure: 'chart_pressure', chart_brakes: 'chart_brakes', chart_env: 'chart_env', chart_fuel: 'chart_fuel', status: 'status', timing: 'timing', laps: 'laps', controls: 'controls', live_tyres: 'tyres', spotter: 'spotter', duel: 'duel', recommend: 'recommend', wear: 'wear', energy: 'energy', coast: 'coast', sectors: 'sectors', classbest: 'classbest', car: 'car', engine: 'engine', chassis: 'chassis', live: 'live' };
// Kachel -> Fenster über dem Spiel (Name im Overlay, falls er abweicht)
const WINDOW: Record<string, string> = { live_tyres: 'tyres', tyres: 'pressure' };
const TITLES: Record<string, string> = { car: 'w_car', engine: 'w_engine', chassis: 'w_chassis', live: 'w_live', chart_tyres: 'w_chart_tyres', chart_pressure: 'w_chart_pressure', chart_brakes: 'w_chart_brakes', chart_env: 'w_chart_env', chart_fuel: 'w_chart_fuel', status: 'w_status', timing: 'w_timing', laps: 'w_laps', controls: 'w_controls', dash: 'w_dash', inputs: 'w_inputs', relative: 'w_relative', map: 'w_map', radar: 'w_radar', live_tyres: 'w_tyres', session: 'session', lap: 'lap', fuel: 'fuel', tyres: 'pressure', weather: 'weather', engineer: 'engineer', standings: 'w_standings', saving: 'saving', trend: 'gapTrend', spotter: 'w_spotter', duel: 'duel', recommend: 'w_recommend', wear: 'w_wear', energy: 'w_energy', coast: 'w_coast', sectors: 'w_sectors', classbest: 'w_classbest' };

/** Neue Kacheln einmalig unten an ein gespeichertes Layout anhängen. */
function withNew(layout: Box[]): Box[] {
  try {
    if (localStorage.getItem('layoutVersion') === '3') return layout;
    localStorage.setItem('layoutVersion', '3');
  } catch { return layout; }
  const bottom = Math.max(0, ...layout.map((x) => x.y + x.h));
  const added = flow(NEW.filter((id) => !layout.some((x) => x.id === id)).map((id) => sized(id, 4))).map((x) => ({ ...x, y: x.y + bottom }));
  return [...layout, ...added];
}

function load(): Box[] {
  try {
    const saved = JSON.parse(localStorage.getItem('layout') ?? 'null') as Box[] | null;
    if (saved) return withNew(saved.filter((x) => TITLES[x.id]).map(clamp));
    // Layout aus älteren Versionen (nur Reihenfolge und Breite) übernehmen
    const old = JSON.parse(localStorage.getItem('tiles') ?? 'null') as { id: string; w: number }[] | null;
    if (old) return withNew(flow(old.filter((x) => TITLES[x.id] && x.w > 0 && x.w <= 12).map((x) => sized(x.id, x.w))));
    localStorage.setItem('layoutVersion', '3');
  } catch { /* Standardlayout */ }
  return PRESETS.race;
}

export function Dashboard({ state, snap, lang, refresh }: PageProps) {
  const [layout, setLayout] = useState(load);
  const [edit, setEdit] = useState(false);
  const store = (next: Box[]) => { setLayout(next); try { localStorage.setItem('layout', JSON.stringify(next)); } catch { /* nicht gespeichert */ } };
  const [info, setInfo] = useState('');
  // Einrasten nur auf Wunsch: sonst folgt die Kachel stufenlos der Maus und lässt die anderen stehen
  const [snapOn, setSnapOn] = useState(() => { try { return localStorage.getItem('dashSnap') === 'on'; } catch { return false; } });
  const [preset, setPreset] = useState(() => { try { const k = localStorage.getItem('dashPreset') ?? ''; return PRESETS[k] ? k : 'race'; } catch { return 'race'; } });
  const [sure, setSure] = useState(false);
  const choose = (k: string) => { setPreset(k); try { localStorage.setItem('dashPreset', k); } catch { /* nur bis zum Neustart */ } store(PRESETS[k]); };
  const reset = () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } setSure(false); choose(preset); };
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<{ box: Box; before: Box[]; next: Box[]; px: number; py: number; size: boolean } | null>(null);
  // Ziehen am Titel verschiebt, Ziehen an der Ecke ändert die Größe
  const down = (e: PointerEvent<HTMLElement>, box: Box, size: boolean) => {
    if (!edit || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { box, before: layout, next: layout, px: e.clientX, py: e.clientY, size };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !grid.current) return;
    let dx = (e.clientX - d.px) / ((grid.current.clientWidth + 10) / 12), dy = (e.clientY - d.py) / 30;
    if (snapOn) { dx = Math.round(d.box.x + dx) - d.box.x; dy = Math.round(d.box.y + dy) - d.box.y; }
    const box = clamp(d.size ? { ...d.box, w: Math.min(d.box.w + dx, 12 - d.box.x), h: d.box.h + dy } : { ...d.box, x: d.box.x + dx, y: d.box.y + dy });
    const moved = d.before.map((x) => (x.id === box.id ? box : x));
    d.next = snapOn ? arrange(moved, box.id) : moved;
    setLayout(d.next);
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (d.next === d.before) return;
    // frei: die bewegte Kachel liegt danach obenauf; eingerastet: Reihenfolge von oben nach unten
    store(snapOn ? [...d.next].sort((a, b) => a.y - b.y || a.x - b.x) : [...d.next.filter((x) => x.id !== d.box.id), ...d.next.filter((x) => x.id === d.box.id)]);
  };
  // Ohne Live-Daten bleiben die letzten Werte stehen: leere Kacheln würden die Seite zusammenschieben
  // und die Ansicht nach oben springen lassen
  const last = useRef<typeof snap>(null);
  const live = !!(snap?.frame.session && snap.frame.player && snap.plan);
  if (live) last.current = snap;
  const data = live ? snap : last.current;
  const s = data?.frame.session, p = data?.frame.player, plan = data?.plan;

  const overlays = state.settings.overlays;
  const content = (id: string): ReactNode => {
    if (!data || !s || !p || !plan) return <p>{t(lang, 'noData')}</p>;
    if (HTML[id]) return <div className={'w w-' + id} dangerouslySetInnerHTML={{ __html: widgets[HTML[id]](data, lang) }} />;
    switch (id) {
      case 'session': return <div className="grid">
        <Stat k={t(lang, 'track')} v={s.track} /><Stat k={t(lang, 'vehicle')} v={p.vehicle} />
        <Stat k={t(lang, 'class')} v={p.className} /><Stat k={t(lang, 'remaining')} v={fmtClock(s.remaining)} />
        <Stat k={t(lang, 'position')} v={`P${p.place}`} /><Stat k={t(lang, 'classPos')} v={`P${p.classPlace}`} />
        <Stat k={t(lang, 'lap')} v={p.lap} /><Stat k={t(lang, 'stint')} v={data.stint} /></div>;
      case 'lap': return <div className="grid">
        <Stat k={t(lang, 'lastLap')} v={fmtTime(p.lastLap)} /><Stat k={t(lang, 'bestLap')} v={fmtTime(p.bestLap)} />
        <Stat k={t(lang, 'pb')} v={fmtTime(data.personalBest)} />
        <Stat k={t(lang, 'delta')} v={data.delta === null ? '–' : (data.delta > 0 ? '+' : '') + data.delta.toFixed(2)} cls={data.delta === null ? '' : data.delta > 0 ? 'bad' : 'good'} /></div>;
      case 'fuel': return <div className="grid">
        <Stat k={t(lang, 'fuel')} v={fmt(p.fuel) + ' l'} /><Stat k={t(lang, 've')} v={p.virtualEnergy === null ? '–' : fmt(p.virtualEnergy * 100) + ' %'} />
        <Stat k={t(lang, 'perLap')} v={fmt(plan.fuel.avg5, 2) + ' l'} /><Stat k={t(lang, 'range')} v={fmt(Math.min(plan.lapsOnFuel ?? Infinity, plan.lapsOnVe ?? Infinity))} />
        <Stat k={t(lang, 'toFinish')} v={fmt(plan.fuelToFinish) + ' l'} /><Stat k={t(lang, 'toAdd')} v={fmt(plan.fuelToAdd) + ' l'} />
        <Stat k={t(lang, 'stops')} v={plan.stopsNeeded ?? '–'} /><Stat k={t(lang, 'pitBy')} v={plan.pitByLap ?? '–'} /></div>;
      case 'tyres': return <TyreAdviceView report={data.tyres} lang={lang} />;
      case 'weather': return <>
        {data.lmu?.weather.length ? <Table head={[t(lang, 'sessionPart'), t(lang, 'temp'), t(lang, 'rainChance')]}
          rows={data.lmu.weather.map((w) => [`${w.at * 100} %`, `${fmt(w.tempC, 0)} °C`, `${fmt(w.rain * 100, 0)} %`])} /> : <p>{t(lang, 'noLmu')}</p>}
        {data.lmu?.pitSeconds != null && <Stat k={t(lang, 'pitEstimate')} v={`${fmt(data.lmu.pitSeconds)} s`} />}</>;
      case 'engineer': return data.advice.length ? data.advice.map((a) => <div key={a.id} className={'msg ' + a.level}>{t(lang, 'a_' + a.id, a.values)}</div>) : <p>{t(lang, 'noAdvice')}</p>;
      case 'saving': return data.saving.length ? <>{data.saving.map((x) => (
        <div key={x.kind} className={'msg ' + (x.realistic ? '' : 'warn')}>{t(lang, x.kind === 'fuel' ? 'saveFuel' : 'saveVe', x.kind === 'fuel' ? [x.save.toFixed(2), x.target.toFixed(2), x.percent.toFixed(0)] : [(x.save * 100).toFixed(2), (x.target * 100).toFixed(2), x.percent.toFixed(0)])}{!x.realistic && ' ' + t(lang, 'unrealistic')}</div>))}</>
        : <p>{t(lang, 'noSaving')}</p>;
      case 'trend': return data.trend.length ? <Table head={[t(lang, 'lap'), t(lang, 'classPos'), t(lang, 'gapAhead'), t(lang, 'gapBehind')]}
        rows={data.trend.slice(-8).reverse().map((x) => [x.lap, `P${x.classPlace}`, x.ahead === null ? '–' : fmt(x.ahead) + ' s', x.behind === null ? '–' : fmt(x.behind) + ' s'])} />
        : <p>{t(lang, 'afterFirstLap')}</p>;
      default: return <Table head={['P', '', t(lang, 'vehicle'), t(lang, 'class'), t(lang, 'laps'), t(lang, 'lastLap'), t(lang, 'bestLap'), '']}
        rows={[...data.frame.cars].sort((a, b) => a.place - b.place).map((c) => [c.place, c.isPlayer ? <b>{c.driver}</b> : c.driver, c.vehicle, `${c.className} P${c.classPlace}`, c.laps, fmtTime(c.lastLap), fmtTime(c.bestLap), c.inPits ? 'PIT' : ''])} />;
    }
  };
  const free = Object.keys(TITLES).filter((id) => !layout.some((x) => x.id === id));
  return (
    <>
      <div className="toolbar">
        {Object.keys(PRESETS).map((k) => <button key={k} onClick={() => choose(k)}>{t(lang, 'preset_' + k)}</button>)}
        <span>{!live && data && <small>{t(lang, 'stale')}</small>}</span>
        {Object.values(overlays).some((o) => o.on) && <button className={state.edit ? 'primary' : ''} onClick={() => call('setEdit', !state.edit).then(refresh)}>{t(lang, 'editMode')}</button>}
        {edit && <select value="" onChange={(e) => e.target.value && store([...layout, { ...sized(e.target.value, 4), x: 0, y: Math.max(0, ...layout.map((x) => x.y + x.h)) }])}>
          <option value="">{t(lang, 'addTile')}</option>{free.map((id) => <option key={id} value={id}>{t(lang, TITLES[id])}</option>)}</select>}
        {edit && <label className="row"><input type="checkbox" checked={snapOn} onChange={(e) => { setSnapOn(e.target.checked); try { localStorage.setItem('dashSnap', e.target.checked ? 'on' : ''); } catch { /* gilt bis zum Neustart */ } }} />{t(lang, 'snapGrid')}</label>}
        <button className={sure ? 'danger' : ''} onClick={reset}>{t(lang, sure ? 'dashResetSure' : 'dashReset')}</button>
        <button className={edit ? 'primary' : ''} onClick={() => setEdit(!edit)}>{t(lang, edit ? 'done' : 'customize')}</button>
      </div>
      {edit && <p><small>{t(lang, 'layoutHint')}</small></p>}
      {snap?.box && snap.box.lapsLeft <= 5 && <div className={'boxcall' + (snap.box.lapsLeft ? '' : ' now')}>{boxText(lang, snap.box)}</div>}
      {info && <HelpDialog lang={lang} title={t(lang, TITLES[info])} body={TILES[info] ?? []} close={() => setInfo('')} />}
      <div ref={grid} className={'tiles' + (edit ? ' edit' : '')} style={{ '--rows': Math.max(0, ...layout.map((x) => x.y + x.h)) } as CSSProperties}>
        {layout.map((tile) => (
          <section key={tile.id} data-tile={tile.id} data-title={t(lang, TITLES[tile.id])} className={`card t-${tile.id}`} style={{ '--x': tile.x, '--y': tile.y, '--w': tile.w, '--h': tile.h } as CSSProperties}>
            <h2 onPointerDown={(e) => down(e, tile, false)} onPointerMove={move} onPointerUp={up}><Icon name={TILE_ICON[tile.id]} />{t(lang, TITLES[tile.id])}
              <button className="pop info" title={t(lang, 'whatIs')} onClick={() => setInfo(tile.id)}>?</button>
              <button className={'pop' + (overlays[WINDOW[tile.id] ?? tile.id]?.on ? ' primary' : '')} title={t(lang, 'popout')} onClick={() => call('popout', WINDOW[tile.id] ?? tile.id).then(refresh)}>⧉</button>{edit && <span className="tools">
              <button title={t(lang, 'delete')} onClick={() => store(layout.filter((x) => x.id !== tile.id))}>✕</button></span>}</h2>
            <div className="body">{content(tile.id)}</div>
            {edit && <i className="grip" onPointerDown={(e) => down(e, tile, true)} onPointerMove={move} onPointerUp={up} />}
          </section>
        ))}
      </div>
    </>
  );
}
