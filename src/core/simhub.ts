/**
 * Export eines Lenkrad-Dashs als SimHub-Paket (.simhubdash = ZIP mit .djson und .metadata).
 * Eigener Code. Das Dateiformat ist nicht offiziell beschrieben; die Angaben stammen aus den offenen
 * Formatnotizen von y-lohse/simhub-dash-editor und xorob0/OpenDash (MIT). Nur Feldnamen verwenden,
 * die dort in echten Dashes vorkommen.
 */
import { createHash } from 'node:crypto';
import { SIMHUB_FIELDS, g } from './simhubFields';
import { DASH_COLS, DASH_ROWS, type DashDesign, type DashItem, type DashTheme } from './dash';

const NS = 'SimHub.Plugins.OutputPlugins.GraphicalDash.Models.';
const COLORS: Record<DashTheme, [bg: string, tile: string, text: string, label: string, accent: string]> = {
  night: ['#000000', '#15181d', '#ffffff', '#9aa3ad', '#35e0c2'], carbon: ['#0c0c0d', '#1d1e21', '#ffffff', '#9aa3ad', '#ff8a3d'],
  red: ['#160506', '#2a0d10', '#ffffff', '#9aa3ad', '#ff4d4d'], neon: ['#0b0614', '#1a1030', '#ffffff', '#8fe9ff', '#ff3df2'],
  lemans: ['#03140d', '#0a2a1c', '#ffffff', '#9aa3ad', '#4ade80'], gold: ['#100c02', '#241c07', '#ffffff', '#9aa3ad', '#fbbf24'],
  ice: ['#06121c', '#0f2538', '#ffffff', '#9aa3ad', '#7dd3fc'], day: ['#e9edf1', '#ffffff', '#10141a', '#56616e', '#0b72c4'],
  amber: ['#f0a63a', '#f0a63a', '#1c0e00', '#4a2a00', '#1c0e00'],
  lcd: ['#46bdb6', '#46bdb6', '#08191a', '#123b3d', '#08191a'], clear: ['#000000', '#10141a', '#ffffff', '#9aa3ad', '#35e0c2'],
};
const SIZES: Record<string, [number, number]> = { '': [800, 480], '5:3': [800, 480], '16:9': [960, 540], '4:3': [800, 600], '8:3': [800, 300], '780:248': [780, 248] };
/** SimHub schreibt Farben als #AARRGGBB */
const argb = (hex: string, alpha = 'FF') => '#' + alpha + hex.slice(1).toUpperCase();

/** Gleiche Eingabe -> gleiche Kennung, damit ein erneuter Export dasselbe Dash ersetzt */
function guid(seed: string): string {
  const h = createHash('sha256').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type Box = { Left: number; Top: number; Width: number; Height: number };
const formula = (expression: string) => ({ Formula: { Expression: expression }, Mode: 2 });

function rect(name: string, box: Box, fill: string, radius: number, border?: string, visible?: string) {
  return {
    $type: NS + 'RectangleItem, SimHub.Plugins', IsRectangleItem: true, BackgroundColor: fill,
    BorderStyle: { ...(border ? { BorderColor: border, BorderTop: 2, BorderBottom: 2, BorderLeft: 2, BorderRight: 2 } : {}), RadiusTopLeft: radius, RadiusTopRight: radius, RadiusBottomLeft: radius, RadiusBottomRight: radius },
    ...box, Visible: true, Name: name, ...(visible ? { Bindings: { Visible: formula(visible) } } : {}),
  };
}
function text(name: string, box: Box, value: string, color: string, size: number, expression?: string) {
  return {
    $type: NS + 'TextItem, SimHub.Plugins', IsTextItem: true, Font: 'Segoe UI', FontWeight: 'Bold', FontSize: size, Text: value, TextColor: color,
    HorizontalAlignment: 1, VerticalAlignment: 1, BackgroundColor: '#00FFFFFF', ...box, Visible: true, Name: name,
    ...(expression ? { Bindings: { Text: formula(expression) } } : {}),
  };
}

export interface SimhubResult { data: Buffer; skipped: string[]; pages: number }

/** `label` liefert die Beschriftung eines Felds in der Sprache der App. */
export function simhubPackage(design: DashDesign, title: string, label: (field: string) => string): SimhubResult {
  const name = title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'Telemu';
  const [W, H] = SIZES[design.ratio ?? ''] ?? SIZES[''];
  const [bg0, tile, txt, lab, acc] = COLORS[design.theme];
  const bg = argb(design.bg || bg0);
  const skipped = new Set<string>();
  const usable = (f: string) => f === 'leds' || f === 'tyres' || f === 'text' || f === 'rect' || f in SIMHUB_FIELDS;

  const draw = (i: DashItem): object[] => {
    const pad = 2;
    const box: Box = {
      Left: Math.round((i.x / DASH_COLS) * W) + pad, Top: Math.round((i.y / DASH_ROWS) * H) + pad,
      Width: Math.max(1, Math.round((i.w / DASH_COLS) * W) - pad * 2), Height: Math.max(1, Math.round((i.h / DASH_ROWS) * H) - pad * 2),
    };
    if (!usable(i.field)) { skipped.add(i.field); return []; }
    if (i.field === 'leds') {
      const step = box.Width / 14;
      return Array.from({ length: 14 }, (_, n) => {
        const b = { Left: Math.round(box.Left + n * step) + 1, Top: box.Top + Math.round(box.Height * 0.2), Width: Math.max(1, Math.round(step) - 4), Height: Math.max(1, Math.round(box.Height * 0.6)) };
        const lit = n < 7 ? '#22C55E' : n < 11 ? '#FACC15' : '#EF4444';
        // gleiche Schwellen wie im Telemu-Dash: 69 % + 2 % je Licht
        return [rect(`led${n}off`, b, argb(txt, '21'), 3), rect(`led${n}`, b, argb(lit), 3, undefined, `${g('CarSettings_CurrentDisplayedRPMPercent')} > ${69 + n * 2}`)];
      }).flat();
    }
    const color = i.color || undefined, edge = color || acc;
    const fill = design.style === 'box' ? argb(i.fill || tile) : design.style === 'color' ? argb(edge, '29') : '#00FFFFFF';
    const radius = Math.round(((i.radius ?? 5) / 100) * Math.min(box.Width, box.Height)) || 5;
    const items: object[] = [rect(i.field, box, i.field === 'rect' ? argb(i.fill || tile) : fill, radius, design.style === 'frame' || design.style === 'color' ? argb(edge, 'A6') : undefined)];
    if (i.field === 'rect') return items;
    if (i.field === 'text') return [...items, text('text', box, i.text ?? '', argb(color || txt), Math.round(box.Height * 0.5 * (i.size ?? 1)))];
    if (i.field === 'tyres') {
      (['FL', 'FR', 'RL', 'RR'] as const).forEach((w, n) => {
        const b = { Left: box.Left + (n % 2) * Math.floor(box.Width / 2), Top: box.Top + Math.floor(n / 2) * Math.floor(box.Height / 2), Width: Math.floor(box.Width / 2), Height: Math.floor(box.Height / 2) };
        items.push(text('tyre' + w, b, '–', argb(color || txt), Math.round(b.Height * 0.55), SIMHUB_FIELDS['t' + w]));
      });
      return items;
    }
    const big = i.field === 'gear', head = big || i.nolabel ? 0 : Math.round(box.Height * 0.26);
    if (head) items.push(text(i.field + 'Label', { ...box, Height: head }, label(i.field).toUpperCase(), argb(lab), Math.min(Math.round(head * 0.7), Math.round(box.Width / 7))));
    const value = { Left: box.Left, Top: box.Top + head, Width: box.Width, Height: box.Height - head };
    // Schriftgröße so, dass auch Rundenzeiten in schmale Felder passen
    const chars = /Lap|remaining|session/.test(i.field) ? 8 : big ? 1 : 4;
    const size = Math.round(Math.min(value.Height * (big ? 0.72 : 0.68), (value.Width / chars) * 1.6) * (i.size ?? 1));
    items.push(text(i.field + 'Value', value, big ? 'N' : '–', argb(color || (big ? acc : txt)), Math.max(8, size), SIMHUB_FIELDS[i.field]));
    return items;
  };

  const screens = design.pages.map((p, n) => ({
    RenderingSkip: 0, Name: p.name || String(n + 1), InGameScreen: true, IdleScreen: true, PitScreen: true, ScreenId: guid(`${name}/${n}`),
    AllowOverlays: true, IsForegroundLayer: false, IsOverlayLayer: false, OverlayTriggerExpression: { Expression: '' }, ScreenEnabledExpression: { Expression: '' },
    OverlayMaxDuration: 0, OverlayMinDuration: 0, IsBackgroundLayer: false, BackgroundColor: '#00FFFFFF', Items: p.items.flatMap(draw), MinimumRefreshIntervalMS: 0,
  }));
  const all = screens.map((_, n) => n);
  const metadata = {
    ScreenCount: screens.length, InGameScreensIndexs: all, IdleScreensIndexs: all, MainPreviewIndex: 0, IsOverlay: false, OverlaySizeWarning: false,
    MetadataVersion: 2, EnableOnDashboardMessaging: true, PitScreensIndexs: all, SimHubVersion: '9.13.3', Title: name, Author: 'Telemu', Width: W, Height: H, DashboardVersion: '1',
  };
  const dash = {
    DashboardDebugManager: {}, Version: 2, Id: guid(name), BaseHeight: H, BaseWidth: W, BackgroundColor: bg, Screens: screens, SnapToGrid: false, HideLabels: false,
    ShowForeground: true, ForegroundOpacity: 100, ShowBackground: true, BackgroundOpacity: 100, ShowBoundingRectangles: false, GridSize: 10, Images: [], Metadata: metadata,
    ShowOnScreenControls: true, IsOverlay: false, EnableClickThroughOverlay: true, EnableOnDashboardMessaging: true, UseStrictJSIsolation: true, UseStrictJSIsolationWarning: false,
  };
  const data = zip([
    [`${name}\\${name}.djson`, Buffer.from(JSON.stringify(dash), 'utf8')],
    [`${name}\\${name}.djson.metadata`, Buffer.from(JSON.stringify(metadata, null, 2).replace(/\n/g, '\r\n'), 'utf8')],
  ]);
  return { data, skipped: [...skipped], pages: screens.length };
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Kleines ZIP ohne Kompression; SimHub erwartet "\" als Trenner in den Namen. */
function zip(files: [string, Buffer][], now = new Date()): Buffer {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const local: Buffer[] = [], central: Buffer[] = [];
  let offset = 0;
  for (const [path, body] of files) {
    const file = Buffer.from(path, 'utf8'), crc = crc32(body);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(time, 10); h.writeUInt16LE(date, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(body.length, 22); h.writeUInt16LE(file.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt16LE(time, 12); c.writeUInt16LE(date, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(body.length, 24); c.writeUInt16LE(file.length, 28); c.writeUInt32LE(offset, 42);
    local.push(h, file, body); central.push(c, file);
    offset += h.length + file.length + body.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dir, end]);
}
