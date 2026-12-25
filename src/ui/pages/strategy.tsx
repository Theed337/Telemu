import { t, fmtClock } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { SimInput, SimResult } from '../../core/engine/strategy';
import { Card, Table } from './common';
import { useKept } from '../keep';

const fields: [keyof SimInput, string][] = [['durationMin', 'duration'], ['lapTime', 'lapTime'], ['fuelPerLap', 'fuelPerLap'], ['tank', 'tank'], ['vePerLapPct', 'vePerLap'], ['pitLaneSec', 'pitLane'], ['refuelPerSec', 'refuel'], ['tyreSec', 'tyreSec'], ['degPerLap', 'deg'], ['reserveLaps', 'reserve']];

export function Strategy({ snap, lang }: PageProps) {
  const [input, setInput] = useKept<SimInput>('strategyInput', { durationMin: 60, lapTime: 120, fuelPerLap: 3, tank: 90, vePerLapPct: 0, pitLaneSec: 30, refuelPerSec: 2, tyreSec: 25, degPerLap: 0.05, reserveLaps: 1 });
  const [result, setResult] = useKept<SimResult[] | null>('strategyResult', null);
  const takeLive = () => {
    const p = snap?.frame.player, plan = snap?.plan;
    setInput((i) => ({
      ...i,
      lapTime: Number((plan?.avgLap ?? i.lapTime).toFixed(2)),
      fuelPerLap: Number((plan?.fuel.avg5 ?? i.fuelPerLap).toFixed(2)),
      tank: p?.fuelCapacity || i.tank,
      vePerLapPct: plan?.ve.avg5 ? Number((plan.ve.avg5 * 100).toFixed(2)) : i.vePerLapPct,
    }));
  };
  return (
    <div className="cards">
      <Card title={t(lang, 'strategy')} tag={t(lang, 'estimated')} wide>
        <div className="form">
          {fields.map(([key, label]) => (
            <label key={key}>{t(lang, label)}<input type="number" step="any" min="0" value={input[key]} onChange={(e) => setInput({ ...input, [key]: Number(e.target.value) })} /></label>
          ))}
        </div>
        <button onClick={takeLive}>{t(lang, 'fromLive')}</button>{' '}
        <button className="primary" onClick={() => call<SimResult[]>('simulate', input).then(setResult)}>{t(lang, 'calculate')}</button>
        {result && (result.length
          ? <Table head={[t(lang, 'stops'), t(lang, 'tyreChanges'), t(lang, 'laps'), t(lang, 'stintLaps'), t(lang, 'pitTime'), t(lang, 'finish')]}
              rows={result.map((r) => [r.stops, r.tyreChanges, r.laps, r.stintLaps, `${r.stopSec.toFixed(0)} s`, fmtClock(r.lastLapAt)])} />
          : <p>{t(lang, 'noResult')}</p>)}
      </Card>
    </div>
  );
}
