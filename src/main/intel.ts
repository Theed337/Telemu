/** Verbindet die drei Quellen: eigene Runden, anonymer Community-Vergleich, Wissensdatenbank mit LMU-Meldungen. */
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_VERSION, emptyMemory, groups, personal, recommend, validate, type IntelLap, type Memory } from '../core/engine/intelligence';
import { condReport } from '../core/engine/conditions';
import { outdated, parseKnowledge, parseNews, type Entry, type News } from '../core/knowledge';
import { TRACK_NOTES, noteFor } from '../core/trackNotes';

const KNOWLEDGE = 'https://raw.githubusercontent.com/Theed337/Telemu/main/knowledge/knowledge.json';
// offizielle Steam-Schnittstelle für Meldungen zum Spiel, ohne Schlüssel
const NEWS = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2399420&count=12&maxlength=1&feeds=steam_community_announcements';
export interface Bench { drivers: number; avg?: number; p25?: number | null; p10?: number | null; p5?: number | null; pieces?: (number | null)[] }

const builtin = (): Entry[] => TRACK_NOTES.map((n) => ({ id: 'guide-' + n.id, track: n.id, title: `Streckenguide ${n.name}`, tips: n.tips, source: 'NeotraceMK2 (YouTube)', url: `https://www.youtube.com/watch?v=${n.video}`, checked: '2027-01-02' }));

export function createIntel(dir: string, laps: () => IntelLap[], query: (a: string, d: Record<string, unknown>) => Promise<any>, view: () => unknown, log: (e: unknown) => void) {
  const file = join(dir, 'intelligence.json'), cacheFile = join(dir, 'knowledge-cache.json');
  let memory: Memory = emptyMemory();
  try { if (existsSync(file)) { const m = JSON.parse(readFileSync(file, 'utf8')); if (Array.isArray(m.recs) && Array.isArray(m.log)) memory = { ...emptyMemory(), ...m, engine: ENGINE_VERSION }; } } catch (e) {
    log(e);
    // kaputte Datei: Sicherung vom letzten Start nehmen
    try { memory = JSON.parse(readFileSync(file + '.bak', 'utf8')); } catch { /* neu beginnen */ }
  }
  try { if (existsSync(file)) copyFileSync(file, file + '.bak'); } catch (e) { log(e); }
  const save = () => { try { writeFileSync(file + '.tmp', JSON.stringify(memory)); renameSync(file + '.tmp', file); } catch (e) { log(e); } };

  let cache: { entries: Entry[]; news: News[]; at: string } = { entries: [], news: [], at: '' };
  try { if (existsSync(cacheFile)) cache = { ...cache, ...JSON.parse(readFileSync(cacheFile, 'utf8')) }; } catch (e) { log(e); }
  async function get(url: string) {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > 1_000_000) throw new Error('tooLarge');
    return JSON.parse(text);
  }
  async function refresh() {
    let ok = false;
    try { const e = parseKnowledge(await get(KNOWLEDGE)); if (e.length) { cache.entries = e; ok = true; } } catch (e) { log(e); }
    try { const n = parseNews(await get(NEWS)); if (n.length) { cache.news = n; ok = true; } } catch (e) { log(e); }
    if (ok) { cache.at = new Date().toISOString(); try { writeFileSync(cacheFile, JSON.stringify(cache)); } catch (e) { log(e); } }
  }
  setTimeout(() => void refresh(), 5000);
  setInterval(() => void refresh(), 6 * 3600_000);

  async function report(key: string) {
    const all = laps(), gs = groups(all).sort((a, b) => b[b.length - 1].id - a[a.length - 1].id);
    const now = new Date().toISOString();
    memory = validate(memory, all, now);
    const g = gs.find((x) => `${x[0].track}|${x[0].className}` === key) ?? gs[0];
    let bench: { all: Bench; car: Bench; updated: number } | null = null, benchError = '';
    if (g) {
      const got = await query('bench', { track: g[0].track, cls: g[0].className, car: g[g.length - 1].vehicle }).catch(() => ({ error: 'offline' }));
      if (got?.all) bench = got; else benchError = got?.error === 'unknown' ? 'server' : got?.error === 'auth' ? 'account' : 'offline';
    }
    const result = g ? recommend(memory, g, now, bench?.all.pieces) : { recs: [], memory };
    memory = result.memory;
    save();
    const entries = cache.entries.length ? cache.entries : builtin();
    const note = g && noteFor(g[0].track);
    return {
      version: ENGINE_VERSION,
      combos: gs.map((x) => ({ key: `${x[0].track}|${x[0].className}`, track: x[0].track, className: x[0].className, laps: x.length })),
      key: g ? `${g[0].track}|${g[0].className}` : '',
      cond: condReport(g ?? []), personal: personal(all), recs: result.recs, best: g ? Math.min(...g.map((l) => l.time)) : null,
      community: { bench, error: benchError, view: !!view() },
      research: { at: cache.at, news: cache.news.slice(0, 8), entries: entries.map((e) => ({ ...e, old: outdated(e, cache.news), here: !!note && e.track === note.id })).sort((a, b) => Number(b.here) - Number(a.here)) },
      log: memory.log.slice(-10).reverse(),
      open: memory.recs.filter((r) => r.status === 'open').length,
    };
  }
  const known = (url: string) => /^https:\/\//.test(url) && [...cache.entries, ...builtin(), ...cache.news].some((x) => x.url === url);
  return { report, refresh, known };
}
export type IntelReport = Awaited<ReturnType<ReturnType<typeof createIntel>['report']>>;
