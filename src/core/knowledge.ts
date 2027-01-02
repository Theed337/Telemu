/** Wissensdatenbank: eigene Kurzfassungen mit Quelle und Link. Neue Einträge kommen über die Datei knowledge/knowledge.json im Telemu-Repo. */
export interface Entry { id: string; track: string; title: string; tips: string[]; source: string; url: string; checked: string }
export interface News { title: string; date: string; url: string; update: boolean }
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
/** Inhalt von außen: streng prüfen, nur https-Links zu bekannten Seiten */
const safeUrl = (v: unknown) => (typeof v === 'string' && /^https:\/\/(www\.youtube\.com|youtu\.be|steamcommunity\.com|store\.steampowered\.com|steamstore-a\.akamaihd\.net|guide\.lemansultimate\.com|www\.lemansultimate\.com|lmulaptimes\.com)\/[^\s"<>]*$/.test(v) ? v.slice(0, 500) : '');
export function parseKnowledge(json: unknown): Entry[] {
  const list = (json as { entries?: unknown })?.entries;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 500).flatMap((e: any) => {
    const entry = { id: str(e?.id, 60), track: str(e?.track, 60), title: str(e?.title, 80), tips: Array.isArray(e?.tips) ? e.tips.slice(0, 12).map((x: unknown) => str(x, 300)).filter(Boolean) : [], source: str(e?.source, 80), url: safeUrl(e?.url), checked: /^\d{4}-\d{2}-\d{2}$/.test(e?.checked) ? e.checked : '' };
    return entry.id && entry.title && entry.url && entry.tips.length ? [entry] : [];
  });
}
/** Meldungen von Steam; `update` = klingt nach Spiel-Update */
export function parseNews(json: unknown): News[] {
  const list = (json as any)?.appnews?.newsitems;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).flatMap((n: any) => {
    const title = str(n?.title, 150), url = typeof n?.url === 'string' && /^https:\/\/[^\s"<>]+$/.test(n.url) ? n.url.slice(0, 500) : '';
    return title && url && Number.isFinite(n?.date) ? [{ title, url, date: new Date(n.date * 1000).toISOString().slice(0, 10), update: /update|patch|hotfix|release notes|\bv\d/i.test(title) }] : [];
  });
}
/** Eintrag wurde geprüft, bevor das letzte Update kam */
export const outdated = (e: Entry, news: News[]) => { const last = news.filter((n) => n.update).map((n) => n.date).sort().at(-1); return !!last && !!e.checked && e.checked < last; };
