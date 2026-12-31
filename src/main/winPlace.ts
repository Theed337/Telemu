/** Ein fremdes Fenster an eine Stelle legen (nur Position und Größe, kein Eingriff in das Programm). */
import type { Rect } from '../core/cockpit';

let api: { show: (h: number, cmd: number) => boolean; place: (h: number, after: number, x: number, y: number, w: number, ht: number, flags: number) => boolean } | null = null;
function load() {
  if (api) return api;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  api = {
    show: user32.func('bool __stdcall ShowWindow(intptr_t h, int cmd)'),
    place: user32.func('bool __stdcall SetWindowPos(intptr_t h, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)'),
  };
  return api;
}
/** `id` ist die Kennung aus der Fensterliste („window:<Fensternummer>:0“), `r` in echten Bildschirmpixeln. */
export function placeWindow(id: string, r: Rect): boolean {
  const handle = Number(/^window:(\d+):/.exec(id)?.[1]);
  if (process.platform !== 'win32' || !handle) return false;
  const { show, place } = load();
  show(handle, 9); // minimiert oder maximiert: normal herstellen
  // nach vorn holen, ohne dem Spiel die Eingabe zu nehmen (SWP_NOACTIVATE | SWP_SHOWWINDOW)
  return place(handle, 0, r.x, r.y, r.width, r.height, 0x0010 | 0x0040);
}
/** Das eigene Fenster hinter alle anderen legen, damit die angelegten Fenster sicher davor liegen. */
export function sendToBack(handle: Buffer): void {
  if (process.platform !== 'win32') return;
  const h = handle.length >= 8 ? Number(handle.readBigInt64LE(0)) : handle.readInt32LE(0);
  // HWND_BOTTOM; SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE
  load().place(h, 1, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
}
/** Fenster auf eine Fläche legen und nach vorn holen, ohne dem Spiel die Eingabe zu nehmen. */
export function bringTo(handle: number, r: Rect): void {
  if (process.platform !== 'win32' || !handle) return;
  const { show, place } = load();
  show(handle, 9);
  place(handle, 0, r.x, r.y, r.width, r.height, 0x0010 | 0x0040);
  // zweimal, weil manche Programme beim Wechsel auf einen anders skalierten Bildschirm ihre Größe ändern
  place(handle, 0, r.x, r.y, r.width, r.height, 0x0010 | 0x0040);
  // kurz „immer oben“ und wieder zurück: liegt danach vorn (SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE)
  place(handle, -1, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
  place(handle, -2, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
}
