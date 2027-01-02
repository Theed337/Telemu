/**
 * Intelligence: persönliche Muster aus eigenen Runden, Empfehlungen mit Datengrundlage und Erfolgskontrolle.
 * Regelbasiert und rechnend, läuft lokal. Was nicht gemessen wird, wird auch nicht behauptet.
 */
import type { LapCond, Sample } from '../types';
import { isWet } from './conditions';
import { at, corners, type Corner } from './analysis';

export const ENGINE_VERSION = 1;
export const PIECE_M = 150;
export interface IntelLap { id: number; started: string; track: string; className: string; vehicle: string; time: number; samples: Sample[]; cond?: LapCond | null }
export type Code = Corner['findings'][number] | 'line';
export interface Weakness {
  id: string; track: string; className: string; d: number; code: Code; loss: number; value: number;
  /** in wie vielen der geprüften Runden an der Stelle Zeit verloren ging */
  seen: number; of: number; kmh: number;
}
export interface Rec extends Weakness {
  confidence: 'high' | 'medium' | 'low';
  /** Versuche dieser Empfehlung: hat sie geholfen? */
  status: 'new' | 'open' | 'worked' | 'failed'; now?: number;
  /** Community bestätigt: Zeitverlust der eigenen Stelle gegen das schnellste Viertel (s) */
  community?: number;
}
export interface Stored { id: string; code: Code; loss: number; lastLap: number; status: 'open' | 'worked' | 'failed'; now?: number; since: string }
export interface Memory { engine: number; recs: Stored[]; score: Partial<Record<Code, number>>; log: { at: string; id: string; code: Code; result: 'worked' | 'failed'; before: number; after: number }[] }
export const emptyMemory = (): Memory => ({ engine: ENGINE_VERSION, recs: [], score: {}, log: [] });

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const combo = (l: { track: string; className: string }) => `${l.track}|${l.className}`;
export function groups(laps: IntelLap[]): IntelLap[][] {
  const map = new Map<string, IntelLap[]>();
  for (const l of laps) { const list = map.get(combo(l)); if (list) list.push(l); else map.set(combo(l), [l]); }
  // Regen, Verkehr und Dreher (über 107 % der Bestzeit) verfälschen Muster
  // nass und trocken nie mischen: es zählt, was bei der letzten Runde galt (ohne Angabe = trocken)
  const same = (g: IntelLap[]) => { const now = isWet(g.reduce((a, b) => (b.id > a.id ? b : a))); return g.filter((l) => isWet(l) === now); };
  return [...map.values()].map(same).map((g) => { const best = Math.min(...g.map((l) => l.time)); return g.filter((l) => l.time <= best * 1.07 && l.samples.length > 50).sort((a, b) => a.id - b.id); }).filter((g) => g.length);
}

/** je Bremszone der Bestrunde: was die übrigen Runden dort verlieren und warum */
function zones(ref: IntelLap, laps: IntelLap[]) {
  const all = laps.filter((l) => l !== ref).map((l) => ({ id: l.id, c: corners(ref.samples, l.samples) }));
  return corners(ref.samples, ref.samples).map((z, i) => ({
    z, kmh: Math.min(...ref.samples.filter((s) => s.d >= z.from && s.d <= Math.min(z.to, z.at + 300)).map((s) => s.v)),
    rows: all.map((a) => ({ id: a.id, c: a.c[i] })).filter((r) => r.c && Number.isFinite(r.c.loss) && Math.abs(r.c.loss) < 3),
  }));
}
const VALUE = (c: Corner, code: Code) => (code === 'slowApex' ? c.minSpeedDiff : code === 'throttleLate' ? c.throttleDiff ?? 0 : c.brakeDiff ?? 0);

/** die größten wiederkehrenden Verluste einer Strecke, aus den letzten 20 Runden */
export function weaknesses(g: IntelLap[]): Weakness[] {
  if (g.length < 4) return [];
  const ref = g.reduce((a, b) => (b.time < a.time ? b : a));
  const recent = g.filter((l) => l !== ref).slice(-20);
  return zones(ref, [ref, ...recent]).flatMap(({ z, rows, kmh }) => {
    const lost = rows.filter((r) => r.c.loss > 0.05);
    if (rows.length < 3 || lost.length / rows.length < 0.5) return [];
    const loss = median(rows.map((r) => r.c.loss));
    if (loss < 0.08) return [];
    const codes = lost.flatMap((r) => r.c.findings);
    const top = [...new Set(codes)].map((c) => ({ c, n: codes.filter((x) => x === c).length })).sort((a, b) => b.n - a.n)[0];
    const code: Code = top && top.n >= lost.length * 0.4 ? top.c : 'line';
    const value = code === 'line' ? 0 : median(lost.filter((r) => r.c.findings.includes(code)).map((r) => Math.abs(VALUE(r.c, code))));
    return [{ id: `${combo(ref)}|${Math.round(z.at / 50) * 50}`, track: ref.track, className: ref.className, d: Math.round(z.at), code, loss, value: Math.round(value), seen: lost.length, of: rows.length, kmh: Math.round(kmh) }];
  }).sort((a, b) => b.loss - a.loss);
}

export interface Personal {
  laps: number; combos: number;
  /** Anteil der Kurven-Durchfahrten mit diesem Fehler */
  habits: { code: Code; share: number }[];
  /** mittlerer Verlust je Kurve nach Tempo der Kurve */
  speeds: { kind: 'slow' | 'medium' | 'fast'; loss: number; n: number }[];
  /** je Strecke und Klasse: erste gegen letzte Runden */
  progress: { track: string; className: string; laps: number; best: number; before: number; now: number; spreadBefore: number; spreadNow: number }[];
}
export function personal(laps: IntelLap[]): Personal {
  const gs = groups(laps);
  const count = new Map<Code, number>(), speed = { slow: [] as number[], medium: [] as number[], fast: [] as number[] };
  let passes = 0;
  for (const g of gs) {
    if (g.length < 3) continue;
    const ref = g.reduce((a, b) => (b.time < a.time ? b : a));
    for (const { rows, kmh } of zones(ref, g.slice(-30))) for (const r of rows) {
      passes++;
      for (const f of r.c.findings) count.set(f, (count.get(f) ?? 0) + 1);
      speed[kmh < 110 ? 'slow' : kmh < 170 ? 'medium' : 'fast'].push(Math.max(0, r.c.loss));
    }
  }
  const spread = (t: number[]) => { const m = median(t); return median(t.map((x) => Math.abs(x - m))); };
  return {
    laps: gs.reduce((a, g) => a + g.length, 0), combos: gs.length,
    habits: passes ? [...count].map(([code, n]) => ({ code, share: n / passes })).sort((a, b) => b.share - a.share) : [],
    speeds: (['slow', 'medium', 'fast'] as const).filter((k) => speed[k].length >= 10).map((kind) => ({ kind, loss: speed[kind].reduce((a, b) => a + b, 0) / speed[kind].length, n: speed[kind].length })),
    progress: gs.filter((g) => g.length >= 6).map((g) => {
      const n = Math.max(3, Math.floor(g.length / 3)), a = g.slice(0, n).map((l) => l.time), b = g.slice(-n).map((l) => l.time);
      return { track: g[0].track, className: g[0].className, laps: g.length, best: Math.min(...g.map((l) => l.time)), before: median(a), now: median(b), spreadBefore: spread(a), spreadNow: spread(b) };
    }),
  };
}

/** Erfolgskontrolle: nach 3 neuen Runden prüfen, ob der Verlust an der Stelle kleiner geworden ist. */
export function validate(memory: Memory, laps: IntelLap[], now: string): Memory {
  const m: Memory = { ...memory, recs: memory.recs.map((r) => ({ ...r })), score: { ...memory.score }, log: [...memory.log] };
  for (const r of m.recs) {
    if (r.status !== 'open') continue;
    const [track, className, d] = r.id.split('|');
    const g = groups(laps.filter((l) => l.track === track && l.className === className))[0];
    const fresh = g?.filter((l) => l.id > r.lastLap) ?? [];
    if (fresh.length < 3) continue;
    // Vergleich gegen die Bestrunde von damals, sonst verschiebt eine neue Bestzeit den Maßstab
    const older = g.filter((l) => l.id <= r.lastLap);
    if (!older.length) continue;
    const ref = older.reduce((a, b) => (b.time < a.time ? b : a));
    const zone = zones(ref, [ref, ...fresh]).find((z) => Math.abs(z.z.at - Number(d)) <= 60);
    if (!zone || zone.rows.length < 3) continue;
    r.now = median(zone.rows.map((x) => x.c.loss));
    if (Math.abs(r.now - r.loss) < 0.05) continue;
    r.status = r.now < r.loss ? 'worked' : 'failed';
    m.score[r.code] = (m.score[r.code] ?? 0) + (r.status === 'worked' ? 1 : -1);
    m.log.push({ at: now, id: r.id, code: r.code, result: r.status, before: r.loss, after: r.now });
  }
  m.log = m.log.slice(-200);
  return m;
}

/** Empfehlungen einer Strecke; neue werden gemerkt, damit ihr Erfolg später geprüft werden kann. */
export function recommend(memory: Memory, g: IntelLap[], now: string, community?: (number | null)[]): { recs: Rec[]; memory: Memory } {
  const m: Memory = { ...memory, recs: [...memory.recs] };
  const found = weaknesses(g);
  const best = g.length ? g.reduce((a, b) => (b.time < a.time ? b : a)) : null;
  const recs = found.map((w): Rec => {
    let s = m.recs.find((r) => r.id === w.id);
    // erledigt und wieder aufgetreten: neuer Versuch mit heutigem Stand
    if (!s || (s.status === 'worked' && w.loss > (s.now ?? 0) + 0.1)) {
      s = { id: w.id, code: w.code, loss: w.loss, lastLap: g[g.length - 1].id, status: 'open', since: now };
      m.recs = [...m.recs.filter((r) => r.id !== w.id), s];
    }
    let other: number | undefined;
    if (community && best) {
      // Stücke rund um die Kurve gegen das schnellste Viertel
      const from = Math.max(0, Math.floor((w.d - 100) / PIECE_M)), mine = pieces(best.samples, community.length * PIECE_M);
      const diff = [from, from + 1].reduce((sum, i) => sum + (mine[i] !== null && mine[i] !== undefined && community[i] ? mine[i]! - community[i]! : 0), 0);
      if (diff > 0.03) other = diff;
    }
    const share = w.seen / w.of;
    const confidence = w.of >= 10 && (share >= 0.7 || other) ? 'high' : w.of >= 5 && share >= 0.6 ? 'medium' : 'low';
    return { ...w, confidence, status: s.status === 'open' && s.since === now ? 'new' : s.status, now: s.now, community: other };
  });
  // was bisher geholfen hat, zählt mehr
  const weight = (r: Rec) => r.loss * (1 + 0.1 * Math.max(-3, Math.min(3, memory.score[r.code] ?? 0))) * (r.status === 'failed' ? 0.7 : 1);
  return { recs: recs.sort((a, b) => weight(b) - weight(a)).slice(0, 5), memory: { ...m, recs: m.recs.slice(-300) } };
}

/** Zeit je 150-m-Stück ab Start/Ziel; null, wo die Runde das Stück nicht abdeckt. Für den anonymen Vergleich. */
export function pieces(s: Sample[], length: number): (number | null)[] {
  const first = s[0]?.d ?? 0, last = s[s.length - 1]?.d ?? 0;
  return Array.from({ length: Math.min(200, Math.floor(length / PIECE_M)) }, (_, i) => {
    const a = i * PIECE_M, b = a + PIECE_M;
    return first <= a + 40 && last >= b - 40 ? Math.round((at(s, b, 't') - at(s, a, 't')) * 1000) / 1000 : null;
  });
}
