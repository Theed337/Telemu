/** Baut aus der Spielbelegung ein passendes virtuelles Lenkrad. */
import { fitDesign, fitItem, type DashDesign, type DashItem } from './dash';
import { buttonLabel, type LmuControls } from './lmuControls';

const LEFT = ['Traction Control Up', 'Traction Control Down', 'Antilock Brake System Up', 'Antilock Brake System Down', 'Pit Request', 'Speed Limiter', 'Headlights Pulse', 'Look Left', 'Pit Menu Up', 'Pit Menu Down', 'Driver Overlay Previous MFD', 'Driving Cameras'];

export function rigFromControls(c: LmuControls, rim = 'swGt'): DashDesign {
  const items: DashItem[] = [];
  const add = (field: string, x: number, y: number, w: number, h: number, more: Partial<DashItem> = {}) => items.push(fitItem({ id: items.length + 1, field, x, y, w, h, color: '', ...more }));
  add(rim, 1.2, 1, 6, 6);
  const bind = (action: string) => { const b = c.buttons.find((x) => x.action === action); return b ? `${b.dev}|${b.button}` : undefined; };
  for (const [action, field, x] of [['Shift Down', 'paddleL', 0.3], ['Shift Up', 'paddleR', 7.1]] as const) if (bind(action)) add(field, x, 2.4, 1, 3, { bind: bind(action), spin: true });
  const rest = c.buttons.filter((b) => b.action !== 'Shift Up' && b.action !== 'Shift Down');
  const left = rest.filter((b) => LEFT.includes(b.action)), right = rest.filter((b) => !LEFT.includes(b.action));
  // zwei Blöcke links und rechts im Lenkrad, je drei Spalten
  [[left, 2.1], [right, 4.35]].forEach(([list, x0]) => (list as typeof rest).slice(0, 12).forEach((b, n) =>
    add('button', (x0 as number) + (n % 3) * 0.65, 2.5 + Math.floor(n / 3) * 0.75, 0.6, 0.6, { bind: `${b.dev}|${b.button}`, text: buttonLabel(b.action), spin: true })));
  (['pClutch', 'pBrake', 'pThrottle'] as const).forEach((k, n) => add(k, 8.5 + n * 1.15, 1.5, 0.9, 5));
  return fitDesign({ bg: '', theme: 'clear', style: 'flat', popup: false, banner: false, pages: [{ name: 'Rig', items }] });
}
