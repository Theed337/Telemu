import { t, fmt, fmtTime, fmtClock } from '../i18n';
import type { PageProps } from '../bridge';
import { Card, Stat, Table } from './common';

export function Dashboard({ snap, lang }: PageProps) {
  const s = snap?.frame.session, p = snap?.frame.player, plan = snap?.plan;
  if (!s || !p || !plan) return <Card title={t(lang, 'disconnected')} wide><p>{t(lang, 'waiting')}</p></Card>;
  const cars = [...snap.frame.cars].sort((a, b) => a.place - b.place);
  return (
    <div className="cards">
      <Card title={t(lang, 'session')} tag={t(lang, 'live')}>
        <div className="grid">
          <Stat k={t(lang, 'track')} v={s.track} /><Stat k={t(lang, 'vehicle')} v={p.vehicle} />
          <Stat k={t(lang, 'class')} v={p.className} /><Stat k={t(lang, 'remaining')} v={fmtClock(s.remaining)} />
          <Stat k={t(lang, 'position')} v={`P${p.place}`} /><Stat k={t(lang, 'classPos')} v={`P${p.classPlace}`} />
          <Stat k={t(lang, 'lap')} v={p.lap} /><Stat k={t(lang, 'stint')} v={snap.stint} />
        </div>
      </Card>
      <Card title={t(lang, 'lap')}>
        <div className="grid">
          <Stat k={t(lang, 'lastLap')} v={fmtTime(p.lastLap)} /><Stat k={t(lang, 'bestLap')} v={fmtTime(p.bestLap)} />
          <Stat k={t(lang, 'pb')} v={fmtTime(snap.personalBest)} />
          <Stat k={t(lang, 'delta')} v={snap.delta === null ? '–' : (snap.delta > 0 ? '+' : '') + snap.delta.toFixed(2)} cls={snap.delta === null ? '' : snap.delta > 0 ? 'bad' : 'good'} />
          <Stat k="km/h" v={fmt(p.speedKmh, 0)} /><Stat k={t(lang, 'gear')} v={p.gear < 0 ? 'R' : p.gear || 'N'} />
        </div>
      </Card>
      <Card title={`${t(lang, 'fuel')} / ${t(lang, 've')}`} tag={t(lang, 'calculated')}>
        <div className="grid">
          <Stat k={t(lang, 'fuel')} v={fmt(p.fuel) + ' l'} /><Stat k={t(lang, 've')} v={p.virtualEnergy === null ? '–' : fmt(p.virtualEnergy * 100) + ' %'} />
          <Stat k={t(lang, 'perLap')} v={fmt(plan.fuel.avg5, 2) + ' l'} /><Stat k={t(lang, 'range')} v={fmt(Math.min(plan.lapsOnFuel ?? Infinity, plan.lapsOnVe ?? Infinity))} />
          <Stat k={t(lang, 'toFinish')} v={fmt(plan.fuelToFinish) + ' l'} /><Stat k={t(lang, 'toAdd')} v={fmt(plan.fuelToAdd) + ' l'} />
          <Stat k={t(lang, 'stops')} v={plan.stopsNeeded ?? '–'} /><Stat k={t(lang, 'pitBy')} v={plan.pitByLap ?? '–'} />
        </div>
      </Card>
      <Card title={t(lang, 'engineer')}>
        {snap.advice.length ? snap.advice.map((a) => <div key={a.id} className={'msg ' + a.level}>{t(lang, 'a_' + a.id, a.values)}</div>) : <p>{t(lang, 'noAdvice')}</p>}
      </Card>
      <Card title={t(lang, 'w_standings')} wide>
        <Table head={['P', '', t(lang, 'vehicle'), t(lang, 'class'), t(lang, 'laps'), t(lang, 'lastLap'), t(lang, 'bestLap'), '']}
          rows={cars.map((c) => [c.place, c.isPlayer ? <b>{c.driver}</b> : c.driver, c.vehicle, `${c.className} P${c.classPlace}`, c.laps, fmtTime(c.lastLap), fmtTime(c.bestLap), c.inPits ? 'PIT' : ''])} />
      </Card>
    </div>
  );
}
