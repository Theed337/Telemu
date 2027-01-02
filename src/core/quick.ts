/** Schnellmenü am Dash-Display: was sich dort mit einem Fingertipp umschalten lässt. */
export const QUICK_SWITCHES = ['coachVoice', 'coachBeep', 'spotter', 'speech', 'pitRemind'] as const;
export const QUICK_OVERLAYS = ['flag', 'line', 'radar', 'relative', 'fuel', 'deltabar', 'map', 'tyres'] as const;
type Switches = Record<(typeof QUICK_SWITCHES)[number], boolean> & { voiceVolume: number; beepVolume: number; overlays: Record<string, { on: boolean }> };

/** id → Änderung an den Einstellungen; Unbekanntes ändert nichts. */
export function quickPatch(s: Switches, id: string): Partial<Switches> | null {
  if ((QUICK_SWITCHES as readonly string[]).includes(id)) return { [id]: !s[id as (typeof QUICK_SWITCHES)[number]] };
  if (id === 'volUp' || id === 'volDown') {
    const fit = (v: number) => Math.min(100, Math.max(0, v + (id === 'volUp' ? 10 : -10)));
    return { voiceVolume: fit(s.voiceVolume), beepVolume: fit(s.beepVolume) };
  }
  const o = id.startsWith('ov:') ? id.slice(3) : '';
  if (!(QUICK_OVERLAYS as readonly string[]).includes(o)) return null;
  return { overlays: { ...s.overlays, [o]: { ...s.overlays[o], on: !s.overlays[o]?.on } } };
}
