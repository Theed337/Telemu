/**
 * Telemu-Vermittler (Cloudflare Worker + Durable Object).
 * Rollen je Raum: cam (sendet das Bild), view (zeigt es), host (steuert, welcher Fahrer gezeigt wird).
 * Weitergereicht werden nur kurze Verbindungsdaten; kein Bild, keine Speicherung.
 */
import { DurableObject } from 'cloudflare:workers';
export { Hub } from './hub.js';
import { PHONE_HTML } from './phone.js';

const LIMIT = { cam: 1, host: 3, view: 5 };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' && request.method === 'POST') return env.HUB.get(env.HUB.idFromName('hub')).fetch(request);
    // Handy als Kamera; der Kopplungscode steht hinter # und kommt nie beim Server-Aufruf an
    if (url.pathname === '/phone') return new Response(PHONE_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' ws://localhost:* ws://127.0.0.1:*; media-src blob: mediastream:" } });
    const room = /^\/room\/([A-Z0-9]{8,16})$/.exec(url.pathname);
    if (!room) return new Response(url.pathname === '/' ? 'Telemu-Vermittler läuft.' : 'Not found', { status: url.pathname === '/' ? 200 : 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(request);
  },
};

export class Room extends DurableObject {
  async fetch(request) {
    const role = new URL(request.url).searchParams.get('role');
    if (!(role in LIMIT)) return new Response('role', { status: 400 });
    const same = this.ctx.getWebSockets(role);
    if (same.length >= LIMIT[role]) {
      // Die älteste Verbindung weicht: nach einem Absturz kommt man sofort wieder rein
      same[0].close(4000, 'replaced');
    }
    const [client, server] = Object.values(new WebSocketPair());
    const id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment({ id, role });
    if (role === 'view') this.send('cam', { type: 'viewer', id });
    if (role === 'cam') for (const v of this.ctx.getWebSockets('view')) this.tell(server, { type: 'viewer', id: v.deserializeAttachment().id });
    if (role === 'cam') { this.send('view', { type: 'cam', on: true }); this.send('host', { type: 'cam', on: true }); }
    else this.tell(server, { type: 'cam', on: this.ctx.getWebSockets('cam').length > 0 });
    return new Response(null, { status: 101, webSocket: client });
  }

  tell(ws, message) { try { ws.send(JSON.stringify(message)); } catch { /* schon zu */ } }
  send(role, message, id) {
    for (const ws of this.ctx.getWebSockets(role)) if (!id || ws.deserializeAttachment().id === id) this.tell(ws, message);
  }

  webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 64_000) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    const { id, role } = ws.deserializeAttachment();
    if (role === 'view' && (m.type === 'answer' || m.type === 'ice')) this.send('cam', { type: m.type, from: id, sdp: m.sdp, candidate: m.candidate });
    else if (role === 'cam' && (m.type === 'offer' || m.type === 'ice')) this.send('view', { type: m.type, sdp: m.sdp, candidate: m.candidate }, m.to);
    else if (role === 'cam' && m.type === 'status') this.send('host', { type: 'status', control: !!m.control, result: String(m.result ?? '') });
    else if (role === 'host' && m.type === 'focus') this.send('cam', { type: 'focus', name: String(m.name ?? '').slice(0, 80), slot: Number(m.slot) });
  }

  webSocketClose(ws) {
    const { id, role } = ws.deserializeAttachment();
    try { ws.close(); } catch { /* schon zu */ }
    if (role === 'view') this.send('cam', { type: 'gone', id });
    if (role === 'cam' && !this.ctx.getWebSockets('cam').some((other) => other !== ws)) { this.send('view', { type: 'cam', on: false }); this.send('host', { type: 'cam', on: false }); }
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}
