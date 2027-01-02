import { DatabaseSync } from 'node:sqlite';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { LapCond, LapRecord, Sample } from './types';
import type { ProfileLap } from './engine/profile';

export interface SessionRow { id: number; started: string; track: string; type: string; vehicle: string; className: string; source: string; laps: number; best: number | null; place: number; classPlace: number }
export interface CoachLap { id: number; sessionId: number; time: number; source: string; vehicle: string }
export interface OwnLap { id: number; sessionId: number; time: number | null; clean: number; started: string }
export type LapRow = Omit<LapRecord, 'samples' | 'cond'> & { id: number };

export class Storage {
  private db: DatabaseSync;
  constructor(file: string) {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY, started TEXT, track TEXT, type TEXT, vehicle TEXT, className TEXT, source TEXT, place INTEGER, classPlace INTEGER);
      CREATE TABLE IF NOT EXISTS laps(id INTEGER PRIMARY KEY, sessionId INTEGER REFERENCES sessions(id) ON DELETE CASCADE, lap INTEGER, time REAL, s1 REAL, s2 REAL, s3 REAL, valid INTEGER, pit INTEGER, stint INTEGER, fuelUsed REAL, veUsed REAL, treadLeft REAL, trace BLOB);
      `);
    // Schema 2: Streckenlänge für die Kilometerstatistik (vorhandene Daten bleiben erhalten)
    const columns = this.db.prepare('PRAGMA table_info(sessions)').all() as { name: string }[];
    if (!columns.some((c) => c.name === 'trackLength')) this.db.exec('ALTER TABLE sessions ADD COLUMN trackLength REAL');
    // Schema 3: Reifentemperaturen und Wetter je Runde
    const lapColumns = this.db.prepare('PRAGMA table_info(laps)').all() as { name: string }[];
    if (!lapColumns.some((c) => c.name === 'cond')) this.db.exec('ALTER TABLE laps ADD COLUMN cond TEXT');
    this.db.exec('PRAGMA user_version=3');
  }
  createSession(s: { track: string; type: string; vehicle: string; className: string; source: string; trackLength?: number }): number {
    return Number(this.db.prepare('INSERT INTO sessions(started,track,type,vehicle,className,source,trackLength) VALUES(?,?,?,?,?,?,?)')
      .run(new Date().toISOString(), s.track, s.type, s.vehicle, s.className, s.source, s.trackLength ?? null).lastInsertRowid);
  }
  setPlace(id: number, place: number, classPlace: number) { this.db.prepare('UPDATE sessions SET place=?, classPlace=? WHERE id=?').run(place, classPlace, id); }
  addLap(sessionId: number, l: LapRecord) {
    this.db.prepare('INSERT INTO laps(sessionId,lap,time,s1,s2,s3,valid,pit,stint,fuelUsed,veUsed,treadLeft,trace,cond) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(sessionId, l.lap, l.time, l.s1, l.s2, l.s3, +l.valid, +l.pit, l.stint, l.fuelUsed, l.veUsed, l.treadLeft, gzipSync(JSON.stringify(l.samples)), l.cond ? JSON.stringify(l.cond) : null);
  }
  sessions(): SessionRow[] {
    return this.db.prepare(`SELECT s.*, COUNT(l.id) AS laps, MIN(CASE WHEN l.valid=1 AND l.pit=0 THEN l.time END) AS best
      FROM sessions s LEFT JOIN laps l ON l.sessionId=s.id GROUP BY s.id ORDER BY s.id DESC`).all() as unknown as SessionRow[];
  }
  laps(sessionId: number): LapRow[] {
    return (this.db.prepare('SELECT id,lap,time,s1,s2,s3,valid,pit,stint,fuelUsed,veUsed,treadLeft FROM laps WHERE sessionId=? ORDER BY id').all(sessionId) as any[])
      .map((r) => ({ ...r, valid: !!r.valid, pit: !!r.pit }));
  }
  trace(lapId: number): Sample[] {
    const r = this.db.prepare('SELECT trace FROM laps WHERE id=?').get(lapId) as { trace: Uint8Array } | undefined;
    return r ? JSON.parse(gunzipSync(r.trace).toString()) : [];
  }
  /** Persönliche Bestzeit; Demo-Daten zählen nie. */
  personalBest(track: string, className: string): number | null {
    const r = this.db.prepare(`SELECT MIN(l.time) AS t FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.track=? AND s.className=? AND s.source NOT IN ('demo','reference') AND l.valid=1 AND l.pit=0`).get(track, className) as { t: number | null };
    return r.t;
  }
  /** Gültige eigene Runden ohne Box, für die Intelligence-Auswertung. */
  intelLaps(): { id: number; started: string; track: string; className: string; vehicle: string; sessionId: number; time: number; cond: LapCond | null }[] {
    return (this.db.prepare(`SELECT l.id, l.sessionId, l.time, l.cond, s.started, s.track, s.className, s.vehicle FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.source NOT IN ('demo','reference','imported') AND l.valid=1 AND l.pit=0 AND l.time IS NOT NULL ORDER BY l.id`).all() as any[]).map((r) => ({ ...r, cond: r.cond ? JSON.parse(r.cond) as LapCond : null }));
  }
  profileLaps(): ProfileLap[] {
    return (this.db.prepare(`SELECT s.id AS sessionId, s.started, s.track, s.className, s.vehicle, s.trackLength, l.time, l.valid, l.pit
      FROM laps l JOIN sessions s ON s.id=l.sessionId WHERE s.source NOT IN ('demo','reference','imported') ORDER BY l.id`).all() as any[]).map((r) => ({ ...r, valid: !!r.valid, pit: !!r.pit }));
  }
  /** Die letzten gültigen Runden je Strecke und Klasse (ohne Demo) für das Training. */
  recentLaps(track: string, className: string, limit = 15): number[] {
    return (this.db.prepare(`SELECT l.id FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.track=? AND s.className=? AND s.source NOT IN ('demo','reference') AND l.valid=1 AND l.pit=0 AND l.time IS NOT NULL ORDER BY l.id DESC LIMIT ?`).all(track, className, limit) as { id: number }[]).map((r) => r.id);
  }
  tracks(): { track: string; className: string; laps: number; best: number | null }[] {
    return this.db.prepare(`SELECT s.track, s.className, COUNT(l.id) AS laps, MIN(CASE WHEN l.valid=1 AND l.pit=0 THEN l.time END) AS best
      FROM laps l JOIN sessions s ON s.id=l.sessionId WHERE s.source NOT IN ('demo','reference') GROUP BY s.track, s.className ORDER BY s.track, s.className`).all() as unknown as { track: string; className: string; laps: number; best: number | null }[];
  }
  /** Vergleichsrunden für den Coach: die schnellste (auch fremde Referenz) und die letzte eigene. Demo bleibt unter sich. */
  coachLaps(track: string, className: string, demo: boolean): { ref: CoachLap; last: CoachLap } | null {
    const pick = (sources: string, order: string) => this.db.prepare(`SELECT l.id, l.sessionId, l.time, s.source, s.vehicle FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.track=? AND s.className=? AND ${sources} AND l.valid=1 AND l.pit=0 AND l.time IS NOT NULL ORDER BY ${order} LIMIT 1`).get(track, className) as CoachLap | undefined;
    // verglichen wird die zuletzt gefahrene Runde, auch eine ungültige: sonst wiederholen sich alte Hinweise
    const last = this.db.prepare(`SELECT l.id, l.sessionId, l.time, s.source, s.vehicle FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.track=? AND s.className=? AND ${demo ? "s.source='demo'" : "s.source NOT IN ('demo','reference','imported')"} AND l.pit=0 ORDER BY l.id DESC LIMIT 1`).get(track, className) as CoachLap | undefined;
    const ref = pick(demo ? "s.source='demo'" : "s.source!='demo'", 'l.time ASC');
    return ref && last ? { ref, last } : null;
  }
  /** Alle eigenen Runden für die Ideal-Runde, möglichst nur das aktuelle Auto. `clean` = gültig ohne Box; die zuerst, die schnellste vorn. */
  ownLaps(track: string, className: string, vehicle: string, demo: boolean): OwnLap[] {
    const rows = (car: boolean) => this.db.prepare(`SELECT l.id, l.sessionId, l.time, (l.valid=1 AND l.pit=0 AND l.time IS NOT NULL) AS clean, s.started
      FROM laps l JOIN sessions s ON s.id=l.sessionId WHERE s.track=? AND s.className=? ${car ? 'AND s.vehicle=?' : ''} AND ${demo ? "s.source='demo'" : "s.source NOT IN ('demo','reference','imported')"}
      ORDER BY l.id DESC`).all(...(car ? [track, className, vehicle] : [track, className])) as unknown as OwnLap[];
    let own = rows(true);
    if (own.filter((l) => l.clean).length < 1) own = rows(false);
    return [...own.filter((l) => l.clean).sort((a, b) => a.time! - b.time!).slice(0, 100), ...own.filter((l) => !l.clean).slice(0, 200)];
  }
  /** Gefahrene Kilometer seit `since` (ISO), nur echte Runden. */
  kmSince(since: string): number {
    const r = this.db.prepare(`SELECT COALESCE(SUM(s.trackLength), 0) AS m FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.source NOT IN ('demo','reference','imported') AND s.started>=?`).get(since) as { m: number };
    return Math.round(r.m / 100) / 10;
  }
  /** Schnellste selbst gefahrene Runde je Strecke und Klasse, zum Teilen. */
  shareLaps(): { id: number; track: string; className: string; vehicle: string; trackLength: number; time: number }[] {
    return this.db.prepare(`SELECT l.id, s.track, s.className, s.vehicle, s.trackLength, MIN(l.time) AS time FROM laps l JOIN sessions s ON s.id=l.sessionId
      WHERE s.source NOT IN ('demo','reference','imported') AND l.valid=1 AND l.pit=0 AND l.time IS NOT NULL GROUP BY s.track, s.className`).all() as any[];
  }
  deleteSession(id: number) { this.db.prepare('DELETE FROM sessions WHERE id=?').run(id); }
  backup(target: string) { this.db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`); }
  close() { this.db.close(); }
}
