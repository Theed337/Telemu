/** Sichtbare Programmfenster auflisten (nur lesen: Titel, Programmname). */
import type { OpenWindow } from '../core/appScreen';
import { windowText } from './deckKeys';

type Fn = (...a: unknown[]) => any;
let api: Record<'next' | 'visible' | 'owner' | 'style' | 'pid' | 'open' | 'image' | 'close', Fn> | null = null;
function load() {
  if (api) return api;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll'), kernel32 = koffi.load('kernel32.dll');
  api = {
    next: user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)'),
    visible: user32.func('bool __stdcall IsWindowVisible(intptr_t h)'),
    owner: user32.func('intptr_t __stdcall GetWindow(intptr_t h, uint32_t cmd)'),
    style: user32.func('int32_t __stdcall GetWindowLongW(intptr_t h, int index)'),
    pid: user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t h, _Out_ uint32_t *pid)'),
    open: kernel32.func('intptr_t __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)'),
    image: kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t process, uint32_t flags, _Out_ uint8_t *name, _Inout_ uint32_t *size)'),
    close: kernel32.func('bool __stdcall CloseHandle(intptr_t h)'),
  };
  return api;
}
function exeName(pid: number): string {
  const { open, image, close } = load();
  const process = open(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
  if (!Number(process)) return '';
  try {
    const buf = Buffer.alloc(2048), size = [1024];
    return image(process, 0, buf, size) ? (buf.toString('utf16le', 0, size[0] * 2).split('\\').pop() ?? '').toLowerCase() : '';
  } finally { close(process); }
}
/** Nur echte Programmfenster: sichtbar, ohne Besitzer, kein Werkzeugfenster, in der Größe veränderbar (keine Startbildchen). */
export function openWindows(ownPid = process.pid): OpenWindow[] {
  if (process.platform !== 'win32') return [];
  const { next, visible, owner, style, pid } = load();
  const out: OpenWindow[] = [];
  let h = 0;
  for (let i = 0; i < 4000; i++) {
    h = Number(next(0, h, null, null));
    if (!h) break;
    if (!visible(h) || Number(owner(h, 4)) || style(h, -20) & 0x80 || !(style(h, -16) & 0x40000)) continue;
    const id = [0];
    pid(h, id);
    if (id[0] === ownPid) continue;
    const title = windowText(h), exe = title ? exeName(id[0]) : '';
    if (exe && exe !== 'telemu.exe') out.push({ handle: h, exe, title });
  }
  return out;
}
