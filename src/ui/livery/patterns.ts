/** Selbst gezeichnete, nahtlos kachelbare Muster für den Lackierungs-Editor. */
export const FILL_PATTERNS = ['none', 'stripes', 'pinstripe', 'checker', 'dots', 'halftone', 'hex', 'diamonds', 'grid', 'triangles', 'chevrons', 'waves',
  'zebra', 'camo', 'digital', 'splinter', 'carbon', 'tartan', 'herringbone', 'scales', 'bricks', 'stars', 'topo', 'fade'] as const;
export type FillPattern = (typeof FILL_PATTERNS)[number];
export interface Fill { pattern: FillPattern; color: string; scale: number; angle: number }

type Draw = (g: CanvasRenderingContext2D, s: number, rand: () => number) => void;
const poly = (g: CanvasRenderingContext2D, pts: number[][]) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
/** Zeichnet ein Motiv zusätzlich in alle Nachbarkacheln, damit an den Rändern nichts abbricht. */
const wrap = (s: number, draw: (dx: number, dy: number) => void) => { for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) draw(dx, dy); };
const blob = (g: CanvasRenderingContext2D, s: number, rand: () => number, size: number, corners: number, rough: number) => {
  const cx = rand() * s, cy = rand() * s, r = s * size;
  const pts = Array.from({ length: corners }, (_, k) => { const a = (k / corners) * Math.PI * 2, d = r * (1 - rough + rand() * rough * 2); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; });
  wrap(s, (dx, dy) => poly(g, pts.map(([x, y]) => [x + dx, y + dy])));
};
const zigzag = (g: CanvasRenderingContext2D, s: number, y: number, amp: number, thick: number) =>
  poly(g, [[0, y], [s / 2, y + amp], [s, y], [s, y + thick], [s / 2, y + amp + thick], [0, y + thick]]);

const DRAW: Record<Exclude<FillPattern, 'none' | 'fade'>, Draw> = {
  stripes: (g, s) => g.fillRect(0, 0, s / 2, s),
  pinstripe: (g, s) => g.fillRect(0, 0, s / 10, s),
  checker: (g, s) => { g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2); },
  dots: (g, s) => { dot(g, s / 4, s / 4, s / 6); dot(g, (3 * s) / 4, (3 * s) / 4, s / 6); },
  halftone: (g, s) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) dot(g, (i + 0.5) * (s / 4), (j + 0.5) * (s / 4), (s / 9) * ((i + 1) / 4)); },
  hex: (g, s) => {
    const r = s / 3; g.lineWidth = s / 24;
    for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) {
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.stroke();
    }
  },
  diamonds: (g, s) => poly(g, [[s / 2, 0], [s, s / 2], [s / 2, s], [0, s / 2]]),
  grid: (g, s) => { g.fillRect(0, 0, s, s / 12); g.fillRect(0, 0, s / 12, s); },
  triangles: (g, s) => { poly(g, [[0, s / 2], [s / 4, 0], [s / 2, s / 2]]); poly(g, [[s / 2, s], [(3 * s) / 4, s / 2], [s, s]]); poly(g, [[s / 2, s / 2], [s, s / 2], [(3 * s) / 4, 0]]); },
  chevrons: (g, s) => { zigzag(g, s, 0, s / 4, s / 5); zigzag(g, s, s / 2, s / 4, s / 5); },
  waves: (g, s) => {
    g.lineWidth = s / 9;
    for (const y of [-s / 2, 0, s / 2, s]) { g.beginPath(); for (let x = 0; x <= s; x += s / 32) g.lineTo(x, y + s / 4 + Math.sin((x / s) * Math.PI * 2) * (s / 8)); g.stroke(); }
  },
  zebra: (g, s) => {
    for (const [x0, phase] of [[0, 0], [s / 3, 2], [(2 * s) / 3, 4], [s, 0]]) {
      const left: number[][] = [], right: number[][] = [];
      for (let y = 0; y <= s; y += s / 24) {
        const a = (y / s) * Math.PI * 2, x = x0 + Math.sin(a + phase) * (s / 14), w = s / 14 + Math.sin(a * 2 + phase) * (s / 30);
        left.push([x - w, y]); right.unshift([x + w, y]);
      }
      poly(g, [...left, ...right]);
    }
  },
  camo: (g, s, rand) => { for (let i = 0; i < 9; i++) blob(g, s, rand, 0.13, 11, 0.55); },
  digital: (g, s, rand) => {
    const n = 16, c = s / n;
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(rand() * n), y = Math.floor(rand() * n), w = 1 + Math.floor(rand() * 4), h = 1 + Math.floor(rand() * 2);
      wrap(s, (dx, dy) => g.fillRect(x * c + dx, y * c + dy, w * c, h * c));
    }
  },
  splinter: (g, s, rand) => { for (let i = 0; i < 10; i++) blob(g, s, rand, 0.16, 3, 0.8); },
  carbon: (g, s) => {
    const c = s / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const flat = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) { g.globalAlpha = 0.9 - k * 0.3; if (flat) g.fillRect(i * c, j * c + (k * c) / 3, c, c / 4); else g.fillRect(i * c + (k * c) / 3, j * c, c / 4, c); }
    }
  },
  tartan: (g, s) => {
    g.globalAlpha = 0.45; g.fillRect(0, 0, s / 3, s); g.fillRect(0, 0, s, s / 3);
    g.globalAlpha = 0.9; g.fillRect(s / 2, 0, s / 24, s); g.fillRect(0, s / 2, s, s / 24); g.fillRect((3 * s) / 4, 0, s / 24, s); g.fillRect(0, (3 * s) / 4, s, s / 24);
  },
  herringbone: (g, s) => {
    g.lineWidth = s / 14;
    for (let y = -s; y < s * 2; y += s / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(s / 2, y + s / 2); g.lineTo(s, y); g.stroke(); }
  },
  scales: (g, s) => {
    g.lineWidth = s / 20;
    for (const [x, y] of [[0, 0], [s, 0], [s / 2, s / 2], [0, s], [s, s], [s / 2, -s / 2]]) { g.beginPath(); g.arc(x, y, s / 2, 0, Math.PI); g.stroke(); }
  },
  bricks: (g, s) => { const t = s / 16; g.fillRect(0, 0, s, t); g.fillRect(0, s / 2, s, t); g.fillRect(0, 0, t, s / 2); g.fillRect(s / 2, s / 2, t, s / 2); },
  stars: (g, s) => {
    for (const [cx, cy] of [[s / 4, s / 4], [(3 * s) / 4, (3 * s) / 4]]) poly(g, Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, r = (i % 2 ? 0.08 : 0.2) * s; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
  },
  topo: (g, s, rand) => {
    g.lineWidth = s / 60;
    for (let i = 0; i < 4; i++) {
      const cx = rand() * s, cy = rand() * s, phase = rand() * 6;
      for (let ring = 1; ring <= 4; ring++) wrap(s, (dx, dy) => {
        g.beginPath();
        for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 2, r = s * 0.055 * ring * (1 + Math.sin(a * 3 + phase) * 0.18); g.lineTo(cx + dx + Math.cos(a) * r, cy + dy + Math.sin(a) * r); }
        g.stroke();
      });
    }
  },
};

const tiles = new Map<string, HTMLCanvasElement>();
/** Eine Kachel in der gewünschten Farbe. Zufallsmuster haben einen festen Startwert: Vorschau und Export sind gleich. */
export function tile(pattern: Exclude<FillPattern, 'none' | 'fade'>, color: string, size: number) {
  const s = Math.max(16, Math.min(1024, Math.round(size))), key = `${pattern}|${color}|${s}`;
  let c = tiles.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d')!;
    g.fillStyle = g.strokeStyle = color;
    let seed = 4711;
    DRAW[pattern](g, s, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    if (tiles.size > 80) tiles.clear();
    tiles.set(key, c);
  }
  return c;
}

/** Füllt die ganze Zeichenfläche mit dem Muster. `origin` ist der Punkt, an dem es ansetzt. */
export function fillPattern(g: CanvasRenderingContext2D, fill: Fill, origin: [number, number]) {
  const { width, height } = g.canvas, reach = Math.hypot(width, height);
  if (fill.pattern === 'none') return;
  g.save();
  g.translate(origin[0], origin[1]); g.rotate((fill.angle * Math.PI) / 180);
  if (fill.pattern === 'fade') {
    const len = Math.max(64, fill.scale * 4), grad = g.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, fill.color + '00'); grad.addColorStop(1, fill.color);
    g.fillStyle = grad;
  } else g.fillStyle = g.createPattern(tile(fill.pattern, fill.color, fill.scale), 'repeat')!;
  g.fillRect(-reach, -reach, reach * 2, reach * 2);
  g.restore();
}
