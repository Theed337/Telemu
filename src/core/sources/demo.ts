/** Simulierte Beispieldaten. Immer als 'demo' gekennzeichnet, nie in Bestzeiten. */
import type { Car, Frame, TelemetrySource } from '../types';

const LEN = 4200;
const point = (d: number) => {
  const a = (d / LEN) * Math.PI * 2;
  return { x: Math.cos(a) * 700 + Math.cos(a * 3) * 110, z: Math.sin(a) * 420 + Math.sin(a * 2) * 90 };
};
const corners = [380, 950, 1650, 2300, 2900, 3650];
function speedAt(d: number): number {
  let v = 285;
  for (const c of corners) {
    const dist = d - c;
    const w = dist < 0 ? 170 : 260;
    v = Math.min(v, 110 + (c % 7) * 9 + 180 * Math.min(1, Math.abs(dist) / w));
  }
  return v;
}

export class DemoSource implements TelemetrySource {
  readonly kind = 'demo' as const;
  private t = 0; private d = 0; private lap = 1; private lapStart = 0; private fuel = 75; private ve = 1;
  private last: number | null = null; private best: number | null = null; private pace = 1;
  private readonly dt: number;
  constructor(dt = 1 / 30) { this.dt = dt; }
  read(): Frame {
    const dt = this.dt;
    this.t += dt;
    const v = speedAt(this.d) * this.pace;
    const ahead = speedAt((this.d + 45) % LEN) * this.pace;
    const braking = ahead < v - 6;
    this.d += (v / 3.6) * dt;
    this.fuel = Math.max(0, this.fuel - (v / 3.6) * dt / LEN * 3.1);
    this.ve = Math.max(0, this.ve - (v / 3.6) * dt / LEN * 0.038);
    if (this.d >= LEN) {
      this.d -= LEN;
      this.last = this.t - this.lapStart;
      this.best = this.best === null ? this.last : Math.min(this.best, this.last);
      this.lapStart = this.t; this.lap++;
      this.pace = 0.985 + ((this.lap * 37) % 10) / 500;
      if (this.fuel < 8) { this.fuel = 75; this.ve = 1; }
    }
    const gear = Math.min(7, Math.max(2, Math.floor(v / 45) + 1));
    const cars: Car[] = ['Du (Demo)', 'Demo A', 'Demo B', 'Demo C', 'Demo D'].map((name, i) => {
      const raw = i === 0 ? this.d : this.d + (i - 2.5) * 140 + Math.sin(this.t / 9 + i) * 60;
      const dist = (raw % LEN + LEN) % LEN;
      const p = point(dist);
      return {
        id: i, driver: name, vehicle: 'Demo-Fahrzeug', className: 'DEMO', place: [3, 1, 2, 4, 5][i], classPlace: [3, 1, 2, 4, 5][i],
        lapDist: dist, laps: this.lap - 1 + Math.floor(raw / LEN), lastLap: this.last, bestLap: this.best, inPits: false,
        timeIntoLap: (dist / LEN) * 90, estLap: 90, x: p.x, z: p.z, isPlayer: i === 0,
      };
    });
    const temp = 84 + Math.sin(this.t / 20) * 6;
    return {
      source: 'demo', cars,
      session: { track: 'Demo-Kurs (keine echte Strecke)', type: 'race', phase: 5, currentET: this.t, remaining: Math.max(0, 1800 - this.t), maxLaps: null, trackLength: LEN, ambientC: 21, trackC: 29, rain: 0, wetness: 0 },
      player: {
        vehicle: 'Demo-Fahrzeug', model: 'Demo', className: 'DEMO', speedKmh: v, rpm: 4800 + ((v % 45) / 45) * 3600, maxRpm: 8600, gear,
        throttle: braking ? 0 : Math.min(1, 0.55 + Math.max(0, ahead - v) / 20 + 0.4), brake: braking ? Math.min(1, (v - ahead) / 45) : 0, clutch: 0,
        steering: Math.sin((this.d / LEN) * Math.PI * 12) * 0.35, gLat: Math.sin((this.d / LEN) * Math.PI * 12) * 2.1, gLong: braking ? -2.4 : 0.6,
        fuel: this.fuel, fuelCapacity: 90, virtualEnergy: this.ve, soc: 0.62, brakeBiasRear: 0.46,
        lap: this.lap, lapStartET: this.lapStart, elapsed: this.t, lapDist: this.d,
        sector: this.d < LEN / 3 ? 1 : this.d < (2 * LEN) / 3 ? 2 : 3, inPits: false, lapInvalid: false,
        place: 3, classPlace: 3, lastLap: this.last, bestLap: this.best, lastS1: null, lastS2: null, curS1: null, curS2: null, aids: { tc: [4, 11], tcSlip: [6, 11], tcCut: [3, 11], abs: [9, 11], motorMap: [1, 3], migration: [2, 8], swayF: [3, 7], swayR: [2, 6] }, regen: 120, waterC: 92, oilC: 104, pitstops: 0, penalties: 0, damage: 0,
        x: point(this.d).x, z: point(this.d).z,
        heading: Math.atan2(point(this.d + 5).x - point(this.d).x, -(point(this.d + 5).z - point(this.d).z)),
        extra: {
          dents: [1, 0, 0, 0, 0, 0, 0, 2], partsLost: false, overheating: false, torqueNm: braking ? -40 : 520,
          emotor: { state: braking ? 3 : 2, torqueNm: braking ? -120 : 90, rpm: 9000 + v * 20, tempC: 71, waterC: 55 },
          rideF: 52 - v / 40, rideR: 74 - v / 30, wingMm: 60, downF: v * v * 0.05, downR: v * v * 0.08, drag: v * v * 0.04,
          compoundF: 'Medium', compoundR: 'Medium', gapAhead: 1.4, gapBehind: 2.2, deltaBest: Math.sin(this.t / 7) * 0.4,
          trackLimits: [1, 4], headlights: true, wiper: 0, windKmh: 8,
        },
        wheels: [0, 1, 2, 3].map((i) => ({ loadN: 3000 + i * 250, camberDeg: i < 2 ? -3.2 : -1.8, toeDeg: i < 2 ? -0.1 : 0.15, rideMm: i < 2 ? 52 : 74, suspMm: 40 + i * 3, detached: false, coreC: temp + i * 2 - 1, tempC: temp + i * 2, tempsC: [temp + i * 2 - 2, temp + i * 2 + (i < 2 ? 5 : -5), temp + i * 2], optimalC: 85, pressureKPa: 172 + i, treadLeft: Math.max(0.3, 1 - this.t / (4000 - i * 200)), brakeC: braking ? 610 : 420, flat: false })),
      },
    };
  }
  close() {}
}
