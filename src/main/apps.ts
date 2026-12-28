/** Installierte Programme aus Startmenü und Desktop, für Tasten auf dem Touch-Bildschirm. */
import { app, shell } from 'electron';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { shortcutApps, type FoundApp } from '../core/appList';

function files(dir: string, depth = 4): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (depth > 0 ? files(join(dir, e.name), depth - 1) : []) : /\.(lnk|url)$/i.test(e.name) ? [join(dir, e.name)] : []));
  } catch { return []; }
}
export function listApps(): FoundApp[] {
  const menu = ['Microsoft', 'Windows', 'Start Menu', 'Programs'];
  const dirs = [process.env.ProgramData && join(process.env.ProgramData, ...menu), join(app.getPath('appData'), ...menu), app.getPath('desktop'), process.env.PUBLIC && join(process.env.PUBLIC, 'Desktop')];
  return shortcutApps(dirs.filter((d): d is string => !!d).flatMap((d) => files(d)).map((path) => ({
    name: basename(path, extname(path)), path,
    content: /\.url$/i.test(path) ? (() => { try { return readFileSync(path, 'utf8').slice(0, 4000); } catch { return ''; } })() : '',
  })));
}
/** Das Symbol, das Windows für das Programm zeigt; leer, wenn es keines gibt. */
export async function appIcon(path: string): Promise<string> {
  try {
    let file = path;
    if (/\.lnk$/i.test(path)) { const target = shell.readShortcutLink(path).target; if (existsSync(target)) file = target; }
    if (/\.url$/i.test(path)) file = /^IconFile=(.+)$/im.exec(readFileSync(path, 'utf8'))?.[1].trim() || path;
    const icon = await app.getFileIcon(file, { size: 'large' });
    return icon.isEmpty() ? '' : icon.toDataURL();
  } catch { return ''; }
}
