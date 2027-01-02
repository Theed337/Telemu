/** Was ein Bass-Shaker gerade tun soll. Rein: Messwerte rein, Töne als Zahlen raus. */
import type { Frame } from '../types';

export const HAPTICS = ['engine', 'shift', 'bumps', 'impact', 'aids'] as const;
export type Haptic = (typeof HAPTICS)[number];
export interface HapticConfig { on: boolean; device: string; volume: number; fx: Record<Haptic, boolean> }
export const HAPTIC_DEFAULT: HapticConfig = { on: false, device: '', volume: 50, fx: { engine: true, shift: true, bumps: true, impact: true, aids: true } };

export interface Buzz { hz: number; gain: number }
export interface HapticOut { engine: Buzz | null; rumble: Buzz | null; hits: (Buzz & { ms: number })[] }
export interface HapticState { gear: number; susp: (number | undefined)[]; impactAgo: number | undefined }

export function haptics(before: HapticState | null, frame: Frame, fx: Record<Haptic, boolean>): { out: HapticOut; state: HapticState | null } {
  const p = frame.player, out: HapticOut = { engine: null, rumble: null, hits: [] };
  if (!p || p.inGarage) return { out, state: null };
  const state: HapticState = { gear: p.gear, susp: p.wheels.map((w) => w.suspMm), impactAgo: p.impactAgo };
  const share = p.maxRpm ? Math.min(1, p.rpm / p.maxRpm) : 0;
  if (fx.engine && share > 0) out.engine = { hz: 25 + 50 * share, gain: 0.08 + 0.22 * share };
  if (fx.shift && before && before.gear !== p.gear && before.gear > 0 && p.gear > 0) out.hits.push({ hz: 55, gain: 0.9, ms: 90 });
  if (fx.impact && p.impactAgo !== undefined && p.impactAgo < 0.2 && before && (before.impactAgo === undefined || before.impactAgo >= 0.2)) out.hits.push({ hz: 35, gain: 1, ms: 250 });
  // Randsteine und Wellen: wie schnell sich ein Federweg ändert (liefert nur LMU)
  if (fx.bumps && before && p.speedKmh > 10) {
    const jump = Math.max(0, ...state.susp.map((mm, i) => (mm === undefined || before.susp[i] === undefined ? 0 : Math.abs(mm - before.susp[i]!))));
    if (jump > 3) out.rumble = { hz: 45, gain: Math.min(1, jump / 12) };
  }
  if (fx.aids && (p.absActive || p.tcActive)) out.rumble = { hz: p.absActive ? 40 : 65, gain: 0.7 };
  return { out, state };
}
