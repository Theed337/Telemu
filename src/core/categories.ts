/** Overlays nach Zweck sortiert. Was hier fehlt, steht in der Liste ohne Überschrift am Ende. */
export const OVERLAY_GROUPS: [string, string[]][] = [
  ['ov_drive', ['dash', 'hud', 'telebar', 'inputs', 'deltabar', 'shift', 'custom', 'mfd', 'status', 'controls']],
  ['ov_coach', ['line', 'offset', 'coach', 'brake', 'lap', 'timing', 'laps', 'sectors', 'classbest', 'trend', 'averages', 'duel']],
  ['ov_race', ['flag', 'relative', 'standings', 'radar', 'spotter', 'battle', 'race', 'tower', 'ticker', 'map', 'session', 'engineer']],
  ['ov_strategy', ['pit', 'forecast', 'tyreplus', 'fuel', 'tyres', 'pressure', 'wear', 'energy', 'saving', 'coast', 'recommend', 'weather']],
  ['ov_car', ['damage', 'car', 'engine', 'chassis', 'live']],
  ['ov_charts', ['chart_tyres', 'chart_pressure', 'chart_brakes', 'chart_env', 'chart_fuel']],
  ['ov_stream', ['wheel', 'rig', 'phonecam', 'pip']],
];
export function groupOverlays(ids: string[]): [string, string[]][] {
  const out: [string, string[]][] = OVERLAY_GROUPS.map(([g, list]) => [g, list.filter((x) => ids.includes(x))]);
  const rest = ids.filter((x) => !OVERLAY_GROUPS.some(([, list]) => list.includes(x)));
  return [...out, ['', rest] as [string, string[]]].filter(([, list]) => list.length > 0);
}
