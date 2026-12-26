/** Angeschlossene Lenkräder, Pedale und Knöpfe über die Gamepad-Schnittstelle von Windows lesen. */
import type { Device } from '../core/rig';

export const readDevices = (): Device[] => Array.from(navigator.getGamepads?.() ?? []).flatMap((g) => (g && g.connected ? [{ id: g.id, axes: [...g.axes], buttons: g.buttons.map((b) => b.pressed || b.value > 0.5) }] : []));
