/** Spritsparrechnung, Positions-/Abstandsverlauf und Rollanteil (alles aus Messwerten berechnet). */
import type { Car, Frame, Sample } from '../types';
import type { FuelPlan } from './strategy';

export interface Saving { kind: 'fuel' | 've'; perLap: number; target: number; save: number; percent: number; realistic: boolean }

/** Wie viel muss je Runde gespart werden, um einen Stopp weniger zu brauchen? */
export function saving(f: Frame, plan: FuelPlan, reserve: number): Saving[] {
  const p = f.player;
  if (!p || plan.lapsToGo === null || !plan.stopsNeeded) return [];
  const laps = plan.lapsToGo + reserve, stops = plan.stopsNeeded - 1;
  const calc = (kind: Saving['kind'], have: number, full: number, perLap: number | null): Saving[] => {
    if (!perLap || !full) return [];
    const target = (have + stops * full) / laps, save = perLap - target;
    return save > 0 ? [{ kind, perLap, target, save, percent: (save / perLap) * 100, realistic: save / perLap <= 0.12 }] : [];
  };
  return [...calc('fuel', p.fuel, p.fuelCapacity, plan.fuel.avg5), ...(p.virtualEnergy === null ? [] : calc('ve', p.virtualEnergy, 1, plan.ve.avg5))];
}

export interface TrendPoint { lap: number; classPlace: number; ahead: number | null; behind: number | null }

/** Sekunden zwischen zwei Autos, positiv = der andere ist vorn. Außerhalb von Rennen entscheidet
 *  die Bestzeit über die Reihenfolge, der Abstand auf der Strecke sagt dort nichts. */
export function gapSeconds(race: boolean, me: Car, o: Car): number | null {
  if (!race) return me.bestLap && o.bestLap ? me.bestLap - o.bestLap : null;
  const len = me.estLap || o.estLap;
  return len ? (o.laps - me.laps) * len + o.timeIntoLap - me.timeIntoLap : null;
}

/** Abstand in Sekunden zu den Nachbarn in der eigenen Klasse. */
export function trendPoint(f: Frame, lap: number): TrendPoint | null {
  const me = f.cars.find((c) => c.isPlayer);
  if (!me) return null;
  const gap = (o: Car | undefined) => {
    const g = o ? gapSeconds(f.session?.type === 'race', me, o) : null;
    return g === null ? null : Math.abs(g);
  };
  const at = (place: number) => f.cars.find((c) => c.className === me.className && c.classPlace === place);
  return { lap, classPlace: me.classPlace, ahead: gap(at(me.classPlace - 1)), behind: gap(at(me.classPlace + 1)) };
}

/** Meter ohne Gas und Bremse bei Tempo (Lift & Coast). */
export function coastMetres(s: Sample[]): number {
  let m = 0;
  for (let i = 1; i < s.length; i++) if (s[i].th < 0.05 && s[i].br < 0.05 && s[i].v > 80) m += Math.max(0, s[i].d - s[i - 1].d);
  return m;
}
