/** Virtuelles Lenkrad: Zuordnung der angeschlossenen Geräte und Umrechnung ihrer Werte. */
export interface Device { id: string; axes: number[]; buttons: boolean[] }
/** rest = Wert in Ruhe (Lenkung: Mitte), full = Wert bei Vollausschlag (Lenkung: ganz rechts) */
export interface AxisMap { dev: string; axis: number; rest: number; full: number }
export const ROLES = ['steer', 'throttle', 'brake', 'clutch', 'handbrake'] as const;
export type Role = (typeof ROLES)[number];
export interface RigMap { steer: AxisMap | null; throttle: AxisMap | null; brake: AxisMap | null; clutch: AxisMap | null; handbrake: AxisMap | null; range: number }
export const RIG_MAP: RigMap = { steer: null, throttle: null, brake: null, clutch: null, handbrake: null, range: 900 };
export type InputState = { [K in Role]: number | null } & { pressed: string[]; range: number };

export function readInputs(devices: Device[], map: RigMap): InputState {
  const value = (role: Role) => {
    const m = map[role], v = m ? devices.find((d) => d.id === m.dev)?.axes[m.axis] : undefined;
    if (!m || v === undefined || m.full === m.rest) return null;
    const x = (v - m.rest) / (m.full - m.rest);
    return Math.round(Math.min(1, Math.max(role === 'steer' ? -1 : 0, x)) * 1000) / 1000;
  };
  return {
    steer: value('steer'), throttle: value('throttle'), brake: value('brake'), clutch: value('clutch'), handbrake: value('handbrake'),
    pressed: devices.flatMap((d) => d.buttons.flatMap((on, i) => (on ? [`${d.id}|${i}`] : []))), range: map.range,
  };
}

/** Anlernen: die Achse, die sich seit dem Start am weitesten bewegt hat. */
export function detectAxis(start: Device[], now: Device[]): AxisMap | null {
  let best: AxisMap | null = null, moved = 0.3;
  for (const d of now) {
    const before = start.find((s) => s.id === d.id);
    d.axes.forEach((v, axis) => {
      const rest = before?.axes[axis];
      if (rest !== undefined && Math.abs(v - rest) > moved) { moved = Math.abs(v - rest); best = { dev: d.id, axis, rest, full: v }; }
    });
  }
  return best;
}
