/** Lackierungs-Entwurf: eigene Elemente und Vorlagen-Ebenen, gezeichnet auf ein Canvas. */
import { readPsd, type Layer } from 'ag-psd';
import { decodeTga } from '../../core/livery/tga';
import { handles } from '../../core/livery/hit';
import { findParts, grow, type PartMap } from '../../core/livery/parts';
import { fillPattern, type Fill } from './patterns';

export type Target = 'paint' | 'region';
export const PATTERNS = ['stripes', 'checker', 'hex', 'dots', 'gradient', 'camo'] as const;
export type Pattern = (typeof PATTERNS)[number];
export const SHAPES = ['round', 'triangle', 'star', 'hexagon', 'chevron', 'bolt', 'swoosh', 'wedge'] as const;
export type Shape = (typeof SHAPES)[number];
export interface Element {
  id: number; target: Target; kind: 'rect' | 'ellipse' | 'text' | 'image' | 'brush' | 'pattern' | 'shape';
  shape?: Shape; stroke?: string; strokeWidth?: number; flipX?: boolean; flipY?: boolean; hidden?: boolean; locked?: boolean;
  /** Farbverlauf von color nach color2 */
  grad?: boolean;
  x: number; y: number; w: number; h: number; rot: number; color: string; opacity: number;
  text?: string; src?: string; points?: [number, number][];
  pattern?: Pattern; color2?: string; scale?: number; font?: string;
  /** nur innerhalb dieses Fahrzeugteils zeichnen */
  clip?: number;
}
export interface TemplateLayer { name: string; canvas: HTMLCanvasElement; show: boolean; guide: boolean }
export interface Template {
  name: string; width: number; height: number; layers: TemplateLayer[]; skipped: string[];
  parts: PartMap | null; grown: Uint16Array | null; outside: HTMLCanvasElement | null; wire: HTMLCanvasElement | null; region: HTMLCanvasElement | null;
}
export interface Design { size: number; base: string; elements: Element[]; parts?: Record<number, string>; materials?: Record<number, string>; template?: string;
  /** Muster je Fahrzeugteil, 0 = ganzes Auto */
  fills?: Record<number, Fill>;
  /** false: Muster setzen in jedem Teil neu an statt über Kanten weiterzulaufen */
  align?: boolean }

/** Farben der Material-Karte (customskin_region) laut Community-Anleitung. */
export const REGION_COLORS = [['#000000', 'matBase'], ['#ff0000', 'matCarbon'], ['#0000ff', 'matBlue'], ['#00ff00', 'matGreen'], ['#ffffff', 'matWhite']] as const;
export const FONTS = ['Arial Black', 'Impact', 'Bahnschrift', 'Segoe UI', 'Georgia', 'Consolas'];

export const images = new Map<string, HTMLImageElement>();
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { images.set(src, img); resolve(img); };
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
    img.src = src;
  });
}
export function canvasOf(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  return c;
}
export function tgaCanvas(bytes: Uint8Array) {
  const img = decodeTga(bytes), c = canvasOf(img.width, img.height);
  c.getContext('2d')!.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return c;
}

const BLEND: Record<string, GlobalCompositeOperation> = { multiply: 'multiply', screen: 'screen', overlay: 'overlay', darken: 'darken', lighten: 'lighten', difference: 'difference', 'soft light': 'soft-light', 'hard light': 'hard-light' };
const bare = (name: string, width: number, height: number, layers: TemplateLayer[]): Template =>
  ({ name, width, height, layers, skipped: [], parts: null, grown: null, outside: null, wire: null, region: null });
const PART_RES = 2048;

/** Ebenenmaske als Deckkraft in voller Größe (ag-psd liefert sie als Graubild mit Lage und Außenwert). */
function maskAlpha(mask: NonNullable<Layer['mask']>, width: number, height: number) {
  const c = canvasOf(width, height), g = c.getContext('2d')!;
  const def = mask.defaultColor ?? 0;
  g.fillStyle = `rgb(${def},${def},${def})`; g.fillRect(0, 0, width, height);
  if (mask.canvas) g.drawImage(mask.canvas, mask.left ?? 0, mask.top ?? 0);
  const img = g.getImageData(0, 0, width, height), d = img.data;
  for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i];
  g.putImageData(img, 0, 0);
  return c;
}

/** Zeichnet eine PSD-Ebene samt Maske und Untergruppen auf `g`. */
function paintLayer(g: CanvasRenderingContext2D, l: Layer, skipped: string[]) {
  if (l.hidden) return;
  const { width, height } = g.canvas;
  if (!l.children && !l.canvas) { skipped.push(l.name ?? '?'); return; } // z. B. Einstellungsebenen
  const masked = l.mask?.canvas && !l.mask.disabled;
  const opacity = l.opacity ?? 1, blend = BLEND[l.blendMode ?? ''] ?? 'source-over';
  let target = g;
  if (masked) target = canvasOf(width, height).getContext('2d')!;
  if (l.children) l.children.forEach((c) => paintLayer(target, c, skipped));
  else {
    target.save();
    if (!masked) { target.globalAlpha = opacity; target.globalCompositeOperation = blend; }
    target.drawImage(l.canvas!, l.left ?? 0, l.top ?? 0);
    target.restore();
  }
  if (!masked) return;
  target.globalCompositeOperation = 'destination-in';
  target.drawImage(maskAlpha(l.mask!, width, height), 0, 0);
  g.save(); g.globalAlpha = opacity; g.globalCompositeOperation = blend; g.drawImage(target.canvas, 0, 0); g.restore();
}

export async function loadTemplate(name: string, bytes: Uint8Array): Promise<Template> {
  const ext = name.split('.').pop()!.toLowerCase();
  const single = (c: HTMLCanvasElement) => bare(name, c.width, c.height, [{ name, canvas: c, show: true, guide: false }]);
  if (ext === 'tga') return single(tgaCanvas(bytes));
  if (ext !== 'psd') {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
    const img = await loadImage(url);
    const c = canvasOf(img.width, img.height);
    c.getContext('2d')!.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    return single(c);
  }
  const psd = readPsd(bytes, { skipThumbnail: true, skipCompositeImageData: true });
  const { width, height } = psd;
  const t = bare(name, width, height, []);
  for (const l of psd.children ?? []) {
    const label = l.name ?? '?';
    if (/^base$/i.test(label)) continue; // wird durch die Grundfarbe ersetzt
    if (/^mask/i.test(label) && l.mask) {
      // schwarze Füllung, deren Maske alles außerhalb der Teile abdeckt
      const cover = maskAlpha(l.mask, width, height);
      t.outside = cover;
      const small = canvasOf(PART_RES, PART_RES).getContext('2d', { willReadFrequently: true })!;
      small.fillStyle = '#000'; small.fillRect(0, 0, PART_RES, PART_RES);
      small.drawImage(cover, 0, 0, PART_RES, PART_RES);
      const d = small.getImageData(0, 0, PART_RES, PART_RES).data;
      const inside = new Uint8Array(PART_RES * PART_RES);
      for (let i = 0; i < inside.length; i++) inside[i] = d[i * 4] < 128 ? 1 : 0;
      t.parts = findParts(inside, PART_RES, PART_RES, 120);
      t.grown = grow(t.parts, 3);
      continue;
    }
    if (/^region/i.test(label) && l.children) {
      // Standard-Materialkarte: je Ebene eine Farbfläche mit Maske
      const c = canvasOf(width, height), g = c.getContext('2d')!;
      g.fillStyle = '#000'; g.fillRect(0, 0, width, height);
      l.children.forEach((r) => paintLayer(g, { ...r, hidden: false }, t.skipped));
      t.region = c;
      continue;
    }
    if (/wire|uv/i.test(label) && l.canvas) { t.wire = l.canvas; continue; }
    const c = canvasOf(width, height), found = c.getContext('2d')!;
    const before = t.skipped.length;
    paintLayer(found, { ...l, hidden: false }, t.skipped);
    if (!l.canvas && !l.children) continue;
    if (l.children || t.skipped.length === before) {
      const guide = /position|guide|display panel/i.test(label);
      t.layers.push({ name: label, canvas: c, show: !l.hidden, guide });
    }
  }
  if (!t.layers.length && !t.parts) throw new Error('err_layers');
  return t;
}

/** Teil an der Stelle (x, y) der Vorlage, 0 = keines. */
export function partAt(t: Template, x: number, y: number) {
  if (!t.grown || !t.parts) return 0;
  const px = Math.floor((x / t.width) * t.parts.width), py = Math.floor((y / t.height) * t.parts.height);
  return px >= 0 && py >= 0 && px < t.parts.width && py < t.parts.height ? t.grown[py * t.parts.width + px] : 0;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function paintParts(g: CanvasRenderingContext2D, t: Template, colors: Record<number, string>, W: number, H: number) {
  if (!t.grown || !t.parts || !Object.keys(colors).length) return;
  const { width, height } = t.parts;
  const small = canvasOf(width, height), sg = small.getContext('2d')!;
  const img = sg.createImageData(width, height);
  const lut: (number[] | undefined)[] = [];
  for (const [id, c] of Object.entries(colors)) lut[Number(id)] = rgb(c);
  for (let i = 0; i < t.grown.length; i++) {
    const c = lut[t.grown[i]];
    if (c) { img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255; }
  }
  sg.putImageData(img, 0, 0);
  g.save(); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, W, H); g.restore();
}

/** Deckende Maske der genannten Teile in Vorlagen-Auflösung der Teilekarte. */
function partMask(t: Template, ids: Set<number>) {
  const { width, height } = t.parts!;
  const c = canvasOf(width, height), g = c.getContext('2d')!, img = g.createImageData(width, height);
  for (let i = 0; i < t.grown!.length; i++) if (ids.has(t.grown![i])) img.data[i * 4 + 3] = 255;
  g.putImageData(img, 0, 0);
  return c;
}

let fillCache: { key: string; template: Template | null; canvas: HTMLCanvasElement } | null = null;
/** Alle Muster als eine Ebene; wird nur neu berechnet, wenn sich an den Mustern etwas ändert. */
function fillLayer(design: Design, t: Template | null, width: number, height: number) {
  const fills = Object.entries(design.fills ?? {});
  if (!fills.length) return null;
  const key = JSON.stringify([design.fills, design.align !== false, width, height]);
  if (fillCache && fillCache.key === key && fillCache.template === t) return fillCache.canvas;
  const out = canvasOf(width, height), og = out.getContext('2d')!;
  const own = fills.map(([id]) => Number(id)).filter((id) => id > 0);
  // gleiche Muster zusammenfassen, damit sie in einem Durchgang gezeichnet werden
  const groups = new Map<string, { fill: Fill; ids: number[] }>();
  for (const [id, fill] of fills) {
    const k = JSON.stringify(fill) + (Number(id) ? '' : '|all');
    const group = groups.get(k) ?? { fill, ids: [] };
    group.ids.push(Number(id)); groups.set(k, group);
  }
  const layer = canvasOf(width, height), g = layer.getContext('2d')!;
  for (const { fill, ids } of [...groups.values()].sort((a) => (a.ids[0] === 0 ? -1 : 1))) {
    const whole = ids[0] === 0;
    const separate = !whole && design.align === false && t?.parts;
    for (const set of separate ? ids.map((id) => [id]) : [ids]) {
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, width, height);
      const p = separate ? t!.parts!.parts[set[0] - 1] : null, k = t?.parts ? width / t.parts.width : 1;
      fillPattern(g, fill, p ? [(p.x + p.w / 2) * k, (p.y + p.h / 2) * k] : [width / 2, height / 2]);
      if (t?.parts && (!whole || own.length)) {
        // ganzes Auto: Teile mit eigenem Muster aussparen
        g.globalCompositeOperation = whole ? 'destination-out' : 'destination-in';
        g.imageSmoothingEnabled = false;
        g.drawImage(partMask(t, new Set(whole ? own : set)), 0, 0, width, height);
      }
      og.drawImage(layer, 0, 0);
    }
  }
  fillCache = { key, template: t, canvas: out };
  return out;
}

/** Umrandung der ausgewählten Teile. */
export function outlineOf(t: Template, ids: number[]) {
  const { width, height } = t.parts!;
  const set = new Set(ids), grown = t.grown!;
  const c = canvasOf(width, height), g = c.getContext('2d')!, img = g.createImageData(width, height);
  const r = 3;
  for (let y = r; y < height - r; y++) for (let x = r; x < width - r; x++) {
    const i = y * width + x;
    if (!set.has(grown[i])) continue;
    if (set.has(grown[i - r]) && set.has(grown[i + r]) && set.has(grown[i - r * width]) && set.has(grown[i + r * width])) continue;
    img.data.set([255, 255, 255, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Muster im Rechteck (-w/2, -h/2, w, h); `cell` ist die Größe einer Kachel. */
function drawPattern(g: CanvasRenderingContext2D, e: Element) {
  const { w, h } = e, cell = Math.max(8, e.scale ?? 120), x0 = -w / 2, y0 = -h / 2;
  g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  if (e.pattern === 'gradient') {
    const grad = g.createLinearGradient(x0, 0, -x0, 0);
    grad.addColorStop(0, e.color); grad.addColorStop(1, e.color2 ?? e.color + '00');
    g.fillStyle = grad; g.fillRect(x0, y0, w, h);
    return;
  }
  if (e.pattern === 'stripes') {
    for (let x = x0; x < -x0; x += cell) g.fillRect(x, y0, cell / 2, h);
  } else if (e.pattern === 'checker') {
    for (let row = 0; y0 + row * cell < -y0; row++) for (let col = row % 2; x0 + col * cell < -x0; col += 2) g.fillRect(x0 + col * cell, y0 + row * cell, cell, cell);
  } else if (e.pattern === 'dots' || e.pattern === 'hex') {
    const hex = e.pattern === 'hex', step = hex ? cell * 0.866 : cell;
    for (let row = 0; y0 + row * step < -y0 + cell; row++) for (let x = x0 + (row % 2) * (cell / 2); x < -x0 + cell; x += cell) {
      const y = y0 + row * step;
      g.beginPath();
      if (hex) for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k + Math.PI / 6; g.lineTo(x + Math.cos(a) * cell * 0.5, y + Math.sin(a) * cell * 0.5); }
      else g.arc(x, y, cell * 0.3, 0, Math.PI * 2);
      if (hex) { g.closePath(); g.lineWidth = cell * 0.08; g.stroke(); } else g.fill();
    }
  } else {
    // Tarnmuster: fester Zufall, damit Vorschau und Export gleich sind
    let seed = e.id * 9301 + 49297;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const count = Math.min(600, Math.ceil((w * h) / (cell * cell) * 1.4));
    for (let i = 0; i < count; i++) {
      const cx = x0 + rand() * w, cy = y0 + rand() * h;
      g.fillStyle = rand() < 0.5 ? e.color : e.color2 ?? '#222222';
      g.beginPath();
      for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, r = cell * (0.35 + rand() * 0.5); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.fill();
    }
  }
}

/** Umrisse im Einheitsquadrat (-0.5 … 0.5). */
const OUTLINES: Record<Exclude<Shape, 'round'>, [number, number][]> = {
  triangle: [[0, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  star: Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, r = i % 2 ? 0.2 : 0.5; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }),
  hexagon: Array.from({ length: 6 }, (_, i) => [Math.cos((Math.PI / 3) * i) * 0.5, Math.sin((Math.PI / 3) * i) * 0.5] as [number, number]),
  chevron: [[-0.5, -0.5], [0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0.5], [0, 0]],
  bolt: [[0.05, -0.5], [-0.35, 0.08], [-0.02, 0.08], [-0.1, 0.5], [0.35, -0.1], [0.02, -0.1]],
  swoosh: [[-0.5, 0.5], [-0.15, -0.1], [0.5, -0.5], [0.15, 0.0], [-0.1, 0.25]],
  wedge: [[-0.5, -0.5], [0.5, -0.5], [0.2, 0.5], [-0.5, 0.5]],
};

export function drawElement(g: CanvasRenderingContext2D, e: Element) {
  g.save();
  g.globalAlpha = e.opacity;
  g.fillStyle = e.color; g.strokeStyle = e.color;
  if (e.kind === 'brush') {
    g.lineWidth = e.w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    e.points!.forEach(([x, y], i) => (i ? g.lineTo(x + e.x, y + e.y) : g.moveTo(x + e.x, y + e.y)));
    if (e.points!.length === 1) g.lineTo(e.points![0][0] + e.x + 0.1, e.points![0][1] + e.y);
    g.stroke();
  } else {
    g.translate(e.x, e.y);
    g.rotate((e.rot * Math.PI) / 180);
    g.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1);
    if (e.grad && e.kind !== 'pattern') {
      const grad = g.createLinearGradient(-e.w / 2, 0, e.w / 2, 0);
      grad.addColorStop(0, e.color); grad.addColorStop(1, e.color2 ?? '#ffffff');
      g.fillStyle = grad;
    }
    const outline = e.strokeWidth ? e.strokeWidth : 0;
    g.lineWidth = outline; g.lineJoin = 'round';
    const paint = () => { g.fill(); if (outline) { g.strokeStyle = e.stroke ?? '#ffffff'; g.stroke(); } };
    if (e.kind === 'rect') { g.beginPath(); g.rect(-e.w / 2, -e.h / 2, e.w, e.h); paint(); }
    else if (e.kind === 'ellipse') { g.beginPath(); g.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); paint(); }
    else if (e.kind === 'shape') {
      g.beginPath();
      if (e.shape === 'round' || !e.shape) g.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, Math.min(e.w, e.h) / 4);
      else { OUTLINES[e.shape].forEach(([x, y]) => g.lineTo(x * e.w, y * e.h)); g.closePath(); }
      paint();
    }
    else if (e.kind === 'pattern') drawPattern(g, e);
    else if (e.kind === 'text') {
      g.font = `900 ${e.h}px "${e.font ?? 'Arial Black'}", "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (outline) { g.lineWidth = outline * 2; g.strokeStyle = e.stroke ?? '#ffffff'; g.strokeText(e.text ?? '', 0, 0, e.w); }
      g.fillText(e.text ?? '', 0, 0, e.w);
    }
    else { const img = images.get(e.src!); if (img) g.drawImage(img, -e.w / 2, -e.h / 2, e.w, e.h); }
  }
  g.restore();
}

const shades = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Schwarze Fassung der Außenfläche, einmal je Vorlage erzeugt (ein Filter je Bild wäre zu langsam). */
function shade(mask: HTMLCanvasElement) {
  let c = shades.get(mask);
  if (!c) {
    c = canvasOf(mask.width, mask.height);
    const g = c.getContext('2d')!;
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    shades.set(mask, c);
  }
  return c;
}

/** Zeichnet ein Element nur innerhalb seines Fahrzeugteils. */
function drawClipped(g: CanvasRenderingContext2D, e: Element, t: Template, W: number) {
  const part = t.parts?.parts[e.clip! - 1];
  if (!part || !t.parts || !t.grown) return drawElement(g, e);
  const pad = 3, pw = t.parts.width, k = W / pw;
  const bx = Math.max(0, part.x - pad), by = Math.max(0, part.y - pad);
  const bw = Math.min(pw - bx, part.w + pad * 2), bh = Math.min(t.parts.height - by, part.h + pad * 2);
  const mask = canvasOf(bw, bh), mg = mask.getContext('2d')!, img = mg.createImageData(bw, bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (t.grown[(by + y) * pw + bx + x] === part.id) img.data[(y * bw + x) * 4 + 3] = 255;
  mg.putImageData(img, 0, 0);
  const tmp = canvasOf(Math.ceil(bw * k), Math.ceil(bh * k)), tg = tmp.getContext('2d')!;
  tg.translate(-bx * k, -by * k);
  drawElement(tg, e);
  tg.setTransform(1, 0, 0, 1, 0, 0);
  tg.globalCompositeOperation = 'destination-in'; tg.imageSmoothingEnabled = false;
  tg.drawImage(mask, 0, 0, tmp.width, tmp.height);
  g.drawImage(tmp, bx * k, by * k);
}

/** Malt Lack oder Material-Karte. `preview` zeigt zusätzlich Hilfslinien und dunkelt Ungenutztes ab. */
export function render(c: HTMLCanvasElement, design: Design, template: Template | null, regionBase: HTMLCanvasElement | null, target: Target, preview: { wire: boolean; outline?: HTMLCanvasElement | null; handles?: Element; unit?: number } | null) {
  const g = c.getContext('2d', { willReadFrequently: false })!;
  const W = template?.width ?? design.size, H = template?.height ?? design.size, k = c.width / W;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, W, H);
  const base = regionBase ?? template?.region ?? null;
  g.fillStyle = target === 'region' ? '#000' : design.base; g.fillRect(0, 0, W, H);
  if (target === 'region' && base) g.drawImage(base, 0, 0, W, H);
  if (template) paintParts(g, template, (target === 'region' ? design.materials : design.parts) ?? {}, W, H);
  const pat = target === 'paint' ? fillLayer(design, template, W, H) : null;
  if (pat) g.drawImage(pat, 0, 0);
  for (const e of design.elements) if (e.target === target && !e.hidden) { if (e.clip && template) drawClipped(g, e, template, W); else drawElement(g, e); }
  if (target === 'paint') template?.layers.filter((l) => l.show && (preview || !l.guide)).forEach((l) => g.drawImage(l.canvas, 0, 0));
  const sel = preview?.handles;
  const finish = () => {
    if (!sel || sel.kind === 'brush') return;
    const u = preview!.unit ?? 3, h = handles(sel, u * 14);
    g.save(); g.strokeStyle = '#35e0c2'; g.fillStyle = '#0f1114'; g.lineWidth = u;
    g.translate(sel.x, sel.y); g.rotate((sel.rot * Math.PI) / 180);
    g.strokeRect(-sel.w / 2, -sel.h / 2, sel.w, sel.h);
    g.beginPath(); g.moveTo(0, -sel.h / 2); g.lineTo(0, -sel.h / 2 - u * 14); g.stroke();
    g.setTransform(k, 0, 0, k, 0, 0);
    for (const [x, y] of [h.rotate, h.scale]) { g.beginPath(); g.arc(x, y, u * 5, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.restore();
  };
  if (!preview || !template) { finish(); return; }
  if (template.outside) { g.save(); g.globalAlpha = 0.65; g.drawImage(shade(template.outside), 0, 0); g.restore(); }
  if (preview.wire && template.wire) { g.save(); g.globalAlpha = 0.35; g.globalCompositeOperation = 'screen'; g.drawImage(template.wire, 0, 0); g.restore(); }
  if (preview.outline) g.drawImage(preview.outline, 0, 0, W, H);
  finish();
}
