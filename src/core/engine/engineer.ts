/** Regelbasierter Renningenieur. Jede Meldung trägt die Messwerte, die sie auslösen. */
import type { Frame, LapRecord } from '../types';
import type { FuelPlan } from './strategy';

export interface Advice { id: string; level: 'info' | 'warn' | 'alert'; values: (string | number)[] }

export function advise(f: Frame, plan: FuelPlan, laps: LapRecord[]): Advice[] {
  const out: Advice[] = [];
  const p = f.player, s = f.session;
  if (!p || !s) return out;
  const add = (id: string, level: Advice['level'], ...values: (string | number)[]) => out.push({ id, level, values });
  const range = [plan.lapsOnFuel, plan.lapsOnVe].filter((x): x is number => x !== null);
  if (range.length && !p.inPits) {
    const r = Math.min(...range);
    const needStop = plan.lapsToGo === null || r < plan.lapsToGo;
    if (needStop && r < 1.5) add('fuelCritical', 'alert', r.toFixed(1));
    else if (needStop && r < 3.5) add('pitWindow', 'warn', r.toFixed(1));
  }
  const { last, avg5 } = plan.fuel;
  if (last && avg5 && last > avg5 * 1.05) add('consumptionHigh', 'warn', last.toFixed(2), avg5.toFixed(2));
  const tread = Math.min(...p.wheels.map((w) => w.treadLeft));
  if (tread > 0 && tread < 0.5) add('tyreWear', 'warn', Math.round(tread * 100));
  if (p.wheels.some((w) => w.flat)) add('flat', 'alert');
  const core = (w: typeof p.wheels[number]) => w.coreC ?? w.tempC;
  const hot = p.wheels.filter((w) => w.optimalC > 0 && core(w) > w.optimalC + 15);
  if (hot.length) add('tyreHot', 'warn', Math.round(Math.max(...hot.map(core))), Math.round(hot[0].optimalC));
  if (p.penalties > 0) add('penalty', 'alert', p.penalties);
  if (s.rain > 0.05) add('rain', 'info', Math.round(s.rain * 100));
  if (p.damage >= 4) add('damage', 'warn');
  const times = laps.filter((l) => l.valid && !l.pit && l.time).map((l) => l.time!);
  if (times.length >= 6) {
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const diff = mean(times.slice(-6, -3)) - mean(times.slice(-3));
    if (diff > 0.3) add('paceBetter', 'info', diff.toFixed(1));
    else if (diff < -0.5) add('paceWorse', 'warn', (-diff).toFixed(1));
  }
  return out;
}
