/** Wo ein Overlay-Fenster erscheint: immer sichtbar auf einem Bildschirm. */
export interface Rect { x: number; y: number; width: number; height: number }

const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** Gespeicherte Position gilt nur, wenn ein brauchbares Stück davon auf einem Bildschirm liegt. */
export const visible = (b: Rect, screens: Rect[]): boolean => screens.some((s) => overlap(b, s) >= Math.min(60 * 60, b.width * b.height));

/** Der Bildschirm, auf dem die meisten schon platzierten Overlays liegen (dort läuft das Spiel), sonst der Hauptbildschirm. */
export function gameScreen(placed: Rect[], screens: Rect[], primary: Rect): Rect {
  const count = (s: Rect) => placed.filter((b) => overlap(b, s) > (b.width * b.height) / 2).length;
  return screens.reduce((best, s) => (count(s) > count(best) ? s : best), primary);
}

/** Startplatz für ein neues Overlay. Die Ideallinie kommt unten in die Mitte, alles andere versetzt ins Raster. */
export function startBounds(id: string, index: number, width: number, height: number, area: Rect): Rect {
  const w = Math.min(width, area.width), h = Math.min(height, area.height);
  if (id === 'line') return { x: area.x + Math.round((area.width - w) / 2), y: area.y + Math.max(0, area.height - h - 40), width: w, height: h };
  if (id === 'pit') return { x: area.x + Math.round((area.width - w) / 2), y: area.y + Math.round((area.height - h) * 0.35), width: w, height: h };
  if (id === 'offset') return { x: area.x + Math.round((area.width - w) / 2), y: area.y + Math.round((area.height - h) * 0.2), width: w, height: h };
  const cols = Math.max(1, Math.floor((area.width - 40) / 380)), rows = Math.max(1, Math.floor((area.height - 40) / 280));
  const cell = index % (cols * rows), shift = Math.floor(index / (cols * rows)) * 30;
  const at = (start: number, size: number, own: number, pos: number) => Math.min(start + pos, start + size - own);
  return { x: at(area.x, area.width, w, 40 + (cell % cols) * 380 + shift), y: at(area.y, area.height, h, 40 + Math.floor(cell / cols) * 280 + shift), width: w, height: h };
}
