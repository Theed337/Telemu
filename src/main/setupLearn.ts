/** Telemu-Setup: speichert die Lernstände und schreibt die neuen Setup-Dateien. Eigene Setups bleiben unberührt. */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { carMatches, carOfSetup, fileName, folderMatches } from '../core/engine/setupNames';
import { learn, next, offsetsFor, readParams, weatherOf, writeSetup, type Feeling, type LapStats, type Project } from '../core/engine/setupCoach';

interface Store {
  active: string; unknown?: string; projects: Project[];
  /** Strecke und Auto ohne Telemu-Dateien, gerade gefahren */
  missing?: { track: string; car: string } | null;
  /** seit wann auf das gespeicherte Standard-Setup gewartet wird; 0 = gar nicht */
  waiting?: number;
}
export type LearnEvent = 'ready' | 'created' | 'missing' | null;
export interface Preview { folder: string; car: string; names: string[] }
type Weather = 'dry' | 'wet';

export function createSetupLearn(file: string, setupDir: () => string, log: (e: unknown) => void) {
  let store: Store = { active: '', projects: [] };
  try { store = { ...store, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* noch nichts gelernt */ }
  store.waiting = 0; store.missing = null;
  const save = () => writeFileSync(file, JSON.stringify(store));
  const read = (folder: string, name: string) => readFileSync(join(setupDir(), folder, name), 'latin1');
  const baseText = (p: Project) => read(p.folder, p.base);
  const params = (p: Project) => readParams(baseText(p));
  const carOf = (p: Project) => { if (!p.car) p.car = carOfSetup(baseText(p)); return p.car; };
  const get = (id: string) => store.projects.find((p) => p.id === id);
  const isTelemu = (text: string) => /^Notes="Telemu"/m.test(text);

  // wie oft das Auto die Garage verlassen hat, und bei welchem Stand eine neue Datei fertig wurde
  let exits = 0;
  const readyAt = new Map<string, number>();
  const ready = (p: Project) => { p.status = 'ready'; readyAt.set(p.id, exits); };

  /** nur Dateien anlegen oder ersetzen, die von Telemu stammen */
  function writeOut(p: Project) {
    const target = join(setupDir(), p.folder, p.out);
    if (existsSync(target) && !isTelemu(readFileSync(target, 'latin1'))) throw new Error('err_setup_foreign');
    writeFileSync(target, writeSetup(baseText(p), offsetsFor(p)), 'latin1');
  }

  /** was aus einem vorhandenen Setup entstehen würde */
  function preview(setup: string): Preview {
    const folder = dirname(setup), text = read(folder, basename(setup)), car = carOfSetup(text);
    if (folder === '.' || isTelemu(text) || !car || !Object.keys(readParams(text)).length) throw new Error('err_setup_empty');
    const maker = car.split('_')[0];
    // nur wenn der kurze Herstellername doppelt wäre, das volle Automodell
    const taken = store.projects.some((p) => p.folder === folder && carOf(p) !== car && carOf(p).split('_')[0] === maker);
    const have = store.projects.filter((p) => p.out.startsWith('Telemu_') && p.folder === folder && p.purpose === 'race' && carOf(p) === car);
    const names = (['dry', 'wet'] as const).filter((w) => !have.some((p) => p.weather === w)).map((w) => fileName(folder, taken ? car : maker, 'race', w));
    return { folder, car, names };
  }

  /** zwei Kopien des Setups anlegen: Sonnig und Regen */
  function create(setup: string) {
    const { folder, car, names } = preview(setup);
    if (!names.length) throw new Error('err_setup_exists');
    const base = basename(setup);
    for (const out of names) {
      const weather: Weather = out.endsWith('_Regen.svm') ? 'wet' : 'dry';
      // Lernstand aus Version 0.43 (alter Dateiname) mitnehmen
      const old = store.projects.find((p) => p.folder === folder && p.purpose === 'race' && p.weather === weather && carOf(p) === car && !p.out.startsWith('Telemu_'));
      const p: Project = {
        id: `${Date.now().toString(36)}-${store.projects.length}`, name: car, base, folder, car, out, purpose: 'race', weather,
        track: '', className: '', status: 'measure', offsets: { ...old?.offsets }, change: null, baseLaps: [], testLaps: [], blocked: old?.blocked ?? [], history: old?.history ?? [], note: '',
      };
      writeOut(p);
      store.projects = [...store.projects.filter((x) => x !== old), p];
    }
    store.missing = null; save();
  }

  /** Änderungsstand aller Setup-Dateien, um das neu gespeicherte zu erkennen */
  const stamps = () => new Map((setupDir() && existsSync(setupDir()) ? (readdirSync(setupDir(), { recursive: true }) as string[]) : [])
    .filter((n) => n.toLowerCase().endsWith('.svm')).map((n) => [n, statSync(join(setupDir(), n)).mtimeMs] as const));
  let before = new Map<string, number>();

  /** wartet auf das in der Box gespeicherte Standard-Setup und legt daraus die Dateien an */
  function poll(): LearnEvent {
    if (!store.waiting) return null;
    try {
      for (const [name, changed] of stamps()) {
        if (before.get(name) === changed || isTelemu(readFileSync(join(setupDir(), name), 'latin1'))) continue;
        create(name); store.waiting = 0; save();
        return 'created';
      }
    } catch (e) { log(e); store.waiting = 0; }
    return null;
  }

  /** das Telemu-Setup, das zu Strecke, Auto, Wetter und Session gehört */
  function find(track: string, gameCar: string, weather: Weather, session: string) {
    const here = store.projects.filter((p) => p.weather === weather && (p.track ? p.track === track : folderMatches(p.folder, track)));
    const bound = here.filter((p) => p.gameCar === gameCar);
    const list = bound.length ? bound : here.filter((p) => !p.gameCar && carMatches(carOf(p), gameCar));
    const purpose = /quali/i.test(session) ? 'quali' : 'race';
    return list.find((p) => p.purpose === purpose) ?? list[0];
  }

  return {
    list: () => store,
    preview, create, poll,
    /** „Standard-Datei erstellen“ ein- oder ausschalten */
    wait(on: boolean) { before = stamps(); store.waiting = on ? Date.now() : 0; save(); },
    remove(id: string) { store.projects = store.projects.filter((p) => p.id !== id); if (store.active === id) store.active = ''; save(); },
    action(id: string, what: 'lock' | 'unlock' | 'use' | Feeling) {
      const p = get(id);
      if (!p) return;
      // „Das fahre ich gerade“: das unbekannte Auto aus dem Spiel diesem Setup zuordnen
      if (what === 'use') { if (store.unknown) { p.gameCar = store.unknown; store.unknown = ''; } store.active = id; store.missing = null; }
      else if (what === 'lock') { p.status = 'locked'; p.change = null; writeOut(p); }
      else if (what === 'unlock' && (p.status === 'locked' || p.status === 'done')) { p.blocked = []; p.baseLaps = []; p.testLaps = []; p.change = null; ready(p); writeOut(p); }
      else if (what === 'push' || what === 'loose' || what === 'ok') {
        p.feeling = what;
        // schon genug gefahren: den Vorschlag sofort anpassen
        if (p.status === 'ready' && p.baseLaps.length) { next(p, params(p)); if (p.status === 'ready') ready(p); writeOut(p); }
      }
      save();
    },
    /** Garage: beim Reinfahren an das neue Setup erinnern, beim Rausfahren gilt es als geladen */
    garage(inside: boolean): LearnEvent {
      if (!inside) { exits++; return null; }
      return get(store.active)?.status === 'ready' ? 'ready' : null;
    },
    /** nach jeder gefahrenen Runde; gelernt wird nur in Telemu-Dateien, die zu Strecke und Auto passen */
    lap(track: string, gameCar: string, className: string, stats: LapStats, session: string): LearnEvent {
      try {
        const p = find(track, gameCar, weatherOf(stats), session);
        if (!p) {
          const isNew = store.missing?.track !== track || store.missing.car !== gameCar;
          store.active = ''; store.missing = { track, car: gameCar };
          store.unknown = store.projects.some((x) => folderMatches(x.folder, track)) ? gameCar : '';
          save();
          return isNew ? 'missing' : null;
        }
        store.active = p.id; store.unknown = ''; store.missing = null;
        p.track = track; p.className = className; p.gameCar = gameCar;
        if (p.status === 'ready') {
          // erst nach einem Garagenbesuch kann die neue Datei im Auto sein
          if (exits <= (readyAt.get(p.id) ?? 0)) { save(); return null; }
          p.status = p.change ? 'testing' : 'measure'; p.testLaps = [];
        }
        const changed = learn(p, stats, params(p));
        if (changed) { ready(p); writeOut(p); }
        save();
        return changed ? 'ready' : null;
      } catch (e) { log(e); return null; }
    },
  };
}
