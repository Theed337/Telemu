/** Lampen (Philips Hue, Govee): was gerade leuchten soll. Rein rechnend, das Senden macht der Hauptprozess. */
export const LIGHT_EVENTS = ['red', 'fcy', 'yellow', 'green', 'blue', 'left', 'right', 'noLimiter', 'pit', 'box', 'impact', 'shift', 'pb', 'gain', 'loss', 'fuelLow', 'rain', 'drive'] as const;
export type LightEvent = (typeof LIGHT_EVENTS)[number];
export interface EventLook { on: boolean; color: string; blink: boolean }
/** events: welche Ereignisse diese Lampe zeigt */
export interface Lamp { key: string; name: string; events: LightEvent[]; colors?: Partial<Record<LightEvent, string>> }
export const LIGHT_GROUPS: Record<'flags' | 'side' | 'pits' | 'race', LightEvent[]> = {
  flags: ['red', 'fcy', 'yellow', 'green', 'blue'], side: ['left', 'right'], pits: ['noLimiter', 'pit', 'box', 'fuelLow'],
  race: ['shift', 'impact', 'pb', 'gain', 'loss', 'rain', 'drive'],
};
export const PALETTE = ['#ff0000', '#ff3000', '#ff6000', '#ff8000', '#ffb000', '#ffd000', '#ffff00', '#a0ff00', '#00ff40', '#00ff80', '#00ffc0', '#00ffff', '#0090ff', '#0040ff', '#2000ff', '#8000ff', '#a000ff', '#ff00ff', '#ff0080', '#ff80c0', '#ffffff', '#ffd8a8', '#102040', '#402000'];
/** eigene Farbe der Lampe für dieses Ereignis, sonst die allgemeine */
export const lampColor = (lamp: Lamp, event: LightEvent, cfg: LightConfig) => lamp.colors?.[event] ?? cfg.events[event].color;
const FLAGS: LightEvent[] = ['red', 'fcy', 'yellow', 'green', 'blue'];
export const LAMP_SETS = {
  all: LIGHT_EVENTS.filter((e) => e !== 'left' && e !== 'right'),
  left: LIGHT_EVENTS.filter((e) => e !== 'right'),
  right: LIGHT_EVENTS.filter((e) => e !== 'left'),
  flags: FLAGS,
  pits: ['noLimiter', 'pit', 'box', 'fuelLow'] as LightEvent[],
};
/** Vorschlag für eine neue Lampe anhand ihres Namens */
export const startEvents = (name: string): LightEvent[] => [...LAMP_SETS[/links|left/i.test(name) ? 'left' : /rechts|right/i.test(name) ? 'right' : 'all']];
export interface LightConfig {
  on: boolean; hueIp: string; hueUser: string; lamps: Lamp[]; bri: number;
  /** ohne Ereignis: vorherigen Zustand wiederherstellen, aus oder feste Farbe */
  rest: 'keep' | 'off' | 'color'; restColor: string;
  events: Record<LightEvent, EventLook>;
}
const look = (color: string, blink = false, on = true): EventLook => ({ on, color, blink });
export const LIGHT_DEFAULT: LightConfig = {
  on: false, hueIp: '', hueUser: '', lamps: [], bri: 100, rest: 'keep', restColor: '#402000',
  events: {
    red: look('#ff0000', true), fcy: look('#ffb000', true), yellow: look('#ffd000'), green: look('#00ff40'), blue: look('#0040ff', true),
    left: look('#ff3000'), right: look('#ff3000'), noLimiter: look('#ff00ff', true), pit: look('#ffffff'), box: look('#ff6000', true),
    impact: look('#ff0000'), shift: look('#ff0000', false, false), pb: look('#a000ff', true), gain: look('#00ff80'), loss: look('#ff4040'),
    fuelLow: look('#ff8000', false, false), rain: look('#0080ff', false, false), drive: look('#102040', false, false),
  },
};
const HEX = /^#[0-9a-f]{6}$/i;
export const isLanIp = (ip: string) => /^(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01])|169\.254)\.\d{1,3}\.\d{1,3}$/.test(ip);

export function fitLights(v: unknown): LightConfig {
  const x = (v ?? {}) as Partial<LightConfig>, d = LIGHT_DEFAULT;
  return {
    on: x.on === true, hueIp: isLanIp(x.hueIp ?? '') ? x.hueIp! : '', hueUser: /^[A-Za-z0-9-]{10,80}$/.test(x.hueUser ?? '') ? x.hueUser! : '',
    lamps: (Array.isArray(x.lamps) ? x.lamps : []).filter((l) => l && /^(hue:\d{1,4}|govee:[\d.]{7,15})$/.test(l.key)).slice(0, 20)
      .map((l) => ({ key: l.key, name: String(l.name ?? '').slice(0, 40), events: Array.isArray(l.events) ? LIGHT_EVENTS.filter((e) => l.events.includes(e)) : startEvents(String(l.name ?? '')),
        ...(l.colors && typeof l.colors === 'object' ? { colors: Object.fromEntries(LIGHT_EVENTS.filter((e) => HEX.test(l.colors![e] ?? '')).map((e) => [e, l.colors![e]!])) } : {}) })),
    bri: Math.min(100, Math.max(5, Math.round(Number(x.bri) || d.bri))),
    rest: x.rest === 'off' || x.rest === 'color' ? x.rest : 'keep', restColor: HEX.test(x.restColor ?? '') ? x.restColor! : d.restColor,
    events: Object.fromEntries(LIGHT_EVENTS.map((e) => {
      const o = x.events?.[e];
      return [e, { on: o?.on ?? d.events[e].on, color: HEX.test(o?.color ?? '') ? o!.color : d.events[e].color, blink: o?.blink ?? d.events[e].blink }];
    })) as Record<LightEvent, EventLook>,
  };
}

/** Was der Regisseur aus dem Spiel braucht */
export interface LightInput {
  flag?: 'red' | 'fcy' | 'yellow' | 'blue' | null; inPits: boolean; limiter?: boolean; rpmShare: number; impactAgo?: number;
  side: 'left' | 'right' | 'both' | null; boxNow: boolean; personalBest: number | null; place: number; race: boolean; lapsOnFuel: number | null; rain: number; speed: number;
}

/** Merkt sich kurze Ereignisse (Grün nach Gelb, Bestzeit, Platzwechsel). */
export class LightDirector {
  private until: Partial<Record<LightEvent, number>> = {};
  private last: LightInput | null = null;
  reset() { this.until = {}; this.last = null; }

  /** aktive Ereignisse, wichtigstes zuerst */
  active(i: LightInput, now: number): LightEvent[] {
    const was = this.last;
    this.last = i;
    const flagged = (f: LightInput['flag']) => f === 'red' || f === 'fcy' || f === 'yellow';
    if (was) {
      if (flagged(was.flag) && !flagged(i.flag)) this.until.green = now + 4000;
      if (i.personalBest !== null && was.personalBest !== null && i.personalBest < was.personalBest - 0.001) this.until.pb = now + 5000;
      if (i.race && was.race && i.place && was.place && i.place !== was.place && !i.inPits && !was.inPits) this.until[i.place < was.place ? 'gain' : 'loss'] = now + 2500;
    }
    const on: Record<LightEvent, boolean> = {
      red: i.flag === 'red', fcy: i.flag === 'fcy', yellow: i.flag === 'yellow', green: false, blue: i.flag === 'blue',
      left: i.side === 'left' || i.side === 'both', right: i.side === 'right' || i.side === 'both',
      noLimiter: i.inPits && i.limiter === false && i.speed > 20, pit: i.inPits && i.speed > 3, box: i.boxNow && !i.inPits,
      impact: i.impactAgo !== undefined && i.impactAgo < 1.5, shift: i.rpmShare > 0.965, pb: false, gain: false, loss: false,
      fuelLow: i.lapsOnFuel !== null && i.lapsOnFuel < 2, rain: i.rain > 0.15, drive: true,
    };
    return LIGHT_EVENTS.filter((e) => on[e] || (this.until[e] ?? 0) > now);
  }
}

/** Was eine Lampe zeigen soll; null = Ruhezustand. */
export function lampEvent(events: LightEvent[], lamp: Lamp, cfg: LightConfig): LightEvent | null {
  const usable = events.filter((e) => cfg.events[e].on && lamp.events.includes(e));
  const flags: LightEvent[] = ['red', 'fcy', 'yellow'];
  // Hat die Lampe nur eine Seite, ist das Auto daneben wichtiger als alles außer den Flaggen
  const sides = (['left', 'right'] as const).filter((x) => lamp.events.includes(x));
  const side = sides.length === 1 && usable.includes(sides[0]) ? sides[0] : null;
  return usable.find((e) => flags.includes(e)) ?? side ?? usable[0] ?? null;
}

export function hsv(hex: string): { hue: number; sat: number; val: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: Math.round((h / 6) * 65535), sat: max ? Math.round((d / max) * 254) : 0, val: max };
}
