import layout from './layout.json';
import type { Car, Frame, Player, Session } from '../types';

type Desc = { k: string; name?: string; len?: number; size?: number; of?: Desc };
type Layout = Record<string, { size: number; fields: Record<string, [number, Desc]> }>;
const L = layout as unknown as Layout;
export const BUFFER_SIZE = L.LMUObjectOut.size;

const utf8 = new TextDecoder('utf-8', { fatal: true });
/** LMU liefert Namen als UTF-8; ältere Inhalte sind teils Latin-1. */
export function decode(b: Buffer): string {
  try { return utf8.decode(b); } catch { return b.toString('latin1'); }
}

/** Liest einzelne Felder ohne den ganzen Puffer zu dekodieren. */
class View {
  private buf: Buffer; private struct: string; private base: number;
  constructor(buf: Buffer, struct: string, base = 0) { this.buf = buf; this.struct = struct; this.base = base; }
  private field(name: string): [number, Desc] {
    const f = L[this.struct].fields[name];
    if (!f) throw new Error(`Unbekanntes Feld ${this.struct}.${name}`);
    return [this.base + f[0], f[1]];
  }
  private scalar(kind: string, o: number): number {
    const b = this.buf;
    switch (kind) {
      case 'f64': return b.readDoubleLE(o);
      case 'f32': return b.readFloatLE(o);
      case 'i32': return b.readInt32LE(o);
      case 'u32': return b.readUInt32LE(o);
      case 'i16': return b.readInt16LE(o);
      case 'u16': return b.readUInt16LE(o);
      case 'i8': return b.readInt8(o);
      case 'u64': return Number(b.readBigUInt64LE(o));
      default: return b.readUInt8(o);
    }
  }
  num(name: string): number { const [o, d] = this.field(name); const v = this.scalar(d.k, o); return Number.isFinite(v) ? v : 0; }
  bool(name: string): boolean { return this.num(name) !== 0; }
  str(name: string): string {
    const [o, d] = this.field(name);
    const s = this.buf.subarray(o, o + d.len!);
    const end = s.indexOf(0);
    return decode(s.subarray(0, end < 0 ? s.length : end)).trim();
  }
  sub(name: string, index = 0): View {
    const [o, d] = this.field(name);
    if (d.k === 'arr') return new View(this.buf, d.of!.name!, o + index * d.size!);
    return new View(this.buf, d.name!, o);
  }
  list(name: string): number[] {
    const [o, d] = this.field(name);
    return Array.from({ length: d.len! }, (_, i) => this.scalar(d.of!.k, o + i * d.size!));
  }
}

/** Spielversion und Fahrzeugzahl für die Diagnose. */
export function gameInfo(buf: Buffer) {
  const root = new View(buf, 'LMUObjectOut');
  return { gameVersion: root.sub('generic').num('gameVersion'), vehicles: root.sub('scoring').sub('scoringInfo').num('mNumVehicles') };
}

const time = (v: number) => (v > 0 ? v : null);

/** Flagge für den eigenen Fahrer. Sektor-Gelb (mSectorFlag) ist noch nicht im Spiel bestätigt und bleibt außen vor. */
export function flagFor(gamePhase: number, underYellow: boolean, vehicleFlag: number): Player['flag'] {
  return gamePhase === 7 ? 'red' : gamePhase === 6 ? 'fcy' : underYellow ? 'yellow' : vehicleFlag === 6 ? 'blue' : null;
}

/** Unveränderte Rohwerte des eigenen Autos für das Testfahrt-Protokoll (ohne Namen). */
export function rawDiag(buf: Buffer): Record<string, number | number[]> | null {
  if (buf.length < BUFFER_SIZE) return null;
  const root = new View(buf, 'LMUObjectOut');
  const scoring = root.sub('scoring'), info = scoring.sub('scoringInfo'), tele = root.sub('telemetry');
  const ti = tele.num('playerVehicleIdx');
  if (!tele.bool('playerHasVehicle') || ti >= 104) return null;
  const t = tele.sub('telemInfo', ti);
  const out: Record<string, number | number[]> = {};
  for (const k of ['mGamePhase', 'mYellowFlagState', 'mSessionTimeRemaining']) out[k] = info.num(k);
  out.mSectorFlag = info.list('mSectorFlag');
  const count = Math.min(info.num('mNumVehicles'), 104);
  for (let i = 0; i < count; i++) {
    const v = scoring.sub('vehScoringInfo', i);
    if (!v.bool('mIsPlayer')) continue;
    for (const k of ['mFlag', 'mUnderYellow', 'mCountLapFlag', 'mSector', 'mInPits', 'mPitState', 'mCurSector1', 'mCurSector2', 'mLastSector1', 'mLastSector2', 'mLastLapTime']) out[k] = v.num(k);
  }
  for (const k of ['mLapNumber', 'mCurrentSector', 'mSpeedLimiter', 'mSpeedLimiterActive', 'mSpeedLimiterAvailable', 'mStateOfCharge', 'mBatteryChargeFraction', 'mVirtualEnergy', 'mFuel', 'mRearBrakeBias',
    'mTC', 'mTCMax', 'mTCSlip', 'mTCSlipMax', 'mTCCut', 'mTCCutMax', 'mABS', 'mABSMax', 'mMotorMap', 'mMotorMapMax', 'mTCActive', 'mABSActive', 'mLiftAndCoastProgress', 'mTrackLimitsSteps',
    'mMigration', 'mMigrationMax', 'mRegen', 'mFrontAntiSway', 'mFrontAntiSwayMax', 'mRearAntiSway', 'mRearAntiSwayMax', 'mEngineWaterTemp', 'mEngineOilTemp']) out[k] = t.num(k);
  const wheels = [0, 1, 2, 3].map((i) => t.sub('mWheels', i));
  for (const k of ['mPressure', 'mWear', 'mBrakeTemp', 'mTireCarcassTemperature']) out[k] = wheels.map((w) => Math.round(w.num(k) * 1000) / 1000);
  return out;
}

export function parseFrame(buf: Buffer): Frame | null {
  if (buf.length < BUFFER_SIZE) return null;
  const root = new View(buf, 'LMUObjectOut');
  const scoring = root.sub('scoring');
  const info = scoring.sub('scoringInfo');
  const count = Math.min(info.num('mNumVehicles'), 104);
  const track = info.str('mTrackName');
  if (!track || count <= 0) return { source: 'live', session: null, player: null, cars: [] };

  const s = info.num('mSession');
  const type: Session['type'] = s === 0 ? 'test' : s <= 4 ? 'practice' : s <= 8 ? 'qualifying' : s === 9 ? 'warmup' : 'race';
  const currentET = info.num('mCurrentET'), endET = info.num('mEndET'), maxLaps = info.num('mMaxLaps');
  const session: Session = {
    track, type, phase: info.num('mGamePhase'), currentET,
    remaining: endET > 0 ? Math.max(0, endET - currentET) : null,
    maxLaps: maxLaps > 0 && maxLaps < 100000 ? maxLaps : null,
    trackLength: info.num('mLapDist'), ambientC: info.num('mAmbientTemp'), trackC: info.num('mTrackTemp'),
    rain: info.num('mRaining'), wetness: info.num('mAvgPathWetness'),
  };

  const views: View[] = [];
  const cars: Car[] = [];
  for (let i = 0; i < count; i++) {
    const v = scoring.sub('vehScoringInfo', i);
    views.push(v);
    const pos = v.sub('mPos');
    cars.push({
      id: v.num('mID'), driver: v.str('mDriverName'), vehicle: v.str('mVehicleName'), className: v.str('mVehicleClass'),
      place: v.num('mPlace'), classPlace: 0, lapDist: v.num('mLapDist'), laps: v.num('mTotalLaps'),
      lastLap: time(v.num('mLastLapTime')), bestLap: time(v.num('mBestLapTime')), inPits: v.bool('mInPits'), inGarage: v.bool('mInGarageStall'),
      timeIntoLap: v.num('mTimeIntoLap'), estLap: v.num('mEstimatedLapTime'),
      x: pos.num('x'), z: pos.num('z'), isPlayer: v.bool('mIsPlayer'),
    });
  }
  const perClass = new Map<string, number>();
  for (const c of [...cars].sort((a, b) => a.place - b.place)) {
    const n = (perClass.get(c.className) ?? 0) + 1;
    perClass.set(c.className, n);
    c.classPlace = n;
  }

  let player: Player | null = null;
  const tele = root.sub('telemetry');
  const pi = cars.findIndex((c) => c.isPlayer);
  const ti = tele.num('playerVehicleIdx');
  if (pi >= 0 && tele.bool('playerHasVehicle') && ti < 104) {
    const t = tele.sub('telemInfo', ti), sc = views[pi], car = cars[pi];
    const vel = t.sub('mLocalVel'), acc = t.sub('mLocalAccel');
    const maxSector = sc.num('mSector'); // 0 = Sektor 3, 1 = Sektor 1, 2 = Sektor 2
    const ve = t.num('mVirtualEnergy'), soc = t.num('mStateOfCharge');
    player = {
      vehicle: car.vehicle, model: t.str('mVehicleModel'), className: car.className,
      speedKmh: Math.hypot(vel.num('x'), vel.num('y'), vel.num('z')) * 3.6,
      rpm: t.num('mEngineRPM'), maxRpm: t.num('mEngineMaxRPM'), gear: t.num('mGear'),
      throttle: t.num('mUnfilteredThrottle'), brake: t.num('mUnfilteredBrake'), clutch: t.num('mUnfilteredClutch'),
      steering: t.num('mUnfilteredSteering'), gLat: acc.num('x') / 9.81, gLong: acc.num('z') / 9.81,
      fuel: t.num('mFuel'), fuelCapacity: t.num('mFuelCapacity'),
      virtualEnergy: ve > 0 && ve <= 1.001 ? ve : null, soc: soc > 0 ? (soc > 1.001 ? soc / 100 : soc) : null,
      brakeBiasRear: t.num('mRearBrakeBias'), regen: t.num('mRegen'), waterC: t.num('mEngineWaterTemp'), oilC: t.num('mEngineOilTemp'),
      lap: t.num('mLapNumber'), lapStartET: t.num('mLapStartET'), elapsed: t.num('mElapsedTime'),
      lapDist: car.lapDist, sector: maxSector === 0 ? 3 : maxSector === 2 ? 2 : 1,
      inGarage: car.inGarage, inPits: car.inPits, lapInvalid: t.bool('mLapInvalidated'),
      place: car.place, classPlace: car.classPlace, lastLap: car.lastLap, bestLap: car.bestLap,
      lastS1: time(sc.num('mLastSector1')), lastS2: time(sc.num('mLastSector2')),
      curS1: time(sc.num('mCurSector1')), curS2: time(sc.num('mCurSector2')),
      aids: {
        tc: [t.num('mTC'), t.num('mTCMax')], tcSlip: [t.num('mTCSlip'), t.num('mTCSlipMax')], tcCut: [t.num('mTCCut'), t.num('mTCCutMax')],
        abs: [t.num('mABS'), t.num('mABSMax')], motorMap: [t.num('mMotorMap'), t.num('mMotorMapMax')],
        migration: [t.num('mMigration'), t.num('mMigrationMax')], swayF: [t.num('mFrontAntiSway'), t.num('mFrontAntiSwayMax')], swayR: [t.num('mRearAntiSway'), t.num('mRearAntiSwayMax')],
      },
      limiter: t.bool('mSpeedLimiter'), limiterActive: t.bool('mSpeedLimiterActive'), pitRequested: sc.num('mPitState') === 1, tcActive: t.bool('mTCActive'), absActive: t.bool('mABSActive'), flag: flagFor(info.num('mGamePhase'), sc.bool('mUnderYellow'), sc.num('mFlag')),
      pitstops: sc.num('mNumPitstops'), penalties: sc.num('mNumPenalties'),
      damage: t.list('mDentSeverity').reduce((a, b) => a + b, 0),
      x: car.x, z: car.z,
      // Ausrichtung aus der Orientierungsmatrix (für das Radar)
      heading: Math.atan2(t.sub('mOri', 2).num('x'), t.sub('mOri', 2).num('z')),
      wheels: [0, 1, 2, 3].map((i) => {
        const w = t.sub('mWheels', i);
        const temps = w.list('mTemperature').map((k) => k - 273.15); // links, Mitte, rechts
        return {
          tempC: (temps[0] + temps[1] + temps[2]) / 3, tempsC: temps,
          coreC: w.num('mTireCarcassTemperature') > 200 ? w.num('mTireCarcassTemperature') - 273.15 : null, optimalC: w.num('mOptimalTemp'),
          pressureKPa: w.num('mPressure'), treadLeft: w.num('mWear'), brakeC: w.num('mBrakeTemp'), flat: w.bool('mFlat'),
          loadN: w.num('mTireLoad'), camberDeg: (w.num('mCamber') * 180) / Math.PI, toeDeg: (w.num('mToe') * 180) / Math.PI,
          rideMm: w.num('mRideHeight') * 1000, suspMm: w.num('mSuspensionDeflection') * 1000, detached: w.bool('mDetached'),
        };
      }),
      impactAgo: t.num('mLastImpactET') > 0 ? Math.max(0, t.num('mElapsedTime') - t.num('mLastImpactET')) : undefined,
      extra: {
        dents: t.list('mDentSeverity'), partsLost: t.bool('mDetached'), overheating: t.bool('mOverheating'), torqueNm: t.num('mEngineTorque'),
        emotor: {
          state: t.num('mElectricBoostMotorState'), torqueNm: t.num('mElectricBoostMotorTorque'), rpm: t.num('mElectricBoostMotorRPM'),
          tempC: t.num('mElectricBoostMotorTemperature'), waterC: t.num('mElectricBoostWaterTemperature'),
        },
        rideF: t.num('mFrontRideHeight') * 1000, rideR: t.num('mRearRideHeight') * 1000, wingMm: t.num('mFrontWingHeight') * 1000,
        downF: t.num('mFrontDownforce'), downR: t.num('mRearDownforce'), drag: t.num('mDrag'),
        compoundF: t.str('mFrontTireCompoundName'), compoundR: t.str('mRearTireCompoundName'),
        gapAhead: t.num('mTimeGapCarAhead'), gapBehind: t.num('mTimeGapCarBehind'), deltaBest: t.num('mDeltaBest'),
        trackLimits: [t.num('mTrackLimitsSteps'), info.num('mTrackLimitsStepsPerPenalty')],
        headlights: t.bool('mHeadlights'), wiper: t.num('mWiperState'),
        windKmh: Math.hypot(info.sub('mWind').num('x'), info.sub('mWind').num('y'), info.sub('mWind').num('z')) * 3.6,
      },
    };
  }
  return { source: 'live', session, player, cars };
}
