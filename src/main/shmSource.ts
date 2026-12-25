/** Nur lesender Zugriff auf das eingebaute Shared Memory von LMU (Windows).
 *  Legt nie selbst einen Speicherbereich an und schreibt nie ins Spiel. */
import { BUFFER_SIZE, gameInfo, parseFrame } from '../core/shm/parser';
import { FrameHold } from '../core/sources/hold';
import type { Frame, LinkInfo, TelemetrySource } from '../core/types';

export class SharedMemorySource implements TelemetrySource {
  readonly kind = 'live' as const;
  private api: any; private handle: unknown = null; private view: unknown = null;
  private readonly buf = Buffer.alloc(BUFFER_SIZE);
  private lastChange = 0; private signature = ''; private retryAt = 0;
  private readonly name: string;
  lastError: string | null = null;
  /** zuletzt gelesener Spielspeicher, für das Testfahrt-Protokoll */
  get raw(): Buffer | null { return this.view ? this.buf : null; }
  link: LinkInfo = { state: 'notFound' };

  constructor(name = 'LMU_Data') {
    this.name = name;
    if (process.platform !== 'win32') { this.lastError = 'windowsOnly'; this.link = { state: 'windowsOnly' }; return; }
    try {
      const koffi = require('koffi');
      const k = koffi.load('kernel32.dll');
      this.api = {
        open: k.func('void * __stdcall OpenFileMappingW(uint32_t access, int inherit, str16 name)'),
        map: k.func('void * __stdcall MapViewOfFile(void *h, uint32_t access, uint32_t hi, uint32_t lo, size_t n)'),
        unmap: k.func('int __stdcall UnmapViewOfFile(void *p)'),
        close: k.func('int __stdcall CloseHandle(void *h)'),
        error: k.func('uint32_t __stdcall GetLastError()'),
        copy: k.func('void __stdcall RtlMoveMemory(_Out_ uint8_t *dst, void *src, size_t n)'),
      };
    } catch (e) {
      this.lastError = String(e);
      this.link = { state: 'loadError', error: this.lastError };
    }
  }

  private connect(): boolean {
    if (this.view) return true;
    if (!this.api || Date.now() < this.retryAt) return false;
    this.retryAt = Date.now() + 2000;
    const FILE_MAP_READ = 4;
    this.handle = this.api.open(FILE_MAP_READ, 0, this.name);
    if (!this.handle) {
      const code = this.api.error();
      // 5 = Zugriff verweigert (z. B. Spiel läuft als Administrator, Telemu nicht)
      this.link = { state: code === 5 ? 'denied' : 'notFound', code };
      return false;
    }
    this.view = this.api.map(this.handle, FILE_MAP_READ, 0, 0, BUFFER_SIZE);
    if (!this.view) { const code = this.api.error(); this.close(); this.lastError = 'mapFailed'; this.link = { state: 'mapFailed', code }; return false; }
    this.lastChange = Date.now();
    this.lastError = null;
    return true;
  }

  private readonly hold = new FrameHold();
  read(): Frame | null { return this.hold.pass(this.readRaw()); }

  private readRaw(): Frame | null {
    if (!this.connect()) return null;
    let f = this.copyFrame();
    const sig = f?.session ? `${f.session.currentET}|${f.player?.elapsed}` : '';
    if (sig !== this.signature) { this.signature = sig; this.lastChange = Date.now(); }
    // Unser Handle hält den Bereich auch nach Spielende am Leben: bei Stillstand sofort neu öffnen
    // (im selben Durchlauf, damit die Anzeige bei pausiertem Spiel nicht flackert)
    else if (Date.now() - this.lastChange > 8000) {
      this.close(); this.retryAt = 0;
      if (!this.connect()) return null;
      f = this.copyFrame();
    }
    return f;
  }

  private copyFrame(): Frame | null {
    this.api.copy(this.buf, this.view, BUFFER_SIZE);
    const f = parseFrame(this.buf);
    this.link = { state: f?.session ? 'ok' : 'noSession', ...gameInfo(this.buf) };
    return f;
  }

  close() {
    if (this.view) this.api.unmap(this.view);
    if (this.handle) this.api.close(this.handle);
    this.view = this.handle = null;
  }
}
