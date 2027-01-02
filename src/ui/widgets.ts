import { forecastSteps } from '../core/engine/forecast';
import { cornerVerdict } from '../core/engine/cornerFeedback';
import { webUrl } from '../core/deck';
import { iconSvg, TILE_ICON } from './icons';
import { deckIcon } from './deckIcons';
import { fitPages, pageAt } from '../core/mfd';
/** HTML-Widgets für Overlays und Dashboard-Kacheln. Alle Texte werden maskiert. */
import type { Snapshot } from '../core/core';
import type { Car } from '../core/types';
import { t, fmt, fmtDown, fmtUp, fmtTime, fmtClock, type Lang } from './i18n';
import { boxText, changeText } from './tyreText';
import { lineChart, WHEEL_COLORS } from './chart';
import { autoDesign, DASH_COLS, DASH_PRESETS, DASH_ROWS, RIG_PRESETS, fitDesign, type DashDesign, type DashItem } from '../core/dash';
import { nextNote, nextTip, type Note, type Tip } from '../core/engine/coach';
import { carView } from '../core/engine/line';
import { gapSeconds } from '../core/engine/insights';
import { MIN_SECONDS } from '../core/engine/tyres';

/** Ein Hinweis des Coachs als Satz. */
/** Hinweis in Worten statt Metern: beim Fahren lässt sich „15 m“ nicht schätzen. */
export const tipText = (l: Lang, x: Tip) => {
  const big = x.code === 'slowApex' ? x.value >= 12 : x.code !== 'line' && x.value >= 25;
  return t(l, 'tip_' + x.code + (big ? 'Big' : ''), [x.value]);
};
/** Gesprochene Ansage vor einer Bremszone. */
export interface CallParts { dir: boolean; gear: boolean; kmh: boolean; tip: boolean; lift?: boolean }
export const CALL_ALL: CallParts = { dir: true, gear: true, kmh: true, tip: true };
/** Einzelne Kurve „Linkskurve“, Kurvenfolge kurz: „links rechts links“. */
const turnsText = (l: Lang, dir: 'left' | 'right', more: Note['dir'][] = []) => (more.length
  ? [dir, ...more].map((d) => t(l, d === 'left' ? 'say_l' : 'say_r')).join(' ')
  : t(l, 'say_' + dir));
export const noteText = (l: Lang, n: Note, parts: CallParts = CALL_ALL) => [
  parts.dir ? (n.dir ? turnsText(l, n.dir, n.more) : t(l, 'say_corner')) : '',
  n.lift ? t(l, 'say_lift') : '',
  parts.gear && n.gear > 0 ? t(l, 'say_gear', [n.gear]) : '',
  parts.kmh && n.kmh ? t(l, 'say_kmh', [n.kmh]) : '',
  // 'line' nennt nur verlorene Zeit ohne Ursache: steht in der Liste, wird aber nicht gerufen
  parts.tip && n.tip && n.tip.code !== 'line' ? tipText(l, n.tip) : '',
  n.then ? t(l, 'say_then', [parts.dir && n.then.dir ? turnsText(l, n.then.dir, n.then.more) : '', parts.gear && n.then.gear > 0 ? t(l, 'say_gear', [n.then.gear]) : '']).replace(/\s+/g, ' ').trim() : '',
].filter(Boolean).join(', ');
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const row = (cells: unknown[], cls = '') => `<tr class="${cls}">${cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
const stat = (k: string, v: string, cls = '') => `<div class="stat ${cls}"><small>${esc(k)}</small><b>${esc(v)}</b></div>`;
const mapPoints = new Map<number, [number, number]>();
let mapTrack = '';
/** Verlauf von Gas und Bremse für das Fahr-HUD: die letzten sechs Sekunden Spielzeit */
let trace: { at: number; th: number; br: number }[] = [];
const TRACE_S = 6;
function traceSvg(at: number, th: number, br: number): string {
  const last = trace.at(-1);
  if (last && (at < last.at || at - last.at > 2)) trace = []; // neue Session oder lange Pause
  if (!last || at > last.at) trace.push({ at, th, br });
  while (trace.length && at - trace[0].at > TRACE_S) trace.shift();
  const line = (k: 'th' | 'br', color: string) => `<polyline points="${trace.map((x) => `${(300 - ((at - x.at) / TRACE_S) * 300).toFixed(1)},${(58 - x[k] * 56).toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2"/>`;
  return `<svg class="trace" viewBox="0 0 300 60" preserveAspectRatio="none">${line('th', '#3ddc84')}${line('br', '#ff3b30')}</svg>`;
}
/** Stern als Vieleck um (x, y) */
const star = (x: number, y: number, r: number, color: string) =>
  `<polygon points="${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; return `${x + Math.cos(a) * k},${y + Math.sin(a) * k}`; }).join(' ')}" fill="${color}" stroke="#05090c" stroke-width="${r / 8}"/>`;
/** Nachname (bzw. Startnummer), kurz genug für die Karte */
const shortName = (driver: string) => (driver.trim().split(/\s+/).at(-1) ?? '').slice(0, 14);
const fastestOf = (cars: Car[]) => cars.reduce<Car | null>((best, c) => (c.bestLap && (!best || c.bestLap < best.bestLap!) ? c : best), null);

function gapTo(me: Car, o: Car): number {
  const lap = me.estLap || o.estLap;
  if (!lap) return 0;
  let g = o.timeIntoLap - me.timeIntoLap;
  if (g > lap / 2) g -= lap;
  if (g < -lap / 2) g += lap;
  return g;
}

/** Felder für das selbst zusammengestellte Overlay. */
export const FIELDS: Record<string, { label: string; value: (s: Snapshot) => string }> = {
  speed: { label: 'speed', value: (s) => fmt(s.frame.player!.speedKmh, 0) },
  gear: { label: 'gear', value: (s) => (s.frame.player!.gear < 0 ? 'R' : String(s.frame.player!.gear || 'N')) },
  delta: { label: 'delta', value: (s) => (s.delta === null ? '–' : (s.delta > 0 ? '+' : '') + s.delta.toFixed(2)) },
  lastLap: { label: 'lastLap', value: (s) => fmtTime(s.frame.player!.lastLap) },
  bestLap: { label: 'bestLap', value: (s) => fmtTime(s.frame.player!.bestLap) },
  position: { label: 'classPos', value: (s) => `P${s.frame.player!.classPlace}` },
  lap: { label: 'lap', value: (s) => String(s.frame.player!.lap) },
  fuel: { label: 'fuel', value: (s) => fmtDown(s.frame.player!.fuel) + ' l' },
  ve: { label: 've', value: (s) => (s.frame.player!.virtualEnergy === null ? '–' : fmtDown(s.frame.player!.virtualEnergy! * 100) + ' %') },
  perLap: { label: 'perLap', value: (s) => fmt(s.plan!.fuel.avg5, 2) + ' l' },
  pitBy: { label: 'pitBy', value: (s) => String(s.box?.lap ?? s.plan!.pitByLap ?? '–') },
  brakeBias: { label: 'brakeBias', value: (s) => fmt((1 - s.frame.player!.brakeBiasRear) * 100) + ' %' },
  curLap: { label: 'curLap', value: (s) => { const p = s.frame.player!, now = p.elapsed - p.lapStartET; return now >= 0 ? fmtTime(now) : '–'; } },
  personalBest: { label: 'pb', value: (s) => fmtTime(s.personalBest) },
  s1: { label: 'sector1', value: (s) => secText(s.frame.player!.curS1 ?? s.frame.player!.lastS1) },
  s2: { label: 'sector2', value: (s) => { const p = s.frame.player!; return p.curS1 && p.curS2 ? secText(p.curS2 - p.curS1) : p.curS1 ? '–' : secText(p.lastS1 && p.lastS2 ? p.lastS2 - p.lastS1 : null); } },
  s3: { label: 'sector3', value: (s) => { const p = s.frame.player!; return secText(p.lastLap && p.lastS2 ? p.lastLap - p.lastS2 : null); } },
  gapAhead: { label: 'gapAhead', value: (s) => gapText(s, -1) },
  gapBehind: { label: 'gapBehind', value: (s) => gapText(s, 1) },
  remaining: { label: 'remaining', value: (s) => fmtClock(s.frame.session!.remaining) },
  session: { label: 'session', value: (s) => s.frame.session!.type.toUpperCase() },
  rpm: { label: 'rpm', value: (s) => fmt(s.frame.player!.rpm, 0) },
  tc: { label: 'aidTc', value: (s) => aidText(s.frame.player!.aids.tc) },
  tcSlip: { label: 'aidTcSlip', value: (s) => aidText(s.frame.player!.aids.tcSlip) },
  tcCut: { label: 'aidTcCut', value: (s) => aidText(s.frame.player!.aids.tcCut) },
  abs: { label: 'aidAbs', value: (s) => aidText(s.frame.player!.aids.abs) },
  motorMap: { label: 'motorMap', value: (s) => aidText(s.frame.player!.aids.motorMap) },
  migration: { label: 'migration', value: (s) => aidText(s.frame.player!.aids.migration ?? [0, 0]) },
  swayF: { label: 'swayF', value: (s) => aidText(s.frame.player!.aids.swayF ?? [0, 0]) },
  swayR: { label: 'swayR', value: (s) => aidText(s.frame.player!.aids.swayR ?? [0, 0]) },
  regen: { label: 'regenLevel', value: (s) => (s.frame.player!.regen ? fmt(s.frame.player!.regen!, 0) : '–') },
  water: { label: 'water', value: (s) => (s.frame.player!.waterC ? fmt(s.frame.player!.waterC!, 0) + '°' : '–') },
  oil: { label: 'oil', value: (s) => (s.frame.player!.oilC ? fmt(s.frame.player!.oilC!, 0) + '°' : '–') },
  soc: { label: 'battery', value: (s) => (s.frame.player!.soc === null ? '–' : fmt(s.frame.player!.soc! * 100, 0) + ' %') },
  range: { label: 'range', value: (s) => fmtDown(Math.min(s.plan!.lapsOnFuel ?? Infinity, s.plan!.lapsOnVe ?? Infinity)) },
  toAdd: { label: 'toAdd', value: (s) => (s.plan!.fuelToAdd === null ? '–' : fmtUp(s.plan!.fuelToAdd) + ' l') },
  toFinish: { label: 'toFinish', value: (s) => (s.plan!.fuelToFinish === null ? '–' : fmtUp(s.plan!.fuelToFinish) + ' l') },
  stops: { label: 'stops', value: (s) => String(s.plan!.stopsNeeded ?? '–') },
  airTemp: { label: 'airNow', value: (s) => fmt(s.frame.session!.ambientC, 0) + ' °C' },
  trackTemp: { label: 'asphalt', value: (s) => fmt(s.frame.session!.trackC, 0) + ' °C' },
  rain: { label: 'rainNow', value: (s) => fmt(s.frame.session!.rain * 100, 0) + ' %' },
  wetness: { label: 'wetness', value: (s) => fmt(s.frame.session!.wetness * 100, 0) + ' %' },
  ...Object.fromEntries(['FL', 'FR', 'RL', 'RR'].flatMap((n, i) => [
    ['t' + n, { label: 'f_t' + n, value: (s: Snapshot) => fmt(s.frame.player!.wheels[i].coreC ?? s.frame.player!.wheels[i].tempC, 0) + '°' }],
    ['p' + n, { label: 'f_p' + n, value: (s: Snapshot) => fmt(s.frame.player!.wheels[i].pressureKPa, 0) }],
    ['b' + n, { label: 'f_b' + n, value: (s: Snapshot) => fmt(s.frame.player!.wheels[i].brakeC, 0) + '°' }],
  ])),
};

// kürzere Namen für das Lenkrad-Dash
const DASH_LABELS: Record<string, string> = { speed: 'ds_speed', brakeBias: 'ds_bias', perLap: 'ds_perLap', pitBy: 'ds_pitBy', range: 'ds_range', ...Object.fromEntries(['FL', 'FR', 'RL', 'RR'].flatMap((n) => [['t' + n, 'ds_t' + n], ['p' + n, 'ds_p' + n]])) };
const secText = (v: number | null) => (v === null || v <= 0 ? '–' : fmt(v, 3));
// max: 0 = nicht vorhanden, -1 = Stufe bekannt, Höchstwert unbekannt
const aidText = ([v, max]: [number, number]) => (max !== 0 ? String(v) : '–');
function gapText(s: Snapshot, offset: -1 | 1): string {
  const me = s.frame.cars.find((c) => c.isPlayer);
  const other = me && s.frame.cars.find((c) => c.className === me.className && c.classPlace === me.classPlace + offset);
  if (!me || !other) return '–';
  const race = s.frame.session!.type === 'race', gap = gapSeconds(race, me, other);
  return gap === null ? '–' : Math.abs(gap).toFixed(race ? 1 : 2);
}

const WHEELS = { de: ['VL', 'VR', 'HL', 'HR'], en: ['FL', 'FR', 'RL', 'RR'] };
const wheelChart = (s: Snapshot, l: Lang, key: 'core' | 'kPa' | 'brake', unit: string) =>
  lineChart(WHEELS[l].map((name, i) => ({ name, color: WHEEL_COLORS[i], values: s.history.map((h) => h[key][i]) })), unit)
  || `<div class="msg">${esc(t(l, 'collecting'))}</div>`;

/** Ein Feld des Lenkrad-Dashs; ohne Live-Daten erscheinen Striche. */
function dashContent(field: string, s: Snapshot | null, l: Lang): string {
  const p = s?.frame.player, live = !!(s && p && s.plan);
  if (field === 'leds') {
    const r = p?.maxRpm ? p.rpm / p.maxRpm : 0;
    return `<div class="leds">${Array.from({ length: 14 }, (_, i) => `<i class="${r > 0.69 + i * 0.02 ? (i < 7 ? 'g' : i < 11 ? 'y' : 'r') : ''}"></i>`).join('')}</div>`;
  }
  if (field === 'tyres') return `<div class="tg">${[0, 1, 2, 3].map((i) => `<b>${live ? fmt(p!.wheels[i].coreC ?? p!.wheels[i].tempC, 0) : '–'}°<small>${live ? fmt(p!.wheels[i].pressureKPa, 0) : '–'} kPa</small></b>`).join('')}</div>`;
  const def = FIELDS[field];
  if (!def) return '';
  const value = live ? def.value(s!) : field === 'gear' ? 'N' : '–';
  // lange Beschriftungen schrumpfen mit (--n = Zeichenzahl)
  const label = t(l, DASH_LABELS[field] ?? def.label);
  return `${field === 'gear' ? '' : `<small style="--n:${label.length}">${esc(label)}</small>`}<b style="--v:${Math.max(3, value.length)}">${esc(value)}</b>`;
}
/** Lage eines Elements auf der Fläche, in Prozent */
export const itemBox = (i: DashItem) => `left:${((i.x / DASH_COLS) * 100).toFixed(3)}%;top:${((i.y / DASH_ROWS) * 100).toFixed(3)}%;width:${((i.w / DASH_COLS) * 100).toFixed(3)}%;height:${((i.h / DASH_ROWS) * 100).toFixed(3)}%${i.rot ? `;transform:rotate(${i.rot}deg)` : ''}`;
const PEDAL = { pThrottle: ['throttle', '#22c55e'], pBrake: ['brake', '#ef4444'], pClutch: ['clutch', '#3b82f6'], pHandbrake: ['handbrake', '#f59e0b'] } as const;
const PEDAL_LABEL = { de: { throttle: 'GAS', brake: 'BR', clutch: 'KUP', handbrake: 'HB' }, en: { throttle: 'THR', brake: 'BRK', clutch: 'CLU', handbrake: 'HB' } };
/** Stellung einer Achse: zuerst vom angelernten Gerät, sonst aus den Werten des Spiels */
function axis(s: Snapshot | null, role: 'steer' | 'throttle' | 'brake' | 'clutch' | 'handbrake'): number {
  const own = s?.inputs?.[role], p = s?.frame.player;
  if (own !== null && own !== undefined) return own;
  if (!p || role === 'handbrake') return 0;
  return role === 'steer' ? p.steering : p[role];
}
const WHEEL_SVG = `<svg viewBox="-50 -50 100 100"><circle r="42" fill="none" stroke="currentColor" stroke-width="11"/><path d="M-40 -4H-14M14 -4H40M0 16V40" stroke="currentColor" stroke-width="9"/><rect x="-18" y="-14" width="36" height="30" rx="7" fill="#15181d" stroke="currentColor" stroke-width="3"/><rect x="-3.5" y="-48" width="7" height="12" fill="#facc15"/></svg>`;
const svg = (body: string) => `<svg viewBox="-50 -50 100 100">${body}</svg>`;
const hub = (w: number, h: number) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="6" fill="#15181d" stroke="currentColor" stroke-width="2"/>`;
const mark = (y: number) => `<rect x="-3" y="${y}" width="6" height="9" fill="#facc15"/>`;
const line = (d: string, w: number) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** eigene Lenkradformen: GT (unten flach), Prototyp (offenes Joch), Formel */
const RIMS: Record<string, string> = {
  swGt: svg(line('M-30 33C-48 20 -50 -18 -30 -32C-14 -44 14 -44 30 -32C50 -18 48 20 30 33Z', 9) + hub(68, 40) + mark(-45)),
  swProto: svg(line('M-40 -30V28C-40 34 -36 36 -30 36M40 -30V28C40 34 36 36 30 36', 12) + hub(78, 46) + line('M-30 -30H30', 4) + mark(-34)),
  swFormula: svg(line('M-34 -24C-48 -20 -48 26 -34 30M34 -24C48 -20 48 26 34 30', 13) + hub(72, 50) + `<rect x="-17" y="-20" width="34" height="14" rx="2" fill="#05090c" stroke="currentColor"/>` + mark(-36)),
};
const paddle = (left: boolean) => `<svg viewBox="0 0 40 100" preserveAspectRatio="none"><path class="pad" d="${left ? 'M36 4C14 8 4 26 4 50S14 92 36 96C30 70 30 30 36 4Z' : 'M4 4C26 8 36 26 36 50S26 92 4 96C10 70 10 30 4 4Z'}"/><path d="${left ? 'M13 50h13' : 'M14 50h13M20.5 43.5v13'}" stroke="currentColor" stroke-width="3.5" fill="none"/></svg>`;
const turn = (s: Snapshot | null) => axis(s, 'steer') * ((s?.inputs?.range ?? 540) / 2);
/** Rundinstrument: Bogen von 135° bis 405°, gefüllt bis zum Anteil r */
function gauge(r: number, big: string, small: string, color: string): string {
  const len = 2 * Math.PI * 42 * 0.75, part = Math.min(1, Math.max(0, r));
  const ring = (dash: number, stroke: string) => `<circle r="42" fill="none" stroke="${stroke}" stroke-width="11" stroke-dasharray="${dash.toFixed(1)} 999" transform="rotate(135)"/>`;
  return `<svg class="gauge" viewBox="-50 -50 100 100">${ring(len, '#ffffff22')}${part ? ring(len * part, color) : ''}<text y="8" text-anchor="middle" font-size="30" fill="currentColor">${esc(big)}</text><text y="25" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">${esc(small)}</text></svg>`;
}
const rpmColor = (r: number) => (r > 0.93 ? '#ff4757' : r > 0.82 ? '#ffb020' : 'var(--acc)');
/** Großer Gang im Drehzahlring */
function ringGauge(r: number, gear: string, speed: string): string {
  const len = 2 * Math.PI * 44, part = Math.min(1, Math.max(0, r));
  return `<svg class="gauge" viewBox="-50 -50 100 100"><circle r="44" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="7"/><circle r="44" fill="none" style="stroke:${rpmColor(part)}" stroke-width="7" stroke-dasharray="${(len * part).toFixed(1)} 999" transform="rotate(-90)"/><text y="13" text-anchor="middle" font-size="58" fill="currentColor">${esc(gear)}</text><text y="33" text-anchor="middle" font-size="11" fill="currentColor" opacity=".65">${esc(speed)}</text></svg>`;
}
/** Drehzahlbogen: Balken steigen von links unten nach rechts, darunter der Gang */
function arcGauge(r: number, thousands: number, gear: string, rpm: string): string {
  const n = 32, part = Math.min(1, Math.max(0, r));
  // Kurve von links unten nach rechts oben (quadratische Bézierkurve)
  const at = (t: number) => [(1 - t) ** 2 * 12 + 2 * (1 - t) * t * 20 + t * t * 192, (1 - t) ** 2 * 96 + 2 * (1 - t) * t * 12 + t * t * 14] as const;
  const bars = Array.from({ length: n }, (_, i) => {
    const [x, y] = at((i + 0.5) / n), [bx, by] = at((i + 1) / n), [ax, ay] = at(i / n);
    const lit = i < Math.round(part * n), angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    return `<rect x="-2.6" y="-8" width="5.2" height="16" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})" style="fill:${lit ? rpmColor((i + 1) / n) : 'currentColor'}" opacity="${lit ? 1 : 0.14}"/>`;
  }).join('');
  const ticks = Array.from({ length: thousands }, (_, i) => { if (!i) return ''; const [x, y] = at((i + 1) / thousands); return `<text x="${(x + 4).toFixed(1)}" y="${(y + 18).toFixed(1)}" text-anchor="middle" font-size="8" fill="currentColor" opacity=".6">${i + 1}</text>`; }).join('');
  return `<svg class="gauge" viewBox="0 0 200 112">${bars}${ticks}<text x="124" y="92" text-anchor="middle" font-size="62" fill="currentColor">${esc(gear)}</text><text x="196" y="108" text-anchor="end" font-size="11" fill="currentColor" opacity=".65">${esc(rpm)}</text></svg>`;
}
/** Reihe runder Anzeigen mit farbigem Ring */
const CHIPS = [['tc', '#ffd400'], ['tcCut', '#ff8a3d'], ['abs', '#4ea1ff'], ['brakeBias', '#ff5468'], ['range', '#35e0c2'], ['position', '#a78bfa'], ['airTemp', '#e5e7eb'], ['trackTemp', '#9aa3ad']] as const;
const chips = (s: Snapshot | null, l: Lang) => `<div class="gchips">${CHIPS.map(([k, color]) => { const label = t(l, DASH_LABELS[k] ?? FIELDS[k].label); return `<div><i style="border-color:${color}"><b>${esc(s ? FIELDS[k].value(s) : '–')}</b></i><small>${esc(label)}</small></div>`; }).join('')}</div>`;
/** Füllstand als Säule */
const column = (r: number | null, label: string, value: string, color: string) => `<div class="gcol"><b>${esc(value)}</b><div><span style="height:${Math.round(Math.min(1, Math.max(0, r ?? 0)) * 100)}%;background:${color}"></span></div><small>${esc(label)}</small></div>`;
const tyreColor = (c: number) => (c < 70 ? '#4ea1ff' : c < 85 ? '#35e0c2' : c <= 100 ? '#3ddc5a' : c <= 110 ? '#ffb020' : '#ff4757');
function graphic(field: string, s: Snapshot | null, l: Lang): string {
  const p = s?.frame.player, live = !!(s && p && s.plan);
  if (field === 'gRpm') return gauge(live && p!.maxRpm ? p!.rpm / p!.maxRpm : 0, live ? FIELDS.gear.value(s!) : 'N', live ? fmt(p!.rpm, 0) + ' U/min' : 'U/min', live && p!.rpm / (p!.maxRpm || 1) > 0.93 ? '#ff4757' : '#35e0c2');
  if (field === 'gRing') return ringGauge(live && p!.maxRpm ? p!.rpm / p!.maxRpm : 0, live ? FIELDS.gear.value(s!) : 'N', live ? fmt(p!.speedKmh, 0) + ' km/h' : 'km/h');
  if (field === 'gArc') return arcGauge(live && p!.maxRpm ? p!.rpm / p!.maxRpm : 0, Math.min(16, Math.max(4, live && p!.maxRpm ? Math.floor(p!.maxRpm / 1000) : 8)), live ? FIELDS.gear.value(s!) : 'N', live ? fmt(p!.rpm, 0) + ' U/min' : 'U/min');
  if (field === 'gBar') {
    const r = live && p!.maxRpm ? p!.rpm / p!.maxRpm : 0;
    return `<div class="gbar">${Array.from({ length: 30 }, (_, i) => `<i class="${r > 0.5 + i * 0.0165 ? (i < 16 ? 'g' : i < 24 ? 'y' : 'r') : ''}"></i>`).join('')}</div>`;
  }
  if (field === 'gChips') return chips(live ? s : null, l);
  if (field === 'gSpeed') return gauge(live ? p!.speedKmh / 350 : 0, live ? fmt(p!.speedKmh, 0) : '–', 'km/h', '#4ea1ff');
  if (field === 'gFuel') return column(live && p!.fuelCapacity ? p!.fuel / p!.fuelCapacity : null, l === 'de' ? 'Sprit' : 'Fuel', live ? fmtDown(p!.fuel, p!.fuel < 20 ? 1 : 0) + ' l' : '–', '#35e0c2');
  if (field === 'gVe') return column(live ? p!.virtualEnergy : null, 'VE', live ? FIELDS.ve.value(s!) : '–', '#a78bfa');
  if (field === 'gSoc') return column(live ? p!.soc : null, t(l, 'battery'), live ? FIELDS.soc.value(s!) : '–', '#ffd400');
  if (field === 'gTyres') return `<div class="gtyres">${[0, 1, 2, 3].map((i) => { const w = p?.wheels[i], c = live ? w!.coreC ?? w!.tempC : null; return `<i style="background:${c === null ? '#ffffff22' : tyreColor(c)}"><b>${c === null ? '–' : fmt(c, 0) + '°'}</b><small>${live ? fmt(w!.pressureKPa, 0) : '–'}</small></i>`; }).join('')}</div>`;
  if (field === 'gDelta') {
    const d = live ? s!.delta : null, w = d === null ? 0 : Math.min(50, Math.abs(d) * 50);
    return `<div class="gdelta"><span style="${d !== null && d > 0 ? 'left:50%;background:#ff4757' : 'right:50%;background:#3ddc5a'};width:${w.toFixed(1)}%"></span><b>${d === null ? '–' : (d > 0 ? '+' : '') + d.toFixed(2)}</b></div>`;
  }
  if (field === 'gPedals') return `<div class="pedals">${(['pClutch', 'pBrake', 'pThrottle'] as const).map((k) => pedal(k, s, l)).join('')}</div>`;
  if (field === 'gRadar') return `<div class="gbox gradar">${live ? widgets.radar(s!, l) : `<small>${esc(t(l, 'el_gRadar'))}</small>`}</div>`;
  if (field === 'gTrace') return `<div class="gbox gtrace">${live ? traceSvg(p!.elapsed, p!.throttle, p!.brake) : `<small>${esc(t(l, 'el_gTrace'))}</small>`}</div>`;
  if (field === 'gFlag') {
    const f = live ? p!.flag : null;
    return `<div class="gbox gflag ${f ?? ''}">${f ? `<b>${esc(t(l, 'flag_' + f))}</b>` : `<small>${esc(t(l, live ? 'noFlag' : 'el_gFlag'))}</small>`}</div>`;
  }
  if (field === 'gWeather') {
    if (!live) return `<div class="gbox"><small>${esc(t(l, 'el_gWeather'))}</small></div>`;
    const x = s!.frame.session!, next = s!.lmu?.weather.length ? forecastSteps(s!.lmu.weather, x.currentET, x.remaining, s!.plan!.avgLap, null).find((n) => n.inSec > 0) : undefined;
    const line = (a: string, b: string) => `<span><small>${esc(a)}</small><b>${b}</b></span>`;
    return `<div class="gbox gweather">${line(t(l, 'fcAir'), fmt(x.ambientC) + '°')}${line(t(l, 'fcTrack'), fmt(x.trackC) + '°')}${line(t(l, 'fcWet'), fmt(x.wetness * 100, 0) + ' %')}${next ? line(t(l, 'rainSoon'), fmt(next.rain * 100, 0) + ' %') : ''}</div>`;
  }
  if (field === 'gHint') {
    if (!live) return `<div class="gbox"><small>${esc(t(l, 'el_gHint'))}</small></div>`;
    const f = s!.plan!, laps = Math.min(f.lapsOnFuel ?? Infinity, f.lapsOnVe ?? Infinity), box = s!.box && s!.box.lapsLeft <= 5 ? s!.box : null;
    const head = box ? `<b class="${box.lapsLeft ? 'warn' : 'alert'}">${esc(boxText(l, box))}</b>` : `<b>${esc(Number.isFinite(laps) ? t(l, 'hintLaps', [fmtDown(laps)]) : t(l, 'recCollect'))}</b>`;
    const save = s!.saving.map((x) => `<small>${esc(t(l, x.kind === 'fuel' ? 'saveFuel' : 'saveVe', x.kind === 'fuel' ? [x.save.toFixed(2), x.target.toFixed(2), x.percent.toFixed(0)] : [(x.save * 100).toFixed(2), (x.target * 100).toFixed(2), x.percent.toFixed(0)]))}</small>`).join('');
    return `<div class="gbox ghint">${head}${save}</div>`;
  }
  const inner = { gMap: 'map', cTyres: 'chart_tyres', cPressure: 'chart_pressure', cBrakes: 'chart_brakes', cFuel: 'chart_fuel' }[field]!;
  return `<div class="gbox w w-${inner}">${live ? widgets[inner](s!, l) : `<small>${esc(t(l, 'el_' + field))}</small>`}</div>`;
}
function shape(i: DashItem, s: Snapshot | null, l: Lang, src: (key: string) => string): string | null {
  switch (i.field) {
    case 'gRpm': case 'gSpeed': case 'gFuel': case 'gVe': case 'gSoc': case 'gTyres': case 'gDelta': case 'gPedals': case 'gMap': case 'cTyres': case 'cPressure': case 'cBrakes': case 'cFuel': case 'gRadar': case 'gTrace': case 'gHint': case 'gWeather': case 'gFlag': case 'gRing': case 'gArc': case 'gChips': case 'gBar': return graphic(i.field, s, l);
    case 'text': return `<b class="free">${esc(i.text ?? '')}</b>`;
    case 'rect': case 'ellipse': return '';
    case 'image': return i.image ? `<img src="${esc(src(i.image))}" alt="">` : '';
    case 'swheel': case 'swGt': case 'swProto': case 'swFormula':
      return `<div class="swheel" style="transform:rotate(${turn(s).toFixed(1)}deg)">${RIMS[i.field] ?? WHEEL_SVG}</div>`;
    case 'swImage': return `<div class="swheel" style="transform:rotate(${turn(s).toFixed(1)}deg)">${i.image ? `<img src="${esc(src(i.image))}" alt="">` : ''}</div>`;
    case 'hot': return '';
    case 'paddleL': case 'paddleR': return paddle(i.field === 'paddleL');
    case 'rotary': return `<i class="dial"></i><b class="free">${esc(i.text ?? '')}</b>`;
    case 'plates': return `<div class="plates">${(['pClutch', 'pBrake', 'pThrottle'] as const).map((k) => { const [role, color] = PEDAL[k], v = axis(s, role); return `<div class="plate"><i style="transform:perspective(200px) rotateX(${Math.round(v * 45)}deg);background:linear-gradient(0deg,${color} ${Math.round(v * 100)}%,#2a2f36 0)"></i>${i.nolabel ? '' : `<small>${PEDAL_LABEL[l][role]}</small>`}</div>`; }).join('')}</div>`;
    case 'pedals': return `<div class="pedals">${(['pClutch', 'pBrake', 'pThrottle'] as const).map((k) => pedal(k, s, l, i.nolabel)).join('')}</div>`;
    case 'pThrottle': case 'pBrake': case 'pClutch': case 'pHandbrake': return pedal(i.field, s, l, i.nolabel);
    case 'key': return `<button class="deckkey" data-key="${i.id}">${i.image ? `<img src="${esc(src(i.image))}" alt="">` : i.icon ? deckIcon(i.icon) || iconSvg(i.icon, 48) : ''}<b>${esc(i.text ?? '')}</b></button>`;
    case 'media': {
      const m = (s as (Snapshot & { media?: { title: string; artist: string; playing: boolean } }) | null)?.media;
      return `<div class="deckmedia"><b>${m?.playing ? esc(m.title) : 'Spotify'}</b><small>${m?.playing ? esc(m.artist) : l === 'de' ? 'pausiert oder nicht geöffnet' : 'paused or not open'}</small><div><button data-media="prev">⏮</button><button data-media="playpause">⏯</button><button data-media="next">⏭</button></div></div>`;
    }
    case 'web': return `<div class="deckweb" data-web="${i.id}"><small>${webUrl(i.action ?? '') ? esc(new URL(webUrl(i.action!)!).host) : l === 'de' ? 'Webfenster: Adresse eintragen (z. B. Discord-Voice)' : 'Web window: enter an address'}</small></div>`;
    case 'button': case 'sbutton': return `<b class="free">${esc(i.text ?? '')}</b>`;
    default: return null;
  }
}
/** 0 = noch nicht schalten, 1 und 2 = die zwei Takte des Blinkens */
function shiftPhase(s: Snapshot | null): 0 | 1 | 2 {
  const p = s?.frame.player, at = s?.shift;
  if (!p || !at || p.gear < 1 || p.throttle < 0.5 || p.rpm < at.rpm) return 0;
  return Math.floor(Date.now() / 110) % 2 ? 2 : 1;
}
/** Großes Blinken am Schaltpunkt. Das Dash wird laufend neu gezeichnet, darum kommt der Takt aus der Uhr und nicht aus CSS. */
function shiftCue(s: Snapshot | null, l: Lang): string {
  const at = s?.shift;
  const phase = shiftPhase(s);
  if (!phase || !at) return '';
  return `<div class="shiftcue${phase === 2 ? ' dim' : ''}">▲ ${l === 'de' ? 'SCHALTEN' : 'SHIFT'} ▲${at.learned ? '' : `<small>${l === 'de' ? 'geschätzt' : 'estimate'}</small>`}</div>`;
}
function pedal(k: keyof typeof PEDAL, s: Snapshot | null, l: Lang, nolabel?: boolean): string {
  const [role, color] = PEDAL[k], v = axis(s, role);
  return `<div class="pedal"><div class="way"><span style="height:${Math.round(v * 100)}%;background:${color}"></span></div>${nolabel ? '' : `<small>${PEDAL_LABEL[l][role]}</small>`}</div>`;
}
const imageUrl = (key: string) => `/img/${key}`;
export function dashHtml(design: DashDesign, s: Snapshot | null, l: Lang, page = 0, src: (key: string) => string = imageUrl): string {
  const d = fitDesign(design);
  const shown = d.pages[((page % d.pages.length) + d.pages.length) % d.pages.length];
  const p = s?.frame.player;
  // Flagge geht vor Boxengasse vor Box-Warnung; jedes Banner einzeln abschaltbar
  const note = !p ? null : p.flag && d.flagBanner !== false ? { cls: ' ' + p.flag, text: t(l, 'flag_' + p.flag) }
    : p.inPits && d.pitBanner !== false ? (p.limiter === undefined ? { cls: ' pit', text: t(l, 'inPitLane') } : p.limiter ? { cls: ' pit', text: t(l, 'pitLimiterOn') } : { cls: ' now', text: t(l, 'pitLimiterOff') })
    : d.boxBanner !== false && s!.box && s!.box.lapsLeft <= 2 ? { cls: s!.box.lapsLeft ? '' : ' now', text: boxText(l, s!.box) } : null;
  const banner = d.banner && note && d.theme !== 'clear' ? `<div class="wb${note.cls}">${esc(note.text)}</div>` : '';
  // Teile auf dem Lenkrad drehen sich um dessen Mitte mit
  const rim = shown.items.find((i) => i.field.startsWith('sw'));
  const spin = (i: DashItem) => (i.spin && rim ? `;transform-origin:${(((rim.x + rim.w / 2 - i.x) / i.w) * 100).toFixed(2)}% ${(((rim.y + rim.h / 2 - i.y) / i.h) * 100).toFixed(2)}%;transform:rotate(${turn(s).toFixed(1)}deg)` : '');
  const items = shown.items.map((i) => {
    const own = shape(i, s, l, src);
    const pressed = !!i.bind && s?.inputs?.pressed.includes(i.bind);
    const style = `${itemBox(i)}${spin(i)}${i.color ? `;--c:${i.color}` : ''}${i.fill ? `;background:${i.fill}` : ''}${i.opacity !== undefined ? `;opacity:${i.opacity}` : ''}${i.radius !== undefined ? `;border-radius:${i.radius}%` : ''}`;
    let body = own ?? dashContent(i.field, s, l);
    if (own === null && i.nolabel) body = body.replace(/<small[^>]*>.*?<\/small>/, '');
    const inner = i.size ? `<div class="scale" style="transform:scale(${i.size})">${body}</div>` : body;
    return `<div class="f f-${esc(i.field)}${own === null ? '' : ' shape'}${pressed ? ' pressed' : ''}" style="${style}">${inner}</div>`;
  }).join('');
  const flash = d.revFlash && p?.maxRpm && p.rpm / p.maxRpm > 0.965 ? ' flash' : '';
  const cue = d.shiftFlash !== false ? shiftCue(s, l) : '';
  // das Drehzahlband blinkt im selben Takt mit
  const phase = cue ? shiftPhase(s) : 0, blink = phase ? ` shiftnow${phase === 2 ? ' off' : ''}` : '';
  const [rw, rh] = (d.ratio ?? '').split(':').map(Number);
  // festes Verhältnis: so groß wie möglich im Fenster, Rest bleibt frei
  const look = [d.bg ? `background:${d.bg}` : '', rw && rh ? `--r:${(rw / rh).toFixed(4)}` : ''].filter(Boolean).join(';');
  return `<div class="wdash th-${d.theme} st-${d.style}${flash}${blink}${rw && rh ? ' fixed' : ''}"${look ? ` style="${look}"` : ''}>${items}${banner}${d.pages.length > 1 ? `<div class="wp">${d.pages.map((x) => `<i class="${x === shown ? 'on' : ''}"></i>`).join('')}</div>` : ''}${cue}</div>`;
}

/** Abstand zur Ideallinie: Pfeil dorthin, wo die Linie liegt, Meter in der Mitte. Leer ohne Vergleichsrunde oder in der Box. */
function lineOffsetHtml(s: Snapshot, l: Lang): string {
  const p = s.frame.player;
  if (!p || !s.line || p.inPits) return '';
  const off = carView(s.line, p)[s.line.here].r;
  const side = Math.abs(off) < 1.5 ? 'on' : off < 0 ? 'left' : 'right';
  const hint = t(l, side === 'on' ? 'lineOn' : side === 'left' ? 'offLeft' : 'offRight');
  return `<div class="lineoff ${side}"><span class="l">◀</span><b>${side === 'on' ? '✓' : Math.abs(off).toFixed(0) + ' m'}</b><span class="r">▶</span><small>${esc(hint)}</small></div>`;
}
export const widgets: Record<string, (s: Snapshot, l: Lang) => string> = {
  dash: (s, l) => {
    const p = s.frame.player!;
    const r = p.maxRpm ? p.rpm / p.maxRpm : 0;
    const leds = Array.from({ length: 12 }, (_, i) => `<i class="${r > 0.7 + i * 0.022 ? (i < 6 ? 'g' : i < 9 ? 'y' : 'r') : ''}"></i>`).join('');
    return `<div class="leds">${leds}</div><div class="gear">${p.gear < 0 ? 'R' : p.gear || 'N'}</div><div class="grid">${stat('km/h', fmt(p.speedKmh, 0))}${stat(t(l, 'delta'), s.delta === null ? '–' : (s.delta > 0 ? '+' : '') + s.delta.toFixed(2), s.delta === null ? '' : s.delta > 0 ? 'bad' : 'good')}${stat(t(l, 'lastLap'), fmtTime(p.lastLap))}${stat(t(l, 'bestLap'), fmtTime(p.bestLap))}${stat(t(l, 'position'), `P${p.classPlace} / P${p.place}`)}${stat(t(l, 'lap'), String(p.lap))}</div>`;
  },
  // Leiste: Gang und Tempo links, Verlauf, Pedale mit Prozent, Lenkrad, Fahrhilfen darunter
  telebar: (s, l) => {
    const p = s.frame.player!, revs = p.maxRpm ? p.rpm / p.maxRpm : 0;
    const bar = (v: number, c: string) => `<div class="tb-bar ${c}"><b>${Math.round(v * 100)}</b><div><i style="height:${Math.round(v * 100)}%"></i></div></div>`;
    const aid = (k: string, v?: [number, number]) => `<div><small>${k}</small><b>${v ? aidText(v) : '–'}</b></div>`;
    const lights = Array.from({ length: 24 }, (_, i) => `<i class="${revs > 0.7 + i * 0.012 ? (revs > 0.965 ? 'x' : i < 12 ? 'g' : i < 18 ? 'y' : 'r') : ''}"></i>`).join('');
    return `<div class="telebar"><div class="tb-revs">${lights}</div><div class="tb-main">
      <div class="tb-gear"><b>${p.gear < 0 ? 'R' : p.gear || 'N'}</b><span>${fmt(p.speedKmh, 0)}<small>km/h</small></span><span class="rpm">${fmt(p.rpm, 0)}<small>rpm</small></span></div>
      ${traceSvg(p.elapsed, p.throttle, p.brake)}${bar(p.brake, 'r')}${bar(p.throttle, 'g')}
      <div class="tb-wheel" style="transform:rotate(${turn(s).toFixed(1)}deg)">${RIMS.swGt}</div></div>
      <div class="tb-aids">${aid('TC', p.aids.tc)}${aid('TC CUT', p.aids.tcCut)}${aid('TC SLIP', p.aids.tcSlip)}${aid('ABS', p.aids.abs)}<div><small>${esc(t(l, 'bbShort'))}</small><b>${fmt((1 - p.brakeBiasRear) * 100)}</b></div></div></div>`;
  },
  inputs: (s) => {
    const p = s.frame.player!;
    const bar = (v: number, c: string) => `<div class="bar"><span class="${c}" style="height:${Math.round(v * 100)}%"></span></div>`;
    return `<div class="inputs">${bar(p.clutch, 'c')}${bar(p.brake, 'r')}${bar(p.throttle, 'g')}<div class="wheel" style="transform:rotate(${Math.round(p.steering * 180)}deg)"></div></div>`;
  },
  hud: (s) => {
    const p = s.frame.player!;
    const r = p.maxRpm ? p.rpm / p.maxRpm : 0;
    // Drehzahl-LEDs laufen von beiden Seiten zur Mitte
    const side = (flip: boolean) => { const a = Array.from({ length: 6 }, (_, i) => `<i class="${r > 0.7 + i * 0.045 ? (i < 3 ? 'g' : i < 5 ? 'y' : 'r') : ''}"></i>`); return `<div class="side">${(flip ? a.reverse() : a).join('')}</div>`; };
    const delta = s.delta === null ? '–' : (s.delta > 0 ? '+' : '') + s.delta.toFixed(3);
    return `<div class="hud"><div class="delta ${s.delta === null ? '' : s.delta > 0 ? 'bad' : 'good'}">${delta}</div><div class="revs">${side(false)}${side(true)}</div><div class="drive">${traceSvg(p.elapsed, p.throttle, p.brake)}<div class="bar"><span class="r" style="height:${Math.round(p.brake * 100)}%"></span></div><div class="bar"><span class="g" style="height:${Math.round(p.throttle * 100)}%"></span></div><div class="gear">${p.gear < 0 ? 'R' : p.gear || 'N'}</div><div class="kmh"><b>${fmt(p.speedKmh, 0)}</b><small>km/h</small></div><div class="wheel" style="transform:rotate(${Math.round(p.steering * 180)}deg)"></div></div></div>`;
  },
  relative: (s) => {
    const me = s.frame.cars.find((c) => c.isPlayer);
    if (!me) return '';
    const list = s.frame.cars.map((c) => ({ c, g: gapTo(me, c) })).sort((a, b) => b.g - a.g);
    const i = list.findIndex((x) => x.c.isPlayer);
    return `<table>${list.slice(Math.max(0, i - 3), i + 4).map(({ c, g }) => row([`P${c.classPlace}`, c.driver, c.className, c.isPlayer ? '' : (g > 0 ? '+' : '') + g.toFixed(1)], c.isPlayer ? 'me' : c.inPits ? 'dim' : '')).join('')}</table>`;
  },
  standings: (s) => {
    const me = s.frame.cars.find((c) => c.isPlayer);
    const list = s.frame.cars.filter((c) => !me || c.className === me.className).sort((a, b) => a.place - b.place);
    const i = Math.max(0, list.findIndex((c) => c.isPlayer));
    const shown = list.filter((_, k) => k < 3 || Math.abs(k - i) <= 3);
    return `<table>${shown.map((c) => row([c.classPlace, c.driver, c.inPits ? 'PIT' : '', fmtTime(c.lastLap), fmtTime(c.bestLap)], c.isPlayer ? 'me' : '')).join('')}</table>`;
  },
  fuel: (s, l) => {
    const p = s.frame.player!, f = s.plan!;
    return `<div class="grid">${stat(t(l, 'fuel'), fmtDown(p.fuel) + ' l')}${stat(t(l, 've'), p.virtualEnergy === null ? '–' : fmtDown(p.virtualEnergy * 100) + ' %')}${stat(t(l, 'perLap'), fmt(f.fuel.avg5, 2) + ' l')}${stat(t(l, 'range'), fmtDown(Math.min(f.lapsOnFuel ?? Infinity, f.lapsOnVe ?? Infinity)))}${stat(t(l, 'toAdd'), f.fuelToAdd === null ? '–' : fmtUp(f.fuelToAdd) + ' l')}${stat(t(l, 'pitBy'), f.pitByLap === null ? '–' : String(f.pitByLap))}</div>${s.box && s.box.lapsLeft <= 5 ? `<div class="msg ${s.box.lapsLeft ? 'warn' : 'alert'}">${esc(boxText(l, s.box))}</div>` : ''}`;
  },
  tyres: (s, l) => `<div class="grid">${s.frame.player!.wheels.map((w, i) => {
    const core = w.coreC ?? w.tempC;
    const cls = w.optimalC && core > w.optimalC + 15 ? 'hot' : w.optimalC && core < w.optimalC - 15 ? 'cold' : '';
    return `<div class="tyre ${cls}"><small>${(l === 'de' ? ['VL', 'VR', 'HL', 'HR'] : ['FL', 'FR', 'RL', 'RR'])[i]}</small><b>${fmt(core, 0)}°</b><span>${w.optimalC ? `Δ ${esc(t(l, 'optimal'))} ${fmt(core - w.optimalC, 0)}° · ` : ''}${esc(t(l, 'surface'))} ${fmt(w.tempC, 0)}°</span><span>${fmt(w.pressureKPa, 0)} kPa · ${fmt(w.treadLeft * 100, 0)}%</span><span>${esc(t(l, 'brake'))} ${fmt(w.brakeC, 0)}°</span>${s.tyres.wheels[i] ? `<span>${esc(changeText(l, s.tyres.wheels[i].changeKPa))}</span>` : ''}</div>`;
  }).join('')}</div>`,
  // Draufsicht: die eigene beste Linie, das Auto steht unten, voraus ist oben
  line: (s, l) => {
    const p = s.frame.player!;
    if (!s.line) return `<div class="msg">${esc(t(l, 'lineWait'))}</div>`;
    const pts = carView(s.line, p);
    const colors = ['#2fe08a', '#ffc933', '#ff4560'];
    // zusammenhängende Stücke gleicher Farbe
    let path = '', run: string[] = [], k = pts[0].k;
    const flush = () => { if (run.length > 1) path += `<polyline points="${run.join(' ')}" stroke="${colors[k]}"/>`; };
    for (const q of pts) {
      const xy = `${q.r.toFixed(1)},${(-q.u).toFixed(1)}`;
      run.push(xy);
      if (q.k !== k) { flush(); run = [xy]; k = q.k; }
    }
    flush();
    const off = pts[s.line.here].r;
    const hint = Math.abs(off) < 1.5 ? t(l, 'lineOn') : t(l, off < 0 ? 'lineLeft' : 'lineRight', [Math.abs(off).toFixed(0)]);
    return `<div class="idealline"><svg viewBox="-55 -150 110 175" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${path}</g>`
      + `<rect x="-1.7" y="-3.6" width="3.4" height="7.2" rx="1.2" fill="#fff" stroke="#000" stroke-width=".6"/></svg><small>${esc(hint)}</small></div>`;
  },
  radar: (s) => {
    const p = s.frame.player!, sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    const dots = s.frame.cars.filter((c) => !c.isPlayer && !c.inPits).map((c) => {
      const dx = c.x - p.x, dz = c.z - p.z;
      const fwd = dx * sin - dz * cos, right = -dx * cos - dz * sin;
      return Math.abs(fwd) < 25 && Math.abs(right) < 15 ? `<rect x="${right - 1}" y="${-fwd - 2.4}" width="2" height="4.8" class="${Math.abs(fwd) < 5 ? 'near' : 'car'}"/>` : '';
    }).join('');
    return `<svg viewBox="-20 -27 40 54"><rect x="-1" y="-2.4" width="2" height="4.8" class="self"/>${dots}</svg>`;
  },
  pit: (s, l) => {
    const v = s.pit;
    if (!v) return '';
    const where = v.meters === null ? '' : `<div class="pit-m"><b>${v.meters} m</b><small>${esc(t(l, v.inLane ? 'pitToExit' : 'pitToEntry'))}</small></div>`;
    return `<div class="pith ${v.state}"><div class="pit-top"><div class="pit-limit${v.learned ? '' : ' guess'}">${v.limit}</div><div class="pit-speed"><b>${v.speed}</b><small>km/h</small></div>${where}</div>`
      + `<div class="pit-say">${esc(t(l, 'pit_' + v.state))}</div>${v.learned ? '' : `<small class="pit-note">${esc(t(l, 'pitGuess'))}</small>`}</div>`;
  },
  music: (s) => {
    const m = (s as Snapshot & { media?: { title: string; artist: string; playing: boolean } }).media;
    return m?.playing ? `<div class="music"><b>♪ ${esc(m.title)}</b><small>${esc(m.artist)}</small></div>` : '';
  },
  traffic: (s, l) => {
    const f = s.faster;
    return f ? `<div class="faster"><b>▲ ${esc(f.className)}</b><small>${esc(t(l, 'fasterBehind', [f.metres, f.seconds.toFixed(1)]))}</small></div>` : '';
  },
  flag: (s, l) => {
    const f = s.frame.player?.flag;
    return f ? `<div class="flagbox ${f}">${esc(t(l, 'flag_' + f))}</div>` : '';
  },
  forecast: (s, l) => {
    const x = s.frame.session!, p = s.plan!;
    if (!s.lmu?.weather.length) return `<div class="msg">${esc(t(l, 'noLmu'))}</div>`;
    const steps = forecastSteps(s.lmu.weather, x.currentET, x.remaining, p.avgLap, p.fuel.avg5);
    const cell = (cls: string, rain: number, temp: number, time: string, litres: string) => `<div class="${cls}"><span><b>${fmt(rain * 100, 0)}</b><small>%</small> ${fmt(temp, 0)}°</span><span><b>${time}</b> <small>${litres}</small></span></div>`;
    const cells = steps.slice(0, 3).map((n) => cell(n.rain >= 0.5 ? 'wet' : '', n.rain, n.tempC, fmtClock(n.inSec).replace(/^0:/, ''), n.litres === null ? '' : `~${fmt(n.litres)} l`)).join('');
    return `<div class="fc"><div class="fc-top"><span>${esc(t(l, 'fcWet'))} <b>${fmt(x.wetness * 100, 0)} %</b></span><span>${esc(t(l, 'fcAir'))} <b>${fmt(x.ambientC)}°</b></span><span>${esc(t(l, 'fcTrack'))} <b>${fmt(x.trackC)}°</b></span></div>`
      + `<div class="fc-row">${cell('now', x.rain, x.ambientC, esc(t(l, 'fcNow')), '')}${cells}</div><small>${esc(t(l, 'fcNote'))}</small></div>`;
  },
  tyreplus: (s, l) => {
    const p = s.frame.player!, f = s.plan!;
    const left = [f.lapsOnFuel, f.lapsOnVe].filter((v): v is number => v !== null);
    const laps = left.length ? Math.floor(Math.min(...left)) : null;
    const wheel = (i: number) => {
      const w = p.wheels[i], core = w.coreC ?? w.tempC, rate = s.wearPerLap?.[i];
      const cls = w.optimalC && core > w.optimalC + 15 ? 'hot' : w.optimalC && core < w.optimalC - 15 ? 'cold' : '';
      const end = rate != null && laps !== null ? ` → ${fmt(Math.max(0, w.treadLeft - rate * laps) * 100, 0)}` : '';
      return `<div class="tp ${cls}${w.flat || w.detached ? ' flat' : ''}"><div class="tp-t"><b>${fmt(core, 0)}°</b></div><div class="tp-v"><span>${fmt(w.pressureKPa, 0)} <small>kPa</small></span><span>◎ ${fmt(w.brakeC, 0)}°</span><span class="tread">${fmt(w.treadLeft * 100, 0)} %${end}</span>${w.flat ? `<span class="warn">${esc(t(l, 'flatTyre'))}</span>` : ''}</div></div>`;
    };
    return `<div class="tpg">${[0, 1, 2, 3].map(wheel).join('')}</div><small class="tp-note">${esc(t(l, laps === null || !s.wearPerLap ? 'tpWait' : 'tpEnd', [laps ?? 0]))}</small>`;
  },
  damage: (s, l) => {
    const p = s.frame.player!, x = p.extra;
    if (!x) return `<div class="msg">${esc(t(l, 'onlyLmu'))}</div>`;
    // 8 Zonen, vorne Mitte beginnend, gegen den Uhrzeigersinn
    const zones = [[35, 4, 30, 12], [10, 4, 23, 22], [10, 30, 12, 60], [10, 94, 23, 22], [35, 104, 30, 12], [67, 94, 23, 22], [78, 30, 12, 60], [67, 4, 23, 22]];
    const car = zones.map((z, k) => `<rect x="${z[0]}" y="${z[1]}" width="${z[2]}" height="${z[3]}" rx="4" class="d${Math.min(2, x.dents[k] ?? 0)}"/>`).join('');
    const names = WHEELS[l];
    const wheels = p.wheels.flatMap((w, i) => (w.detached ? [`${names[i]}: ${t(l, 'wheelLost')}`] : w.flat ? [`${names[i]}: ${t(l, 'flatTyre')}`] : []));
    const bad = [...(x.partsLost ? [t(l, 'partsLost')] : []), ...wheels, ...(x.overheating ? [t(l, 'dmgHot')] : [])];
    const hit = x.dents.some((v) => v > 0);
    return `<div class="dmg"><svg viewBox="0 0 100 120">${car}</svg><div class="dmg-v"><div><small>${esc(t(l, 'pitEstimate'))}</small><b>${s.lmu?.pitSeconds != null ? fmtClock(s.lmu.pitSeconds).replace(/^0:/, '') : '–'}</b></div><div><small>${esc(t(l, 'dmgHit'))}</small><b>${p.impactAgo === undefined ? '–' : fmtClock(p.impactAgo).replace(/^0:/, '')}</b></div></div>`
      + `<div class="msg ${bad.length || hit ? 'warn' : ''}">${esc(bad.length ? bad.join(' · ') : t(l, hit ? 'hasDamage' : 'noDamage'))}</div></div>`;
  },
  cornerfb: (s, l) => {
    const c = s.cornerFb;
    if (!c) return `<div class="msg">${esc(t(l, 'cfWait'))}</div>`;
    const v = cornerVerdict(c);
    const cell = (title: string, value: number, diff: number) => `<div><small>${esc(title)}</small><b>${value}<em>km/h</em></b><i class="${diff < -2 ? 'bad' : diff > 2 ? 'good' : ''}">${diff > 0 ? '+' : ''}${diff}</i></div>`;
    return `<div class="cfb"><small>${esc(t(l, 'cfCorner', [c.n]))}</small><div class="cfb-v">${cell(t(l, 'cfEntry'), c.entry, c.entryDiff)}${cell(t(l, 'cfApex'), c.apex, c.apexDiff)}</div><div class="cfb-t ${v.good ? 'good' : 'bad'}">${esc(t(l, v.key, [v.value]))}</div></div>`;
  },
  tyrestop: (s, l) => {
    const p = s.frame.player;
    if (!p || !p.inPits || p.speedKmh > 3) return `<div class="msg">${esc(t(l, 'tsWait'))}</div>`;
    return `<div class="tstop">${p.wheels.map((w, i) => `<div><small>${['VL', 'VR', 'HL', 'HR'][i]}</small><b class="${w.treadLeft < 0.4 ? 'bad' : w.treadLeft < 0.7 ? 'mid' : 'good'}">${Math.round(w.treadLeft * 100)} %</b><span>${w.tempsC.map((c) => `<i>${Math.round(c)}°</i>`).join('')}</span></div>`).join('')}</div>`;
  },
  offset: (s, l) => `${lineOffsetHtml(s, l) || `<div class="msg">${esc(t(l, 'lineWait'))}</div>`}`,
  coach: (s, l) => {
    const c = s.coach, off = s.lineHint ? lineOffsetHtml(s, l) : '';
    if (!c) return `<div class="msg">${esc(t(l, 'coachWait'))}</div>`;
    if (!c.tips.length) return off + `<div class="msg">${esc(t(l, 'coachBest'))}</div>`;
    const length = s.frame.session?.trackLength || Math.max(...c.tips.map((x) => x.d)) + 500;
    const next = s.frame.player ? nextTip(c.tips, s.frame.player.lapDist, length) : null;
    const head = next ? `<div class="coach-next"><small>${esc(t(l, 'coachIn', [next.tip.n]))}</small><b>${esc(tipText(l, next.tip))}</b></div>` : '';
    return off + head + `<table><tbody>${c.tips.slice(0, 3).map((x) => row([t(l, 'corner') + ' ' + x.n, tipText(l, x), '+' + x.loss.toFixed(2)])).join('')}</tbody></table>`
      + `<small>${esc(t(l, 'coachVs', [fmtTime(c.lapTime), fmtTime(c.refTime)]))}${c.ideal ? ' · ' + esc(t(l, 'idealInfo', [fmtTime(c.ideal.time), c.ideal.laps])) : ''}</small>`;
  },
  brake: (s, l) => {
    const p = s.frame.player!, notes = s.coach?.notes;
    if (!notes?.length) return `<div class="msg">${esc(t(l, 'coachWait'))}</div>`;
    const length = s.frame.session?.trackLength || Math.max(...notes.map((x) => x.d)) + 500;
    const { note, metres } = nextNote(notes, p.lapDist, length)!;
    const sec = metres / Math.max(20, p.speedKmh / 3.6), now = sec <= 0.05;
    const lamps = [1.5, 1, 0.5].map((at) => `<i class="${now || sec <= at ? 'on' : ''}"></i>`).join('');
    const arrow = note.dir === 'left' ? '←' : note.dir === 'right' ? '→' : '↑';
    const fill = now ? 100 : Math.max(0, Math.min(100, (1 - sec / 5) * 100));
    return (s.lineHint ? lineOffsetHtml(s, l) : '') + `<div class="bp${now ? ' now' : ''}"><div class="bp-head"><span>${arrow}</span><b>${note.gear > 0 ? note.gear : ''}</b></div><div class="bp-lamps">${lamps}</div><div class="bp-bar"><i style="width:${fill.toFixed(0)}%"></i></div><div class="bp-text">${esc(now ? t(l, 'brakeNow') : note.tip ? tipText(l, note.tip) : '')}</div></div>`;
  },
  engineer: (s, l) => s.advice.map((a) => `<div class="msg ${a.level}">${esc(t(l, 'a_' + a.id, a.values))}</div>`).join(''),
  spotter: (s, l) => {
    const sp = s.spotter;
    const bar = (on: boolean, label: string) => `<div class="side ${on ? 'on' : ''}">${esc(on ? label : '')}</div>`;
    return `<div class="spot">${bar(sp.side === 'left' || sp.side === 'both', '◀')}<div class="mid">${sp.hazard === null ? '' : `<div class="hazard">${esc(t(l, 'hazardAhead', [Math.round(sp.hazard / 10) * 10]))}</div>`}</div>${bar(sp.side === 'right' || sp.side === 'both', '▶')}</div>`;
  },
  duel: (s, l) => {
    const me = s.frame.cars.find((c) => c.isPlayer);
    if (!me) return '';
    const rivals = [-1, 1].map((o) => s.frame.cars.find((c) => c.className === me.className && c.classPlace === me.classPlace + o));
    return `<table>${row(['', '', t(l, s.frame.session!.type === 'race' ? 'gap' : 'gapBest'), t(l, 'lastLap'), 'Δ', t(l, 'bestLap')])}${rivals.map((c) => {
      if (!c) return '';
      const race = s.frame.session!.type === 'race';
      const gap = gapSeconds(race, me, c);
      const d = c.lastLap && me.lastLap ? me.lastLap - c.lastLap : null;
      return row([`P${c.classPlace}`, c.driver, gap === null ? '–' : (gap > 0 ? '+' : '') + gap.toFixed(race ? 1 : 3), fmtTime(c.lastLap), d === null ? '–' : (d > 0 ? '+' : '') + d.toFixed(3), fmtTime(c.bestLap)]);
    }).join('')}</table>`;
  },
  // wer im Training oder Quali gegangen ist, bleibt mit seiner Bestzeit ausgegraut stehen
  tower: (s) => `<table>${[...s.frame.cars].sort((a, b) => a.place - b.place).slice(0, 20).map((c) => row([c.place, c.driver, c.className, c.inPits ? 'PIT' : fmtTime(c.lastLap)], c.isPlayer ? 'me' : '')).join('')}${(s.field?.gone ?? []).slice(0, 10).map((c) => row(['–', c.driver, c.className, fmtTime(c.bestLap)], 'gone')).join('')}</table>`,
  race: (s, l) => {
    const r = s.race;
    if (!r) return '';
    const head = r.flag === 'fcy' ? `<div class="racefcy${r.over ? ' over' : ''}"><b>FCY ${r.left ? r.left : r.speed}</b><small>${t(l, r.left ? 'raceIn' : 'raceKmh')}</small></div>`
      : `<div class="racegreen"><b>${r.left ? `${t(l, 'raceRestartIn')} ${r.left}` : t(l, 'raceGreen')}</b></div>`;
    return head + [...r.notes].reverse().filter((n) => n.kind !== 'fcy' && n.kind !== 'green' && n.kind !== 'speed').slice(0, 3).map((n) => `<p>${esc(t(l, 'rn_' + n.kind, [n.driver, n.text]))}</p>`).join('');
  },
  averages: (s, l) => `<table>${row([t(l, 'driver'), t(l, 'cClass'), t(l, 'avgShort'), t(l, 'bestLap'), t(l, 'lap')])}${(s.field?.averages ?? []).slice(0, 40).map((a) => row([a.driver, a.className, fmtTime(a.avg), fmtTime(a.best), a.laps])).join('')}</table>`,
  battle: (s) => {
    const me = s.frame.cars.find((c) => c.isPlayer);
    if (!me) return '';
    const ahead = s.frame.cars.find((c) => c.className === me.className && c.classPlace === me.classPlace - 1);
    const other = ahead ?? s.frame.cars.find((c) => c.className === me.className && c.classPlace === me.classPlace + 1);
    if (!other) return '';
    const race = s.frame.session!.type === 'race';
    const gap = gapSeconds(race, me, other);
    const side = (c: Car) => `<div class="stat"><small>P${c.classPlace} ${esc(c.className)}</small><b>${esc(c.driver)}</b><small>${esc(fmtTime(c.lastLap))}</small></div>`;
    return `<div class="battle">${side(ahead ? other : me)}<div class="vs">${gap === null ? '–' : Math.abs(gap).toFixed(race ? 1 : 3) + ' s'}</div>${side(ahead ? me : other)}</div>`;
  },
  ticker: (s, l) => {
    const x = s.frame.session!, left = x.remaining;
    return `<div class="ticker"><b>${esc(x.track)}</b><span>${esc(t(l, 'remaining'))} ${left === null ? '–' : fmtClock(left)}</span><span>${fmt(x.ambientC, 0)} °C / ${fmt(x.trackC, 0)} °C</span><span>${esc(t(l, 'rainNow'))} ${fmt(x.rain * 100, 0)} %</span></div>`;
  },
  rig: (s, l) => dashHtml((s as Snapshot & { rig?: DashDesign }).rig ?? RIG_PRESETS.full, s, l),
  // sitzt niemand im Auto (Garage), steht das Logo da statt alter Werte
  wheel: (s, l) => (s.frame.source === 'live' && (!s.frame.player || s.frame.player.inGarage)) ? '<div class="dashlogo">TELE<span>MU</span></div>' : dashHtml(autoDesign(fitDesign((s as Snapshot & { wheel?: DashDesign }).wheel), s.frame.player?.className), s, l, (s as Snapshot & { wheelLocal?: number }).wheelLocal),
  custom: (s, l) => {
    const cfg = (s as Snapshot & { custom?: { fields: string[]; columns: number } }).custom;
    if (!cfg) return '';
    return `<div class="grid" style="grid-template-columns:repeat(${Math.min(4, Math.max(1, cfg.columns | 0))},1fr)">${cfg.fields.filter((f) => FIELDS[f]).map((f) => stat(t(l, FIELDS[f].label), FIELDS[f].value(s))).join('')}</div>`;
  },
  session: (s, l) => {
    const x = s.frame.session!, p = s.frame.player!;
    return `<div class="grid">${stat(t(l, 'track'), x.track)}${stat(t(l, 'vehicle'), p.vehicle)}${stat(t(l, 'class'), p.className)}${stat(t(l, 'remaining'), fmtClock(x.remaining))}${stat(t(l, 'position'), `P${p.place}`)}${stat(t(l, 'classPos'), `P${p.classPlace}`)}${stat(t(l, 'lap'), String(p.lap))}${stat(t(l, 'stint'), String(s.stint))}</div>`;
  },
  lap: (s, l) => {
    const p = s.frame.player!;
    return `<div class="grid">${stat(t(l, 'lastLap'), fmtTime(p.lastLap))}${stat(t(l, 'bestLap'), fmtTime(p.bestLap))}${stat(t(l, 'pb'), fmtTime(s.personalBest))}${stat(t(l, 'delta'), s.delta === null ? '–' : (s.delta > 0 ? '+' : '') + s.delta.toFixed(2), s.delta === null ? '' : s.delta > 0 ? 'bad' : 'good')}</div>`;
  },
  pressure: (s, l) => s.tyres.wheels.length
    ? `<table>${s.tyres.wheels.map((w, i) => row([(l === 'de' ? ['VL', 'VR', 'HL', 'HR'] : ['FL', 'FR', 'RL', 'RR'])[i], `${fmt(w.hotKPa, 0)} kPa`, `${fmt(w.tempC, 0)}°`, changeText(l, w.changeKPa)])).join('')}</table>`
    : `<div class="msg">${esc(t(l, 'tyreCollect', [Math.floor(s.tyres.seconds), MIN_SECONDS]))}</div>`,
  weather: (s, l) => (s.lmu?.weather.length
    ? `<table>${s.lmu.weather.map((w) => row([`${w.at * 100} %`, `${fmt(w.tempC, 0)} °C`, `${fmt(w.rain * 100, 0)} %`])).join('')}</table>`
    : `<div class="msg">${esc(t(l, 'noLmu'))}</div>`)
    + (s.lmu?.pitSeconds != null ? stat(t(l, 'pitEstimate'), `${fmt(s.lmu.pitSeconds)} s`) : ''),
  saving: (s, l) => (s.saving.length
    ? s.saving.map((x) => `<div class="msg ${x.realistic ? '' : 'warn'}">${esc(t(l, x.kind === 'fuel' ? 'saveFuel' : 'saveVe', x.kind === 'fuel' ? [x.save.toFixed(2), x.target.toFixed(2), x.percent.toFixed(0)] : [(x.save * 100).toFixed(2), (x.target * 100).toFixed(2), x.percent.toFixed(0)]))}</div>`).join('')
    : `<div class="msg">${esc(t(l, 'noSaving'))}</div>`),
  trend: (s, l) => (s.trend.length
    ? `<table>${row([t(l, 'lap'), t(l, 'classPos'), t(l, 'gapAhead'), t(l, 'gapBehind')])}${s.trend.slice(-8).reverse().map((x) => row([x.lap, `P${x.classPlace}`, x.ahead === null ? '–' : fmt(x.ahead) + ' s', x.behind === null ? '–' : fmt(x.behind) + ' s'])).join('')}</table>`
    : `<div class="msg">${esc(t(l, 'afterFirstLap'))}</div>`),
  status: (s, l) => {
    const x = s.frame.session!, p = s.frame.player!;
    // Gesamtrunden schätzen, wenn das Rennen auf Zeit geht
    const lapTime = s.frame.cars.find((c) => c.isPlayer)?.estLap || p.bestLap || 0;
    const total = x.maxLaps ? String(x.maxLaps) : x.remaining && lapTime > 0 ? `~${p.lap + Math.ceil(x.remaining / lapTime)}` : '';
    const grip = t(l, x.wetness < 0.05 ? 'gripDry' : x.wetness < 0.3 ? 'gripDamp' : 'gripWet');
    return `<div class="statusbar">${stat(t(l, 'remaining'), fmtClock(x.remaining))}${stat(t(l, 'lap'), total ? `${p.lap} / ${total}` : String(p.lap))}${stat(t(l, 'grip'), grip)}${stat(t(l, 'position'), `P${p.place} · P${p.classPlace} ${p.className}`)}${stat(t(l, 'airTrack'), `${fmt(x.ambientC, 0)} °C · ${fmt(x.trackC, 0)} °C`)}${stat(t(l, 'rainWet'), `${fmt(x.rain * 100, 0)} % · ${fmt(x.wetness * 100, 0)} %`)}${stat(t(l, 'track'), x.track)}</div>`;
  },
  timing: (s, l) => {
    const p = s.frame.player!;
    const now = p.elapsed - p.lapStartET;
    const sectors = [p.curS1, p.curS1 && p.curS2 ? p.curS2 - p.curS1 : null, null];
    const stint = s.laps.filter((x) => x.stint === s.stint);
    const valid = stint.filter((x) => x.valid && !x.pit && x.time).map((x) => x.time!);
    const avg = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
    const delta = s.delta === null ? '–' : (s.delta > 0 ? '+' : '') + s.delta.toFixed(3);
    const cls = s.delta === null ? '' : s.delta > 0 ? 'bad' : 'good';
    return `<div class="now ${cls}"><b>${esc(now >= 0 ? fmtTime(now) : '–')}</b><span>${esc(delta)}</span></div><div class="sectors">${sectors.map((v, i) => `<div class="${p.sector === i + 1 ? 'on' : ''}"><small>S${i + 1}</small>${v === null ? '–' : fmt(v, 3)}</div>`).join('')}</div><div class="grid">${stat(t(l, 'lastLap'), fmtTime(p.lastLap))}${stat(t(l, 'bestLap'), fmtTime(p.bestLap))}${stat(t(l, 'avgLap'), fmtTime(avg))}${stat(t(l, 'estLap'), fmtTime(s.delta !== null && p.bestLap ? p.bestLap + s.delta : null))}${stat(t(l, 'stint'), String(s.stint))}${stat(t(l, 'lapsInStint'), String(stint.length))}</div>`;
  },
  laps: (s, l) => {
    if (!s.laps.length) return `<div class="msg">${esc(t(l, 'afterFirstLap'))}</div>`;
    const best = Math.min(...s.laps.filter((x) => x.valid && x.time).map((x) => x.time!));
    const sec = (v: number | null) => (v === null ? '–' : fmt(v, 3));
    return `<table>${row([t(l, 'lap'), 'S1', 'S2', 'S3', t(l, 'time'), 'Δ'])}${s.laps.slice(-10).reverse().map((x) => row([x.lap, sec(x.s1), sec(x.s2), sec(x.s3), x.time ? fmtTime(x.time) : t(l, 'invalid'), x.time && Number.isFinite(best) ? '+' + (x.time - best).toFixed(3) : '–'], x.pit || !x.valid ? 'dim' : '')).join('')}</table>`;
  },
  mfd: (s, l) => {
    const cfg = (s as { mfd?: { pages: string[]; index: number } }).mfd;
    const pages = fitPages(cfg?.pages), n = pageAt(cfg?.index ?? 0, pages.length), id = pages[n];
    const dots = pages.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('');
    // die Klasse der Seite bleibt erhalten, damit ihr eigenes Aussehen auch hier gilt
    return `<div class="mfd-head">${iconSvg(TILE_ICON[id] ?? 'dashboard', 18)}<b>${esc(t(l, 'w_' + id))}</b><span>${dots}</span></div><div class="mfd-body t-${id}">${widgets[id](s, l)}</div>`;
  },
  deltabar: (s, l) => {
    const d = s.delta;
    // ±1 s füllt je eine Hälfte; grün = schneller als die eigene Bestzeit
    const w = d === null ? 0 : Math.min(1, Math.abs(d)) * 50;
    const bar = d === null ? '' : `<i class="${d > 0 ? 'slow' : 'fast'}" style="width:${w.toFixed(1)}%;${d > 0 ? `left:${(50 - w).toFixed(1)}%` : 'left:50%'}"></i>`;
    return `<div class="deltabar">${bar}<b>${d === null ? esc(t(l, 'deltaWait')) : (d > 0 ? '+' : '') + d.toFixed(2)}</b></div>`;
  },
  shift: (s, lang) => {
    const p = s.frame.player!, r = p.maxRpm ? p.rpm / p.maxRpm : 0;
    const lights = Array.from({ length: 16 }, (_, i) => `<i class="${r > 0.72 + i * 0.016 ? (i < 8 ? 'g' : i < 12 ? 'y' : 'r') : ''}"></i>`).join('');
    const phase = shiftPhase(s);
    return `<div class="shiftbar${phase ? ` shiftnow${phase === 2 ? ' off' : ''}` : r > 0.975 ? ' flash' : ''}">${lights}</div>${shiftCue(s, lang)}`;
  },
  car: (s, l) => {
    const p = s.frame.player!, x = p.extra;
    const name = l === 'de' ? ['VL', 'VR', 'HL', 'HR'] : ['FL', 'FR', 'RL', 'RR'];
    const state = (k: number) => {
      const w = p.wheels[k], core = w.coreC ?? w.tempC;
      return w.flat || w.detached ? 'bad' : w.optimalC && core > w.optimalC + 15 ? 'hot' : w.optimalC && core < w.optimalC - 15 ? 'cold' : 'ok';
    };
    const corner = (k: number) => {
      const w = p.wheels[k], core = w.coreC ?? w.tempC;
      const line = (icon: string, v: string) => `<span>${iconSvg(icon, 18)}${esc(v)}</span>`;
      // Oberfläche links / Mitte / rechts, so wie das Spiel sie liefert
      const bars = w.tempsC.map((c) => `<i style="--c:${w.optimalC && c > w.optimalC + 15 ? 'var(--red,#ff5468)' : w.optimalC && c < w.optimalC - 15 ? '#4aa8ff' : 'var(--accent,#35e0c2)'}">${fmt(c, 0)}</i>`).join('');
      return `<div class="wheelbox ${state(k)}"><small>${name[k]}${w.flat ? ' · ' + esc(t(l, 'flatTyre')) : ''}${w.detached ? ' · ' + esc(t(l, 'wheelLost')) : ''}</small><b>${fmt(core, 0)}°</b><div class="temps">${bars}</div>${line('tyres', fmt(w.pressureKPa, 0) + ' kPa')}${line('timing', fmt(w.treadLeft * 100, 0) + ' %')}${line('abs', fmt(w.brakeC, 0) + ' °C')}</div>`;
    };
    // Pixel-Auto von oben: eigene Zeichnung, ein Zeichen = ein Kästchen
    const art = ['....#####....', '..#########..', '..##.....##..', 'WW#########WW', 'WW#########WW', 'WW#.......#WW', '..#..###..#..', '..#.#####.#..', '..#.#...#.#..', '..#.#...#.#..', '..##.....##..', '..##.###.##..', '..##.....##..', '...#######...', '..#########..', 'VV#########VV', 'VV##.....##VV', 'VV#########VV', '..#########..', '.###########.', '.#.........#.'];
    const colour = { ok: 'var(--accent,#35e0c2)', hot: 'var(--red,#ff5468)', cold: '#4aa8ff', bad: '#ff2d2d' };
    let px = '';
    art.forEach((row, y) => [...row].forEach((c, cx) => {
      if (c === '.') return;
      const wheel = c === 'W' ? (cx < 6 ? 0 : 1) : c === 'V' ? (cx < 6 ? 2 : 3) : -1;
      px += `<rect x="${cx + 2}" y="${y + 2}" width="1.02" height="1.02" fill="${wheel < 0 ? '#5d6875' : colour[state(wheel)]}"/>`;
    }));
    // Schäden: 8 Zonen, vorne Mitte beginnend, gegen den Uhrzeigersinn
    const zones = [[6, 0, 5, 1], [2, 1, 3, 1], [0, 10, 1, 5], [2, 23, 3, 1], [6, 24, 5, 1], [12, 23, 3, 1], [16, 10, 1, 5], [12, 1, 3, 1]];
    const dents = (x?.dents ?? []).map((v, k) => (v && zones[k] ? `<rect x="${zones[k][0]}" y="${zones[k][1]}" width="${zones[k][2]}" height="${zones[k][3]}" fill="${v > 1 ? '#ff5468' : '#ffb020'}"/>` : '')).join('');
    const front = (1 - p.brakeBiasRear) * 100;
    const damaged = x ? x.dents.some((v) => v > 0) || x.partsLost : p.damage > 0;
    const compound = x && (x.compoundF || x.compoundR) ? `<small>${esc(x.compoundF === x.compoundR ? x.compoundF : `${x.compoundF} / ${x.compoundR}`)}</small>` : '';
    return `<div class="carview">${corner(0)}<div class="carmid"><svg viewBox="0 0 17 25" shape-rendering="crispEdges">${px}${dents}</svg>${compound}</div>${corner(1)}${corner(2)}${corner(3)}</div>`
      + `<div class="biasbar">${iconSvg('bias', 27)}<div><small>${esc(t(l, 'brakeBias'))}</small><div class="bar"><i style="width:${front.toFixed(1)}%"></i></div></div><b>${fmt(front)} : ${fmt(100 - front)}</b></div>`
      + `<div class="msg ${damaged ? 'warn' : ''}">${esc(t(l, x?.partsLost ? 'partsLost' : damaged ? 'hasDamage' : 'noDamage'))}</div>`;
  },
  engine: (s, l) => {
    const p = s.frame.player!, x = p.extra;
    const tile = (icon: string, k: string, v: string, cls = '') => `<div class="stat ctl ${cls}">${iconSvg(icon, 27)}<div><small>${esc(k)}</small><b>${esc(v)}</b></div></div>`;
    let out = tile('wheel', t(l, 'gear'), p.gear < 0 ? 'R' : p.gear === 0 ? 'N' : String(p.gear)) + tile('timing', t(l, 'rpm'), fmt(p.rpm, 0));
    if (p.waterC) out += tile('water', t(l, 'water'), fmt(p.waterC, 0) + ' °C', x?.overheating ? 'warn' : '');
    if (p.oilC) out += tile('oil', t(l, 'oil'), fmt(p.oilC, 0) + ' °C', x?.overheating ? 'warn' : '');
    if (x) out += tile('motorMap', t(l, 'torque'), fmt(x.torqueNm, 0) + ' Nm');
    if (p.soc !== null) out += tile('battery', t(l, 'battery'), fmt(p.soc * 100, 0) + ' %');
    if (p.virtualEnergy !== null) out += tile('fuel', 'Virtual Energy', fmtDown(p.virtualEnergy * 100) + ' %');
    // 0 = kein E-Motor verbaut
    if (x && x.emotor.state > 0) {
      const m = x.emotor;
      out += tile('regen', t(l, 'hybrid'), t(l, m.state === 3 ? 'hybridRegen' : m.state === 2 ? 'hybridBoost' : 'hybridIdle'))
        + tile('motorMap', t(l, 'emotorTorque'), fmt(m.torqueNm, 0) + ' Nm') + tile('timing', t(l, 'emotorRpm'), fmt(m.rpm, 0))
        + tile('water', t(l, 'emotorTemp'), fmt(m.tempC, 0) + ' °C') + tile('water', t(l, 'emotorWater'), fmt(m.waterC, 0) + ' °C');
    }
    return `<div class="grid">${out}</div>`;
  },
  chassis: (s, l) => {
    const p = s.frame.player!, x = p.extra;
    if (!x) return `<div class="msg">${esc(t(l, 'onlyLmu'))}</div>`;
    const tile = (icon: string, k: string, v: string) => `<div class="stat ctl">${iconSvg(icon, 27)}<div><small>${esc(k)}</small><b>${esc(v)}</b></div></div>`;
    const head = ['', ...(l === 'de' ? ['VL', 'VR', 'HL', 'HR'] : ['FL', 'FR', 'RL', 'RR'])];
    const line = (k: string, key: 'rideMm' | 'suspMm' | 'camberDeg' | 'toeDeg' | 'loadN', d: number) => row([t(l, k), ...p.wheels.map((w) => fmt(w[key] ?? 0, d))]);
    return `<div class="grid">${tile('bias', t(l, 'rideFR'), `${fmt(x.rideF, 0)} / ${fmt(x.rideR, 0)} mm`)}${tile('flag', t(l, 'wingHeight'), fmt(x.wingMm, 0) + ' mm')}${tile('camera', t(l, 'downforceFR'), `${fmt(x.downF, 0)} / ${fmt(x.downR, 0)} N`)}${tile('weather', t(l, 'drag'), fmt(Math.abs(x.drag), 0) + ' N')}</div>`
      + `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${line('rideMm', 'rideMm', 0)}${line('suspMm', 'suspMm', 0)}${line('camber', 'camberDeg', 1)}${line('toe', 'toeDeg', 2)}${line('tyreLoad', 'loadN', 0)}</tbody></table>`;
  },
  live: (s, l) => {
    const p = s.frame.player!, x = p.extra;
    if (!x) return `<div class="msg">${esc(t(l, 'onlyLmu'))}</div>`;
    const tile = (icon: string, k: string, v: string, cls = '') => `<div class="stat ctl ${cls}">${iconSvg(icon, 27)}<div><small>${esc(k)}</small><b>${esc(v)}</b></div></div>`;
    const gap = (v: number) => (v > 0 ? fmt(v, 1) + ' s' : '–');
    const [steps, per] = x.trackLimits;
    return `<div class="grid">${tile('team', t(l, 'gapAhead'), gap(x.gapAhead))}${tile('team', t(l, 'gapBehind'), gap(x.gapBehind))}${tile('timing', t(l, 'deltaBest'), p.bestLap ? (x.deltaBest > 0 ? '+' : '') + fmt(x.deltaBest, 2) + ' s' : '–')}`
      + `${tile('flag', t(l, 'trackLimits'), per > 0 ? `${steps} / ${per}` : String(steps))}${tile('strategy', t(l, 'pitstopsN'), String(p.pitstops))}${tile('flag', t(l, 'penaltiesN'), String(p.penalties), p.penalties ? 'warn' : '')}`
      + `${tile('weather', t(l, 'wind'), fmt(x.windKmh, 0) + ' km/h')}${tile('broadcast', t(l, 'headlights'), t(l, x.headlights ? 'on' : 'off'))}${tile('weather', t(l, 'wiper'), t(l, x.wiper ? 'on' : 'off'))}</div>`;
  },
  controls: (s, l) => {
    const p = s.frame.player!;
    const tile = (icon: string, k: string, v: string) => `<div class="stat ctl">${iconSvg(icon, 27)}<div><small>${esc(k)}</small><b>${esc(v)}</b></div></div>`;
    // nur zeigen, was das Auto und das Spiel wirklich liefern
    const aid = (icon: string, k: string, v?: [number, number]) => (v && v[0] >= 0 && v[1] !== 0 ? tile(icon, k, v[1] > 0 ? `${v[0]} / ${v[1]}` : String(v[0])) : '');
    const temp = (icon: string, k: string, v?: number) => (v && v > 0 ? tile(icon, k, fmt(v, 0) + ' °C') : '');
    const a = p.aids;
    return `<div class="grid">${aid('tc', 'TC', a.tc)}${aid('tcSlip', 'TC Slip', a.tcSlip)}${aid('tcCut', 'TC Cut', a.tcCut)}${aid('abs', 'ABS', a.abs)}${tile('bias', t(l, 'brakeBias'), fmt((1 - p.brakeBiasRear) * 100) + ' %')}${aid('motorMap', t(l, 'motorMap'), a.motorMap)}${aid('migration', t(l, 'migration'), a.migration)}${p.regen ? tile('regen', t(l, 'regenLevel'), fmt(p.regen, 0)) : ''}${aid('swayF', t(l, 'swayF'), a.swayF)}${aid('swayR', t(l, 'swayR'), a.swayR)}${temp('water', t(l, 'water'), p.waterC)}${temp('oil', t(l, 'oil'), p.oilC)}</div>`;
  },
  recommend: (s, l) => {
    const p = s.frame.player!, f = s.plan!, x = s.frame.session!;
    const head = x.type !== 'race' ? t(l, 'recNoRace') : f.stopsNeeded === null ? t(l, 'recCollect') : f.stopsNeeded === 0 ? t(l, 'recNoStop') : t(l, 'recStops', [f.stopsNeeded, f.pitByLap ?? '–']);
    const stintLaps = f.fuel.avg5 ? Math.floor(Math.min(p.fuelCapacity / f.fuel.avg5, f.ve.avg5 ? 1 / f.ve.avg5 : Infinity)) : null;
    const add = f.fuelToAdd === null ? '–' : fmtUp(Math.min(f.fuelToAdd, p.fuelCapacity)) + ' l';
    return `<div class="rec">${esc(head)}</div><div class="grid">${stat(t(l, 'recNext'), add)}${stat(t(l, 'recStintLaps'), stintLaps === null ? '–' : String(stintLaps))}${stat(t(l, 'recStintTime'), stintLaps && f.avgLap ? fmtClock(stintLaps * f.avgLap) : '–')}${stat(t(l, 'pitEstimate'), s.lmu?.pitSeconds != null ? fmt(s.lmu.pitSeconds) + ' s' : '–')}</div>`;
  },
  wear: (s, l) => {
    const p = s.frame.player!, limit = s.treadLimit ?? 0.3;
    // Abrieb je Runde aus den Runden dieses Stints
    const stint = s.laps.filter((x) => x.stint === s.stint && x.treadLeft !== null);
    const rate = stint.length > 1 ? (stint[0].treadLeft! - stint[stint.length - 1].treadLeft!) / (stint.length - 1) : 0;
    return `<div class="wear">${p.wheels.map((w, i) => `<div><small>${esc(WHEELS[l][i])}</small><div class="meter"><i style="width:${Math.round(w.treadLeft * 100)}%" class="${w.treadLeft < limit + 0.1 ? 'low' : ''}"></i></div><b>${fmt(w.treadLeft * 100, 0)} %</b></div>`).join('')}</div><div class="grid">${stat(t(l, 'wearRate'), rate > 0 ? fmt(rate * 100, 2) + ' %' : '–')}${stat(t(l, 'wearLeft', [Math.round(limit * 100)]), rate > 0 ? String(Math.max(0, Math.floor((Math.min(...p.wheels.map((w) => w.treadLeft)) - limit) / rate))) : '–')}${stat(t(l, 'lapsInStint'), String(stint.length))}</div>`;
  },
  energy: (s, l) => {
    const p = s.frame.player!, f = s.plan!;
    const bar = (name: string, share: number | null, text: string) => share === null ? '' : `<div><small>${esc(name)}</small><div class="meter"><i style="width:${Math.round(Math.max(0, Math.min(1, share)) * 100)}%"></i></div><b>${esc(text)}</b></div>`;
    const per = (v: number | null, ve = false) => (v === null ? '–' : ve ? fmt(v * 100, 2) + ' %' : fmt(v, 2) + ' l');
    return `<div class="wear">${bar(t(l, 'fuel'), p.fuelCapacity ? p.fuel / p.fuelCapacity : 0, fmtDown(p.fuel) + ' l')}${bar(t(l, 've'), p.virtualEnergy, fmtDown((p.virtualEnergy ?? 0) * 100) + ' %')}${bar(t(l, 'battery'), p.soc, fmt((p.soc ?? 0) * 100, 0) + ' %')}</div><table>${row(['', t(l, 'lastLap'), 'Ø 3', 'Ø 5'])}${row([t(l, 'fuel'), per(f.fuel.last), per(f.fuel.avg3), per(f.fuel.avg5)])}${p.virtualEnergy === null ? '' : row([t(l, 've'), per(f.ve.last, true), per(f.ve.avg3, true), per(f.ve.avg5, true)])}</table>`;
  },
  coast: (s, l) => {
    const laps = s.laps.filter((x) => x.coastM !== undefined).slice(-8).reverse();
    if (!laps.length) return `<div class="msg">${esc(t(l, 'afterFirstLap'))}</div>`;
    return `<table>${row([t(l, 'lap'), t(l, 'coastM'), t(l, 'fuel'), 'VE', t(l, 'time')])}${laps.map((x) => row([x.lap, `${fmt(x.coastM!, 0)} m`, x.fuelUsed === null ? '–' : fmt(x.fuelUsed, 2) + ' l', x.veUsed === null ? '–' : fmt(x.veUsed * 100, 2) + ' %', x.time ? fmtTime(x.time) : '–'], x.pit || !x.valid ? 'dim' : '')).join('')}</table>`;
  },
  sectors: (s, l) => {
    const clean = s.laps.filter((x) => x.valid && !x.pit);
    const best = (k: 's1' | 's2' | 's3') => { const v = clean.map((x) => x[k]).filter((n): n is number => n !== null && n > 0); return v.length ? Math.min(...v) : null; };
    const b = [best('s1'), best('s2'), best('s3')];
    const ideal = b.every((v) => v !== null) ? b[0]! + b[1]! + b[2]! : null;
    const own = clean.map((x) => x.time).filter((v): v is number => !!v);
    return `<div class="grid">${b.map((v, i) => stat(`${t(l, 'bestShort')} S${i + 1}`, v === null ? '–' : fmt(v, 3))).join('')}${stat(t(l, 'idealInfo'), fmtTime(ideal))}${stat(t(l, 'bestLap'), fmtTime(own.length ? Math.min(...own) : null))}${stat(t(l, 'possible'), ideal && own.length ? '−' + Math.max(0, Math.min(...own) - ideal).toFixed(3) + ' s' : '–')}</div>`;
  },
  classbest: (s) => {
    const me = s.frame.cars.find((c) => c.isPlayer);
    const list = s.frame.cars.filter((c) => c.bestLap && (!me || c.className === me.className)).sort((a, b) => a.bestLap! - b.bestLap!);
    if (!list.length) return '';
    const shown = list.slice(0, 6), mine = list.find((c) => c.isPlayer);
    if (mine && !shown.includes(mine)) shown.push(mine);
    return `<table>${shown.map((c) => row([list.indexOf(c) + 1, c.driver, fmtTime(c.bestLap), c === list[0] ? '' : '+' + (c.bestLap! - list[0].bestLap!).toFixed(3)], c.isPlayer ? 'me' : '')).join('')}</table>`;
  },
  chart_tyres: (s, l) => wheelChart(s, l, 'core', '°C'),
  chart_pressure: (s, l) => wheelChart(s, l, 'kPa', 'kPa'),
  chart_brakes: (s, l) => wheelChart(s, l, 'brake', '°C'),
  chart_env: (s, l) => lineChart([
    { name: t(l, 'air'), color: '#4ea1ff', values: s.history.map((h) => h.air) },
    { name: t(l, 'trackSurface'), color: '#fbbf24', values: s.history.map((h) => h.track) },
  ], '°C', 1) || `<div class="msg">${esc(t(l, 'collecting'))}</div>`,
  chart_fuel: (s, l) => {
    const laps = s.laps.filter((x) => x.fuelUsed !== null);
    if (!laps.length) return `<div class="msg">${esc(t(l, 'noFuelUse'))}</div>`;
    const ve = laps.filter((x) => x.veUsed !== null);
    const max = Math.max(...laps.map((x) => x.fuelUsed!));
    return `<div class="bars">${laps.slice(-15).map((x) => `<div><i style="height:${Math.round((x.fuelUsed! / max) * 100)}%"></i><small>${x.lap}</small></div>`).join('')}</div><div class="grid">${stat(t(l, 'perLap'), fmt(s.plan!.fuel.avg5, 2) + ' l')}${stat(t(l, 've'), ve.length ? fmt(ve[ve.length - 1].veUsed! * 100, 2) + ' %' : '–')}</div>`;
  },
  map: (s, l) => {
    const track = s.frame.session!.track;
    const line = s.trackLine?.track === track ? s.trackLine : null;
    let pts: [number, number][], pit: [number, number][] = [];
    if (line) { pts = [...line.racing, line.racing[0]]; pit = line.pit; }
    else {
      // Ohne Streckenlinie vom Spiel: aus den gefahrenen Positionen zusammensetzen
      if (track !== mapTrack) { mapPoints.clear(); mapTrack = track; }
      for (const c of s.frame.cars) mapPoints.set(Math.round(c.lapDist / 15), [c.x, c.z]);
      pts = [...mapPoints].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    }
    if (pts.length < 10) return '';
    // Spiele ohne Streckenpositionen: keine Karte zeichnen
    if (!pts.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1]))) return '';
    // z wird gespiegelt, sonst liegt die Karte seitenverkehrt
    const xy = (p: [number, number]) => `${p[0]},${-p[1]}`;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]);
    const x0 = Math.min(...xs), w = Math.max(...xs) - x0, y0 = Math.min(...ys), h = Math.max(...ys) - y0, r = Math.max(w, h) / 45;
    const me = s.frame.cars.find((c) => c.isPlayer);
    const fastest = fastestOf(s.frame.cars), classFastest = me ? fastestOf(s.frame.cars.filter((c) => c.className === me.className)) : null;
    const label = (c: Car, text: string, cls: string, up: number) => `<text class="${cls}" x="${c.x}" y="${-c.z - r * up}" font-size="${r * 2}" text-anchor="middle" stroke-width="${r / 2.5}">${esc(text)}</text>`;
    // „Karte dreht mit“: eigenes Auto in der Mitte, Fahrtrichtung oben, näher herangeholt
    const own = s.mapRotate && me && Number.isFinite(s.frame.player?.heading) ? me : null;
    const turn = own ? (s.frame.player!.heading * 180) / Math.PI - 180 : 0;
    const upright = (c: Car, body: string) => (own ? `<g transform="rotate(${(-turn).toFixed(1)} ${c.x} ${-c.z})">${body}</g>` : body);
    const car = (c: Car) => {
      const mine = c.isPlayer, size = r * (mine ? 2.1 : 1.5);
      // Gold = schnellste Runde insgesamt, Silber = schnellste in meiner Klasse
      const color = fastest && c.id === fastest.id ? '#ffd23f' : classFastest && c.id === classFastest.id ? '#dfe6ee' : '';
      const name = mine ? (l === 'de' ? 'DU' : 'YOU') : s.mapNames ? shortName(c.driver) : '';
      return upright(c, `${mine ? `<circle cx="${c.x}" cy="${-c.z}" r="${r * 3}" class="halo" stroke-width="${r / 2.5}"/>` : ''}<circle cx="${c.x}" cy="${-c.z}" r="${size}" class="${mine ? 'self' : 'car'}"/><text x="${c.x}" y="${-c.z}" font-size="${r * 1.7}" text-anchor="middle" dominant-baseline="central">${c.classPlace | 0}</text>${color ? star(c.x, -c.z - size - r * 1.3, r * 1.5, color) : ''}${name ? label(c, name, mine ? 'tag me' : 'tag', (mine ? 3.6 : 2) + (color ? 2.6 : 0)) : ''}`);
    };
    const body = `${pit.length > 1 ? `<polyline points="${pit.map(xy).join(' ')}" class="line" stroke-width="${r / 5}" opacity="0.6"/>` : ''}<polyline points="${pts.map(xy).join(' ')}" class="line" stroke-width="${r / 2}"/>${[...s.frame.cars].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer)).map(car).join('')}`;
    if (!own) return `<svg viewBox="${x0 - r * 6} ${y0 - r * 7} ${w + r * 12} ${h + r * 11}">${body}</svg>`;
    const half = Math.max(w, h) * 0.28;
    return `<svg viewBox="${own.x - half} ${-own.z - half} ${half * 2} ${half * 2}"><g transform="rotate(${turn.toFixed(1)} ${own.x} ${-own.z})">${body}</g></svg>`;
  },
};
export { esc };
