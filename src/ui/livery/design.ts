/** Lackierungs-Entwurf: eigene Elemente und Vorlagen-Ebenen, gezeichnet auf ein Canvas. */
import { readPsd, type Layer } from 'ag-psd';
import { decodeTga } from '../../core/livery/tga';

export type Target = 'paint' | 'region';
export interface Element {
  id: number; target: Target; kind: 'rect' | 'ellipse' | 'text' | 'image' | 'brush';
  x: number; y: number; w: number; h: number; rot: number; color: string; opacity: number;
  text?: string; src?: string; points?: [number, number][];
}
export interface TemplateLayer { name: string; canvas: HTMLCanvasElement; left: number; top: number; opacity: number; blend: GlobalCompositeOperation; show: boolean; above: boolean; guide: boolean }
export interface Template { name: string; width: number; height: number; layers: TemplateLayer[]; skipped: string[] }
export interface Design { size: number; base: string; elements: Element[] }

/** Farben der Material-Karte (customskin_region) laut Community-Anleitung. */
export const REGION_COLORS = [['#000000', 'matBase'], ['#ff0000', 'matCarbon'], ['#0000ff', 'matBlue'], ['#00ff00', 'matGreen'], ['#ffffff', 'matWhite']] as const;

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

const BLEND: Record<string, GlobalCompositeOperation> = { multiply: 'multiply', screen: 'screen', overlay: 'overlay', darken: 'darken', lighten: 'lighten', 'soft light': 'soft-light', 'hard light': 'hard-light' };
const plain = (name: string, canvas: HTMLCanvasElement): TemplateLayer => ({ name, canvas, left: 0, top: 0, opacity: 1, blend: 'source-over', show: true, above: false, guide: false });

export async function loadTemplate(name: string, bytes: Uint8Array): Promise<Template> {
  const ext = name.split('.').pop()!.toLowerCase();
  if (ext === 'tga') { const c = tgaCanvas(bytes); return { name, width: c.width, height: c.height, layers: [plain(name, c)], skipped: [] }; }
  if (ext !== 'psd') {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
    const img = await loadImage(url);
    const c = canvasOf(img.width, img.height);
    c.getContext('2d')!.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    return { name, width: c.width, height: c.height, layers: [plain(name, c)], skipped: [] };
  }
  const psd = readPsd(new Uint8Array(bytes).buffer, { skipThumbnail: true, skipCompositeImageData: false });
  const layers: TemplateLayer[] = [], skipped: string[] = [];
  const walk = (list: Layer[], hidden: boolean, path: string) => {
    for (const l of list) {
      const label = path + (l.name ?? '?');
      if (l.children) { walk(l.children, hidden || !!l.hidden, label + ' / '); continue; }
      if (!l.canvas) { skipped.push(label); continue; } // z. B. Einstellungsebenen
      const guide = /mask|wire|guide|uv/i.test(label);
      const above = guide || /level|number|plate|carbon|line|shadow|light|decal|sponsor|window/i.test(label);
      layers.push({ name: label, canvas: l.canvas, left: l.left ?? 0, top: l.top ?? 0, opacity: l.opacity ?? 1, blend: BLEND[l.blendMode ?? ''] ?? 'source-over', show: !(hidden || l.hidden), above, guide });
    }
  };
  walk(psd.children ?? [], false, '');
  if (!layers.length && psd.canvas) layers.push(plain(name, psd.canvas));
  return { name, width: psd.width, height: psd.height, layers, skipped };
}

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
    if (e.kind === 'rect') g.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
    else if (e.kind === 'ellipse') { g.beginPath(); g.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); g.fill(); }
    else if (e.kind === 'text') { g.font = `900 ${e.h}px "Arial Black", "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.text ?? '', 0, 0, e.w); }
    else { const img = images.get(e.src!); if (img) g.drawImage(img, -e.w / 2, -e.h / 2, e.w, e.h); }
  }
  g.restore();
}

/** Malt Lack oder Material-Karte. `guides` nur in der Vorschau, nie in der Ausgabe. */
export function render(c: HTMLCanvasElement, design: Design, template: Template | null, regionBase: HTMLCanvasElement | null, target: Target, guides: boolean) {
  const g = c.getContext('2d', { willReadFrequently: false })!;
  g.clearRect(0, 0, c.width, c.height);
  const layer = (l: TemplateLayer) => {
    g.save(); g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend; g.drawImage(l.canvas, l.left, l.top); g.restore();
  };
  if (target === 'region') {
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    if (regionBase) g.drawImage(regionBase, 0, 0, c.width, c.height);
  } else {
    g.fillStyle = design.base; g.fillRect(0, 0, c.width, c.height);
    template?.layers.filter((l) => l.show && !l.above).forEach(layer);
  }
  design.elements.filter((e) => e.target === target).forEach((e) => drawElement(g, e));
  if (target === 'paint') template?.layers.filter((l) => l.show && l.above && (guides || !l.guide)).forEach(layer);
}
