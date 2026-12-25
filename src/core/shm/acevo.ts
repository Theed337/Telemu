/** Assetto Corsa EVO: drei Speicherbereiche "Local\acevo_pmf_physics / _graphics / _static" (Stand der Schnittstelle 04/2026).
 *  Die Versätze sind aus der Strukturbeschreibung von Kunos mit natürlicher Ausrichtung berechnet. */
import type { Car, Frame, Player, Session } from '../types';
import { basePlayer, cstr, NONE } from './common';

export const EVO_SIZE = { physics: 800, graphics: 4904, static: 208 };
export const PH = { packetId: 0, gas: 4, brake: 8, gear: 16, rpms: 20, steerAngle: 24, speedKmh: 28, accG: 44, pressure: 88, coreTemp: 152, heading: 208, kersCharge: 256, airTemp: 288, roadTemp: 292, brakeTemp: 348, clutch: 364, tempI: 368, tempM: 384, tempO: 400, brakeBias: 564, maxRpm: 588 };
export const GR = { status: 4, currentLapMs: 188, fuel: 196, npos: 1244, electronics: 1872, electronicsMax: 2128, lapCount: 2384, pos: 2388, lastMs: 2396, bestMs: 2400, flag: 2404, globalFlag: 2408, carModel: 3086, inBox: 3119, inPitLane: 3120, validLap: 3121, maxFuel: 3928 };
const EL = { tc: 0, tcCut: 1, abs: 2, engineMap: 12, pitLimiter: 38 };
export const ST = { session: 32, track: 136, layout: 169, length: 204 };

const AC_LIVE = 2;

export function evoFlag(flag: number, global: number): Player['flag'] {
  const has = (n: number) => flag === n || global === n;
  return has(3) ? 'red' : has(5) ? 'yellow' : has(4) ? 'blue' : null;
}

const text = (b: Buffer, o: number, len: number) => cstr(b, o, len).toString('utf8').trim();

/** now = fortlaufende Uhr in Sekunden; EVO nennt keine Sitzungszeit. */
export function parseEvo(physics: Buffer, graphics: Buffer, statics: Buffer, now: number): Frame | null {
  if (physics.length < EVO_SIZE.physics || graphics.length < EVO_SIZE.graphics || statics.length < EVO_SIZE.static) return null;
  if (graphics.readInt32LE(GR.status) !== AC_LIVE) return null;
  const track = text(statics, ST.track, 33), layout = text(statics, ST.layout, 33);
  const length = statics.readFloatLE(ST.length);
  if (!track) return { source: 'live', game: 'acevo', session: null, player: null, cars: [] };
  const f = (o: number) => physics.readFloatLE(o);
  const wheel = (o: number) => [0, 1, 2, 3].map((i) => f(o + i * 4));
  const kind = statics.readInt32LE(ST.session);
  const session: Session = {
    track: `${track}${layout && layout !== track ? ' ' + layout : ''} · AC EVO`, type: kind === 1 ? 'race' : kind === 0 ? 'qualifying' : 'practice', phase: 0,
    currentET: now, remaining: null, maxLaps: null, trackLength: length,
    ambientC: f(PH.airTemp), trackC: f(PH.roadTemp), rain: NONE, wetness: NONE,
  };
  const car = text(graphics, GR.carModel, 33) || 'AC EVO';
  const el = (table: number, o: number) => graphics.readInt8(table + o);
  const aid = (o: number): [number, number] => {
    const level = el(GR.electronics, o), max = el(GR.electronicsMax, o);
    return [level, max > 0 ? max : level > 0 ? -1 : 0];
  };
  const ms = (o: number) => { const v = graphics.readInt32LE(o); return v > 0 && v < 36e5 ? v / 1000 : null; };
  const lapDist = Math.max(0, Math.min(1, graphics.readFloatLE(GR.npos))) * length;
  const intoLap = Math.max(0, graphics.readInt32LE(GR.currentLapMs) / 1000);
  const place = graphics.readUInt32LE(GR.pos);
  const inPits = graphics.readUInt8(GR.inPitLane) !== 0 || graphics.readUInt8(GR.inBox) !== 0;
  const bias = f(PH.brakeBias);
  const pressure = wheel(PH.pressure), core = wheel(PH.coreTemp), brake = wheel(PH.brakeTemp);
  const inner = wheel(PH.tempI), mid = wheel(PH.tempM), outer = wheel(PH.tempO);
  const player: Player = {
    ...basePlayer(),
    vehicle: car, model: car, className: car,
    speedKmh: f(PH.speedKmh), rpm: physics.readInt32LE(PH.rpms), maxRpm: physics.readInt32LE(PH.maxRpm), gear: physics.readInt32LE(PH.gear) - 1,
    throttle: f(PH.gas), brake: f(PH.brake), clutch: f(PH.clutch), steering: f(PH.steerAngle), gLat: f(PH.accG), gLong: f(PH.accG + 8),
    fuel: graphics.readFloatLE(GR.fuel), fuelCapacity: graphics.readFloatLE(GR.maxFuel),
    soc: f(PH.kersCharge) > 0 && f(PH.kersCharge) <= 1 ? f(PH.kersCharge) : null,
    brakeBiasRear: bias > 0 && bias < 1 ? 1 - bias : NONE,
    lap: graphics.readInt32LE(GR.lapCount) + 1, lapStartET: now - intoLap, elapsed: now, lapDist,
    inPits, lapInvalid: graphics.readUInt8(GR.validLap) === 0,
    place, classPlace: place, lastLap: ms(GR.lastMs), bestLap: ms(GR.bestMs),
    aids: { tc: aid(EL.tc), tcSlip: [0, 0], tcCut: aid(EL.tcCut), abs: aid(EL.abs), motorMap: aid(EL.engineMap) },
    limiter: graphics.readUInt8(GR.electronics + EL.pitLimiter) !== 0, flag: evoFlag(graphics.readInt32LE(GR.flag), graphics.readInt32LE(GR.globalFlag)),
    heading: f(PH.heading),
    wheels: [0, 1, 2, 3].map((i) => ({
      coreC: core[i] > 0 ? core[i] : null, tempC: (inner[i] + mid[i] + outer[i]) / 3 || core[i], tempsC: i % 2 ? [inner[i], mid[i], outer[i]] : [outer[i], mid[i], inner[i]],
      // Druck kommt wie bei Assetto Corsa in psi; Reifenabrieb ist nicht eindeutig beschrieben und bleibt leer
      optimalC: NONE, pressureKPa: pressure[i] > 0 ? (pressure[i] < 100 ? pressure[i] * 6.894757 : pressure[i]) : NONE, treadLeft: NONE, brakeC: brake[i] > 0 ? brake[i] : NONE, flat: false,
    })),
  };
  const cars: Car[] = [{
    id: 0, driver: '', vehicle: car, className: car, place, classPlace: place, lapDist, laps: player.lap - 1,
    lastLap: player.lastLap, bestLap: player.bestLap, inPits, timeIntoLap: intoLap, estLap: player.bestLap ?? 0, x: NONE, z: NONE, isPlayer: true,
  }];
  return { source: 'live', game: 'acevo', session, player, cars };
}

/** Rohwerte für das Testfahrt-Protokoll. */
export function evoDiag(physics: Buffer, graphics: Buffer): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, o] of Object.entries(PH)) out[k] = ['packetId', 'gear', 'rpms', 'maxRpm'].includes(k) ? physics.readInt32LE(o) : physics.readFloatLE(o);
  for (const k of ['status', 'currentLapMs', 'lapCount', 'pos', 'lastMs', 'flag', 'globalFlag'] as const) out['g_' + k] = graphics.readInt32LE(GR[k]);
  out.g_npos = graphics.readFloatLE(GR.npos); out.g_fuel = graphics.readFloatLE(GR.fuel); out.g_maxFuel = graphics.readFloatLE(GR.maxFuel);
  for (const [k, o] of Object.entries(EL)) out['e_' + k] = graphics.readInt8(GR.electronics + o);
  return out;
}
