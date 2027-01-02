/** Verbindung zur eigenen Community auf dem Cloudflare-Vermittler. Schlüssel bleiben im Hauptprozess. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_INVITE, DEFAULT_RELAY, cleanHost, validHost } from '../core/relay/protocol';
import type { Snapshot } from '../core/core';

interface Config { communityHost: string; share: boolean; benchShare?: boolean; accounts: Record<string, { id: string; secret: string }> }
interface Best { track: string; cls: string; ms: number }
/** Eigene Bestrunde je Strecke und Klasse; `data` packt den Fahrverlauf erst beim Hochladen. */
export interface ShareLap extends Best { car: string; data: () => string }
export interface RemoteLap extends Best { id: string; name: string; car: string }

export class Community {
  private data: unknown = null;
  private error = '';
  private last = 0;
  private bests: Record<string, Best> = {};
  private readonly sent = new Map<string, number>();
  private dropped = false;
  private readonly laps: () => ShareLap[];
  private readonly km: () => { month: string; km: number };
  private readonly config: () => Config;
  private readonly save: () => void;
  private readonly snapshot: () => Snapshot | null;
  private readonly file: string;
  private readonly log: (e: unknown) => void;
  constructor(config: () => Config, save: () => void, snapshot: () => Snapshot | null, file: string, log: (e: unknown) => void, laps: () => ShareLap[], km: () => { month: string; km: number }) {
    this.laps = laps; this.km = km;
    this.config = config; this.save = save; this.snapshot = snapshot; this.file = file; this.log = log;
    try { if (existsSync(file)) this.bests = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { log(e); }
  }

  private account() { return this.config().accounts?.[this.config().communityHost]; }
  view() { return { km: this.km(), host: this.config().communityHost, registered: !!this.account(), data: this.account() ? this.data : null, error: this.error }; }

  start() {
    setInterval(() => {
      this.collect();
      // Im Rennen öfter, damit Teamkollegen Sprit und Runde sehen; sonst einmal je Minute
      const racing = this.snapshot()?.frame.source === 'live' && !!this.snapshot()?.frame.session;
      if (this.account() && Date.now() - this.last >= (racing ? 20_000 : 60_000)) void this.sync();
    }, 5000);
    if (this.account()) void this.sync();
  }

  /** Bestzeiten nur aus echten Daten merken, nie aus dem Demo-Modus. */
  private collect() {
    const f = this.snapshot()?.frame;
    if (f?.source !== 'live' || !f.session || !f.player?.bestLap || f.player.bestLap <= 0) return;
    const best = { track: f.session.track, cls: f.player.className, ms: Math.round(f.player.bestLap * 1000) };
    const key = `${best.track}|${best.cls}`;
    if (this.bests[key] && this.bests[key].ms <= best.ms) return;
    this.bests[key] = best;
    try { writeFileSync(this.file, JSON.stringify(this.bests)); } catch (e) { this.log(e); }
  }

  private status() {
    if (!this.config().share) return null;
    const s = this.snapshot(), f = s?.frame;
    if (f?.source !== 'live' || !f.session) return { state: s?.gameRunning ? 'game' : 'app' };
    const p = f.player;
    return { state: 'session', track: f.session.track, type: f.session.type, car: p?.vehicle,
      ...(p ? { pos: p.place, lap: p.lap, fuel: Math.floor(p.fuel * 10 + 0.02) / 10, ve: p.virtualEnergy == null ? undefined : Math.round(p.virtualEnergy * 1000) / 10, box: s!.box?.lapsLeft } : {}) };
  }

  private async request(host: string, body: Record<string, unknown>, account?: { id: string; secret: string }) {
    const local = /^(127\.0\.0\.1|localhost)/.test(host);
    let res: Response;
    try {
      res = await fetch(`${local ? 'http' : 'https'}://${host}/api`, { method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json', ...(account ? { Authorization: `Bearer ${account.id}.${account.secret}` } : {}) }, body: JSON.stringify(body) });
    } catch { throw new Error('offline'); }
    const json = await res.json().catch(() => null) as any;
    if (!res.ok || !json) throw new Error(json?.error ?? `HTTP ${res.status}`);
    return json;
  }

  async sync() {
    const account = this.account();
    if (!account) return this.view();
    this.last = Date.now();
    try {
      this.data = await this.request(this.config().communityHost, { action: 'sync', status: this.status(), bests: this.config().share ? Object.values(this.bests) : [], km: this.config().share ? this.km() : null }, account);
      this.error = '';
      await this.shareLap(account);
      await this.shareBench(account);
    } catch (e) { this.error = (e as Error).message; }
    return this.view();
  }

  /** Höchstens eine Runde je Abgleich hochladen; ohne Zustimmung werden die Runden auf dem Server gelöscht. */
  private async shareLap(account: { id: string; secret: string }) {
    const host = this.config().communityHost;
    try {
      if (!this.config().share) {
        if (!this.dropped) { await this.request(host, { action: 'dropLaps' }, account); this.dropped = true; this.sent.clear(); }
        return;
      }
      this.dropped = false;
      const key = (l: ShareLap) => `${host}|${account.id}|${l.track}|${l.cls}`;
      const lap = this.laps().find((l) => (this.sent.get(key(l)) ?? Infinity) > l.ms);
      if (!lap) return;
      this.sent.set(key(lap), lap.ms);
      await this.request(host, { action: 'putLap', track: lap.track, cls: lap.cls, ms: lap.ms, car: lap.car, data: lap.data() }, account);
    } catch (e) { this.log(e); }
  }

  /** Beste eigene Runden für den anonymen Vergleich; nur mit eigener Zustimmung, höchstens eine je Abgleich. */
  benchLaps: () => { track: string; cls: string; car: string; ms: number; pieces: (number | null)[] }[] = () => [];
  private benchSent = new Map<string, number>();
  private benchDropped = false;
  private async shareBench(account: { id: string; secret: string }) {
    const host = this.config().communityHost;
    try {
      if (!this.config().benchShare) {
        if (!this.benchDropped) { this.benchDropped = true; this.benchSent.clear(); await this.request(host, { action: 'benchDrop' }, account); }
        return;
      }
      this.benchDropped = false;
      const key = (l: { track: string; cls: string; car: string }) => `${host}|${l.track}|${l.cls}|${l.car}`;
      const lap = this.benchLaps().find((l) => (this.benchSent.get(key(l)) ?? Infinity) > l.ms);
      if (!lap) return;
      await this.request(host, { action: 'benchPut', ...lap }, account);
      this.benchSent.set(key(lap), lap.ms);
    } catch (e) { this.log(e); }
  }

  async remoteLaps(): Promise<RemoteLap[]> {
    const account = this.account();
    return account ? (await this.request(this.config().communityHost, { action: 'laps' }, account)).laps : [];
  }

  async remoteLap(id: string, track: string, cls: string): Promise<{ data: string; name: string }> {
    const account = this.account();
    if (!account) throw new Error('auth');
    return this.request(this.config().communityHost, { action: 'getLap', id, track, cls }, account);
  }

  /** `invite` = "CODE@adresse" (Einladung) oder nur die eigene Vermittler-Adresse. */
  async join(name: string, invite: string) {
    const [first, second] = String(invite).trim().split('@');
    // ein Code ohne „@…“ gehört zum Standard-Server
    const bare = second === undefined && /^[A-Za-z0-9]{8,14}$/.test(first);
    const code = bare || second !== undefined ? first.toUpperCase() : '', host = cleanHost(second ?? (bare ? DEFAULT_RELAY : first));
    if (!validHost(host)) { this.error = 'host'; return this.view(); }
    const config = this.config();
    try {
      if (!config.accounts?.[host]) {
        const account = await this.request(host, { action: 'register', name, invite: code || (host === DEFAULT_RELAY ? DEFAULT_INVITE : '') });
        config.accounts = { ...config.accounts, [host]: { id: account.id, secret: account.secret } };
      }
      config.communityHost = host; this.data = null; this.save();
      if (code) await this.request(host, { action: 'join', code }, config.accounts[host]);
      this.error = '';
    } catch (e) { this.error = (e as Error).message; return this.view(); }
    return this.sync();
  }

  /** Nur lesende Abfragen für „Ligen entdecken“. */
  async query(action: string, data: Record<string, unknown>) {
    const account = this.account();
    if (!account || !['discover', 'banner', 'race', 'raceSet', 'raceNote', 'raceClear', 'bench'].includes(action)) return { error: 'auth' };
    try { return await this.request(this.config().communityHost, { ...data, action }, account); }
    catch (e) { return { error: (e as Error).message }; }
  }

  /** Geteilte Dashboards: Antwort des Vermittlers direkt zurückgeben */
  async share(action: string, data: Record<string, unknown>) {
    if (!['shareDash', 'dashes', 'getDash', 'delDash'].includes(action)) return { error: 'unknown' };
    const account = this.account();
    if (!account) return { error: 'noAccount' };
    try { return { data: await this.request(this.config().communityHost, { ...data, action }, account) }; }
    catch (e) { return { error: (e as Error).message }; }
  }

  async act(action: string, data: Record<string, unknown>) {
    const account = this.account();
    if (!account) return this.view();
    try { await this.request(this.config().communityHost, { ...data, action }, account); }
    catch (e) { this.error = (e as Error).message; return this.view(); }
    return this.sync();
  }

  /** Nur auf diesem PC abmelden, falls der Vermittler nicht mehr antwortet. */
  forget() {
    const config = this.config();
    delete config.accounts[config.communityHost];
    config.communityHost = ''; this.data = null; this.error = ''; this.save();
    return this.view();
  }

  /** Konto und alle eigenen Daten auf dem Server löschen. */
  async leave() {
    const config = this.config(), account = this.account();
    if (!account) return this.view();
    try { await this.request(config.communityHost, { action: 'deleteAccount' }, account); }
    catch (e) { this.error = (e as Error).message; return this.view(); }
    delete config.accounts[config.communityHost];
    config.communityHost = ''; this.data = null; this.error = ''; this.save();
    return this.view();
  }
}
