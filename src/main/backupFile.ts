/** Datensicherung: alle eigenen Daten in einer Datei. Zurückgespielt wird erst beim nächsten Start. */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';

const PLAIN = ['settings.json', 'tracklines.json', 'setup-learn.json', 'bests.json'];
/** Nur diese Namen werden angenommen: eine Sicherung kann nirgendwo anders hin schreiben. */
const ALLOWED = (name: string) => !name.includes('..') && /^(telemu\.sqlite|settings\.json|tracklines\.json|setup-learn\.json|bests\.json|liveries\/[^/\\:]+(\/[^/\\:]+)?)$/.test(name);
const PENDING = 'restore-pending';

function walk(dir: string, prefix: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n), `${prefix}${n}/`) : [prefix + n]));
}

/** database: fertige Kopie der Rundendatenbank. Der Schlüssel für die Online-KI bleibt draußen. */
export function writeBackup(dataDir: string, database: string, target: string) {
  const files: Record<string, string> = { 'telemu.sqlite': readFileSync(database).toString('base64') };
  for (const name of [...PLAIN, ...walk(join(dataDir, 'liveries'), 'liveries/')]) {
    if (!ALLOWED(name) || !existsSync(join(dataDir, name))) continue;
    let data = readFileSync(join(dataDir, name));
    if (name === 'settings.json') data = Buffer.from(JSON.stringify({ ...JSON.parse(data.toString()), aiKey: '' }));
    files[name] = data.toString('base64');
  }
  writeFileSync(target, gzipSync(JSON.stringify({ telemu: 'backup', version: 1, files })));
}

export function stageRestore(dataDir: string, source: string) {
  const b = JSON.parse(gunzipSync(readFileSync(source), { maxOutputLength: 1024 ** 3 }).toString());
  if (b?.telemu !== 'backup' || typeof b.files?.['telemu.sqlite'] !== 'string') throw new Error('err_backup');
  const stage = join(dataDir, PENDING);
  rmSync(stage, { recursive: true, force: true });
  for (const [name, content] of Object.entries(b.files as Record<string, string>)) {
    if (!ALLOWED(name)) continue;
    let data = Buffer.from(content, 'base64');
    if (name === 'settings.json') {
      // Netzwerk und Ordner gelten je Rechner und werden nicht übernommen
      const { relay, lan, lanToken, telemetryDir, ...rest } = JSON.parse(data.toString());
      data = Buffer.from(JSON.stringify(rest));
    }
    mkdirSync(dirname(join(stage, name)), { recursive: true });
    writeFileSync(join(stage, name), data);
  }
  writeFileSync(join(stage, 'ready'), '');
}

/** Beim Start, vor dem Öffnen der Datenbank. Die bisherigen Daten bleiben unter restore-previous liegen. */
export function applyRestore(dataDir: string): boolean {
  const stage = join(dataDir, PENDING), old = join(dataDir, 'restore-previous');
  if (!existsSync(join(stage, 'ready'))) return false;
  rmSync(old, { recursive: true, force: true });
  mkdirSync(old, { recursive: true });
  for (const name of ['telemu.sqlite', 'telemu.sqlite-wal', 'telemu.sqlite-shm', ...PLAIN, 'liveries']) {
    // die Datenbank wird immer beiseitegelegt, sonst nur, was die Sicherung ersetzt
    if (existsSync(join(dataDir, name)) && (name.startsWith('telemu.') || existsSync(join(stage, name)))) renameSync(join(dataDir, name), join(old, name));
  }
  rmSync(join(stage, 'ready'));
  for (const name of readdirSync(stage)) renameSync(join(stage, name), join(dataDir, name));
  rmSync(stage, { recursive: true, force: true });
  return true;
}
