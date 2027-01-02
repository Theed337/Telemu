/** Selbstgestaltetes Lenkrad-Dash: mehrere Seiten mit frei platzierbaren Elementen auf einer Fläche von 12 × 8 Einheiten. */
export interface DashItem {
  id: number; field: string; x: number; y: number; w: number; h: number; color: string;
  rot?: number; fill?: string; opacity?: number; size?: number; radius?: number; nolabel?: boolean;
  text?: string; image?: string; bind?: string; spin?: boolean;
  /** Touch-Taste: was beim Antippen passiert; Webfenster: Adresse */
  action?: string;
  /** Pixel-Symbol auf einer Touch-Taste */
  icon?: string;
}
/** Bausteine neben den Messwerten */
export const SHAPES = ['gRpm', 'gSpeed', 'gFuel', 'gVe', 'gSoc', 'gTyres', 'gDelta', 'gPedals', 'gMap', 'cTyres', 'cPressure', 'cBrakes', 'cFuel', 'gRadar', 'gTrace', 'gHint', 'gWeather', 'gFlag', 'gRing', 'gArc', 'gChips', 'gBar', 'text', 'rect', 'ellipse', 'image', 'swheel', 'swGt', 'swProto', 'swFormula', 'swImage', 'hot', 'paddleL', 'paddleR', 'sbutton', 'rotary', 'pedals', 'plates', 'pThrottle', 'pBrake', 'pClutch', 'pHandbrake', 'button', 'key', 'media', 'web'] as const;
/** nur auf dem Touch-Bildschirm sinnvoll */
export const DECK_SHAPES: readonly string[] = ['key', 'media', 'web'];
export interface DashPage { name: string; items: DashItem[] }
export interface DashDesign {
  /** eigene Hintergrundfarbe; leer = Farbe des Schemas */
  bg: string; theme: DashTheme; style: DashStyle;
  /** große Einblendung beim Verstellen von TC, ABS, Bremsbalance … */
  popup: boolean;
  /** Box-Warnung und Boxengasse über jeder Seite */
  banner: boolean;
  /** welche Verstellungen groß eingeblendet werden und wie lange */
  popupFields?: string[]; popupSecs?: number;
  /** einzelne Banner; fehlt = an */
  flagBanner?: boolean; pitBanner?: boolean; boxBanner?: boolean;
  /** ganzer Rand blinkt kurz vor dem Drehzahlbegrenzer */
  revFlash?: boolean;
  /** blinkendes „SCHALTEN“ am gelernten Schaltpunkt; fehlt = an */
  shiftFlash?: boolean;
  /** Seitenverhältnis des Displays; leer = Fenster ganz füllen */
  ratio?: string;
  /** Layout richtet sich nach der Fahrzeugklasse */
  classDash?: boolean;
  pages: DashPage[];
}
export const POPUP_FIELDS = ['tc', 'tcSlip', 'tcCut', 'abs', 'brakeBias', 'motorMap', 'migration', 'regen', 'swayF', 'swayR'] as const;
export const POPUP_DEFAULT = ['tc', 'tcSlip', 'tcCut', 'abs', 'brakeBias', 'motorMap'];
export const RATIOS = ['', '5:3', '16:9', '4:3', '8:3', '780:248'] as const;
/** Fahrzeugklasse aus dem Namen, den das Spiel meldet */
export function classOf(name: string): 'hyper' | 'lmp2' | 'gt3' | null {
  if (/hyper|lmh|lmdh|gtp/i.test(name)) return 'hyper';
  if (/lmp/i.test(name)) return 'lmp2';
  return /gt/i.test(name) ? 'gt3' : null;
}
/** Bei eingeschalteter Klassenwahl: Seiten und Farben der Klasse, deine Schalter bleiben. */
export function autoDesign(d: DashDesign, className: string | undefined): DashDesign {
  const cls = d.classDash && className ? classOf(className) : null;
  if (!cls) return d;
  const own = DASH_PRESETS[cls];
  return { ...d, pages: own.pages, theme: own.theme, style: own.style, bg: '' };
}
export const THEMES = ['night', 'carbon', 'red', 'neon', 'lemans', 'gold', 'ice', 'day', 'lcd', 'amber', 'clear'] as const;
export const STYLES = ['box', 'frame', 'flat', 'color'] as const;
export type DashTheme = (typeof THEMES)[number];
export type DashStyle = (typeof STYLES)[number];
export const DASH_COLS = 12, DASH_ROWS = 8, MAX_PAGES = 8, MAX_ITEMS = 80;

const HEX = /^#[0-9a-f]{6}$/i;
const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || 0));

const num = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round((Number(v) || 0) * 100) / 100));
export function fitItem(i: DashItem): DashItem {
  const w = num(i.w, 0.25, DASH_COLS), h = num(i.h, 0.25, DASH_ROWS);
  const out: DashItem = { id: int(i.id, 1, 1e9), field: String(i.field), w, h, x: num(i.x, 0, DASH_COLS - w), y: num(i.y, 0, DASH_ROWS - h), color: HEX.test(i.color) ? i.color : '' };
  // Zusätze nur speichern, wenn sie vom Normalfall abweichen
  if (i.rot) out.rot = int(i.rot, -180, 180);
  if (HEX.test(i.fill ?? '')) out.fill = i.fill;
  if (i.opacity !== undefined && i.opacity < 1) out.opacity = num(i.opacity, 0.05, 1);
  if (i.size && i.size !== 1) out.size = num(i.size, 0.4, 3);
  if (i.radius !== undefined) out.radius = int(i.radius, 0, 50);
  if (i.nolabel) out.nolabel = true;
  if (i.text) out.text = String(i.text).slice(0, 60);
  if (/^[a-z0-9]{6,16}$/.test(i.image ?? '')) out.image = i.image;
  if (i.spin) out.spin = true;
  if (i.bind) out.bind = String(i.bind).slice(0, 160);
  if (i.action) out.action = String(i.action).slice(0, 500);
  if (/^[a-zA-Z_]{2,16}$/.test(i.icon ?? '')) out.icon = i.icon;
  return out;
}
/** Eigenes Lenkrad als Foto. Festes Seitenverhältnis, damit die Knöpfe überall auf dem Bild sitzen bleiben. */
export function photoWheel(image: string): DashDesign {
  return { bg: '', theme: 'clear', style: 'flat', popup: false, banner: false, ratio: '5:3', pages: [{ name: 'Rig', items: [fitItem({ id: 1, field: 'swImage', x: 2.94, y: 0.6, w: 6.12, h: 6.8, color: '', image })] }] };
}
/** Macht aus gespeicherten (auch beschädigten oder alten einseitigen) Daten ein gültiges Design. */
export function fitDesign(d: unknown, fallback?: DashDesign): DashDesign {
  const x = d as (Partial<DashDesign> & { items?: DashItem[] }) | null;
  const old = x && Array.isArray(x.items) ? [{ name: '1', items: x.items }] : null;
  const pages = (x && Array.isArray(x.pages) && x.pages.length ? x.pages : old)?.slice(0, MAX_PAGES);
  if (!x || !pages) return fallback ?? DASH_PRESETS.classic;
  return {
    bg: HEX.test(x.bg ?? '') ? x.bg! : '',
    theme: THEMES.includes(x.theme!) ? x.theme! : 'night',
    style: STYLES.includes(x.style!) ? x.style! : 'box',
    popup: x.popup !== false, banner: x.banner !== false,
    ...(Array.isArray(x.popupFields) ? { popupFields: x.popupFields.filter((f) => (POPUP_FIELDS as readonly string[]).includes(f)) } : {}),
    ...(x.popupSecs ? { popupSecs: num(x.popupSecs, 0.5, 5) } : {}),
    ...(x.flagBanner === false ? { flagBanner: false } : {}), ...(x.pitBanner === false ? { pitBanner: false } : {}), ...(x.boxBanner === false ? { boxBanner: false } : {}),
    ...(x.revFlash ? { revFlash: true } : {}), ...(x.classDash ? { classDash: true } : {}),
    ...((RATIOS as readonly string[]).includes(x.ratio ?? '') && x.ratio ? { ratio: x.ratio } : {}),
    pages: pages.map((p, n) => ({ name: String(p?.name ?? n + 1).slice(0, 16), items: (Array.isArray(p?.items) ? p.items : []).slice(0, MAX_ITEMS).map(fitItem) })),
  };
}

/** "feld:x:y:b:h[:farbe]", durch Leerzeichen getrennt */
const page = (name: string, list: string): DashPage => ({
  name, items: list.split(' ').map((s, n) => { const [field, x, y, w, h, color] = s.split(':'); return { id: n + 1, field, x: +x, y: +y, w: +w, h: +h, color: color ? '#' + color : '' }; }),
});
const design = (pages: DashPage[], theme: DashTheme = 'night', style: DashStyle = 'box'): DashDesign => ({ bg: '', theme, style, popup: true, banner: true, pages });

const RACE = page('Rennen', 'leds:0:0:12:1 gear:0:1:3:5:ffd400 curLap:3:1:4:2 lastLap:3:3:4:2 gapAhead:7:1:2:2 gapBehind:9:1:2:2 remaining:11:1:1:2 ve:7:3:3:2:35e0c2 lap:10:3:2:2 speed:3:5:2:3 tc:0:6:2:2 tcCut:5:5:2:3 abs:7:5:2:3 brakeBias:9:5:3:3 motorMap:2:6:1:2');
const ENERGY = page('Energie', 'leds:0:0:12:1 fuel:0:1:4:3:35e0c2 ve:4:1:4:3:35e0c2 soc:8:1:4:3:35e0c2 perLap:0:4:4:2 range:4:4:4:2 pitBy:8:4:4:2:ff8a3d toAdd:0:6:4:2:ff8a3d toFinish:4:6:4:2 stops:8:6:4:2');
const TYRES = page('Reifen', 'leds:0:0:12:1 tFL:0:1:3:3 tFR:3:1:3:3 pFL:6:1:3:3 pFR:9:1:3:3 tRL:0:4:3:3 tRR:3:4:3:3 pRL:6:4:3:3 pRR:9:4:3:3 bFL:0:7:3:1 bFR:3:7:3:1 bRL:6:7:3:1 bRR:9:7:3:1');
const SECTORS = page('Sektoren', 'leds:0:0:12:1 curLap:0:1:8:3 delta:8:1:4:3 s1:0:4:4:2:a78bfa s2:4:4:4:2:a78bfa s3:8:4:4:2:a78bfa lastLap:0:6:4:2 bestLap:4:6:4:2 personalBest:8:6:4:2');
const WEATHER = page('Wetter', 'leds:0:0:12:1 airTemp:0:1:4:3 trackTemp:4:1:4:3 rain:8:1:4:3:4ea1ff wetness:0:4:4:4:4ea1ff remaining:4:4:4:4 position:8:4:4:4');

export const DASH_PRESETS: Record<string, DashDesign> = {
  classic: design([RACE, ENERGY, TYRES, SECTORS, WEATHER]),
  focus: design([page('Fokus', 'leds:0:0:12:2 gear:3:2:6:6:ffd400 delta:0:2:3:6 speed:9:2:3:6')], 'carbon', 'flat'),
  endurance: design([page('Stint', 'leds:0:0:12:1 gear:0:1:3:4:ffd400 fuel:3:1:3:2:35e0c2 perLap:6:1:3:2 pitBy:9:1:3:2:ff8a3d ve:3:3:3:2:35e0c2 delta:6:3:3:2 position:9:3:3:2 tyres:0:5:6:3 lastLap:6:5:6:2 brakeBias:6:7:6:1'), ENERGY, WEATHER], 'lemans'),
  quali: design([page('Quali', 'leds:0:0:12:1 delta:0:1:8:4 gear:8:1:4:4:ffd400 s1:0:5:4:1:a78bfa s2:4:5:4:1:a78bfa s3:8:5:4:1:a78bfa bestLap:0:6:6:2 curLap:6:6:6:2'), TYRES], 'neon', 'frame'),
  wall: design([page('Datenwand', 'leds:0:0:12:1 session:0:1:3:1 lap:3:1:2:1 lastLap:5:1:4:1 speed:9:1:3:1:ffd400 pFL:0:2:2:2 pFR:2:2:2:2 bFL:4:2:2:2 gear:6:2:3:4 bFR:9:2:2:2 gapAhead:11:2:1:2 pRL:0:4:2:2 pRR:2:4:2:2 bRL:4:4:2:2 bRR:9:4:2:2 gapBehind:11:4:1:2 tc:0:6:2:2 abs:2:6:2:2 tcCut:4:6:2:2 fuel:6:6:3:2 ve:9:6:3:2'), ENERGY, WEATHER], 'carbon', 'color'),
  hyper: design([page('Hypercar', 'leds:0:0:12:1 soc:0:1:3:2:35e0c2 ve:0:3:3:2:35e0c2 regen:0:5:3:1 gear:3:1:6:4:ffd400 speed:3:5:3:2 delta:6:5:3:2 motorMap:9:1:3:2 tc:9:3:3:2 brakeBias:9:5:3:2 migration:0:6:3:2 curLap:3:7:6:1 position:9:7:3:1'), ENERGY, TYRES], 'carbon', 'frame'),
  lmp2: design([page('LMP2', 'leds:0:0:12:2 lastLap:0:2:3:2 bestLap:0:4:3:2 fuel:0:6:3:2:35e0c2 gear:3:2:6:4:ffd400 speed:3:6:3:2 delta:6:6:3:2 tc:9:2:3:2 tcSlip:9:4:3:2 brakeBias:9:6:3:2'), ENERGY, TYRES, SECTORS], 'ice', 'box'),
  gt3: design([page('GT3', 'leds:0:0:12:1 tc:0:1:2:2:4ea1ff tcCut:0:3:2:2:4ea1ff abs:0:5:2:2:ffb020 gear:4:1:4:4:ffd400 lastLap:2:1:2:2 delta:2:3:2:2 position:8:1:2:2 lap:8:3:2:2 brakeBias:10:1:2:2:ff5468 motorMap:10:3:2:2 water:10:5:2:2 speed:4:5:4:2 fuel:2:5:2:2:35e0c2 ve:8:5:2:2:35e0c2 gapAhead:0:7:4:1 curLap:4:7:4:1 gapBehind:8:7:4:1'), ENERGY, TYRES], 'night', 'color'),
  minimal: design([page('Minimal', 'leds:0:0:12:1 gear:3:1:6:7 speed:0:3:3:3 delta:9:3:3:3')], 'night', 'flat'),
};

/** Vorlagen mit Grafiken */
Object.assign(DASH_PRESETS, {
  tacho: design([page('Tacho', 'leds:0:0:12:1 gRpm:3:1:6:7 gFuel:0:1:1.5:5 gVe:1.5:1:1.5:5 delta:9:1:3:2 lastLap:9:3:3:2 bestLap:9:5:3:2 tc:0:6:1.5:2 abs:1.5:6:1.5:2 brakeBias:9:7:3:1'), page('Reifen', 'leds:0:0:12:1 gTyres:0:1:5:7 cTyres:5:1:7:3.5 cPressure:5:4.5:7:3.5'), page('Karte', 'leds:0:0:12:1 gMap:0:1:8:7 gapAhead:8:1:4:2 gapBehind:8:3:4:2 position:8:5:2:3 lap:10:5:2:3')], 'carbon', 'flat'),
  graph: design([page('Grafik', 'leds:0:0:12:1 gDelta:0:1:12:1.5 gear:0:2.5:3:3.5:ffd400 gSpeed:3:2.5:4:3.5 gTyres:7:2.5:3:5.5 gPedals:10:2.5:2:5.5 curLap:0:6:3.5:2 lastLap:3.5:6:3.5:2'), page('Verlauf', 'leds:0:0:12:1 cTyres:0:1:6:3.5 cPressure:6:1:6:3.5 cBrakes:0:4.5:6:3.5 cFuel:6:4.5:6:3.5'), page('Energie', 'leds:0:0:12:1 gFuel:0:1:2:7 gVe:2:1:2:7 gSoc:4:1:2:7 perLap:6:1:3:3 range:9:1:3:3 pitBy:6:4:3:4:ff8a3d toAdd:9:4:3:4:ff8a3d')], 'night', 'box'),
  info: design([page('Info', 'leds:0:0:12:1 gRadar:0:1:3:4 gTrace:3:1:6:2 gFlag:3:3:6:2 gWeather:9:1:3:4 gHint:0:5:8:3 gear:8:5:4:3:ffd400')], 'carbon', 'box'),
  ring: design([page('Ring', 'leds:0:0:12:1 fuel:0:1:3:2:35e0c2 perLap:0:3:3:2 speed:0:5:3:1.5 gRing:3:1:6:5.5 lastLap:9:1:3:2 delta:9:3:3:2 brakeBias:9:5:3:1.5 gChips:0:6.5:12:1.5'), ENERGY, TYRES], 'night', 'flat'),
  arc: design([page('Bogen', 'leds:0:0:12:1 gArc:0:1:8:5 fuel:8:1:4:1.7:35e0c2 water:8:2.7:4:1.7 delta:8:4.4:4:1.6 lastLap:0:6:4:2 curLap:4:6:4:2 bestLap:8:6:4:2'), ENERGY, TYRES], 'carbon', 'flat'),
  lcd: design([page('LCD', 'leds:0:0:12:1 gArc:0:1:8:5 speed:8:1:4:2 fuel:8:3:4:2 water:8:5:4:1 lastLap:0:6:6:2 delta:6:6:6:2'), TYRES], 'lcd', 'flat'),
  racer: design([page('Racer', 'gRpm:0:0:6:6 gSpeed:6:0:6:6 gDelta:0:6:12:1 curLap:0:7:4:1 position:4:7:4:1 lastLap:8:7:4:1')], 'neon', 'flat'),
});

/** Weitere Vorlagen */
Object.assign(DASH_PRESETS, {
  pitwall: design([page('Abstände', 'leds:0:0:12:1 gapAhead:0:1:4:3:ff8a3d gapBehind:8:1:4:3:4ea1ff gear:4:1:4:4:ffd400 position:0:4:4:2 lap:8:4:4:2 delta:4:5:4:3 lastLap:0:6:4:2 remaining:8:6:4:2'), ENERGY, WEATHER], 'red', 'box'),
  sectors: design([page('Sektoren', 'leds:0:0:12:1 s1:0:1:4:3:a78bfa s2:4:1:4:3:a78bfa s3:8:1:4:3:a78bfa gear:0:4:3:4:ffd400 curLap:3:4:6:2 delta:9:4:3:4 bestLap:3:6:3:2 lastLap:6:6:3:2'), TYRES], 'carbon', 'frame'),
  hotlap: design([page('Hotlap', 'leds:0:0:12:1.5 gDelta:0:1.5:12:2 curLap:0:3.5:8:3 gear:8:3.5:4:4.5:ffd400 bestLap:0:6.5:4:1.5 personalBest:4:6.5:4:1.5')], 'night', 'flat'),
  fuel: design([page('Sprit', 'leds:0:0:12:1 gFuel:0:1:2:7 gVe:2:1:2:7 perLap:4:1:4:2.5:35e0c2 range:8:1:4:2.5 toFinish:4:3.5:4:2.5 toAdd:8:3.5:4:2.5:ff8a3d pitBy:4:6:4:2:ff8a3d stops:8:6:4:2'), TYRES], 'night', 'box'),
  hybrid: design([page('Hybrid', 'leds:0:0:12:1 gSoc:0:1:2:7 gVe:2:1:2:7 gRing:4:1:5:5.5 regen:9:1:3:2:35e0c2 motorMap:9:3:3:2 migration:9:5:3:1.5 lastLap:4:6.5:4:1.5 delta:8:6.5:4:1.5'), ENERGY], 'ice', 'flat'),
  rain: design([page('Regen', 'leds:0:0:12:1 gWeather:0:1:3:5 wetness:3:1:3:2:4ea1ff rain:3:3:3:2:4ea1ff gear:6:1:3:4:ffd400 gTyres:9:1:3:5 trackTemp:3:5:3:1 lastLap:0:6:6:2 delta:6:6:6:2'), WEATHER, TYRES], 'ice', 'box'),
  gtbar: design([page('Lichtband', 'gBar:0:0:12:2 gear:4:2:4:4.5:ffd400 speed:4:6.5:4:1.5 tc:0:2:2:2:4ea1ff tcCut:2:2:2:2:4ea1ff abs:0:4:2:2:ffb020 brakeBias:2:4:2:2:ff5468 lastLap:8:2:4:2 delta:8:4:4:2 fuel:0:6:4:2:35e0c2 ve:8:6:4:2:35e0c2'), ENERGY, TYRES], 'carbon', 'box'),
  twin: design([page('Zwei Uhren', 'leds:0:0:12:1 gSpeed:0:1:5:5.5 gRpm:7:1:5:5.5 delta:5:1:2:2 position:5:3:2:2 lap:5:5:2:1.5 lastLap:0:6.5:4:1.5 curLap:4:6.5:4:1.5 bestLap:8:6.5:4:1.5')], 'gold', 'flat'),
  cluster: design([page('Cockpit', 'gBar:0:0:12:1.2 gFuel:0:1.5:1.5:5 gVe:1.5:1.5:1.5:5 gRing:3:1.2:6:5.5 gTyres:9:1.5:3:5 gChips:0:6.5:12:1.5'), ENERGY, TYRES], 'carbon', 'flat'),
  amber: design([page('Amber', 'leds:0:0:12:1 gArc:0:1:8:5 speed:8:1:4:2 lastLap:8:3:4:2 fuel:8:5:4:1 curLap:0:6:6:2 delta:6:6:6:2'), ENERGY], 'amber', 'flat'),
  bigspeed: design([page('Tempo', 'leds:0:0:12:1.5 speed:0:1.5:8:5 gear:8:1.5:4:5:ffd400 lap:0:6.5:4:1.5 position:4:6.5:4:1.5 delta:8:6.5:4:1.5')], 'day', 'flat'),
  tyres: design([page('Reifen', 'leds:0:0:12:1 gTyres:0:1:5:7 tFL:5:1:3.5:2 tFR:8.5:1:3.5:2 tRL:5:3:3.5:2 tRR:8.5:3:3.5:2 cPressure:5:5:7:3'), page('Bremsen', 'leds:0:0:12:1 bFL:0:1:6:2 bFR:6:1:6:2 bRL:0:3:6:2 bRR:6:3:6:2 cBrakes:0:5:12:3')], 'night', 'box'),
  pedals: design([page('Eingaben', 'leds:0:0:12:1 gTrace:0:1:9:3 gDelta:0:4:9:1.5 gPedals:9:1:3:7 gear:0:5.5:4.5:2.5:ffd400 speed:4.5:5.5:4.5:2.5')], 'carbon', 'box'),
  radar: design([page('Verkehr', 'leds:0:0:12:1 gRadar:0:1:5:7 gMap:5:1:4:5 gFlag:9:1:3:2 gapAhead:9:3:3:2 gapBehind:9:5:3:2 position:5:6:2:2 gear:7:6:2:2:ffd400 delta:9:7:3:1')], 'night', 'box'),
});

/** Vorlagen nach Kategorie: Reihenfolge wie in der Auswahl. Jede Vorlage steht in genau einer. */
export const DASH_GROUPS: Record<string, string[]> = {
  race: ['classic', 'ring', 'info', 'wall', 'pitwall', 'radar'],
  quali: ['quali', 'sectors', 'hotlap'],
  endu: ['endurance', 'fuel', 'hybrid', 'rain'],
  cls: ['hyper', 'lmp2', 'gt3', 'gtbar'],
  inst: ['tacho', 'arc', 'racer', 'twin', 'cluster'],
  retro: ['lcd', 'amber'],
  data: ['graph', 'tyres', 'pedals'],
  clean: ['minimal', 'focus', 'bigspeed'],
};

/** Vorlagen fürs virtuelle Lenkrad (durchsichtiger Hintergrund, für Stream und Spiel) */
export const RIG_PRESETS: Record<string, DashDesign> = {
  full: design([page('Rig', 'swheel:0:0:6:8 pClutch:7:2:1:6 pBrake:8.25:2:1:6 pThrottle:9.5:2:1:6 pHandbrake:11:2:1:6 gear:7:0:2:2:ffd400 speed:9.5:0:2.5:2')], 'clear', 'flat'),
  wheel: design([page('Rig', 'swheel:2:0:8:8')], 'clear', 'flat'),
  pedals: design([page('Rig', 'pClutch:1:0:3:8 pBrake:4.5:0:3:8 pThrottle:8:0:3:8')], 'clear', 'flat'),
};

/** Startvorschlag fürs Touch-Display: oben das Lenkrad-Dash (zusammengeschoben), darunter Tasten; zweite Seite Musik und Discord. */
export function touchStart(wheel: DashDesign): DashDesign {
  const base = fitDesign(wheel), share = 6 / DASH_ROWS;
  const key = (id: number, x: number, text: string, action: string): DashItem => ({ id, field: 'key', x, y: 6.1, w: 2.4, h: 1.9, color: '', text, action, icon: { 'LMU starten': 'flag', 'Discord Mute': 'mic', Musik: 'play', Lauter: 'volUp', Leiser: 'volDown' }[text] ?? 'page' });
  const first = base.pages[0].items.filter((i) => !i.field.startsWith('sw')).slice(0, MAX_ITEMS - 5).map((i, n) => fitItem({ ...i, id: n + 1, y: i.y * share, h: i.h * share, spin: false }));
  const next = first.length + 1;
  const keys = [key(next, 0, 'LMU starten', 'url:steam://rungameid/2399420'), key(next + 1, 2.4, 'Discord Mute', 'keys:Strg+Umschalt+M'), key(next + 2, 4.8, 'Musik', 'media:playpause'), key(next + 3, 7.2, 'Lauter', 'media:volup'), key(next + 4, 9.6, 'Seite', 'tele:page')];
  return {
    ...base, classDash: false, ratio: undefined,
    pages: [
      { name: 'Fahren', items: [...first, ...keys] },
      { name: 'Medien', items: [
        { id: 1, field: 'media', x: 0, y: 0, w: 7, h: 6, color: '' },
        { id: 2, field: 'web', x: 7, y: 0, w: 5, h: 6, color: '' },
        key(3, 0, 'Leiser', 'media:voldown'), key(4, 2.4, 'Lauter', 'media:volup'), key(5, 4.8, 'Discord Mute', 'keys:Strg+Umschalt+M'), key(6, 9.6, 'Seite', 'tele:page'),
      ] },
    ],
  };
}

/** Fertige Layouts für den zweiten Bildschirm */
export function touchPreset(id: 'cockpit' | 'graph' | 'deck' | 'voice', wheel: DashDesign): DashDesign {
  if (id === 'cockpit') return touchStart(wheel);
  const grid = (name: string, keys: [string, string, string][]): DashPage => ({ name, items: keys.slice(0, 24).map((k, n) => keyItem(n + 1, (n % 6) * 2, Math.floor(n / 6) * 2, k)) });
  const by = (names: string[]) => names.map((n) => KEY_PRESETS.find((k) => k[0] === n)!);
  const voice = by(['Discord Mute', 'Discord taub', 'TeamSpeak Mute', 'Lauter', 'Leiser', 'Ton aus']);
  const music = by(['Zurück', 'Start/Pause', 'Weiter', 'LMU', 'MFD ▶', 'Seite ▶']);
  const base = (pages: DashPage[]): DashDesign => ({ bg: '', theme: 'carbon', style: 'box', popup: true, banner: true, pages });
  if (id === 'deck') return base([grid('Tasten', KEY_PRESETS), grid('Sprache', [...voice, ...music])]);
  if (id === 'voice') return base([{ name: 'Medien', items: [
    { id: 1, field: 'media', x: 0, y: 0, w: 6, h: 4, color: '' }, { id: 2, field: 'web', x: 6, y: 0, w: 6, h: 4, color: '' },
    ...[...voice, ...music].map((k, n) => keyItem(n + 3, (n % 6) * 2, 4 + Math.floor(n / 6) * 2, k)),
  ] }]);
  const graph = DASH_PRESETS.graph;
  return { ...graph, pages: [...graph.pages, grid('Tasten', [...voice, ...music])] };
}

/** Erster freier Platz von links oben; null, wenn die Seite voll ist. */
export function freeSlot(items: DashItem[], w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y + h <= DASH_ROWS; y += 0.5) for (let x = 0; x + w <= DASH_COLS; x += 0.5) {
    if (!items.some((i) => x < i.x + i.w - 0.01 && x + w > i.x + 0.01 && y < i.y + i.h - 0.01 && y + h > i.y + 0.01)) return { x, y };
  }
  return null;
}
/** Fertige Tasten zum Antippen: [Beschriftung, Aktion, Symbol] */
export const KEY_PRESETS: [string, string, string][] = [
  ['Discord Mute', 'keys:Strg+Umschalt+M', 'mic'], ['Discord taub', 'keys:Strg+Umschalt+H', 'headset'], ['TeamSpeak Mute', 'keys:Strg+Umschalt+T', 'mic'],
  ['Start/Pause', 'media:playpause', 'play'], ['Zurück', 'media:prev', 'prev'], ['Weiter', 'media:next', 'next'],
  ['Lauter', 'media:volup', 'volUp'], ['Leiser', 'media:voldown', 'volDown'], ['Ton aus', 'media:mute', 'volOff'],
  ['LMU', 'url:steam://rungameid/2399420', 'flag'], ['MFD ▶', 'tele:mfd', 'dashboard'], ['Seite ▶', 'tele:page', 'page'],
];
export const keyItem = (id: number, x: number, y: number, [text, action, icon]: [string, string, string]): DashItem => ({ id, field: 'key', x, y, w: 2, h: 2, color: '', text, action, icon });
/** Seite wie ein Stream Deck: 6 × 4 gleich große Tasten. */
export const keyPage = (name: string): DashPage => ({ name, items: KEY_PRESETS.map((k, n) => keyItem(n + 1, (n % 6) * 2, Math.floor(n / 6) * 2, k)) });
