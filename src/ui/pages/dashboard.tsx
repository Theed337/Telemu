import { useState, type ReactNode } from 'react';
import { t, fmt, fmtTime, fmtClock } from '../i18n';
import type { PageProps } from '../bridge';
import { Card, Stat, Table } from './common';
import { TyreAdviceView, boxText } from './tyres';

const CARDS = ['session', 'lap', 'fuel', 'tyres', 'weather', 'engineer', 'standings'] as const;
type Id = (typeof CARDS)[number];
interface Layout { order: Id[]; hidden: Id[] }
function loadLayout(): Layout {
  let saved: Partial<Layout> = {};
  try { saved = JSON.parse(localStorage.getItem('dashboard') ?? '{}'); } catch { /* Standardlayout */ }
  const order = (saved.order ?? []).filter((id) => CARDS.includes(id));
  return { order: [...order, ...CARDS.filter((id) => !order.includes(id))], hidden: (saved.hidden ?? []).filter((id) => CARDS.includes(id)) };
}

export function Dashboard({ snap, lang }: PageProps) {
  const [layout, setLayout] = useState(loadLayout);
  const [edit, setEdit] = useState(false);
  const store = (next: Layout) => { setLayout(next); try { localStorage.setItem('dashboard', JSON.stringify(next)); } catch { /* nicht gespeichert */ } };
  const move = (id: Id, by: number) => {
    const order = [...layout.order], i = order.indexOf(id), k = i + by;
    if (k < 0 || k >= order.length) return;
    [order[i], order[k]] = [order[k], order[i]];
    store({ ...layout, order });
  };
  const toggle = (id: Id) => store({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id] });
  const s = snap?.frame.session, p = snap?.frame.player, plan = snap?.plan;
  if (!s || !p || !plan) return <Card title={t(lang, 'disconnected')} wide><p>{t(lang, 'waiting')}</p></Card>;
  const cars = [...snap.frame.cars].sort((a, b) => a.place - b.place);
  const cards: Record<Id, ReactNode> = {
    session: (
      <Card title={t(lang, 'session')} tag={t(lang, 'live')}>
        <div className="grid">
          <Stat k={t(lang, 'track')} v={s.track} /><Stat k={t(lang, 'vehicle')} v={p.vehicle} />
          <Stat k={t(lang, 'class')} v={p.className} /><Stat k={t(lang, 'remaining')} v={fmtClock(s.remaining)} />
          <Stat k={t(lang, 'position')} v={`P${p.place}`} /><Stat k={t(lang, 'classPos')} v={`P${p.classPlace}`} />
          <Stat k={t(lang, 'lap')} v={p.lap} /><Stat k={t(lang, 'stint')} v={snap.stint} />
        </div>
      </Card>
    ),
    lap: (
      <Card title={t(lang, 'lap')}>
        <div className="grid">
          <Stat k={t(lang, 'lastLap')} v={fmtTime(p.lastLap)} /><Stat k={t(lang, 'bestLap')} v={fmtTime(p.bestLap)} />
          <Stat k={t(lang, 'pb')} v={fmtTime(snap.personalBest)} />
          <Stat k={t(lang, 'delta')} v={snap.delta === null ? '–' : (snap.delta > 0 ? '+' : '') + snap.delta.toFixed(2)} cls={snap.delta === null ? '' : snap.delta > 0 ? 'bad' : 'good'} />
          <Stat k="km/h" v={fmt(p.speedKmh, 0)} /><Stat k={t(lang, 'gear')} v={p.gear < 0 ? 'R' : p.gear || 'N'} />
        </div>
      </Card>
    ),
    fuel: (
      <Card title={`${t(lang, 'fuel')} / ${t(lang, 've')}`} tag={t(lang, 'calculated')}>
        <div className="grid">
          <Stat k={t(lang, 'fuel')} v={fmt(p.fuel) + ' l'} /><Stat k={t(lang, 've')} v={p.virtualEnergy === null ? '–' : fmt(p.virtualEnergy * 100) + ' %'} />
          <Stat k={t(lang, 'perLap')} v={fmt(plan.fuel.avg5, 2) + ' l'} /><Stat k={t(lang, 'range')} v={fmt(Math.min(plan.lapsOnFuel ?? Infinity, plan.lapsOnVe ?? Infinity))} />
          <Stat k={t(lang, 'toFinish')} v={fmt(plan.fuelToFinish) + ' l'} /><Stat k={t(lang, 'toAdd')} v={fmt(plan.fuelToAdd) + ' l'} />
          <Stat k={t(lang, 'stops')} v={plan.stopsNeeded ?? '–'} /><Stat k={t(lang, 'pitBy')} v={plan.pitByLap ?? '–'} />
        </div>
      </Card>
    ),
    tyres: <TyreAdviceView report={snap.tyres} lang={lang} />,
    weather: (
      <Card title={t(lang, 'weather')} tag={t(lang, 'live')}>
        {snap.lmu?.weather.length ? <Table head={[t(lang, 'sessionPart'), t(lang, 'temp'), t(lang, 'rainChance')]}
          rows={snap.lmu.weather.map((w) => [`${w.at * 100} %`, `${fmt(w.tempC, 0)} °C`, `${fmt(w.rain * 100, 0)} %`])} /> : <p>{t(lang, 'noLmu')}</p>}
        {snap.lmu?.pitSeconds != null && <Stat k={t(lang, 'pitEstimate')} v={`${fmt(snap.lmu.pitSeconds)} s`} />}
      </Card>
    ),
    engineer: (
      <Card title={t(lang, 'engineer')}>
        {snap.advice.length ? snap.advice.map((a) => <div key={a.id} className={'msg ' + a.level}>{t(lang, 'a_' + a.id, a.values)}</div>) : <p>{t(lang, 'noAdvice')}</p>}
      </Card>
    ),
    standings: (
      <Card title={t(lang, 'w_standings')} wide>
        <Table head={['P', '', t(lang, 'vehicle'), t(lang, 'class'), t(lang, 'laps'), t(lang, 'lastLap'), t(lang, 'bestLap'), '']}
          rows={cars.map((c) => [c.place, c.isPlayer ? <b>{c.driver}</b> : c.driver, c.vehicle, `${c.className} P${c.classPlace}`, c.laps, fmtTime(c.lastLap), fmtTime(c.bestLap), c.inPits ? 'PIT' : ''])} />
      </Card>
    ),
  };
  const titles: Record<Id, string> = { session: t(lang, 'session'), lap: t(lang, 'lap'), fuel: t(lang, 'fuel'), engineer: t(lang, 'engineer'), tyres: t(lang, 'pressure'), weather: t(lang, 'weather'), standings: t(lang, 'w_standings') };
  return (
    <>
      {snap.box && snap.box.lapsLeft <= 5 && <div className={'msg ' + (snap.box.lapsLeft ? 'warn' : 'alert')}><b>{boxText(lang, snap.box)}</b></div>}
      <button onClick={() => setEdit(!edit)}>{t(lang, 'customize')}</button>
      {edit && <div className="layout">{layout.order.map((id) => (
        <div key={id}><label className="row"><input type="checkbox" checked={!layout.hidden.includes(id)} onChange={() => toggle(id)} />{titles[id]}</label>
          <button onClick={() => move(id, -1)}>↑</button><button onClick={() => move(id, 1)}>↓</button></div>
      ))}</div>}
      <div className="cards">{layout.order.filter((id) => !layout.hidden.includes(id)).map((id) => <div key={id} className={id === 'standings' ? 'slot wide' : 'slot'}>{cards[id]}</div>)}</div>
    </>
  );
}
