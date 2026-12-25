/** Erkennt die einzelnen Fahrzeugteile (UV-Inseln) in der Maske einer Vorlage. */
export interface Part { id: number; x: number; y: number; w: number; h: number; size: number }
export interface PartMap { width: number; height: number; labels: Uint16Array; parts: Part[] }

/** `inside`: 1 = gehört zum Auto. Zusammenhängende Flächen werden je ein Teil (ids ab 1, stabil in Leserichtung). */
export function findParts(inside: Uint8Array, width: number, height: number, minSize = 60): PartMap {
  const labels = new Uint16Array(width * height), seen = new Uint8Array(width * height), parts: Part[] = [];
  const stack: number[] = [], found: number[] = [];
  for (let start = 0; start < inside.length; start++) {
    if (!inside[start] || seen[start]) continue;
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    found.length = 0; stack.push(start); seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!, x = i % width, y = (i - x) / width;
      found.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (n >= 0 && n < inside.length && inside[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    if (found.length < minSize || parts.length >= 65535) continue;
    const id = parts.length + 1;
    for (const i of found) labels[i] = id;
    parts.push({ id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, size: found.length });
  }
  return { width, height, labels, parts };
}

/** Lässt die Teile um `steps` Pixel wachsen, damit an den Kanten keine Säume bleiben. */
export function grow(map: PartMap, steps: number): Uint16Array {
  const { width, height } = map;
  let from = map.labels;
  for (let s = 0; s < steps; s++) {
    const to = from.slice();
    for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
      if (from[i]) continue;
      to[i] = (x > 0 && from[i - 1]) || (x < width - 1 && from[i + 1]) || (y > 0 && from[i - width]) || (y < height - 1 && from[i + width]) || 0;
    }
    from = to;
  }
  return from;
}
