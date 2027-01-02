/** Lokale Schnittstelle von LMU (127.0.0.1). Inoffiziell: jedes Feld wird geprüft. */
import { get, request } from 'node:http';
import type { Session } from '../types';

export interface Forecast { at: number; sky: number; tempC: number; rain: number } // at, rain: 0..1
export interface LmuData { weather: Forecast[]; pitSeconds: number | null }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseForecast(json: any, type: Session['type']): Forecast[] {
  const data = json?.[type === 'qualifying' ? 'QUALIFY' : type === 'race' || type === 'warmup' ? 'RACE' : 'PRACTICE'];
  return ['START', 'NODE_25', 'NODE_50', 'NODE_75', 'FINISH'].flatMap((name, i) => {
    const n = data?.[name];
    const sky = num(n?.WNV_SKY?.currentValue), tempC = num(n?.WNV_TEMPERATURE?.currentValue), rain = num(n?.WNV_RAIN_CHANCE?.currentValue);
    return sky === null || tempC === null || rain === null ? [] : [{ at: i / 4, sky, tempC, rain: Math.min(1, Math.max(0, rain / 100)) }];
  });
}
/** Standzeit für die aktuell im Boxenmenü gewählten Arbeiten; 0 = nichts gewählt. */
export const parsePitSeconds = (json: any) => { const v = num(json?.total); return v !== null && v > 0 ? v : null; };

/** Streckenlinie des Spiels: Weltkoordinaten x/z, wie mPos im Shared Memory. */
export interface TrackLine { track: string; racing: [number, number][]; pit: [number, number][] }

/** Typ 0 = Strecke, 1 = Boxengasse (von anderen Werkzeugen so gelesen, nicht dokumentiert).
 *  null, wenn die Linie nicht zur Rundenlänge passt. */
export function parseTrackLine(json: unknown, track: string, lapLength: number): TrackLine | null {
  if (!Array.isArray(json)) return null;
  const racing: [number, number][] = [], pit: [number, number][] = [];
  for (const p of json) {
    const x = num(p?.x), z = num(p?.z);
    if (x === null || z === null) continue;
    if (p.type === 0) racing.push([x, z]); else if (p.type === 1) pit.push([x, z]);
  }
  if (racing.length < 100) return null;
  const length = racing.reduce((sum, a, i) => { const b = racing[(i + 1) % racing.length]; return sum + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0);
  if (lapLength > 0 && Math.abs(length / lapLength - 1) > 0.05) return null;
  const thin = (list: [number, number][]) => { const step = Math.max(1, Math.ceil(list.length / 500)); return list.filter((_, i) => i % step === 0).map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10] as [number, number]); };
  return { track, racing: thin(racing), pit: thin(pit) };
}

function read(host: string, port: number, path: string): Promise<unknown> {
  return new Promise((resolve) => {
    const req = get({ host, port, path, timeout: 1500 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; if (body.length > 2_000_000) req.destroy(); });
      res.on('end', () => { try { resolve(res.statusCode === 200 ? JSON.parse(body) : null); } catch { resolve(null); } });
      res.on('error', () => resolve(null));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(null));
    req.on('close', () => resolve(null));
  });
}

/** null = Schnittstelle nicht erreichbar. Manche Spielversionen lauschen nur auf IPv6. */
export async function readLmu(type: Session['type'], port = 6397): Promise<LmuData | null> {
  for (const host of ['127.0.0.1', '::1']) {
    const [weather, pit] = await Promise.all([read(host, port, '/rest/sessions/weather'), read(host, port, '/rest/strategy/pitstop-estimate')]);
    if (weather || pit) return { weather: parseForecast(weather, type), pitSeconds: parsePitSeconds(pit) };
  }
  return null;
}

export async function readTrackLine(track: string, lapLength: number, port = 6397): Promise<TrackLine | null> {
  for (const host of ['127.0.0.1', '::1']) {
    const line = parseTrackLine(await read(host, port, '/rest/watch/trackmap'), track, lapLength);
    if (line) return line;
  }
  return null;
}

/** Kamera auf ein Fahrzeug schwenken. Der einzige Befehl, den Telemu an LMU sendet – nur mit Zustimmung.
 *  Inoffizielle Schnittstelle: das Ergebnis wird zurückgemeldet statt angenommen. */
export async function focusCar(slot: number, port = 6397): Promise<string> {
  const send = (host: string, method: string) => new Promise<number>((resolve) => {
    const req = request({ host, port, path: `/rest/watch/focus/${Math.trunc(slot)}`, method, timeout: 1500, headers: { 'Content-Length': 0 } }, (res) => { res.resume(); resolve(res.statusCode ?? 0); });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(0));
    req.on('close', () => resolve(0));
    req.end();
  });
  let status = 0;
  for (const host of ['127.0.0.1', '::1']) {
    for (const method of ['PUT', 'POST']) {
      status = await send(host, method);
      if (status >= 200 && status < 300) return 'ok';
      if (status !== 404 && status !== 405) break;
    }
    if (status) return `HTTP ${status}`;
  }
  return 'err_lmu';
}

/** Boxenmenü von LMU lesen (dieselbe lokale Schnittstelle, die das Spiel für seine Menüs nutzt). */
export async function readPitMenu(port = 6397): Promise<{ host: string; menu: unknown } | null> {
  for (const host of ['127.0.0.1', '::1']) {
    const menu = await read(host, port, '/rest/garage/PitMenu/receivePitMenu');
    if (menu) return { host, menu };
  }
  return null;
}
/** Boxenmenü setzen. Nur nach ausdrücklicher Zustimmung aufrufen. */
export function writePitMenu(host: string, rows: unknown, port = 6397): Promise<boolean> {
  const body = JSON.stringify(rows);
  return new Promise((resolve) => {
    const req = request({ host, port, path: '/rest/garage/PitMenu/loadPitMenu', method: 'POST', timeout: 2000, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
      (res) => { res.resume(); resolve((res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300); });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(false));
    req.on('close', () => resolve(false));
    req.end(body);
  });
}
