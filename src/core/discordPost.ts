/** Fahrbericht als Discord-Nachricht. Es geht nur an eine Webhook-Adresse, die der Nutzer selbst einträgt. */
export const webhookOk = (url: string) => /^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(url);

export interface Result { track: string; className: string; vehicle: string; laps: number; clean: number; best: number | null; before: number | null }
const lap = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;

export function resultMessage(r: Result, lang: 'de' | 'en') {
  const de = lang === 'de', diff = r.best && r.before ? r.best - r.before : null;
  const lines = [
    `**${r.track}** · ${r.className} · ${r.vehicle}`,
    `${de ? 'Beste Runde' : 'Best lap'}: ${r.best ? lap(r.best) : '–'}${diff === null ? '' : ` (${diff < 0 ? '−' : '+'}${Math.abs(diff).toFixed(3)} s ${de ? 'zu vorher' : 'vs before'})`}`,
    `${de ? 'Runden' : 'Laps'}: ${r.laps} (${r.clean} ${de ? 'sauber' : 'clean'})`,
  ];
  // Namen aus dem Spiel sollen niemanden anpingen können
  return { username: 'Telemu', content: lines.join('\n').slice(0, 1900), allowed_mentions: { parse: [] as string[] } };
}
