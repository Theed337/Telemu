/** Trefferprüfung und Griffe für gedrehte Elemente des Lackierungs-Editors. */
export interface Box { x: number; y: number; w: number; h: number; rot: number }

/** Punkt (px, py) in das gedrehte Koordinatensystem des Elements umrechnen. */
export function local(b: Box, px: number, py: number): [number, number] {
  const a = (-b.rot * Math.PI) / 180, dx = px - b.x, dy = py - b.y;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}
export function inside(b: Box, px: number, py: number, min = 20) {
  const [lx, ly] = local(b, px, py);
  return Math.abs(lx) <= Math.max(b.w / 2, min) && Math.abs(ly) <= Math.max(b.h / 2, min);
}
function world(b: Box, lx: number, ly: number): [number, number] {
  const a = (b.rot * Math.PI) / 180;
  return [b.x + lx * Math.cos(a) - ly * Math.sin(a), b.y + lx * Math.sin(a) + ly * Math.cos(a)];
}
/** Dreh-Griff oberhalb, Größen-Griff unten rechts. `gap` = Abstand des Dreh-Griffs. */
export const handles = (b: Box, gap: number) => ({ rotate: world(b, 0, -b.h / 2 - gap), scale: world(b, b.w / 2, b.h / 2) });

export function handleAt(b: Box, px: number, py: number, gap: number, radius: number): 'rotate' | 'scale' | null {
  const h = handles(b, gap);
  if (Math.hypot(px - h.rotate[0], py - h.rotate[1]) <= radius) return 'rotate';
  if (Math.hypot(px - h.scale[0], py - h.scale[1]) <= radius) return 'scale';
  return null;
}
/** Winkel vom Mittelpunkt zum Zeiger (0° = nach oben), optional in 15°-Schritten. */
export function angleTo(b: Box, px: number, py: number, snap: boolean) {
  let deg = (Math.atan2(py - b.y, px - b.x) * 180) / Math.PI + 90;
  if (deg > 180) deg -= 360;
  return snap ? Math.round(deg / 15) * 15 : Math.round(deg);
}
