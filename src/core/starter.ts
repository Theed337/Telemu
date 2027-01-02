/** Start-Fragen: aus den Antworten folgt, welche Helfer Telemu vorschlägt. */
export interface Answers { level: 'new' | 'some' | 'pro'; help: 'voice' | 'beep' | 'screen'; focus: 'sprint' | 'endurance' | 'hotlap' }
export const SWITCHES = ['coachVoice', 'coachBeep', 'spotter', 'speech', 'pitRemind'] as const;
export const OVERLAY_HELPERS = ['flag', 'pit', 'radar', 'line', 'offset', 'relative', 'fuel', 'tyres', 'deltabar', 'sectors', 'coach'] as const;
export type Helper = (typeof SWITCHES)[number] | (typeof OVERLAY_HELPERS)[number];

export function suggest(a: Answers): Set<Helper> {
  const out = new Set<Helper>(['pitRemind']);
  const add = (...ids: Helper[]) => ids.forEach((id) => out.add(id));
  if (a.level === 'new') add('flag', 'pit', 'radar', 'line');
  else if (a.level === 'some') add('flag', 'pit', 'radar', 'deltabar');
  else add('deltabar', 'relative');
  if (a.help === 'voice') { add('spotter', 'speech'); if (a.level !== 'pro') add('coachVoice'); }
  else if (a.help === 'beep') { add('coachBeep'); if (a.level === 'new') add('spotter'); }
  else if (a.level !== 'pro') add('coach');
  if (a.focus === 'sprint') add('relative', 'radar');
  else if (a.focus === 'endurance') add('fuel', 'tyres', 'relative', 'pit');
  else { add('deltabar', 'sectors'); if (a.level === 'new') add('offset'); }
  return out;
}

type Overlay = { on: boolean };
/** Haken an = einschalten, Haken weg = ausschalten; Lage und Größe vorhandener Overlays bleiben. */
export function starterPatch<O extends Overlay>(checked: Set<Helper>, overlays: Record<string, O>) {
  const switches = Object.fromEntries(SWITCHES.map((k) => [k, checked.has(k)])) as Record<(typeof SWITCHES)[number], boolean>;
  const next: Record<string, O | Overlay> = { ...overlays };
  for (const id of OVERLAY_HELPERS) {
    if (checked.has(id)) next[id] = { ...overlays[id], on: true };
    else if (overlays[id]?.on) next[id] = { ...overlays[id], on: false };
  }
  return { ...switches, overlays: next };
}
