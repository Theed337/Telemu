/** Renningenieur: macht aus Veränderungen im Messwert kurze Funksprüche. Rein, ohne Oberfläche. */
import type { Frame } from '../types';
import { gapSeconds } from './insights';

export const RADIO = ['lap', 'best', 'position', 'gaps', 'damage', 'temps', 'limits', 'penalty'] as const;
export type RadioKind = (typeof RADIO)[number];
export interface RadioCall { key: string; values: (string | number)[] }
export interface RadioState { track: string; lap: number; best: number | null; place: number; placeAt: number; damage: number; hot: boolean; limits: number; penalties: number }

const spoken = (s: number) => { const m = Math.floor(s / 60), r = (s - m * 60).toFixed(1); return m ? `${m}:${r.padStart(4, '0')}` : r; };

export function radio(before: RadioState | null, frame: Frame, on: readonly string[]): { calls: RadioCall[]; state: RadioState | null } {
  const p = frame.player, s = frame.session;
  if (!p || !s) return { calls: [], state: null };
  const x = p.extra, now: RadioState = {
    track: `${s.track}|${s.type}`, lap: p.lap, best: p.bestLap, place: p.classPlace, placeAt: s.currentET,
    damage: x ? x.dents.reduce((a, b) => a + b, 0) + (x.partsLost ? 10 : 0) : p.damage, hot: !!x?.overheating,
    limits: x?.trackLimits[0] ?? 0, penalties: p.penalties,
  };
  // neue Session oder Neustart: erst merken, nichts ansagen
  if (!before || before.track !== now.track || now.lap < before.lap) return { calls: [], state: now };
  const calls: RadioCall[] = [];
  const say = (kind: RadioKind, key: string, ...values: (string | number)[]) => { if (on.includes(kind)) calls.push({ key, values }); };
  if (now.damage > before.damage) say('damage', x?.partsLost ? 'r_parts' : 'r_damage');
  if (now.hot && !before.hot) say('temps', 'r_hot');
  if (now.limits > before.limits) say('limits', 'r_limits', now.limits);
  if (now.penalties > before.penalties) say('penalty', 'r_penalty');
  // Position erst melden, wenn sie ein paar Sekunden hält (Überholmanöver flattern)
  if (s.type === 'race' && now.place !== before.place && s.currentET - before.placeAt >= 4) say('position', now.place < before.place ? 'r_gained' : 'r_lost', now.place);
  else { now.place = before.place; now.placeAt = now.place === p.classPlace ? s.currentET : before.placeAt; }
  if (now.lap > before.lap && p.lastLap) {
    const fastest = !!p.bestLap && (before.best === null || p.bestLap < before.best);
    if (fastest && on.includes('best')) say('best', 'r_best', spoken(p.bestLap!));
    else say('lap', 'r_lap', spoken(p.lastLap));
    const me = frame.cars.find((c) => c.isPlayer);
    for (const [offset, key] of [[-1, 'r_ahead'], [1, 'r_behind']] as const) {
      const other = me && frame.cars.find((c) => c.className === me.className && c.classPlace === me.classPlace + offset);
      const gap = s.type === 'race' && me && other ? gapSeconds(true, me, other) : null;
      if (gap !== null) say('gaps', key, Math.abs(gap).toFixed(1));
    }
  }
  return { calls, state: now };
}
