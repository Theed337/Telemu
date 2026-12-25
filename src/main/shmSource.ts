/** Nur lesender Zugriff auf das Shared Memory von LMU, iRacing und Assetto Corsa EVO (Windows).
 *  Legt nie selbst einen Speicherbereich an und schreibt nie ins Spiel. */
import { BUFFER_SIZE, gameInfo, parseFrame, rawDiag } from '../core/shm/parser';
import { IR_HEADER, IR_MAX, irDiag, irNeeded, parseIracing } from '../core/shm/iracing';
import { EVO_SIZE, evoDiag, parseEvo } from '../core/shm/acevo';
import { FrameHold } from '../core/sources/hold';
import type { Frame, Game, LinkInfo, TelemetrySource } from '../core/types';

/** Ein benannter Speicherbereich eines Spiels, nur zum Lesen. */
class Mapping {
  private handle: unknown = null; private view: unknown = null;
  private readonly name: string; private readonly size: number; private readonly api: any;
  constructor(api: any, name: string, size: number) { this.api = api; this.name = name; this.size = size; }
  get open() { return !!this.view; }
  /** null = verbunden, sonst was fehlschlug */
  connect(): LinkInfo | null {
    if (this.view) return null;
    const FILE_MAP_READ = 4;
    this.handle = this.api.open(FILE_MAP_READ, 0, this.name);
    if (!this.handle) {
      const code = this.api.error();
      // 5 = Zugriff verweigert (z. B. Spiel läuft als Administrator, Telemu nicht)
      return { state: code === 5 ? 'denied' : 'notFound', code };
    }
    // Größe 0 = ganzer Bereich (iRacing ist je nach Version unterschiedlich groß)
    this.view = this.api.map(this.handle, FILE_MAP_READ, 0, 0, this.size);
    if (!this.view) { const code = this.api.error(); this.close(); return { state: 'mapFailed', code }; }
    return null;
  }
  copy(into: Buffer, bytes: number) { this.api.copy(into, this.view, bytes); }
  close() {
    if (this.view) this.api.unmap(this.view);
    if (this.handle) this.api.close(this.handle);
    this.view = this.handle = null;
  }
}

function kernel(): { api?: any; link?: LinkInfo } {
  if (process.platform !== 'win32') return { link: { state: 'windowsOnly' } };
  try {
    const koffi = require('koffi');
    const k = koffi.load('kernel32.dll');
    return { api: {
      open: k.func('void * __stdcall OpenFileMappingW(uint32_t access, int inherit, str16 name)'),
      map: k.func('void * __stdcall MapViewOfFile(void *h, uint32_t access, uint32_t hi, uint32_t lo, size_t n)'),
      unmap: k.func('int __stdcall UnmapViewOfFile(void *p)'),
      close: k.func('int __stdcall CloseHandle(void *h)'),
      error: k.func('uint32_t __stdcall GetLastError()'),
      copy: k.func('void __stdcall RtlMoveMemory(_Out_ uint8_t *dst, void *src, size_t n)'),
    } };
  } catch (e) { return { link: { state: 'loadError', error: String(e) } }; }
}

/** Gemeinsame Verbindung: öffnen, lesen, bei Stillstand neu öffnen, kurze Aussetzer überbrücken. */
abstract class GameSource implements TelemetrySource {
  readonly kind = 'live' as const;
  abstract diag(): Record<string, number | number[]> | null;
  abstract readonly game: Game;
  lastError: string | null = null;
  link: LinkInfo = { state: 'notFound' };
  protected api: any;
  private maps: Mapping[] = [];
  private lastChange = 0; private signature = ''; private retryAt = 0;
  private readonly hold = new FrameHold();

  constructor() {
    const k = kernel();
    this.api = k.api;
    if (k.link) { this.link = k.link; this.lastError = k.link.error ?? k.link.state; }
  }
  protected use(...names: [string, number][]) { if (this.api) this.maps = names.map(([n, size]) => new Mapping(this.api, n, size)); }
  protected get connected() { return this.maps.length > 0 && this.maps.every((m) => m.open); }
  protected mapping(i = 0) { return this.maps[i]; }
  /** Bild lesen und etwas liefern, das sich im laufenden Spiel ständig ändert. */
  protected abstract copy(): { frame: Frame | null; signature: string };

  private connect(): boolean {
    if (this.connected) return true;
    if (!this.maps.length || Date.now() < this.retryAt) return false;
    this.retryAt = Date.now() + 2000;
    for (const m of this.maps) {
      const failed = m.connect();
      if (failed) { this.link = failed; this.close(); return false; }
    }
    this.lastChange = Date.now();
    this.lastError = null;
    return true;
  }

  read(): Frame | null { return this.hold.pass(this.readRaw()); }

  private readRaw(): Frame | null {
    if (!this.connect()) return null;
    let r = this.copy();
    if (r.signature !== this.signature) { this.signature = r.signature; this.lastChange = Date.now(); }
    // Unser Handle hält den Bereich auch nach Spielende am Leben: bei Stillstand sofort neu öffnen
    // (im selben Durchlauf, damit die Anzeige bei pausiertem Spiel nicht flackert)
    else if (Date.now() - this.lastChange > 8000) {
      this.close(); this.retryAt = 0;
      if (!this.connect()) return null;
      r = this.copy();
    }
    return r.frame;
  }

  close() { for (const m of this.maps) m.close(); }
}

export class SharedMemorySource extends GameSource {
  readonly game = 'lmu' as const;
  private readonly buf = Buffer.alloc(BUFFER_SIZE);
  constructor(name = 'LMU_Data') { super(); this.use([name, BUFFER_SIZE]); }

  protected copy() {
    this.mapping().copy(this.buf, BUFFER_SIZE);
    const f = parseFrame(this.buf);
    if (f) f.game = 'lmu';
    this.link = { state: f?.session ? 'ok' : 'noSession', ...gameInfo(this.buf) };
    return { frame: f, signature: f?.session ? `${f.session.currentET}|${f.player?.elapsed}` : '' };
  }
  diag() { return this.connected ? rawDiag(this.buf) : null; }
}

export class IracingSource extends GameSource {
  readonly game = 'iracing' as const;
  private readonly header = Buffer.alloc(IR_HEADER);
  private readonly buf = Buffer.alloc(IR_MAX);
  private used = 0;
  constructor(name = 'Local\\IRSDKMemMapFileName') { super(); this.use([name, 0]); }

  protected copy() {
    this.mapping().copy(this.header, IR_HEADER);
    this.used = irNeeded(this.header);
    if (!this.used) { this.link = { state: 'noSession' }; return { frame: null, signature: '' }; }
    this.mapping().copy(this.buf, this.used);
    const data = this.buf.subarray(0, this.used), f = parseIracing(data);
    this.link = { state: f?.session ? 'ok' : 'noSession', vehicles: f?.cars.length };
    return { frame: f, signature: [0, 1, 2, 3].map((i) => data.readInt32LE(48 + i * 16)).join() };
  }
  diag() { return this.used ? irDiag(this.buf.subarray(0, this.used)) : null; }
}

export class EvoSource extends GameSource {
  readonly game = 'acevo' as const;
  private readonly physics = Buffer.alloc(EVO_SIZE.physics);
  private readonly graphics = Buffer.alloc(EVO_SIZE.graphics);
  private readonly statics = Buffer.alloc(EVO_SIZE.static);
  constructor() {
    super();
    this.use(['Local\\acevo_pmf_physics', EVO_SIZE.physics], ['Local\\acevo_pmf_graphics', EVO_SIZE.graphics], ['Local\\acevo_pmf_static', EVO_SIZE.static]);
  }

  protected copy() {
    this.mapping(0).copy(this.physics, EVO_SIZE.physics);
    this.mapping(1).copy(this.graphics, EVO_SIZE.graphics);
    this.mapping(2).copy(this.statics, EVO_SIZE.static);
    const f = parseEvo(this.physics, this.graphics, this.statics, Date.now() / 1000);
    this.link = { state: f?.session ? 'ok' : 'noSession' };
    return { frame: f, signature: String(this.physics.readInt32LE(0)) };
  }
  diag() { return this.connected ? evoDiag(this.physics, this.graphics) : null; }
}

export type GameChoice = 'auto' | Game;

/** Erkennt selbst, welches Spiel Daten liefert. Bleibt dabei, solange eines läuft. */
export class AutoSource implements TelemetrySource {
  readonly kind = 'live' as const;
  private readonly all: GameSource[];
  private current: GameSource | undefined;
  private nextScan = 0;

  /** iracing = false: iRacing wird weder geöffnet noch gelesen (Restrisiko nicht akzeptiert) */
  constructor(choice: GameChoice = 'auto', iracing = false) {
    const make = { lmu: () => new SharedMemorySource(), iracing: () => new IracingSource(), acevo: () => new EvoSource() };
    const games: Game[] = choice === 'auto' ? ['lmu', 'iracing', 'acevo'] : [choice];
    this.all = games.filter((g) => g !== 'iracing' || iracing).map((g) => make[g]());
    this.current = this.all[0];
  }
  get link(): LinkInfo { return this.current?.link ?? { state: 'notFound' }; }
  get lastError() { return this.current?.lastError ?? null; }
  get game() { return this.current?.game; }

  read(): Frame | null {
    if (!this.current) return null;
    const f = this.current.read();
    if (f?.session) return f;
    if (this.all.length > 1 && Date.now() >= this.nextScan) {
      this.nextScan = Date.now() + 1000;
      for (const other of this.all) {
        if (other === this.current) continue;
        const g = other.read();
        if (g?.session) { this.current?.close(); this.current = other; return g; }
      }
    }
    return f;
  }
  diag() { return this.current?.diag() ?? null; }
  close() { for (const s of this.all) s.close(); }
}
