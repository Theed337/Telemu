/** Mehrere Dashboards: je ein Name und ein eigenes Kachel-Layout. */
import { clamp, type Box } from './layout';

export interface Board { id: string; name: string; tiles: Box[] }
export interface Boards { active: string; list: Board[] }
export const MAX_BOARDS = 12;

/** Gespeicherte (auch beschädigte) Daten prüfen; null = nichts Brauchbares dabei. */
export function fitBoards(v: unknown, known: (id: string) => boolean): Boards | null {
  const x = v as Partial<Boards> | null;
  if (!x || !Array.isArray(x.list)) return null;
  const list = x.list.filter((b) => b && typeof b.id === 'string' && Array.isArray(b.tiles)).slice(0, MAX_BOARDS)
    .map((b) => ({ id: b.id, name: String(b.name ?? '').slice(0, 24), tiles: b.tiles.filter((t) => t && known(t.id)).map(clamp) }));
  if (!list.length) return null;
  return { active: list.some((b) => b.id === x.active) ? x.active! : list[0].id, list };
}

export function addBoard(b: Boards, name: string, tiles: Box[]): Boards {
  if (b.list.length >= MAX_BOARDS) return b;
  let n = 1;
  while (b.list.some((x) => x.id === 'own' + n)) n++;
  const id = 'own' + n;
  return { active: id, list: [...b.list, { id, name: name.slice(0, 24), tiles }] };
}

export function removeBoard(b: Boards, id: string): Boards {
  if (b.list.length < 2) return b;
  const at = b.list.findIndex((x) => x.id === id), list = b.list.filter((x) => x.id !== id);
  return at < 0 ? b : { active: list[Math.max(0, at - 1)].id, list };
}
