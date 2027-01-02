/** Tastendrücke wie von einer Tastatur und Fenstertitel lesen (nur Windows). */
let api: { key: (vk: number, scan: number, flags: number, extra: number) => void; scan: (code: number, type: number) => number; text: (h: number, buf: Buffer, max: number) => number } | null = null;
function load() {
  if (api) return api;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const user32 = require('koffi').load('user32.dll');
  api = {
    key: user32.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)'),
    scan: user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t type)'),
    text: user32.func('int __stdcall GetWindowTextW(intptr_t h, _Out_ uint8_t *buf, int max)'),
  };
  return api;
}
/** Alle Tasten drücken, kurz halten, in umgekehrter Reihenfolge loslassen. */
export function pressKeys(codes: number[]): void {
  if (process.platform !== 'win32') return;
  const { key, scan } = load();
  for (const vk of codes) key(vk, scan(vk, 0) & 0xff, 0, 0);
  setTimeout(() => { for (const vk of [...codes].reverse()) key(vk, scan(vk, 0) & 0xff, 2, 0); }, 150);
}
export function windowText(handle: number): string {
  if (process.platform !== 'win32' || !handle) return '';
  const buf = Buffer.alloc(1024);
  const n = load().text(handle, buf, 512);
  return n > 0 ? buf.toString('utf16le', 0, n * 2) : '';
}
