/** Testfahrt-Protokoll: eine Zeile je Sekunde und bei jeder Änderung an Flaggen oder Fahrhilfen. */
import { appendFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Snapshot } from '../core/core';

const MAX_BYTES = 20e6, KEEP = 10;
const WATCH = ['mGamePhase', 'mFlag', 'mUnderYellow', 'mSectorFlag', 'mSpeedLimiter', 'mSpeedLimiterActive', 'mTC', 'mTCSlip', 'mTCCut', 'mABS', 'mMotorMap', 'mRearBrakeBias', 'mInPits', 'SessionFlags', 'EngineWarnings', 'dcBrakeBias', 'dcTractionControl', 'dcABS', 'g_flag', 'g_globalFlag', 'e_tc', 'e_abs', 'e_pitLimiter'];

export class DiagRecorder {
  private file = ''; private bytes = 0; private last = 0; private watched = '';
  private dir: string; private version: string;
  constructor(dir: string, version: string) { this.dir = dir; this.version = version; }

  stop() { this.file = ''; this.bytes = 0; this.watched = ''; }

  add(raw: Record<string, number | number[]> | null, snap: Snapshot, now = Date.now()) {
    const p = snap.frame.player, s = snap.frame.session;
    if (snap.frame.source !== 'live' || !p || !s || this.bytes > MAX_BYTES) return;
    if (!raw) return;
    const watched = JSON.stringify(WATCH.map((k) => raw[k]));
    if (now - this.last < 1000 && watched === this.watched) return;
    this.last = now; this.watched = watched;
    if (!this.file) {
      mkdirSync(this.dir, { recursive: true });
      for (const f of readdirSync(this.dir).filter((f) => f.endsWith('.jsonl')).sort().slice(0, -(KEEP - 1))) unlinkSync(join(this.dir, f));
      this.file = join(this.dir, `fahrt-${new Date(now).toISOString().slice(0, 19).replace(/:/g, '-')}.jsonl`);
      this.write({ telemu: this.version, game: snap.frame.game, gameVersion: snap.link?.gameVersion, track: s.track, type: s.type, vehicle: p.vehicle, className: p.className });
    }
    // neben den Rohwerten das, was Telemu daraus anzeigt, damit man beides vergleichen kann
    this.write({ at: new Date(now).toISOString(), raw, shown: { speed: Math.round(p.speedKmh), gear: p.gear, lap: p.lap, fuel: p.fuel, ve: p.virtualEnergy, soc: p.soc, sector: p.sector, flag: p.flag, limiter: p.limiter, delta: snap.delta, pitByLap: snap.plan?.pitByLap ?? null, perLap: snap.plan?.fuel.avg5 ?? null } });
  }

  private write(row: object) {
    const line = JSON.stringify(row) + '\n';
    appendFileSync(this.file, line);
    this.bytes += line.length;
  }
}
