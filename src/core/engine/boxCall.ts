/** Wann an die Box? Nimmt den frühesten Grund aus Kraftstoff, virtueller Energie und Reifenprofil. */
import type { Frame, LapRecord } from '../types';
import type { FuelPlan } from './strategy';

export interface BoxCall { lapsLeft: number; lap: number; reason: 'fuel' | 've' | 'tyres' } // lapsLeft 0 = diese Runde

/** Profilverlust pro Runde im aktuellen Stint (Mittel der letzten 5 Runden). */
export function treadPerLap(laps: LapRecord[]): number | null {
  const stint = laps.length ? laps[laps.length - 1].stint : 0;
  const t = laps.filter((l) => l.stint === stint && l.treadLeft !== null).slice(-6).map((l) => l.treadLeft!);
  if (t.length < 3) return null;
  const loss = (t[0] - t[t.length - 1]) / (t.length - 1);
  return loss > 0.0005 ? loss : null;
}

export function boxCall(f: Frame, plan: FuelPlan, laps: LapRecord[], reserve: number, treadLimit: number): BoxCall | null {
  const p = f.player, s = f.session;
  if (!p || !s || p.inPits) return null;
  const into = p.lapDist / (s.trackLength || 1);
  const options: BoxCall[] = [];
  const add = (range: number, keep: number, reason: BoxCall['reason']) => {
    if (plan.lapsToGo !== null && range >= plan.lapsToGo) return; // reicht bis ins Ziel
    const lapsLeft = Math.max(0, Math.floor(into + range - keep) - 1);
    options.push({ lapsLeft, lap: p.lap + lapsLeft, reason });
  };
  if (plan.lapsOnFuel !== null) add(plan.lapsOnFuel, reserve, 'fuel');
  if (plan.lapsOnVe !== null) add(plan.lapsOnVe, reserve, 've');
  const loss = treadPerLap(laps), tread = Math.min(...p.wheels.map((w) => w.treadLeft));
  if (loss && tread > 0) add(Math.max(0, (tread - treadLimit) / loss), 0, 'tyres');
  return options.sort((a, b) => a.lapsLeft - b.lapsLeft)[0] ?? null;
}
