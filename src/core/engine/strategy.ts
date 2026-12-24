/** Verbrauch, Restbedarf (berechnet) und Rennsimulation (geschätzt aus Eingaben). */
import type { Frame, LapRecord } from '../types';

export interface Consumption { last: number | null; avg3: number | null; avg5: number | null }
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export function consumption(values: (number | null)[]): Consumption {
  const v = values.filter((x): x is number => x !== null);
  return { last: v.length ? v[v.length - 1] : null, avg3: avg(v.slice(-3)), avg5: avg(v.slice(-5)) };
}

export interface FuelPlan {
  fuel: Consumption; ve: Consumption; avgLap: number | null;
  lapsOnFuel: number | null; lapsOnVe: number | null; lapsToGo: number | null;
  fuelToFinish: number | null; fuelToAdd: number | null; veToFinish: number | null;
  stopsNeeded: number | null; pitByLap: number | null;
}

export function fuelPlan(f: Frame, laps: LapRecord[], reserveLaps: number): FuelPlan {
  const clean = laps.filter((l) => !l.pit);
  const fuel = consumption(clean.map((l) => l.fuelUsed));
  const ve = consumption(clean.map((l) => l.veUsed));
  const avgLap = avg(clean.map((l) => l.time).filter((t): t is number => t !== null).slice(-5));
  const p = f.player, s = f.session;
  const perFuel = fuel.avg5, perVe = ve.avg5;
  const lapsOnFuel = p && perFuel ? p.fuel / perFuel : null;
  const lapsOnVe = p && perVe && p.virtualEnergy !== null ? p.virtualEnergy / perVe : null;

  let lapsToGo: number | null = null;
  if (p && s && s.type === 'race') {
    const frac = s.trackLength > 0 ? Math.min(1, Math.max(0, p.lapDist / s.trackLength)) : 0;
    if (s.maxLaps) lapsToGo = Math.max(0, s.maxLaps - (p.lap - 1) - frac);
    // Zeitrennen: die bei Zeitablauf begonnene Runde wird zu Ende gefahren
    else if (s.remaining !== null && avgLap) lapsToGo = Math.ceil(frac + s.remaining / avgLap) - frac;
  }
  const fuelToFinish = lapsToGo !== null && perFuel ? (lapsToGo + reserveLaps) * perFuel : null;
  const veToFinish = lapsToGo !== null && perVe ? (lapsToGo + reserveLaps) * perVe : null;
  const fuelToAdd = p && fuelToFinish !== null ? Math.max(0, fuelToFinish - p.fuel) : null;

  let stopsNeeded: number | null = null;
  if (p && fuelToFinish !== null) {
    const byFuel = p.fuelCapacity > 0 ? Math.ceil(Math.max(0, fuelToFinish - p.fuel) / p.fuelCapacity) : 0;
    const byVe = veToFinish !== null && p.virtualEnergy !== null ? Math.ceil(Math.max(0, veToFinish - p.virtualEnergy)) : 0;
    stopsNeeded = Math.max(byFuel, byVe);
  }
  const range = [lapsOnFuel, lapsOnVe].filter((x): x is number => x !== null);
  const pitByLap = p && s && range.length && stopsNeeded ? Math.max(p.lap, Math.floor(p.lap - 1 + p.lapDist / (s.trackLength || 1) + Math.min(...range) - reserveLaps)) : null;
  return { fuel, ve, avgLap, lapsOnFuel, lapsOnVe, lapsToGo, fuelToFinish, fuelToAdd, veToFinish, stopsNeeded, pitByLap };
}

export interface SimInput {
  durationMin: number; lapTime: number; fuelPerLap: number; tank: number; vePerLapPct: number;
  pitLaneSec: number; refuelPerSec: number; tyreSec: number; degPerLap: number; reserveLaps: number;
}
export interface SimResult { stops: number; tyreChanges: number; laps: number; lastLapAt: number; stintLaps: number; stopSec: number }

/** Vergleicht Strategien mit gleich langen Stints. Mehr Runden gewinnt, dann frühere Zielankunft. */
export function simulate(i: SimInput): SimResult[] {
  if (!(i.lapTime > 0 && i.durationMin > 0 && i.fuelPerLap > 0 && i.tank > 0)) return [];
  const duration = i.durationMin * 60;
  let maxStint = Math.floor(i.tank / i.fuelPerLap);
  if (i.vePerLapPct > 0) maxStint = Math.min(maxStint, Math.floor(100 / i.vePerLapPct));
  if (maxStint < 1) return [];
  const approx = Math.ceil(duration / i.lapTime);
  const minStops = Math.max(0, Math.ceil((approx + i.reserveLaps) / maxStint) - 1);
  const results: SimResult[] = [];
  for (let stops = minStops; stops <= minStops + 2; stops++) {
    for (let changes = 0; changes <= Math.min(stops, 12); changes++) {
      let laps = Math.ceil(duration / i.lapTime);
      let run = { laps: 0, time: 0, stopSec: 0, feasible: false, stint: 0 };
      // Rundenzahl und Stintlänge hängen voneinander ab: nach unten annähern
      for (; laps > 0; laps--) {
        const stint = Math.ceil(laps / (stops + 1));
        if (stint > maxStint) continue;
        let time = 0, done = 0, age = 0, used = 0, stopSec = 0;
        for (let s = 0; s <= stops && done < laps; s++) {
          const n = Math.min(stint, laps - done);
          for (let k = 0; k < n; k++) time += i.lapTime + i.degPerLap * age++;
          done += n;
          if (s < stops && done < laps) {
            const next = Math.min(stint, laps - done);
            const change = Math.floor(((s + 1) * changes) / stops) > used;
            const fill = i.refuelPerSec > 0 ? (next * i.fuelPerLap) / i.refuelPerSec : 0;
            const sec = i.pitLaneSec + fill + (change ? i.tyreSec : 0);
            time += sec; stopSec += sec;
            if (change) { used++; age = 0; }
          }
        }
        const lastStart = time - (i.lapTime + i.degPerLap * Math.max(0, age - 1));
        if (lastStart < duration) { run = { laps, time, stopSec, feasible: true, stint }; break; }
      }
      if (run.feasible) results.push({ stops, tyreChanges: changes, laps: run.laps, lastLapAt: run.time, stintLaps: run.stint, stopSec: run.stopSec });
    }
  }
  return results.sort((a, b) => b.laps - a.laps || a.lastLapAt - b.lastLapAt).slice(0, 8);
}
