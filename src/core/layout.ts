/** Kachel-Layout: Maße in Rastereinheiten (12 Spalten), frei auch zwischen den Linien; eingerastet ohne Überlappungen. */
export interface Box { id: string; x: number; y: number; w: number; h: number }
export const COLS = 12, MIN_W = 2, MIN_H = 3, MAX_H = 40;

const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const num = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v * 1000) / 1000 || 0));
export const clamp = (b: Box): Box => {
  const w = num(b.w, MIN_W, COLS);
  return { id: b.id, w, h: num(b.h, MIN_H, MAX_H), x: num(b.x, 0, COLS - w), y: num(b.y, 0, 10_000) };
};

/** Reiht Kacheln zeilenweise auf; alle einer Zeile werden gleich hoch. */
export function flow(list: { id: string; w: number; h: number }[]): Box[] {
  const out: Box[] = [];
  let row: Box[] = [], x = 0, y = 0;
  const close = () => {
    const h = Math.max(0, ...row.map((b) => b.h));
    out.push(...row.map((b) => ({ ...b, h })));
    y += h; x = 0; row = [];
  };
  for (const t of list) {
    if (x + t.w > COLS) close();
    row.push({ id: t.id, x, y, w: t.w, h: t.h });
    x += t.w;
  }
  close();
  return out;
}

/** Die Kachel `fixed` behält ihren Platz, alle überlappenden rücken nach unten. */
export function arrange(boxes: Box[], fixed: string): Box[] {
  const placed = boxes.filter((b) => b.id === fixed).map(clamp);
  for (const b of boxes.filter((x) => x.id !== fixed).map(clamp).sort((a, c) => a.y - c.y || a.x - c.x)) {
    let other: Box | undefined;
    while ((other = placed.find((p) => hits(p, b)))) b.y = other.y + other.h;
    placed.push(b);
  }
  // Reihenfolge beibehalten, damit die Anzeige stabil bleibt
  return boxes.map((b) => placed.find((p) => p.id === b.id)!);
}
