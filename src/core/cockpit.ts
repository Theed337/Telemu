/** Cockpit-Bildschirm: Dashboard und Live-Bilder anderer Fenster auf einem eigenen Monitor. */
export type CockpitLayout = 'dash' | 'split' | 'video' | 'apps';
export const LAYOUTS: CockpitLayout[] = ['dash', 'split', 'video', 'apps'];
/** Anteil der Höhe fürs Dashboard; der Rest gehört den Fenstern. */
export const DASH_SHARE: Record<CockpitLayout, number> = { dash: 1, split: 0.58, video: 0.28, apps: 0 };
export interface Rect { x: number; y: number; width: number; height: number }
/** Plätze der Fenster unter dem Dashboard, nebeneinander. */
export function slotRects(area: Rect, layout: CockpitLayout, count: number): Rect[] {
  const top = Math.round(area.height * DASH_SHARE[layout]), height = area.height - top;
  if (count < 1 || height < 1) return [];
  return Array.from({ length: count }, (_, i) => {
    const x = Math.round((area.width * i) / count);
    return { x: area.x + x, y: area.y + top, width: Math.round((area.width * (i + 1)) / count) - x, height };
  });
}
/** Gemerktes Fenster; die Kennung ändert sich beim Neustart, Titel oft mit dem Inhalt. */
export interface CockpitSlot { id: string; name: string; exe: string }
/** real: die echten Fenster an ihren Platz legen (bedienbar), sonst nur ihr Live-Bild zeigen */
export interface CockpitSettings { on: boolean; display: number; layout: CockpitLayout; real: boolean; slots: (CockpitSlot | null)[] }
export const COCKPIT_DEFAULT: CockpitSettings = { on: false, display: -1, layout: 'split', real: true, slots: [null, null] };
export interface WindowInfo { id: string; name: string }

/** `tasklist /V /FO CSV /NH`: Programmdatei je Fenstertitel. */
export function parseTasks(csv: string): { exe: string; title: string }[] {
  const out: { exe: string; title: string }[] = [];
  for (const line of csv.split(/\r?\n/)) {
    const cells = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]);
    const title = cells.at(-1) ?? '';
    if (cells.length >= 9 && title && title !== 'N/A' && title !== 'Nicht zutreffend') out.push({ exe: cells[0].toLowerCase(), title });
  }
  return out;
}
export const exeOf = (name: string, tasks: { exe: string; title: string }[]) => tasks.find((x) => x.title === name)?.exe ?? '';

/** Fenster wiederfinden: gleiche Kennung, gleicher Titel, gleiches Programm, gleiche Endung („… - Discord“). */
export function matchWindow(slot: CockpitSlot, windows: WindowInfo[], tasks: { exe: string; title: string }[] = []): WindowInfo | null {
  const tail = (s: string) => (s.includes(' - ') ? s.slice(s.lastIndexOf(' - ')) : '');
  return windows.find((w) => w.id === slot.id && (!slot.exe || !tasks.length || exeOf(w.name, tasks) === slot.exe))
    ?? windows.find((w) => w.name === slot.name)
    ?? (slot.exe ? windows.find((w) => exeOf(w.name, tasks) === slot.exe) : undefined)
    ?? (tail(slot.name) ? windows.find((w) => tail(w.name) === tail(slot.name)) : undefined)
    ?? null;
}
