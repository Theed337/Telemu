/** Baukasten-Dashboard: Kacheln hinzufügen, entfernen, ziehen und in der Breite ändern. */
import { useRef, useState, type ReactNode } from 'react';
import { t, fmt, fmtTime, fmtClock } from '../i18n';
import { call, type PageProps } from '../bridge';
import { widgets } from '../widgets';
import { TyreAdviceView, boxText } from './tyres';
import { Card, Stat, Table } from './common';

const WIDTHS = [3, 4, 6, 8, 12];
interface Tile { id: string; w: number }
const tiles = (s: string): Tile[] => s.split(' ').map((x) => { const [id, w] = x.split(':'); return { id, w: Number(w) }; });
const PRESETS: Record<string, Tile[]> = {
  race: tiles('status:12 timing:4 map:4 live_tyres:4 spotter:12 dash:4 fuel:4 engineer:4 laps:8 controls:4 tyres:6 relative:6 duel:6 chart_tyres:6 chart_pressure:6 chart_brakes:4 chart_env:4 chart_fuel:4 trend:6 weather:4 standings:8'),
  practice: tiles('status:12 timing:4 laps:8 controls:4 inputs:4 live_tyres:4 chart_tyres:6 chart_pressure:6 chart_brakes:6 chart_fuel:6 tyres:8 fuel:4 map:6 engineer:6'),
  wall: tiles('standings:8 map:4 session:4 fuel:4 saving:4 trend:6 weather:6'),
};
// Kacheln, die aus den Overlay-Widgets stammen
const HTML: Record<string, string> = { dash: 'dash', inputs: 'inputs', relative: 'relative', map: 'map', radar: 'radar', chart_tyres: 'chart_tyres', chart_pressure: 'chart_pressure', chart_brakes: 'chart_brakes', chart_env: 'chart_env', chart_fuel: 'chart_fuel', status: 'status', timing: 'timing', laps: 'laps', controls: 'controls', live_tyres: 'tyres', spotter: 'spotter', duel: 'duel' };
// Kachel -> Fenster über dem Spiel (Name im Overlay, falls er abweicht)
const WINDOW: Record<string, string> = { live_tyres: 'tyres', tyres: 'pressure' };
const TITLES: Record<string, string> = { chart_tyres: 'w_chart_tyres', chart_pressure: 'w_chart_pressure', chart_brakes: 'w_chart_brakes', chart_env: 'w_chart_env', chart_fuel: 'w_chart_fuel', status: 'w_status', timing: 'w_timing', laps: 'w_laps', controls: 'w_controls', dash: 'w_dash', inputs: 'w_inputs', relative: 'w_relative', map: 'w_map', radar: 'w_radar', live_tyres: 'w_tyres', session: 'session', lap: 'lap', fuel: 'fuel', tyres: 'pressure', weather: 'weather', engineer: 'engineer', standings: 'w_standings', saving: 'saving', trend: 'gapTrend', spotter: 'w_spotter', duel: 'duel' };

function load(): Tile[] {
  try {
    const saved = JSON.parse(localStorage.getItem('tiles') ?? 'null') as Tile[] | null;
    if (saved) return saved.filter((x) => TITLES[x.id] && WIDTHS.includes(x.w));
  } catch { /* Standardlayout */ }
  return PRESETS.race;
}

export function Dashboard({ state, snap, lang, refresh }: PageProps) {
  const [layout, setLayout] = useState(load);
  const [edit, setEdit] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const store = (next: Tile[]) => { setLayout(next); try { localStorage.setItem('tiles', JSON.stringify(next)); } catch { /* nicht gespeichert */ } };
  const move = (id: string, to: number) => {
    const next = layout.filter((x) => x.id !== id), tile = layout.find((x) => x.id === id);
    if (tile && to >= 0 && to < layout.length) { next.splice(to, 0, tile); store(next); }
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
        {Object.keys(PRESETS).map((k) => <button key={k} onClick={() => store(PRESETS[k])}>{t(lang, 'preset_' + k)}</button>)}
        <span>{!live && data && <small>{t(lang, 'stale')}</small>}</span>
        {Object.values(overlays).some((o) => o.on) && <button className={state.edit ? 'primary' : ''} onClick={() => call('setEdit', !state.edit).then(refresh)}>{t(lang, 'editMode')}</button>}
        {edit && <select value="" onChange={(e) => e.target.value && store([...layout, { id: e.target.value, w: 4 }])}>
          <option value="">{t(lang, 'addTile')}</option>{free.map((id) => <option key={id} value={id}>{t(lang, TITLES[id])}</option>)}</select>}
        <button className={edit ? 'primary' : ''} onClick={() => setEdit(!edit)}>{t(lang, edit ? 'done' : 'customize')}</button>
      </div>
      {snap?.box && snap.box.lapsLeft <= 5 && <div className={'boxcall' + (snap.box.lapsLeft ? '' : ' now')}>{boxText(lang, snap.box)}</div>}
      <div className={'tiles' + (edit ? ' edit' : '')}>
        {layout.map((tile, i) => (
          <section key={tile.id} className="card" style={{ gridColumn: `span ${tile.w}` }} draggable={edit}
            onDragStart={() => setDrag(tile.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drag && move(drag, i)}>
            <h2>{t(lang, TITLES[tile.id])}
              <button className={'pop' + (overlays[WINDOW[tile.id] ?? tile.id]?.on ? ' primary' : '')} title={t(lang, 'popout')} onClick={() => call('popout', WINDOW[tile.id] ?? tile.id).then(refresh)}>⧉</button>{edit && <span className="tools">
              <button title="←" onClick={() => move(tile.id, i - 1)}>←</button><button title="→" onClick={() => move(tile.id, i + 1)}>→</button>
              <button title={t(lang, 'width')} onClick={() => store(layout.map((x) => (x.id === tile.id ? { ...x, w: WIDTHS[(WIDTHS.indexOf(x.w) + 1) % WIDTHS.length] } : x)))}>↔</button>
              <button title={t(lang, 'delete')} onClick={() => store(layout.filter((x) => x.id !== tile.id))}>✕</button></span>}</h2>
            {content(tile.id)}
          </section>
        ))}
      </div>
    </>
  );
}
