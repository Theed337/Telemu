/** Liest, was in LMU wo belegt ist (UserData/player/direct input.json). Nur lesen, nichts ändern. */
import type { AxisMap } from './rig';

export interface LmuButton { action: string; dev: string; button: number }
export interface LmuControls { steer: AxisMap | null; throttle: AxisMap | null; brake: AxisMap | null; clutch: AxisMap | null; range: number | null; buttons: LmuButton[] }

// Reihenfolge der Achsen bei DirectInput; je Achse zwei Nummern (+ und −), danach 16 für die Steuerkreuze
const AXES = ['X', 'Y', 'Z', 'RX', 'RY', 'RZ', 'S0', 'S1'];
const FIRST_BUTTON = 32;
/** "MOZA R12 Base-B69D4DCF02755AD5" → "MOZA R12 Base" */
export const deviceName = (key: string) => key.replace(/-[0-9A-F]{8,}$/i, '').trim();

export function parseLmuControls(text: string): LmuControls {
  const json = JSON.parse(text.replace(/^\uFEFF/, ''));
  const input: Record<string, { device?: string; id?: number }> = json.Input ?? {};
  const axis = (action: string): AxisMap | null => {
    const b = input[action];
    if (!b?.device || typeof b.id !== 'number' || b.id < 0 || b.id >= AXES.length * 2) return null;
    const n = b.id >> 1, key = AXES[n] + (b.id % 2 ? '-' : '+');
    const p = json.Devices?.[b.device]?.['input axis properties']?.[key];
    const center = typeof p?.center === 'number' ? p.center : 0.5, max = typeof p?.max === 'number' ? p.max : b.id % 2 ? 0 : 1;
    if (max === center) return null;
    return { dev: deviceName(b.device), axis: n, rest: center * 2 - 1, full: max * 2 - 1 };
  };
  const steer = axis('Steer Right');
  const range = steer ? Number(json.Devices?.[input['Steer Right'].device!]?.options?.['Steering Wheel Maximum Rotation']) : NaN;
  const buttons = Object.entries(input).flatMap(([action, b]) => (b?.device && typeof b.id === 'number' && b.id >= FIRST_BUTTON && b.id < FIRST_BUTTON + 128
    ? [{ action, dev: deviceName(b.device), button: b.id - FIRST_BUTTON }] : []));
  return { steer, throttle: axis('Throttle'), brake: axis('Brake'), clutch: axis('Clutch In'), range: range >= 180 && range <= 1440 ? range : null, buttons };
}

/** Kurze Beschriftung für das virtuelle Lenkrad */
const LABEL: Record<string, string> = {
  'Shift Up': '+', 'Shift Down': '−', 'Pit Request': 'PIT', 'Speed Limiter': 'LIM', 'Headlights': 'LICHT', 'Headlights Pulse': 'BLINK', 'Wipers': 'WISCH',
  'Traction Control Up': 'TC+', 'Traction Control Down': 'TC−', 'Antilock Brake System Up': 'ABS+', 'Antilock Brake System Down': 'ABS−',
  'Bias Forward': 'BB▲', 'Bias Rearward': 'BB▼', 'Increment Motor Map': 'MAP+', 'Decrement Motor Map': 'MAP−',
  'Look Left': '◀', 'Look Right': '▶', 'Rear Look': 'HINTEN', 'Pit Menu Up': '▲', 'Pit Menu Down': '▼',
  'Driver Overlay Next MFD': 'MFD›', 'Driver Overlay Previous MFD': '‹MFD', 'Driving Cameras': 'CAM', 'Push To change camera view': 'CAM2',
};
export const buttonLabel = (action: string) => LABEL[action] ?? action.split(' ').map((w) => w[0]).join('').slice(0, 4).toUpperCase();
