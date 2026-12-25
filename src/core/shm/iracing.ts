/** iRacing: Speicherbereich "Local\IRSDKMemMapFileName". Kopf, Variablenliste, Sitzungstext (YAML) und bis zu 4 Datenpuffer. */
import type { Car, Frame, Player, Session } from '../types';
import { basePlayer, classPlaces, cstr, NONE, noWheel } from './common';

export const IR_HEADER = 112, IR_VAR = 144, IR_MAX = 1164 * 1024;

/** So viele Bytes ab Anfang braucht man, um alles zu lesen; 0 = Spiel nicht verbunden. */
export function irNeeded(h: Buffer): number {
  if (h.length < IR_HEADER || !(h.readInt32LE(4) & 1)) return 0;
  const bufs = Math.min(4, h.readInt32LE(32)), len = h.readInt32LE(36);
  let end = Math.max(h.readInt32LE(20) + h.readInt32LE(16), h.readInt32LE(28) + h.readInt32LE(24) * IR_VAR);
  for (let i = 0; i < bufs; i++) end = Math.max(end, h.readInt32LE(48 + i * 16 + 4) + len);
  return end > IR_HEADER && end <= IR_MAX ? end : 0;
}

/** Zugriff auf die Variablen des neuesten Datenpuffers. */
export function irVars(b: Buffer): (name: string, index?: number) => number {
  let base = 0, tick = -1;
  for (let i = 0; i < Math.min(4, b.readInt32LE(32)); i++) {
    const t = b.readInt32LE(48 + i * 16);
    if (t > tick) { tick = t; base = b.readInt32LE(48 + i * 16 + 4); }
  }
  const vars = new Map<string, { type: number; offset: number; count: number }>();
  const list = b.readInt32LE(28);
  for (let i = 0; i < b.readInt32LE(24); i++) {
    const o = list + i * IR_VAR;
    vars.set(cstr(b, o + 16, 32).toString('latin1'), { type: b.readInt32LE(o), offset: b.readInt32LE(o + 4), count: b.readInt32LE(o + 8) });
  }
  // Typen: 0 Zeichen, 1 Ja/Nein, 2 Ganzzahl, 3 Bitfeld, 4 float, 5 double
  return (name, index = 0) => {
    const v = vars.get(name);
    if (!v || index >= v.count) return NONE;
    const o = base + v.offset;
    switch (v.type) {
      case 2: case 3: return b.readInt32LE(o + index * 4);
      case 4: return b.readFloatLE(o + index * 4);
      case 5: return b.readDoubleLE(o + index * 8);
      default: return b.readUInt8(o + index);
    }
  };
}

interface IrInfo {
  track: string; trackLength: number; sessions: { type: string; laps: string }[];
  me: number; fuelMax: number; maxRpm: number; estLap: number;
  drivers: Map<number, { number: string; car: string; cls: string; skip: boolean }>;
}

/** Liest nur die benötigten Schlüssel aus dem Sitzungstext; ein vollständiger YAML-Leser ist dafür nicht nötig. */
export function irInfo(text: string): IrInfo {
  const info: IrInfo = { track: '', trackLength: 0, sessions: [], me: 0, fuelMax: 0, maxRpm: 0, estLap: 0, drivers: new Map() };
  let section = '', driver: { number: string; car: string; cls: string; skip: boolean } | null = null, maxPct = 1;
  for (const line of text.split('\n')) {
    const m = /^(\s*)(- )?([A-Za-z0-9_]+):\s*(.*?)\s*$/.exec(line);
    if (!m) continue;
    const [, indent, , key, raw] = m, value = raw.replace(/^"(.*)"$/, '$1');
    if (!indent && !raw) { section = key; continue; }
    if (section === 'WeekendInfo') {
      if (key === 'TrackDisplayName') info.track = value;
      else if (key === 'TrackLength') info.trackLength = (parseFloat(value) || 0) * 1000;
    } else if (section === 'SessionInfo') {
      if (key === 'SessionNum') info.sessions[Number(value)] = { type: '', laps: '' };
      const current = info.sessions[info.sessions.length - 1];
      if (current && key === 'SessionType') current.type = value;
      if (current && key === 'SessionLaps') current.laps = value;
    } else if (section === 'DriverInfo') {
      if (key === 'CarIdx') { driver = { number: '', car: '', cls: '', skip: false }; info.drivers.set(Number(value), driver); }
      // Namen und Kundennummern werden bewusst nicht gelesen: iRacing erlaubt Drittprogrammen die Anzeige
      // nur mit Zustimmung jedes Mitglieds. Es erscheint die Startnummer.
      else if (driver && key === 'CarNumber') driver.number = value;
      else if (driver && key === 'CarScreenName') driver.car = value;
      else if (driver && key === 'CarClassShortName') driver.cls = value;
      else if (driver && (key === 'CarIsPaceCar' || key === 'IsSpectator')) driver.skip ||= value === '1';
      else if (key === 'DriverCarIdx') info.me = Number(value);
      else if (key === 'DriverCarFuelMaxLtr') info.fuelMax = parseFloat(value) || 0;
      else if (key === 'DriverCarMaxFuelPct') maxPct = parseFloat(value) || 1;
      else if (key === 'DriverCarRedLine') info.maxRpm = parseFloat(value) || 0;
      else if (key === 'DriverCarEstLapTime') info.estLap = parseFloat(value) || 0;
    }
  }
  info.fuelMax *= maxPct;
  return info;
}

const decoder = new TextDecoder('utf-8', { fatal: true });
let cache: { update: number; length: number; info: IrInfo } | null = null;
function sessionInfo(b: Buffer): IrInfo {
  const update = b.readInt32LE(12), length = b.readInt32LE(16);
  if (!cache || cache.update !== update || cache.length !== length) {
    const raw = cstr(b, b.readInt32LE(20), length);
    let text: string;
    try { text = decoder.decode(raw); } catch { text = raw.toString('latin1'); }
    cache = { update, length, info: irInfo(text) };
  }
  return cache.info;
}

export function irFlag(bits: number): Player['flag'] {
  return bits & 0x10 ? 'red' : bits & 0xc000 ? 'fcy' : bits & 0x108 ? 'yellow' : bits & 0x20 ? 'blue' : null;
}

const time = (v: number) => (v > 0 ? v : null);

export function parseIracing(b: Buffer): Frame | null {
  if (!irNeeded(b)) return null;
  const v = irVars(b), info = sessionInfo(b);
  const num = (n: string, fallback = 0) => { const x = v(n); return Number.isFinite(x) ? x : fallback; };
  const empty: Frame = { source: 'live', game: 'iracing', session: null, player: null, cars: [] };
  if (!info.track) return empty;
  const sn = info.sessions[num('SessionNum')], kind = (sn?.type ?? '').toLowerCase();
  const type: Session['type'] = kind.includes('race') ? 'race' : kind.includes('qualif') ? 'qualifying' : kind.includes('warm') ? 'warmup' : kind.includes('test') ? 'test' : 'practice';
  const left = num('SessionTimeRemain', -1), laps = Number(sn?.laps);
  const length = info.trackLength;
  const session: Session = {
    track: info.track + ' · iRacing', type, phase: num('SessionState'), currentET: num('SessionTime'),
    remaining: left > 0 && left < 604000 ? left : null, maxLaps: laps > 0 ? laps : null, trackLength: length,
    ambientC: num('AirTemp', NONE), trackC: num('TrackTempCrew', NONE), rain: num('Precipitation', NONE), wetness: NONE,
  };

  const cars: Car[] = [];
  for (const [i, d] of info.drivers) {
    const pct = v('CarIdxLapDistPct', i);
    if (d.skip || !(pct >= 0)) continue;
    cars.push({
      id: i, driver: '#' + (d.number || i), vehicle: d.car, className: d.cls || d.car, place: v('CarIdxPosition', i) > 0 ? v('CarIdxPosition', i) : 99, classPlace: 0,
      lapDist: pct * length, laps: Math.max(0, v('CarIdxLap', i) - 1 || 0), lastLap: time(v('CarIdxLastLapTime', i)), bestLap: time(v('CarIdxBestLapTime', i)),
      inPits: v('CarIdxOnPitRoad', i) === 1, timeIntoLap: v('CarIdxEstTime', i) || 0, estLap: info.estLap, x: NONE, z: NONE, isPlayer: i === info.me,
    });
  }
  classPlaces(cars);

  const me = cars.find((c) => c.isPlayer), driver = info.drivers.get(info.me);
  let player: Player | null = null;
  if (me && driver && num('IsOnTrack') === 1) {
    const elapsed = num('SessionTime'), intoLap = num('LapCurrentLapTime');
    const side = num('CarLeftRight');
    const aid = (n: string): [number, number] => (Number.isFinite(v(n)) ? [Math.round(v(n)), -1] : [0, 0]);
    const lock = num('SteeringWheelAngleMax');
    player = {
      ...basePlayer(),
      vehicle: driver.car, model: driver.car, className: me.className,
      speedKmh: num('Speed') * 3.6, rpm: num('RPM'), maxRpm: info.maxRpm, gear: num('Gear'),
      // iRacing meldet bei der Kupplung 1 = eingekuppelt, also nicht getreten
      throttle: num('Throttle'), brake: num('Brake'), clutch: 1 - num('Clutch', 1),
      steering: lock > 0 ? Math.max(-1, Math.min(1, -num('SteeringWheelAngle') / lock)) : 0, gLat: num('LatAccel') / 9.81, gLong: num('LongAccel') / 9.81,
      fuel: num('FuelLevel'), fuelCapacity: info.fuelMax, soc: v('EnergyERSBatteryPct') > 0 ? v('EnergyERSBatteryPct') : null,
      brakeBiasRear: Number.isFinite(v('dcBrakeBias')) ? 1 - v('dcBrakeBias') / 100 : NONE,
      lap: num('Lap'), lapStartET: elapsed - Math.max(0, intoLap), elapsed, lapDist: num('LapDist'),
      inPits: num('OnPitRoad') === 1, place: me.place, classPlace: me.classPlace, lastLap: time(num('LapLastLapTime')), bestLap: time(num('LapBestLapTime')),
      aids: { tc: aid('dcTractionControl'), tcSlip: aid('dcTractionControl2'), tcCut: [0, 0], abs: aid('dcABS'), motorMap: [0, 0] },
      limiter: (num('EngineWarnings') & 0x10) !== 0, flag: irFlag(num('SessionFlags')),
      // Reifenwerte aktualisiert iRacing nur beim Boxenstopp; live werden sie deshalb nicht angezeigt
      wheels: [noWheel(), noWheel(), noWheel(), noWheel()],
    };
    // 2 links, 3 rechts, 4 beide, 5 zwei links, 6 zwei rechts
    player.sides = { left: side === 2 || side === 4 || side === 5, right: side === 3 || side === 4 || side === 6 };
  }
  return { source: 'live', game: 'iracing', session, player, cars };
}

/** Rohwerte für das Testfahrt-Protokoll. */
export function irDiag(b: Buffer): Record<string, number> | null {
  if (!irNeeded(b)) return null;
  const v = irVars(b), out: Record<string, number> = {};
  for (const k of ['SessionFlags', 'SessionState', 'EngineWarnings', 'OnPitRoad', 'CarLeftRight', 'Lap', 'LapDist', 'LapCurrentLapTime', 'LapLastLapTime', 'FuelLevel', 'Speed', 'Gear', 'Clutch', 'SteeringWheelAngle', 'dcBrakeBias', 'dcTractionControl', 'dcTractionControl2', 'dcABS', 'EnergyERSBatteryPct']) out[k] = v(k);
  return out;
}
