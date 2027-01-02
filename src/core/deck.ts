/** Touch-Tasten (wie ein Stream Deck): Aktion als „art:wert“ lesen und prüfen. */
export type DeckKind = 'app' | 'url' | 'keys' | 'media' | 'tele';
export const DECK_KINDS: DeckKind[] = ['app', 'url', 'keys', 'media', 'tele'];
export const MEDIA_KEYS = { playpause: 0xb3, next: 0xb0, prev: 0xb1, volup: 0xaf, voldown: 0xae, mute: 0xad } as const;
export type MediaCmd = keyof typeof MEDIA_KEYS;
export const TELE_CMDS = ['page', 'pageprev', 'mfd', 'edit'] as const;

const NAMED: Record<string, number> = { ctrl: 0x11, strg: 0x11, shift: 0x10, umschalt: 0x10, alt: 0x12, win: 0x5b, space: 0x20, enter: 0x0d, tab: 0x09, esc: 0x1b, up: 0x26, down: 0x28, left: 0x25, right: 0x27, insert: 0x2d, delete: 0x2e, home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22, pause: 0x13,
  // Satzzeichen wie auf der deutschen Tastatur, dazu der Ziffernblock
  '-': 0xbd, minus: 0xbd, plus: 0xbb, ',': 0xbc, komma: 0xbc, '.': 0xbe, punkt: 0xbe, '#': 0xbf, '<': 0xe2, '^': 0xdc, '´': 0xdd, 'ß': 0xdb, 'ä': 0xde, 'ö': 0xc0, 'ü': 0xba,
  'num-': 0x6d, numminus: 0x6d, numplus: 0x6b, 'num*': 0x6a, 'num/': 0x6f, 'num.': 0x6e, 'num,': 0x6e };
/** „Strg+Umschalt+M“ → virtuelle Tastencodes; null, wenn etwas unbekannt ist. */
export function parseKeys(text: string): number[] | null {
  // „+“ trennt die Tasten; steht es selbst am Ende („+“, „Strg++“, „Num+“), ist die Plus-Taste gemeint
  const raw = String(text).trim().toLowerCase().replace(/num\s*\+$/, 'numplus').replace(/(^|\+)\s*\+$/, '$1plus');
  const parts = raw.split('+').map((x) => x.trim());
  if (parts.length > 4) return null;
  const out = parts.map((p) => {
    if (NAMED[p] !== undefined) return NAMED[p];
    if (/^[a-z0-9]$/.test(p)) return p.toUpperCase().charCodeAt(0);
    const vk = /^vk(\d{1,3})$/.exec(p);
    if (vk) return +vk[1] > 0 && +vk[1] < 255 ? +vk[1] : 0;
    const f = /^f(\d{1,2})$/.exec(p), num = /^num([0-9])$/.exec(p);
    if (f && +f[1] >= 1 && +f[1] <= 24) return 0x6f + +f[1];
    return num ? 0x60 + +num[1] : 0;
  });
  return out.every((x) => x > 0) ? out : null;
}
/** Gedrückte Tastenkombination als Text; null, solange nur Strg/Umschalt/Alt gehalten wird. */
export function recordKeys(e: { keyCode: number; code: string; key: string; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }): string | null {
  if ([16, 17, 18, 91, 92].includes(e.keyCode) || !e.keyCode) return null;
  const numpad: Record<string, string> = { NumpadSubtract: 'Num-', NumpadAdd: 'Num+', NumpadMultiply: 'Num*', NumpadDivide: 'Num/', NumpadDecimal: 'Num.' };
  const name = numpad[e.code] ?? (/^Numpad\d$/.test(e.code) ? 'Num' + e.code.slice(6) : /^(Key[A-Z]|Digit\d)$/.test(e.code) ? String.fromCharCode(e.keyCode) : /^F\d{1,2}$/.test(e.key) ? e.key
    : e.key === '-' ? '-' : 'vk' + e.keyCode);
  return [e.ctrlKey && 'Strg', e.shiftKey && 'Umschalt', e.altKey && 'Alt', e.metaKey && 'Win', name].filter(Boolean).join('+');
}
export const webUrl = (text: string): string | null => { try { const u = new URL(String(text).trim()); return u.protocol === 'https:' ? u.href : null; } catch { return null; } };
/** Nur bekannte Arten mit gültigem Wert; alles andere löst nichts aus. */
export function parseAction(action: string | undefined): { kind: DeckKind; value: string } | null {
  const at = action?.indexOf(':') ?? -1;
  if (at < 1) return null;
  const kind = action!.slice(0, at) as DeckKind, value = action!.slice(at + 1).trim();
  if (!value) return null;
  const ok = kind === 'app' ? /^[a-z]:\\.+\.(exe|lnk)$/i.test(value)
    : kind === 'url' ? /^(https|steam|discord|spotify):/i.test(value)
      : kind === 'keys' ? !!parseKeys(value)
        : kind === 'media' ? Object.hasOwn(MEDIA_KEYS, value)
          : kind === 'tele' && (TELE_CMDS as readonly string[]).includes(value);
  return ok ? { kind, value } : null;
}
export interface Media { title: string; artist: string; playing: boolean }
/** Spotify trägt beim Abspielen „Interpret - Titel“ als Fenstertitel, sonst den Programmnamen. */
export function spotifyTitle(text: string): Media {
  const at = text.indexOf(' - ');
  return at < 0 ? { title: '', artist: '', playing: false } : { artist: text.slice(0, at), title: text.slice(at + 3), playing: true };
}
