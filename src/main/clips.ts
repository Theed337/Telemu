/** Clips auf der Platte: speichern, auflisten, aufräumen. Alles bleibt auf diesem PC. */
import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ClipFile { id: string; kind: string; track: string; at: number; size: number }
const NAME = /^(\d{13})_([a-z]+)_([^\\/:*?"<>|]*)\.(mp4|webm)$/;

export function clipPath(dir: string, id: string) {
  if (!NAME.test(id) || id.includes('..')) throw new Error('forbidden');
  return join(dir, id);
}
export function listClips(dir: string): ClipFile[] {
  mkdirSync(dir, { recursive: true });
  return readdirSync(dir).flatMap((id) => {
    const m = NAME.exec(id);
    return m ? [{ id, at: Number(m[1]), kind: m[2], track: m[3], size: statSync(join(dir, id)).size }] : [];
  }).sort((a, b) => b.at - a.at);
}
export function saveClip(dir: string, kind: string, track: string, ext: string, data: Uint8Array, maxBytes: number, now = Date.now()) {
  mkdirSync(dir, { recursive: true });
  const id = `${now}_${kind.replace(/[^a-z]/g, '') || 'manual'}_${track.replace(/[\\/:*?"<>|.]/g, '').slice(0, 60)}.${ext === 'mp4' ? 'mp4' : 'webm'}`;
  writeFileSync(clipPath(dir, id), data);
  // älteste zuerst löschen, der neue bleibt immer
  let used = 0;
  for (const c of listClips(dir)) { used += c.size; if (used > maxBytes && c.id !== id) unlinkSync(join(dir, c.id)); }
  return id;
}
export const readClip = (dir: string, id: string) => readFileSync(clipPath(dir, id));
export const deleteClip = (dir: string, id: string) => unlinkSync(clipPath(dir, id));
