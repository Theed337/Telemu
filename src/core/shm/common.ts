import type { Car, Player, Wheel } from '../types';

/** Unbekannte Zahl: wird als „–“ angezeigt und löst keine Warnungen aus. */
export const NONE = Number.NaN;

export const cstr = (b: Buffer, o: number, len: number) => {
  const s = b.subarray(o, o + len), end = s.indexOf(0);
  return s.subarray(0, end < 0 ? s.length : end);
};

export const noWheel = (): Wheel => ({ coreC: null, tempC: NONE, tempsC: [NONE, NONE, NONE], optimalC: NONE, pressureKPa: NONE, treadLeft: NONE, brakeC: NONE, flat: false });

/** Vorgaben für alles, was ein Spiel nicht liefert. */
export const basePlayer = (): Player => ({
  vehicle: '', model: '', className: '', speedKmh: 0, rpm: 0, maxRpm: 0, gear: 0, throttle: 0, brake: 0, clutch: 0, steering: 0, gLat: 0, gLong: 0,
  fuel: 0, fuelCapacity: 0, virtualEnergy: null, soc: null, brakeBiasRear: NONE, lap: 0, lapStartET: 0, elapsed: 0, lapDist: 0, sector: 1, inPits: false, lapInvalid: false,
  place: 0, classPlace: 0, lastLap: null, bestLap: null, lastS1: null, lastS2: null, curS1: null, curS2: null,
  aids: { tc: [0, 0], tcSlip: [0, 0], tcCut: [0, 0], abs: [0, 0], motorMap: [0, 0] }, pitstops: 0, penalties: 0, damage: 0,
  x: NONE, z: NONE, heading: 0, wheels: [noWheel(), noWheel(), noWheel(), noWheel()],
});

export function classPlaces(cars: Car[]) {
  const per = new Map<string, number>();
  for (const c of [...cars].sort((a, b) => a.place - b.place)) {
    const n = (per.get(c.className) ?? 0) + 1;
    per.set(c.className, n);
    c.classPlace = n;
  }
}
