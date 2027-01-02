/** Overlays nach Zweck sortiert. Was hier fehlt, steht in der Liste ohne Überschrift am Ende. */
export const OVERLAY_GROUPS: [string, string[]][] = [
  ['ov_drive', ['dash', 'hud', 'telebar', 'inputs', 'deltabar', 'shift', 'custom', 'mfd', 'status', 'controls']],
  ['ov_coach', ['line', 'offset', 'cornerfb', 'coach', 'brake', 'lap', 'timing', 'laps', 'sectors', 'classbest', 'trend', 'averages', 'duel']],
  ['ov_race', ['flag', 'traffic', 'relative', 'standings', 'radar', 'spotter', 'battle', 'race', 'tower', 'ticker', 'map', 'session', 'engineer']],
  ['ov_strategy', ['tyrestop', 'pit', 'forecast', 'tyreplus', 'fuel', 'tyres', 'pressure', 'wear', 'energy', 'saving', 'coast', 'recommend', 'weather']],
  ['ov_car', ['damage', 'car', 'engine', 'chassis', 'live']],
  ['ov_charts', ['chart_tyres', 'chart_pressure', 'chart_brakes', 'chart_env', 'chart_fuel']],
  ['ov_stream', ['music', 'wheel', 'rig', 'phonecam', 'pip']],
];
export function groupOverlays(ids: string[]): [string, string[]][] {
  const out: [string, string[]][] = OVERLAY_GROUPS.map(([g, list]) => [g, list.filter((x) => ids.includes(x))]);
  const rest = ids.filter((x) => !OVERLAY_GROUPS.some(([, list]) => list.includes(x)));
  return [...out, ['', rest] as [string, string[]]].filter(([, list]) => list.length > 0);
}

/** Menü „Hinzufügen“ im Dash-Editor: jedes Messfeld steht genau in einer Gruppe. */
export const FIELD_GROUPS: [string, string[]][] = [
  ['pg_drive', ['gear', 'speed', 'rpm', 'leds', 'delta', 'position']],
  ['pg_times', ['curLap', 'lastLap', 'bestLap', 'personalBest', 's1', 's2', 's3', 'lap', 'remaining', 'session', 'gapAhead', 'gapBehind']],
  ['pg_fuel', ['fuel', 've', 'soc', 'perLap', 'range', 'pitBy', 'toAdd', 'toFinish', 'stops']],
  ['pg_car', ['tc', 'tcSlip', 'tcCut', 'abs', 'brakeBias', 'motorMap', 'migration', 'swayF', 'swayR', 'regen', 'water', 'oil']],
  ['pg_tyres', ['tyres', 'tFL', 'tFR', 'tRL', 'tRR', 'pFL', 'pFR', 'pRL', 'pRR', 'bFL', 'bFR', 'bRL', 'bRR']],
  ['pg_weather', ['airTemp', 'trackTemp', 'rain', 'wetness']],
];
