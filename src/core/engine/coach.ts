/** Runden-Coach: vergleicht eine Runde mit einer schnelleren und sagt, wo was zu ändern ist. Regelbasiert, läuft lokal. */
import type { Sample } from '../types';
import { at, corners } from './analysis';

export type TipCode = 'brakeEarly' | 'brakeLate' | 'slowApex' | 'throttleLate' | 'line';
/** value: Meter (Bremsen/Gas) bzw. km/h (Kurvenspeed); d = Bremspunkt der Referenz in Metern ab Start/Ziel */
export interface Tip { n: number; d: number; loss: number; code: TipCode; value: number; x: number; z: number }
/** Ansage je Bremszone der Vergleichsrunde: Richtung, Gang und gegebenenfalls der Hinweis dazu. */
export interface Note { n: number; d: number; dir: 'left' | 'right' | ''; gear: number; kmh?: number; tip?: Tip }
export interface CoachInfo { notes: Note[]; tips: Tip[]; refTime: number; lapTime: number; refName: string; ideal?: { time: number; gain: number; laps: number; sections: number } | null }

export function coach(ref: Sample[], lap: Sample[]): Tip[] {
  return corners(ref, lap).filter((c) => c.loss > 0.05).map((c) => {
    const braking = ref.find((s) => s.d >= c.from && s.br > 0.2)?.d ?? c.from + 100;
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
  return corners(ref, lap).map((c) => {
    const d = ref.find((s) => s.d >= c.from && s.br > 0.2)?.d ?? c.from + 100;
    const zone = ref.filter((s) => s.d >= d && s.d <= Math.min(c.to, d + 300));
    const apex = zone.reduce((a, b) => (b.v < a.v ? b : a), zone[0]);
    // erste deutliche Lenkbewegung: bei Schikanen zählt die Einfahrt. LMU: negativ = links
    const turn = zone.find((s) => Math.abs(s.st) > 0.08)?.st ?? 0;
    return { n: c.n, d, dir: turn < 0 ? 'left' as const : turn > 0 ? 'right' as const : '' as const, gear: apex?.g ?? 0, kmh: apex ? Math.round(apex.v) : 0, tip: tips.find((t) => t.n === c.n) };
  });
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
    const ahead = n.d >= lapDist ? n.d - lapDist : n.d - lapDist + trackLength;
    return ahead > 0 && ahead <= lead;
  }) ?? null;
}
