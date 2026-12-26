/** Angeschlossene Lenkräder, Pedale und Knöpfe lesen.
 *  Bevorzugt direkt über HID (alle Knöpfe); die Gamepad-Schnittstelle kennt nur die ersten 32. */
import type { Device } from '../core/rig';
import { readReport, type HidState } from '../core/hid';

const open = new Map<any, { id: string; state: HidState; seen: boolean }>();
let scanning = false, scanned = 0;

async function scan() {
  const hid = (navigator as any).hid;
  if (!hid || scanning || Date.now() - scanned < 3000) return;
  scanning = true; scanned = Date.now();
  try {
    const all: any[] = await hid.getDevices();
    for (const known of [...open.keys()]) if (!all.includes(known)) open.delete(known);
    for (const d of all) {
      // nur Spielgeräte: Joystick (4), Gamepad (5), Mehrachsen-Steuerung (8)
      const top = (d.collections ?? []).filter((c: any) => c.usagePage === 1 && [4, 5, 8].includes(c.usage));
      if (!top.length || open.has(d)) continue;
      try { if (!d.opened) await d.open(); } catch { continue; }
      const base = String(d.productName || 'USB').trim(), same = [...open.values()].filter((x) => x.id === base || x.id.startsWith(base + ' #')).length;
      const entry = { id: same ? `${base} #${same + 1}` : base, state: { axes: [] as number[], buttons: [] as boolean[] }, seen: false };
      open.set(d, entry);
      const reports = top.flatMap((c: any) => c.inputReports ?? []);
      d.addEventListener('inputreport', (e: any) => {
        const report = reports.find((r: any) => (r.reportId ?? 0) === e.reportId);
        if (report) { readReport(report, e.data, entry.state); entry.seen = true; }
      });
    }
  } finally { scanning = false; }
}

const gamepads = (): Device[] => Array.from(navigator.getGamepads?.() ?? []).flatMap((g) => (g && g.connected ? [{ id: g.id, axes: [...g.axes], buttons: g.buttons.map((b) => b.pressed || b.value > 0.5) }] : []));

export function readDevices(): Device[] {
  void scan();
  const own = [...open.values()].filter((x) => x.seen).map((x) => ({ id: x.id, axes: [...x.state.axes], buttons: Array.from(x.state.buttons, Boolean) }));
  return own.length ? own : gamepads();
}
