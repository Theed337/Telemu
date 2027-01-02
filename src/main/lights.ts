/** Lampen ansteuern, nur im eigenen Netz: Hue-Bridge per HTTPS, Govee per LAN-Steuerung (UDP). */
import { request } from 'node:https';
import { createSocket, type Socket } from 'node:dgram';
import { LightDirector, hsv, isLanIp, lampColor, lampEvent, type LightConfig, type LightEvent, type LightInput } from '../core/lights';

/** Die Bridge hat ein selbst ausgestelltes Zertifikat; deshalb nur an Adressen im Heimnetz. */
function hue(ip: string, method: string, path: string, body?: unknown): Promise<unknown> {
  if (!isLanIp(ip)) return Promise.reject(new Error('err_lightIp'));
  return new Promise((ok, fail) => {
    const req = request({ host: ip, path, method, rejectUnauthorized: false, timeout: 3000, headers: body ? { 'content-type': 'application/json' } : {} }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; if (text.length > 500_000) req.destroy(); });
      res.on('end', () => { try { ok(JSON.parse(text)); } catch { fail(new Error('err_lightHue')); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => fail(new Error('err_lightHue')));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

/** mDNS-Frage nach „_hue._tcp.local“ mit der Bitte um direkte Antwort; klappt auch ohne Internet. */
export function hueQuery(): Buffer {
  const name = ['_hue', '_tcp', 'local'].flatMap((p) => [p.length, ...Buffer.from(p)]);
  return Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, ...name, 0, 0, 12, 0x80, 1]);
}
function localBridges(ms = 1800): Promise<string[]> {
  return new Promise((ok) => {
    const socket = createSocket('udp4'), got = new Set<string>();
    const done = () => { try { socket.close(); } catch { /* schon zu */ } ok([...got]); };
    socket.on('error', done);
    // nur Antworten, die den Dienst auch nennen
    socket.on('message', (buf, from) => { if (buf.includes('_hue') && buf[2] & 0x80 && isLanIp(from.address)) got.add(from.address); });
    socket.bind(0, () => { socket.send(hueQuery(), 5353, '224.0.0.251', () => { /* ohne Netz: nichts gefunden */ }); setTimeout(done, ms); });
  });
}
async function cloudBridges(): Promise<string[]> {
  try {
    const list = (await (await fetch('https://discovery.meethue.com', { signal: AbortSignal.timeout(4000) })).json()) as { internalipaddress?: string }[];
    return list.map((b) => b.internalipaddress ?? '').filter(isLanIp);
  } catch { return []; }
}
export async function findBridges(): Promise<string[]> {
  const [local, cloud] = await Promise.all([localBridges(), cloudBridges()]);
  return [...new Set([...local, ...cloud])];
}
/** Nach dem Druck auf den Knopf der Bridge: Schlüssel holen. */
export async function linkBridge(ip: string): Promise<string> {
  const r = (await hue(ip, 'POST', '/api', { devicetype: 'telemu#pc' })) as { success?: { username: string }; error?: { type: number } }[];
  if (r?.[0]?.success) return r[0].success.username;
  throw new Error(r?.[0]?.error?.type === 101 ? 'err_lightButton' : 'err_lightHue');
}
type HueState = { on: boolean; bri?: number; xy?: number[]; ct?: number; hue?: number; sat?: number; colormode?: string };
export async function hueLamps(ip: string, user: string): Promise<{ key: string; name: string }[]> {
  const r = (await hue(ip, 'GET', `/api/${user}/lights`)) as Record<string, { name?: string }>;
  return Object.entries(r ?? {}).filter(([, l]) => l?.name).map(([id, l]) => ({ key: 'hue:' + id, name: l.name! }));
}

function goveeSend(socket: Socket, ip: string, port: number, cmd: string, data: unknown) {
  socket.send(JSON.stringify({ msg: { cmd, data } }), port, ip, () => { /* Lampe aus dem Netz: nichts zu tun */ });
}
/** Antworten der Lampen kommen immer auf Port 4002. */
function goveeListen(ms: number, send: (socket: Socket) => void): Promise<{ ip: string; data: Record<string, unknown>; cmd: string }[]> {
  return new Promise((ok) => {
    const socket = createSocket({ type: 'udp4', reuseAddr: true }), got: { ip: string; data: Record<string, unknown>; cmd: string }[] = [];
    const done = () => { try { socket.close(); } catch { /* schon zu */ } ok(got); };
    socket.on('error', done);
    socket.on('message', (buf, from) => { try { const m = JSON.parse(buf.toString()).msg; if (got.length < 40) got.push({ ip: from.address, cmd: m.cmd, data: m.data }); } catch { /* fremde Pakete */ } });
    socket.bind(4002, () => { send(socket); setTimeout(done, ms); });
  });
}
export async function goveeScan(): Promise<{ key: string; name: string }[]> {
  const got = await goveeListen(2000, (s) => goveeSend(s, '239.255.255.250', 4001, 'scan', { account_topic: 'reserve' }));
  return got.filter((g) => g.cmd === 'scan' && isLanIp(g.ip)).map((g) => ({ key: 'govee:' + g.ip, name: `Govee ${String(g.data.sku ?? '')}`.trim() }));
}

/** Gewünschtes Bild einer Lampe; 'rest' = zurück in den Ruhezustand */
type Want = { color: string; bri: number } | 'off' | 'rest';

export function createLights(log: (e: unknown) => void) {
  const director = new LightDirector();
  const sent = new Map<string, string>(), before = new Map<string, unknown>(), queue = new Map<string, Want>();
  let cfg: LightConfig | null = null, socket: Socket | null = null, timer: ReturnType<typeof setInterval> | null = null;
  let forced: { event: LightEvent; until: number } | null = null;
  let shown: { key: string; until: number } | null = null;
  const out = () => { if (!socket) { socket = createSocket('udp4'); socket.on('error', log); } return socket; };

  /** Zustand vor dem ersten Eingriff merken */
  async function remember(key: string) {
    if (before.has(key) || !cfg) return;
    before.set(key, null);
    const [kind, id] = key.split(':');
    if (kind === 'hue') before.set(key, ((await hue(cfg.hueIp, 'GET', `/api/${cfg.hueUser}/lights/${id}`)) as { state?: HueState })?.state ?? null);
    else before.set(key, (await goveeListen(600, (s) => goveeSend(s, id, 4003, 'devStatus', {}))).find((g) => g.cmd === 'devStatus' && g.ip === id)?.data ?? null);
  }
  async function apply(key: string, want: Want) {
    if (!cfg) return;
    await remember(key);
    const [kind, id] = key.split(':');
    const old = want === 'rest' ? before.get(key) : null;
    if (kind === 'hue') {
      let body: unknown;
      if (want === 'off') body = { on: false, transitiontime: 1 };
      else if (want === 'rest') {
        const s = old as HueState | null | undefined;
        if (!s) return;
        body = !s.on ? { on: false } : { on: true, bri: s.bri, ...(s.colormode === 'ct' ? { ct: s.ct } : s.colormode === 'hs' ? { hue: s.hue, sat: s.sat } : s.xy ? { xy: s.xy } : {}) };
      } else {
        const c = hsv(want.color);
        body = { on: true, hue: c.hue, sat: c.sat, bri: Math.max(1, Math.round((254 * want.bri * c.val) / 100)), transitiontime: 0 };
      }
      await hue(cfg.hueIp, 'PUT', `/api/${cfg.hueUser}/lights/${id}/state`, body);
      return;
    }
    if (!isLanIp(id)) return;
    const send = (cmd: string, data: unknown) => goveeSend(out(), id, 4003, cmd, data);
    if (want === 'off') return send('turn', { value: 0 });
    if (want === 'rest') {
      const s = old as { onOff?: number; brightness?: number; color?: unknown; colorTemInKelvin?: number } | null | undefined;
      if (!s) return;
      send('colorwc', { color: s.color, colorTemInKelvin: s.colorTemInKelvin ?? 0 });
      send('brightness', { value: s.brightness ?? 100 });
      return send('turn', { value: s.onOff ?? 1 });
    }
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(want.color.slice(i, i + 2), 16));
    send('turn', { value: 1 });
    send('brightness', { value: want.bri });
    send('colorwc', { color: { r, g, b }, colorTemInKelvin: 0 });
  }
  function want(key: string, w: Want) {
    const text = JSON.stringify(w);
    if (sent.get(key) === text) return;
    sent.set(key, text);
    queue.set(key, w);
    // die Bridge verträgt etwa zehn Befehle je Sekunde
    timer ??= setInterval(() => {
      const next = queue.entries().next().value;
      if (!next) { clearInterval(timer!); timer = null; return; }
      queue.delete(next[0]);
      void apply(next[0], next[1]).catch(log);
    }, 100);
  }
  /** alle angefassten Lampen zurücksetzen */
  function release() {
    for (const key of sent.keys()) want(key, 'rest');
    director.reset();
  }

  return {
    release,
    /** eine Lampe 3 Sekunden blinken lassen, um sie zu erkennen */
    identify(key: string) { shown = { key, until: Date.now() + 3000 }; },
    test(event: LightEvent) { forced = { event, until: Date.now() + 3000 }; },
    /** mehrmals je Sekunde; input null = kein Spiel */
    tick(config: LightConfig, input: LightInput | null, now = Date.now()) {
      cfg = config;
      const test = forced && now < forced.until ? forced.event : null;
      if (shown && now >= shown.until) { want(shown.key, 'rest'); sent.delete(shown.key); shown = null; }
      if (shown) { want(shown.key, Math.floor(now / 350) % 2 === 0 ? { color: '#00ffff', bri: 100 } : 'off'); return; }
      if ((!config.on && !test) || (!input && !test)) { if ([...sent.values()].some((v) => v !== '"rest"')) { release(); } else if (!queue.size) { sent.clear(); before.clear(); } return; }
      const events = test ? [test] : director.active(input!, now);
      const blinkOn = Math.floor(now / 350) % 2 === 0;
      for (const lamp of config.lamps) {
        if (lamp.key.startsWith('hue:') && !config.hueUser) continue;
        const e = test ?? lampEvent(events, lamp, config);
        if (!e) want(lamp.key, config.rest === 'off' ? 'off' : config.rest === 'color' ? { color: config.restColor, bri: config.bri } : 'rest');
        else {
          const l = config.events[e];
          want(lamp.key, l.blink && !blinkOn ? 'off' : { color: lampColor(lamp, e, config), bri: config.bri });
        }
      }
    },
  };
}
