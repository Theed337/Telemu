/** Verbindet die Rennleitung einer Liga mit dem Server: abfragen, ansagen, Tempo messen. */
import { lapped, SpeedWatch, StoppedWatch, type RaceData, type RaceView } from '../core/engine/race';
import type { Snapshot } from '../core/core';
import type { Community } from './community';

interface Config { raceLeague: string; raceAutoFcy: boolean; raceSpeed: number }

export class RaceControl {
  private data: RaceData | null = null;
  private director = false; private offset = 0; private error = ''; private last = 0; private busy = false;
  private report: number | null = null;
  private speed = new SpeedWatch();
  private stopped = new StoppedWatch();
  private readonly community: Community;
  private readonly config: () => Config;
  constructor(community: Community, config: () => Config) { this.community = community; this.config = config; }

  /** Bei jedem Takt: Tempo prüfen, gestoppte Autos erkennen, alle 4 s abfragen. */
  tick(s: Snapshot): RaceView | null {
    const { raceLeague: id, raceAutoFcy } = this.config();
    if (!id) { this.data = null; return null; }
    if (!this.busy && Date.now() - this.last >= 4000) void this.poll(id);
    const d = this.data, f = s.frame;
    if (!d) return null;
    const now = Date.now() + this.offset, live = f.source === 'live' && !!f.session;
    if (live && f.player) this.report = this.speed.check(d, now, f.player.speedKmh, f.player.inPits) ?? this.report;
    if (live && this.director && raceAutoFcy && d.flag === 'green') {
      const who = this.stopped.check(f);
      if (who) void this.set('fcy', who);
    }
    const driver = f.player ? f.cars.find((c) => c.isPlayer)?.driver ?? '' : '';
    return { league: id, director: this.director, flag: d.flag, left: Math.max(0, Math.ceil((d.at - now) / 1000)), speed: d.speed, notes: d.notes,
      mine: d.notes.filter((n) => n.kind === 'penalty' && !!n.driver && n.driver === driver), over: live && !!f.player && d.flag === 'fcy' && now >= d.at && !f.player.inPits && f.player.speedKmh > d.speed + 3, error: this.error };
  }

  private async call(action: string, body: Record<string, unknown>) {
    const res = await this.community.query(action, body) as { now?: number; director?: boolean; state?: RaceData; error?: string };
    this.error = res.error ?? '';
    if (res.state) { this.data = res.state; this.director = !!res.director; this.offset = (res.now ?? Date.now()) - Date.now(); }
  }

  private async poll(id: string) {
    this.busy = true; this.last = Date.now();
    const speeding = this.report; this.report = null;
    try { await this.call('race', { id, ...(speeding ? { speeding } : {}) }); } finally { this.busy = false; }
  }

  async set(flag: 'fcy' | 'green', driver = '') {
    await this.call('raceSet', { id: this.config().raceLeague, flag, speed: this.config().raceSpeed, driver });
  }

  async note(kind: string, driver: string, text: string, frame: Snapshot['frame'] | null) {
    if (kind === 'unlap') text = frame ? lapped(frame).join(', ') : '';
    await this.call(kind === 'clear' ? 'raceClear' : 'raceNote', { id: this.config().raceLeague, kind, driver, text });
  }
}
