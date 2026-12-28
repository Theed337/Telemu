/** Ideallinie voraus: ein Ausschnitt der Vergleichsrunde samt Gas/Lupfen/Bremsen. */
import type { Sample } from '../types';

/** k: 0 Gas, 1 lupfen, 2 bremsen */
export interface LinePoint { x: number; z: number; k: 0 | 1 | 2 }
/** `here`: Stelle der Ausschnittliste, an der das Auto gerade ist */
export interface LineView { points: LinePoint[]; here: number }
const BACK = 40, AHEAD = 180, STEP = 4;

export function lineAhead(ref: Sample[], lapDist: number, trackLength: number): LineView | null {
  if (ref.length < 50) return null;
  const length = trackLength || ref[ref.length - 1].d;
  const near = ref.map((s) => {
    // Abstand entlang der Runde, über Start/Ziel hinweg
    let rel = ((s.d - lapDist) % length + length) % length;
    if (rel > length / 2) rel -= length;
    return { s, rel };
  }).filter((p) => p.rel >= -BACK && p.rel <= AHEAD && Number.isFinite(p.s.x) && Number.isFinite(p.s.z)).sort((a, b) => a.rel - b.rel);
  const points: LinePoint[] = [];
  let next = -Infinity, here = 0, best = Infinity;
  for (const { s, rel } of near) {
    if (rel < next) continue;
    next = rel + STEP;
    if (Math.abs(rel) < best) { best = Math.abs(rel); here = points.length; }
    points.push({ x: s.x, z: s.z, k: s.br > 0.15 ? 2 : s.th < 0.7 ? 1 : 0 });
  }
  return points.length > 5 ? { points, here } : null;
}

/** Punkte aus Sicht des Autos drehen: r = rechts, u = voraus (Meter). Die Fahrtrichtung kommt aus der Linie selbst. */
export function carView(view: LineView, car: { x: number; z: number }): { r: number; u: number; k: number }[] {
  const { points, here } = view;
  const a = points[Math.max(0, here - 2)], b = points[Math.min(points.length - 1, here + 2)];
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, fx = (b.x - a.x) / len, fz = (b.z - a.z) / len;
  return points.map((p) => {
    const dx = p.x - car.x, dz = p.z - car.z;
    return { r: dx * fz - dz * fx, u: dx * fx + dz * fz, k: p.k };
  });
}
