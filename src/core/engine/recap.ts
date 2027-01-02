/** Rückblick und Erfolge, allein aus dem eigenen Archiv. Demo- und fremde Runden gehören nicht hinein. */
import type { ProfileLap } from './profile';

export interface RecapSession { id: number; started: string; track: string; type: string; vehicle: string; classPlace: number; source: string }
export interface Recap {
  period: string; laps: number; km: number; sec: number; sessions: number; days: number; tracks: number; cars: number;
  topTrack: { name: string; laps: number; best: number | null } | null; topCar: { name: string; laps: number } | null;
  bigDay: { date: string; laps: number; km: number } | null; longest: { date: string; track: string; laps: number } | null;
  improved: { track: string; gain: number; from: number; to: number } | null;
  clean: number | null; type: 'night' | 'morning' | 'day' | 'evening' | null; month: number | null;
}
export interface Achievement { id: string; group: 'distance' | 'laps' | 'explore' | 'skill' | 'race' | 'fun'; tier: number; goal: number; value: number; done: string | null }

const count = <T,>(list: T[], key: (x: T) => string) => list.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map<string, number>());
const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0];
const day = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const km = (l: ProfileLap[]) => l.reduce((a, x) => a + (x.trackLength ?? 0), 0) / 1000;
const good = (l: ProfileLap): l is ProfileLap & { time: number } => l.valid && !l.pit && !!l.time;
const own = (sessions: RecapSession[]) => sessions.filter((s) => !['demo', 'reference', 'imported'].includes(s.source));

/** Zeiträume, in denen gefahren wurde: Jahre und Monate, neueste zuerst, dann „all“ */
export function periods(laps: ProfileLap[]): string[] {
  const days = laps.map((l) => day(l.started));
  const uniq = (n: number) => [...new Set(days.map((d) => d.slice(0, n)))].sort().reverse();
  return laps.length ? [...uniq(4), ...uniq(7), 'all'] : [];
}

export function recap(all: ProfileLap[], period: string): Recap {
  const laps = period === 'all' ? all : all.filter((l) => day(l.started).startsWith(period));
  const tracks = count(laps, (l) => l.track), cars = count(laps, (l) => l.vehicle);
  const byDay = count(laps, (l) => day(l.started)), bySession = count(laps, (l) => String(l.sessionId));
  const t = top(tracks), c = top(cars), d = top(byDay), s = top(bySession), months = top(count(laps, (l) => day(l.started).slice(5, 7)));
  const best = (list: ProfileLap[]) => list.filter(good).reduce<number | null>((b, l) => (b === null || l.time < b ? l.time : b), null);

  // größter Fortschritt: Bestzeit des ersten Tages gegen die beste Zeit danach, je Strecke und Klasse
  let improved: Recap['improved'] = null;
  const combos = new Map<string, (ProfileLap & { time: number })[]>();
  for (const l of laps.filter(good)) { const k = `${l.track}|${l.className}`; combos.set(k, [...(combos.get(k) ?? []), l]); }
  for (const g of combos.values()) {
    const first = day(g[0].started), from = Math.min(...g.filter((l) => day(l.started) === first).map((l) => l.time)), to = Math.min(...g.map((l) => l.time));
    if (from - to > (improved?.gain ?? 0.05)) improved = { track: g[0].track, gain: from - to, from, to };
  }
  const hours = count(laps, (l) => { const h = new Date(l.started).getHours(); return h < 5 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : h < 23 ? 'evening' : 'night'; });
  const flying = laps.filter((l) => !l.pit);
  const first = (key: string) => laps.find((l) => String(l.sessionId) === key)!;
  return {
    period, laps: laps.length, km: km(laps), sec: laps.reduce((a, l) => a + (l.time ?? 0), 0), sessions: bySession.size, days: byDay.size, tracks: tracks.size, cars: cars.size,
    topTrack: t ? { name: t[0], laps: t[1], best: best(laps.filter((l) => l.track === t[0])) } : null,
    topCar: c ? { name: c[0], laps: c[1] } : null,
    bigDay: d ? { date: d[0], laps: d[1], km: km(laps.filter((l) => day(l.started) === d[0])) } : null,
    longest: s ? { date: day(first(s[0]).started), track: first(s[0]).track, laps: s[1] } : null,
    improved, clean: flying.length >= 10 ? flying.filter((l) => l.valid).length / flying.length : null,
    type: (top(hours)?.[0] as Recap['type']) ?? null, month: period.length === 4 && months ? Number(months[0]) : null,
  };
}

/** Erfolge: `done` ist der Tag, an dem das Ziel zum ersten Mal erreicht war. Laps in Fahr-Reihenfolge. */
export function achievements(laps: ProfileLap[], sessions: RecapSession[]): Achievement[] {
  const out: Achievement[] = [];
  /** Wert wächst Runde für Runde; Ziele als Stufen */
  const ladder = (id: string, group: Achievement['group'], goals: number[], step: () => (l: ProfileLap) => number) => {
    const next = step(), done: (string | null)[] = goals.map(() => null);
    let value = 0;
    for (const l of laps) {
      value = Math.max(value, next(l));
      goals.forEach((g, i) => { if (!done[i] && value >= g - 1e-9) done[i] = day(l.started); });
    }
    goals.forEach((goal, i) => out.push({ id, group, tier: i + 1, goal, value: Math.min(value, goal), done: done[i] }));
  };
  ladder('km', 'distance', [100, 500, 1000, 5000], () => { let s = 0; return (l) => (s += (l.trackLength ?? 0) / 1000); });
  ladder('hours', 'distance', [1, 10, 50, 100], () => { let s = 0; return (l) => (s += (l.time ?? 0) / 3600); });
  ladder('laps', 'laps', [10, 100, 500, 2000], () => { let n = 0; return () => ++n; });
  ladder('tracks', 'explore', [3, 8, 15], () => { const s = new Set<string>(); return (l) => s.add(l.track).size; });
  ladder('cars', 'explore', [2, 5, 15], () => { const s = new Set<string>(); return (l) => s.add(l.vehicle).size; });
  // saubere Runden in Folge (Boxenrunden unterbrechen nicht)
  ladder('clean', 'skill', [5, 15, 40], () => { let n = 0; return (l) => (l.pit ? n : (n = l.valid ? n + 1 : 0)); });
  // fünf Runden einer Sitzung innerhalb von 1 s, 0,5 s, 0,25 s
  for (const [i, width] of [1, 0.5, 0.25].entries()) {
    const times = new Map<number, number[]>();
    let done: string | null = null;
    for (const l of laps) {
      if (done || !good(l)) continue;
      const list = [...(times.get(l.sessionId) ?? []), l.time].slice(-5);
      times.set(l.sessionId, list);
      if (list.length === 5 && Math.max(...list) - Math.min(...list) <= width) done = day(l.started);
    }
    out.push({ id: 'steady', group: 'skill', tier: i + 1, goal: width, value: done ? width : 0, done });
  }
  // so viel schneller als am ersten Tag auf derselben Strecke
  ladder('faster', 'skill', [1, 3, 6], () => {
    const start = new Map<string, { day: string; best: number }>();
    return (l) => {
      if (!good(l)) return 0;
      const k = `${l.track}|${l.className}`, s = start.get(k);
      if (!s) { start.set(k, { day: day(l.started), best: l.time }); return 0; }
      if (s.day === day(l.started)) { s.best = Math.min(s.best, l.time); return 0; }
      return s.best - l.time;
    };
  });
  ladder('session', 'fun', [15, 30, 60], () => { const m = new Map<number, number>(); return (l) => { m.set(l.sessionId, (m.get(l.sessionId) ?? 0) + 1); return m.get(l.sessionId)!; }; });
  ladder('streak', 'fun', [3, 7, 14], () => {
    let last = 0, n = 0;
    return (l) => { const d = Math.round(new Date(day(l.started)).getTime() / 86_400_000); if (d !== last) { n = d === last + 1 ? n + 1 : 1; last = d; } return n; };
  });
  ladder('night', 'fun', [1], () => (l) => (new Date(l.started).getHours() < 5 ? 1 : 0));

  const races = own(sessions).filter((s) => s.type === 'race' && laps.filter((l) => l.sessionId === s.id).length >= 3).sort((a, b) => a.id - b.id);
  const race = (id: string, goal: number, fits: (s: RecapSession) => boolean) => {
    const hits = races.filter(fits);
    out.push({ id, group: 'race', tier: 1, goal, value: Math.min(hits.length, goal), done: hits[goal - 1] ? day(hits[goal - 1].started) : null });
  };
  race('races', 1, () => true); race('races10', 10, () => true);
  race('podium', 1, (s) => s.classPlace >= 1 && s.classPlace <= 3); race('win', 1, (s) => s.classPlace === 1);
  return out;
}
