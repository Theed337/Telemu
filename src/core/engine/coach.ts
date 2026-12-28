/** Runden-Coach: vergleicht eine Runde mit einer schnelleren und sagt, wo was zu ändern ist. Regelbasiert, läuft lokal. */
import type { Sample } from '../types';
import { at, corners } from './analysis';

export type TipCode = 'brakeEarly' | 'brakeLate' | 'slowApex' | 'throttleLate' | 'line';
/** value: Meter (Bremsen/Gas) bzw. km/h (Kurvenspeed); d = Bremspunkt der Referenz in Metern ab Start/Ziel */
export interface Tip { n: number; d: number; loss: number; code: TipCode; value: number; x: number; z: number }
/** Ansage je Bremszone der Vergleichsrunde: Richtung, Gang und gegebenenfalls der Hinweis dazu. */
export interface Note {
  n: number; d: number; dir: 'left' | 'right' | ''; gear: number; kmh?: number; tip?: Tip;
  /** Kurve ohne Bremsen: nur Gas lupfen */
  lift?: boolean;
  /** Folgekurve kurz danach: wird mit dieser zusammen angesagt, `chained` selbst nicht mehr */
  then?: { dir: Note['dir']; gear: number; more?: Note['dir'][] }; chained?: boolean;
  /** Schikane oder Kurvenfolge: die Richtungen nach der ersten */
  more?: Note['dir'][];
}
/** Kurven näher als so viele Meter werden in einem Satz angesagt */
const CHAIN_M = 180;

/** Zusammenhängende Kurven (Schikane, Doppelkurve) aus dem Lenkverlauf. LMU: negativ = links */
export interface Bend { from: number; to: number; dirs: ('left' | 'right')[]; gear: number; kmh: number }
export function bends(ref: Sample[]): Bend[] {
  const out: (Bend & { v: number })[] = [];
  for (let i = 0; i < ref.length; i++) {
    if (Math.abs(ref[i].st) <= 0.06) continue;
    const sign = Math.sign(ref[i].st);
    let j = i, peak = 0;
    for (; j < ref.length && Math.sign(ref[j].st) === sign && Math.abs(ref[j].st) > 0.04; j++) peak = Math.max(peak, Math.abs(ref[j].st));
    const zone = ref.slice(i, j);
    i = j - 1;
    // Zucken am Lenkrad und lange, fast gerade Bögen sind keine Ansage wert
    if (peak < 0.12 || zone.at(-1)!.d - zone[0].d < 20) continue;
    const apex = zone.reduce((a, b) => (b.v < a.v ? b : a)), dir = sign < 0 ? 'left' as const : 'right' as const;
    const prev = out.at(-1);
    if (prev && zone[0].d - prev.to < 60) {
      prev.to = zone.at(-1)!.d;
      if (prev.dirs.at(-1) !== dir) prev.dirs.push(dir);
      if (apex.v < prev.v) { prev.v = apex.v; prev.gear = apex.g; prev.kmh = Math.round(apex.v); }
    } else out.push({ from: zone[0].d, to: zone.at(-1)!.d, dirs: [dir], gear: apex.g, kmh: Math.round(apex.v), v: apex.v });
  }
  return out;
}

/** Jede Kurvenfolge wird nur einmal angesagt, am ersten Bremspunkt und mit allen Richtungen. */
function byBend(notes: Note[], all: Bend[]): Note[] {
  const used = new Map<Bend, Note>(), out: Note[] = [];
  for (const n of [...notes].sort((a, b) => a.d - b.d)) {
    // die Folge, in oder vor der dieser Punkt liegt
    const bend = all.find((x) => x.to > n.d && x.from < n.d + 250);
    if (!bend) { out.push(n); continue; }
    const first = used.get(bend);
    if (first) { first.tip ??= n.tip && { ...n.tip, n: first.n }; continue; }
    const note: Note = { ...n, dir: bend.dirs[0], more: bend.dirs.slice(1), gear: bend.gear, kmh: bend.kmh };
    used.set(bend, note);
    out.push(note);
  }
  return out;
}

/** Kurven, in denen die Vergleichsrunde nur vom Gas geht: Lenkeinschlag ohne Bremszone davor. */
function liftCorners(ref: Sample[], braked: number[]): Note[] {
  const out: Note[] = [];
  for (let i = 0; i < ref.length; i++) {
    if (Math.abs(ref[i].st) <= 0.07) continue;
    let j = i;
    while (j + 1 < ref.length && Math.abs(ref[j + 1].st) > 0.05) j++;
    const from = ref[i].d, zone = ref.slice(i, j + 1), turn = ref[i].st;
    i = j;
    if (zone[zone.length - 1].d - from < 30 || braked.some((d) => d > from - 220 && d < zone[zone.length - 1].d)) continue;
    const off = ref.find((s) => s.d >= from - 120 && s.d <= zone[zone.length - 1].d && s.th < 0.7);
    if (!off || ref.some((s) => s.d >= off.d && s.d <= zone[zone.length - 1].d && s.br > 0.2)) continue;
    const apex = zone.reduce((a, b) => (b.v < a.v ? b : a));
    out.push({ n: 0, d: off.d, dir: turn < 0 ? 'left' : 'right', gear: apex.g, kmh: Math.round(apex.v), lift: true });
  }
  return out;
}

/** Bremspunkt so, wie der Fahrer ihn meist trifft: nie später als die Mitte seiner eigenen Runden. */
export function ownBrakePoints(notes: Note[], laps: Sample[][]): Note[] {
  return notes.map((n) => {
    if (n.lift) return n;
    // nicht in die Bremsung der Kurve davor greifen
    const after = Math.max(n.d - 150, ...notes.filter((x) => !x.lift && x.d < n.d).map((x) => x.d + 80));
    const mine = laps.flatMap((s) => { // nur der Beginn einer Bremsung zählt, nicht das Ausklingen der vorigen
      const hit = s.find((x, i) => x.d > after && x.d < n.d + 60 && x.br > 0.2 && i > 0 && s[i - 1].br <= 0.2); return hit ? [hit.d] : []; }).sort((a, b) => a - b);
    return mine.length < 3 ? n : { ...n, d: Math.min(n.d, mine[mine.length >> 1]) };
  });
}
export interface CoachInfo { notes: Note[]; tips: Tip[]; refTime: number; lapTime: number; refName: string; ideal?: { time: number; gain: number; laps: number; sections: number } | null }

export function coach(ref: Sample[], lap: Sample[]): Tip[] {
  return corners(ref, lap).filter((c) => c.loss > 0.05).map((c) => {
    const braking = c.at;
    const code = (c.findings[0] ?? 'line') as TipCode;
    const value = code === 'brakeEarly' || code === 'brakeLate' ? Math.abs(c.brakeDiff ?? 0)
      : code === 'slowApex' ? Math.abs(c.minSpeedDiff) : code === 'throttleLate' ? c.throttleDiff ?? 0 : c.loss;
    return { n: c.n, d: braking, loss: c.loss, code, value: code === 'line' ? Math.round(value * 100) / 100 : Math.round(value), x: at(ref, braking, 'x'), z: at(ref, braking, 'z') };
  }).sort((a, b) => b.loss - a.loss);
}

/** Der nächste Hinweis voraus (ab 30 m hinter der Position), sonst der erste der nächsten Runde. */
export function nextTip(tips: Tip[], lapDist: number, trackLength: number): { tip: Tip; metres: number } | null {
  if (!tips.length) return null;
  const ahead = (t: Tip) => (t.d >= lapDist - 30 ? t.d - lapDist : t.d - lapDist + trackLength);
  const tip = tips.reduce((a, b) => (ahead(b) < ahead(a) ? b : a));
  return { tip, metres: Math.max(0, ahead(tip)) };
}

export interface ReferenceLap { telemu: 'lap'; version: 1; track: string; className: string; vehicle: string; driver: string; time: number; trackLength: number; samples: Sample[] }
const KEYS = ['d', 't', 'v', 'th', 'br', 'st', 'g', 'rpm', 'x', 'z'] as const;

/** Prüft eine fremde Rundendatei; alles Unerwartete wird abgelehnt. */
export function parseReference(json: string): ReferenceLap {
  const fail = () => { throw new Error('err_lapfile'); };
  let r: any;
  try { r = JSON.parse(json); } catch { fail(); }
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : '');
  if (r?.telemu !== 'lap' || r.version !== 1 || !text(r.track) || !text(r.className)) fail();
  if (!(Number.isFinite(r.time) && r.time > 10 && r.time < 3600)) fail();
  if (!Array.isArray(r.samples) || r.samples.length < 50 || r.samples.length > 50000) fail();
  const samples = r.samples.map((s: any) => {
    if (!KEYS.every((k) => Number.isFinite(s?.[k]))) fail();
    return Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as Sample;
  });
  return { telemu: 'lap', version: 1, track: text(r.track), className: text(r.className), vehicle: text(r.vehicle), driver: text(r.driver), time: r.time, trackLength: Number(r.trackLength) || 0, samples };
}

export function paceNotes(ref: Sample[], lap: Sample[], tips: Tip[]): Note[] {
  const braked: Note[] = corners(ref, lap).map((c) => {
    const d = c.at;
    const zone = ref.filter((s) => s.d >= d && s.d <= Math.min(c.to, d + 300));
    const apex = zone.reduce((a, b) => (b.v < a.v ? b : a), zone[0]);
    // erste deutliche Lenkbewegung: bei Schikanen zählt die Einfahrt. LMU: negativ = links
    const turn = zone.find((s) => Math.abs(s.st) > 0.08)?.st ?? 0;
    return { n: c.n, d, dir: turn < 0 ? 'left' as const : turn > 0 ? 'right' as const : '' as const, gear: apex?.g ?? 0, kmh: apex ? Math.round(apex.v) : 0, tip: tips.find((t) => t.n === c.n) };
  });
  return chain(byBend([...braked, ...liftCorners(ref, braked.map((n) => n.d))], bends(ref)));
}

export function chain(notes: Note[]): Note[] {
  const sorted = [...notes].sort((a, b) => a.d - b.d).map((n, i) => ({ ...n, n: n.tip ? n.n : n.n || 100 + i, then: undefined as Note['then'], chained: false }));
  for (let i = 1; i < sorted.length; i++) {
    const before = sorted[i - 1];
    if (sorted[i].d - before.d < CHAIN_M && !before.chained) { before.then = { dir: sorted[i].dir, gear: sorted[i].gear, ...(sorted[i].more?.length ? { more: sorted[i].more } : {}) }; sorted[i].chained = true; }
  }
  return sorted;
}

/** Nächste Bremszone samt Metern bis zum Bremspunkt; bleibt bis 40 m danach stehen. */
export function nextNote(notes: Note[], lapDist: number, trackLength: number): { note: Note; metres: number } | null {
  const ahead = (n: Note) => { const d = n.d - lapDist; return d >= -40 ? d : d + trackLength; };
  if (!notes.length) return null;
  const note = notes.reduce((a, b) => (ahead(b) < ahead(a) ? b : a));
  return { note, metres: ahead(note) };
}

/** Welche Bremszone jetzt angesagt werden soll: leadS Sekunden vor dem Bremspunkt. */
export function dueNote(notes: Note[], lapDist: number, speedKmh: number, trackLength: number, leadS = 6): Note | null {
  const lead = Math.max(120, (speedKmh / 3.6) * leadS);
  return notes.find((n) => {
    if (n.chained) return false;
    const ahead = n.d >= lapDist ? n.d - lapDist : n.d - lapDist + trackLength;
    return ahead > 0 && ahead <= lead;
  }) ?? null;
}
