/** Fahrerprofil aus dem eigenen Archiv. Eigene Bewertung, kein offizielles LMU-Rating. Demo-Daten zählen nie. */
export interface ProfileLap { sessionId: number; started: string; track: string; className: string; vehicle: string; trackLength: number | null; time: number | null; valid: boolean; pit: boolean }
export interface Scores { consistency: number | null; clean: number | null; pace: number | null; total: number | null }
export interface Profile {
  sessions: number; laps: number; km: number; driveSec: number; scores: Scores;
  records: { track: string; className: string; vehicle: string; best: number; laps: number; date: string }[];
  history: { sessionId: number; started: string; track: string; scores: Scores }[];
}
export const MIN_LAPS = 5;
const clamp = (v: number) => Math.round(Math.max(0, Math.min(100, v)));
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const key = (l: ProfileLap) => `${l.track}\u0000${l.className}`;

function score(laps: ProfileLap[], best: Map<string, number>): Scores {
  const flying = laps.filter((l) => !l.pit);
  const consistency: number[] = [], pace: number[] = [], weights: number[] = [];
  const groups = new Map<string, number[]>();
  for (const l of flying) if (l.valid && l.time) { const list = groups.get(key(l)); if (list) list.push(l.time); else groups.set(key(l), [l.time]); }
  for (const [k, times] of groups) {
    // Ausreißer (Dreher, Verkehr) über 107 % des Medians zählen nicht
    const limit = median(times) * 1.07, used = times.filter((t) => t <= limit);
    if (used.length < MIN_LAPS) continue;
    const avg = mean(used), dev = Math.sqrt(mean(used.map((t) => (t - avg) ** 2)));
    consistency.push((100 - (dev / avg) * 4000) * used.length);
    pace.push((100 - (median(used) / best.get(k)! - 1) * 2500) * used.length);
    weights.push(used.length);
  }
  const n = weights.reduce((a, b) => a + b, 0);
  const c = n ? clamp(consistency.reduce((a, b) => a + b, 0) / n) : null;
  const p = n ? clamp(pace.reduce((a, b) => a + b, 0) / n) : null;
  const clean = flying.length >= MIN_LAPS ? clamp((flying.filter((l) => l.valid).length / flying.length) * 100) : null;
  return { consistency: c, clean, pace: p, total: c !== null && p !== null && clean !== null ? clamp((c + p + clean) / 3) : null };
}

export function buildProfile(laps: ProfileLap[]): Profile {
  const best = new Map<string, number>();
  const records = new Map<string, Profile['records'][number]>();
  const sessions = new Map<number, ProfileLap[]>();
  for (const l of laps) {
    const own = sessions.get(l.sessionId); if (own) own.push(l); else sessions.set(l.sessionId, [l]);
    if (!l.valid || l.pit || !l.time) continue;
    best.set(key(l), Math.min(best.get(key(l)) ?? Infinity, l.time));
    const r = records.get(key(l));
    if (!r) records.set(key(l), { track: l.track, className: l.className, vehicle: l.vehicle, best: l.time, laps: 1, date: l.started });
    else { r.laps++; if (l.time < r.best) { r.best = l.time; r.vehicle = l.vehicle; r.date = l.started; } }
  }
  return {
    sessions: sessions.size, laps: laps.length,
    km: laps.reduce((a, l) => a + (l.trackLength ?? 0), 0) / 1000,
    driveSec: laps.reduce((a, l) => a + (l.time ?? 0), 0),
    scores: score(laps, best),
    records: [...records.values()].sort((a, b) => a.track.localeCompare(b.track) || a.className.localeCompare(b.className)),
    history: [...sessions].map(([sessionId, own]) => ({ sessionId, started: own[0].started, track: own[0].track, scores: score(own, best) })).sort((a, b) => a.sessionId - b.sessionId),
  };
}
