/** Lokaler Server für Overlay-Fenster, OBS-Browserquellen und (optional) Tablet im Heimnetz. */
import { createServer, type Server, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

export class OverlayServer {
  private server: Server | null = null;
  private clients = new Set<ServerResponse>();
  token = randomBytes(12).toString('hex');
  error: string | null = null;
  private readonly dir: string;
  /** eigene Bilder aus den Einstellungen, als data:-URL */
  image: (key: string) => string | undefined = () => undefined;
  constructor(dir: string) { this.dir = dir; }

  start(port: number, lan: boolean): Promise<void> {
    this.stop();
    const files: Record<string, [string, string]> = {
      '/overlay': ['overlay.html', 'text/html'], '/overlay.js': ['overlay.js', 'text/javascript'], '/overlay.css': ['overlay.css', 'text/css'], '/apple-touch-icon.png': ['icon.png', 'image/png'],
      ...Object.fromEntries(['400', 'ext-400', '700', 'ext-700', 'num'].map((w) => [`/pixel-${w}.woff2`, [`pixel-${w}.woff2`, 'font/woff2']])),
    };
    this.server = createServer((req, res) => {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      const local = ['127.0.0.1', 'localhost'].includes(host) && /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress ?? '');
      const url = new URL(req.url ?? '/', 'http://x');
      // Schutz vor DNS-Rebinding; aus dem Heimnetz nur mit Token
      const lanOk = lan && /^\d+\.\d+\.\d+\.\d+$/.test(host);
      if (!local && !lanOk) { res.writeHead(403).end(); return; }
      if (!local && url.pathname === '/events' && url.searchParams.get('token') !== this.token) { res.writeHead(403).end(); return; }
      if (url.pathname === '/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
        this.clients.add(res);
        req.on('close', () => this.clients.delete(res));
        return;
      }
      if (url.pathname.startsWith('/img/')) {
        if (!local && url.searchParams.get('token') !== this.token) { res.writeHead(403).end(); return; }
        const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(this.image(url.pathname.slice(5)) ?? '');
        if (!m) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'max-age=86400' }).end(Buffer.from(m[2], 'base64'));
        return;
      }
      const f = files[url.pathname];
      if (!f) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': `${f[1]}; charset=utf-8` }).end(readFileSync(join(this.dir, f[0])));
    });
    return new Promise((resolve) => {
      this.error = null;
      this.server!.once('error', (e) => { this.error = e.message; resolve(); });
      this.server!.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => resolve());
    });
  }
  get hasClients() { return this.clients.size > 0; }
  broadcast(data: unknown) {
    if (!this.clients.size) return;
    const msg = `data: ${JSON.stringify(data)}\n\n`;
    for (const c of this.clients) if (c.writableLength < 1_000_000) c.write(msg);
  }
  /** einzelnes Ereignis, z. B. die Stellung des Lenkrads */
  send(event: string, data: unknown) {
    const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const c of this.clients) if (c.writableLength < 100_000) c.write(msg);
  }
  stop() { for (const c of this.clients) c.end(); this.clients.clear(); this.server?.close(); this.server = null; }
}
