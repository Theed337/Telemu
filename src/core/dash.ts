/** Selbstgestaltetes Lenkrad-Dash: Felder auf einem Raster von 12 × 8. */
export interface DashItem { id: number; field: string; x: number; y: number; w: number; h: number; color: string }
export interface DashDesign { bg: string; items: DashItem[] }
export const DASH_COLS = 12, DASH_ROWS = 8;

const HEX = /^#[0-9a-f]{6}$/i;
const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || 0));

export function fitItem(i: DashItem): DashItem {
  const w = int(i.w, 1, DASH_COLS), h = int(i.h, 1, DASH_ROWS);
  return { id: int(i.id, 1, 1e9), field: String(i.field), w, h, x: int(i.x, 0, DASH_COLS - w), y: int(i.y, 0, DASH_ROWS - h), color: HEX.test(i.color) ? i.color : '#ffffff' };
}
/** Macht aus gespeicherten (auch beschädigten) Daten ein gültiges Design. */
export function fitDesign(d: unknown): DashDesign {
  const x = d as Partial<DashDesign> | null;
  if (!x || !Array.isArray(x.items)) return DASH_PRESETS.gt;
  return { bg: HEX.test(x.bg ?? '') ? x.bg! : '#000000', items: x.items.slice(0, 40).map(fitItem) };
}

const make = (bg: string, list: string): DashDesign => ({
  bg, items: list.split(' ').map((s, n) => { const [field, x, y, w, h, color] = s.split(':'); return { id: n + 1, field, x: +x, y: +y, w: +w, h: +h, color: '#' + (color ?? 'ffffff') }; }),
});
export const DASH_PRESETS: Record<string, DashDesign> = {
  gt: make('#000000', 'leds:0:0:12:1 gear:4:1:4:5:ffd400 speed:0:1:4:2 delta:8:1:4:2 lastLap:0:3:4:2 bestLap:8:3:4:2:a78bfa position:0:5:4:1 lap:8:5:4:1 fuel:0:6:3:2:35e0c2 ve:3:6:3:2:35e0c2 pitBy:6:6:3:2:ff8a3d brakeBias:9:6:3:2'),
  endurance: make('#08101a', 'leds:0:0:12:1 gear:0:1:3:4:ffd400 fuel:3:1:3:2:35e0c2 perLap:6:1:3:2 pitBy:9:1:3:2:ff8a3d ve:3:3:3:2:35e0c2 delta:6:3:3:2 position:9:3:3:2 tyres:0:5:6:3 lastLap:6:5:6:2 brakeBias:6:7:6:1'),
  minimal: make('#000000', 'leds:0:0:12:1 gear:3:1:6:7:ffffff speed:0:3:3:3 delta:9:3:3:3'),
};
