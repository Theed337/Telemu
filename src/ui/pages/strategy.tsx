import { t, fmtClock } from '../i18n';
import { PitPlanCard } from './pitplan';
import { call, type PageProps } from '../bridge';
import type { SimInput, SimResult } from '../../core/engine/strategy';
import { Card, Table } from './common';
import { useKept } from '../keep';

const fields: [keyof SimInput, string][] = [['durationMin', 'duration'], ['lapTime', 'lapTime'], ['fuelPerLap', 'fuelPerLap'], ['tank', 'tank'], ['vePerLapPct', 'vePerLap'], ['pitLaneSec', 'pitLane'], ['refuelPerSec', 'refuel'], ['tyreSec', 'tyreSec'], ['degPerLap', 'deg'], ['reserveLaps', 'reserve']];

// Felder, die der Knopf aus dem laufenden Spiel füllen kann; den Rest trägst du selbst ein
const LIVE: (keyof SimInput)[] = ['durationMin', 'lapTime', 'fuelPerLap', 'tank', 'vePerLapPct'];

export function Strategy({ state, snap, lang, refresh }: PageProps) {
  const [input, setInput] = useKept<SimInput>('strategyInput', { durationMin: 60, lapTime: 120, fuelPerLap: 3, tank: 90, vePerLapPct: 0, pitLaneSec: 30, refuelPerSec: 2, tyreSec: 25, degPerLap: 0.05, reserveLaps: 1 });
  const [result, setResult] = useKept<SimResult[] | null>('strategyResult', null);
  const [filled, setFilled] = useKept<string[]>('strategyFilled', []);
  const takeLive = () => {
    const p = snap?.frame.player, plan = snap?.plan;
    const s = snap?.frame.session;
    const live: Partial<SimInput> = {};
    if (s?.type === 'race' && s.remaining && s.remaining > 0) live.durationMin = Math.ceil(s.remaining / 60);
    if (plan?.avgLap) live.lapTime = Number(plan.avgLap.toFixed(2));
    if (plan?.fuel.avg5) live.fuelPerLap = Number(plan.fuel.avg5.toFixed(2));
    if (p?.fuelCapacity) live.tank = p.fuelCapacity;
    if (plan?.ve.avg5) live.vePerLapPct = Number((plan.ve.avg5 * 100).toFixed(2));
    setInput((i) => ({ ...i, ...live }));
    setFilled(Object.keys(live));
  };
  return (
    <div className="cards">
      <PitPlanCard state={state} lang={lang} refresh={refresh} snap={snap} />
      <Card title={t(lang, 'strategyHow')} wide>
        <ol><li>{t(lang, 'strategyHow1')}</li><li>{t(lang, 'strategyHow2')}</li><li>{t(lang, 'strategyHow3')}</li></ol>
      </Card>
      <Card title={t(lang, 'liveLimits')} wide>
        <p><small>{t(lang, 'liveLimitsHelp')}</small></p>
        <div className="form">
          {(['reserveLaps', 'pitLoss', 'treadLimit', 'tyreFront', 'tyreRear'] as const).map((k) => <label key={k}>{t(lang, k === 'reserveLaps' ? 'reserve' : k === 'pitLoss' ? 'pitLossSet' : k)}<input type="number" min="0" step={k === 'reserveLaps' ? 0.5 : 1} defaultValue={state.settings[k]} onBlur={(e) => void call('setSettings', { [k]: Number(e.target.value) })} /></label>)}
        </div>
      </Card>
      <Card title={t(lang, 'strategy')} tag={t(lang, 'estimated')} wide>
        <button onClick={takeLive}>{t(lang, 'fromLive')}</button>
        {filled.length === 0 ? null : <small> {t(lang, 'filledCount', [filled.length])}</small>}
        <table className="inputsource"><thead><tr><th>{t(lang, 'value')}</th><th /><th>{t(lang, 'whereFrom')}</th></tr></thead><tbody>
          {fields.map(([key, label]) => (
            <tr key={key}>
              <td>{t(lang, label)}</td>
              <td><input type="number" step="any" min="0" aria-label={t(lang, label)} value={input[key]} onChange={(e) => { setInput({ ...input, [key]: Number(e.target.value) }); setFilled(filled.filter((x) => x !== key)); }} /></td>
              <td><span className={'src' + (LIVE.includes(key) ? ' auto' : '')}>{t(lang, filled.includes(key) ? 'srcFilled' : LIVE.includes(key) ? 'srcAuto' : 'srcOwn')}</span> <small>{t(lang, 'q_' + key)}{key === 'pitLaneSec' && snap?.lmu?.pitSeconds != null ? ' ' + t(lang, 'q_lmuStop', [snap.lmu.pitSeconds.toFixed(1)]) : ''}</small></td>
            </tr>
          ))}
        </tbody></table>
        <button className="primary" onClick={() => call<SimResult[]>('simulate', input).then(setResult)}>{t(lang, 'calculate')}</button>
        {result && (result.length
          ? <Table head={[t(lang, 'stops'), t(lang, 'tyreChanges'), t(lang, 'laps'), t(lang, 'stintLaps'), t(lang, 'pitTime'), t(lang, 'finish')]}
              rows={result.map((r) => [r.stops, r.tyreChanges, r.laps, r.stintLaps, `${r.stopSec.toFixed(0)} s`, fmtClock(r.lastLapAt)])} />
          : <p>{t(lang, 'noResult')}</p>)}
      </Card>
    </div>
  );
}
