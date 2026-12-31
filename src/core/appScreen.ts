/** Ausgewählte Programme beim Öffnen auf einen gewählten Bildschirm holen. Ab Werk aus. */
export interface AppScreenSettings { on: boolean; display: number; apps: string[] }
export const APP_SCREEN_DEFAULT: AppScreenSettings = { on: false, display: -1, apps: [] };
export interface OpenWindow { handle: number; exe: string; title: string }

/** Angehakte Programme, deren Fenster beim letzten Blick noch nicht zu sehen war (neu geöffnet oder aus dem Infobereich geholt). */
export function toMove(windows: OpenWindow[], seen: ReadonlySet<number>, apps: string[]): OpenWindow[] {
  return windows.filter((w) => !seen.has(w.handle) && apps.includes(w.exe));
}
/** Liste zum Anhaken: was gerade offen ist, dazu alles schon Angehakte. */
export function programList(windows: OpenWindow[], apps: string[]): { exe: string; title: string; open: boolean; on: boolean }[] {
  const out = new Map<string, { exe: string; title: string; open: boolean; on: boolean }>();
  for (const w of windows) if (!out.has(w.exe)) out.set(w.exe, { exe: w.exe, title: w.title, open: true, on: apps.includes(w.exe) });
  for (const exe of apps) if (!out.has(exe)) out.set(exe, { exe, title: '', open: false, on: true });
  return [...out.values()].sort((a, b) => a.exe.localeCompare(b.exe));
}
