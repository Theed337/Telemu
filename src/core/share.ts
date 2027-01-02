/** Dashboards weitergeben: als Text-Code oder über die Community. Fremde Daten werden streng geprüft. */
import { fitDesign, type DashDesign } from './dash';
import { fitBoards, type Board } from './boards';

export type ShareKind = 'board' | 'wheel' | 'touch';
export interface Shared { kind: ShareKind; name: string; data: unknown }
export const SHARE_MAX = 60_000;

/** Eigene Bilder, Gerätezuordnungen und alles, was auf dem fremden PC etwas starten könnte, bleibt draußen. */
export function cleanDesign(d: DashDesign): DashDesign {
  const fit = fitDesign(d);
  return { ...fit, pages: fit.pages.map((p) => ({ name: p.name, items: p.items.map((i) => {
    const { image: _image, bind: _bind, action, ...rest } = i;
    return action && /^(media|tele):/.test(action) ? { ...rest, action } : rest;
  }) })) };
}

export function packShare(kind: ShareKind, name: string, data: unknown): string {
  const clean = kind === 'board' ? { tiles: (data as Board).tiles } : cleanDesign(data as DashDesign);
  const bytes = new TextEncoder().encode(JSON.stringify({ kind, name: name.slice(0, 24), data: clean }));
  return 'TLM1.' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

/** null, wenn der Code kaputt ist oder nicht hierher passt. */
export function unpackShare(code: string, kind: ShareKind, known: (tile: string) => boolean = () => true): Shared | null {
  try {
    const text = code.trim();
    if (!text.startsWith('TLM1.') || text.length > SHARE_MAX) return null;
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.slice(5)), (c) => c.charCodeAt(0)))) as Shared;
    if (!x || (x.kind === 'board') !== (kind === 'board')) return null;
    const name = String(x.name ?? '').slice(0, 24) || '–';
    if (kind === 'board') {
      const fit = fitBoards({ list: [{ id: 'x', name, tiles: (x.data as Board)?.tiles }] }, known);
      return fit?.list[0].tiles.length ? { kind: 'board', name, data: fit.list[0] } : null;
    }
    const d = x.data as DashDesign;
    return d && Array.isArray(d.pages) && d.pages.length ? { kind: x.kind, name, data: cleanDesign(d) } : null;
  } catch { return null; }
}
