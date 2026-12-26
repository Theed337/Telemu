/** Telemu-Setup: speichert die Lernstände und schreibt die neuen Setup-Dateien. Eigene Setups bleiben unberührt. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { carMatches, carOfSetup, fileName, folderMatches } from '../core/engine/setupNames';
import { learn, next, offsetsFor, readParams, weatherOf, writeSetup, type Feeling, type LapStats, type Project } from '../core/engine/setupCoach';

interface Store { active: string; paused?: boolean; unknown?: string; projects: Project[] }
export type LearnEvent = 'ready' | null;
/** eine Gruppe je Strecke und Auto, mit den eigenen Setups als mögliche Vorlagen */
export interface Offer { folder: string; car: string; bases: string[]; names: string[]; exists: boolean }
export interface Wish { folder: string; car: string; dry: string; wet: string; purpose: 'race' | 'quali' }
type Weather = 'dry' | 'wet';

export function createSetupLearn(file: string, setupDir: () => string, log: (e: unknown) => void) {
  let store: Store = { active: '', projects: [] };
  try { store = { ...store, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* noch nichts gelernt */ }
  const save = () => writeFileSync(file, JSON.stringify(store));
  const read = (folder: string, name: string) => readFileSync(join(setupDir(), folder, name), 'latin1');
  const baseText = (p: Project) => read(p.folder, p.base);
  const params = (p: Project) => readParams(baseText(p));
  const carOf = (p: Project) => { if (!p.car) p.car = carOfSetup(baseText(p)); return p.car; };
  const get = (id: string) => store.projects.find((p) => p.id === id);
  const isTelemu = (path: string) => /^Notes="Telemu"/m.test(readFileSync(path, 'latin1'));

  /** nur Dateien anlegen oder ersetzen, die von Telemu stammen */
  function writeOut(p: Project) {
    const target = join(setupDir(), p.folder, p.out);
    if (existsSync(target) && !isTelemu(target)) throw new Error('err_setup_foreign');
    writeFileSync(target, writeSetup(baseText(p), offsetsFor(p)), 'latin1');
  }

  /** Dateiname mit kurzem Herstellernamen; nur wenn der doppelt wäre, mit vollem Automodell */
  function outName(folder: string, car: string, cars: string[], purpose: 'race' | 'quali', weather: Weather) {
    const maker = car.split('_')[0];
    const taken = cars.some((c) => c !== car && c.split('_')[0] === maker)
      || store.projects.some((p) => p.folder === folder && p.car && p.car !== car && p.car.split('_')[0] === maker);
    return fileName(folder, taken ? car : maker, purpose, weather);
  }

  /** eigene Setups (nicht die von Telemu), nach Strecke und Auto */
  function groups(files: string[]) {
    const out = new Map<string, { folder: string; car: string; bases: string[] }>();
    for (const f of files) {
      const folder = dirname(f), base = basename(f);
      try {
        const text = read(folder, base);
        const car = carOfSetup(text);
        if (folder === '.' || /^Notes="Telemu"/m.test(text) || !car || !Object.keys(readParams(text)).length) continue;
        const key = `${folder}|${car}`;
        if (!out.has(key)) out.set(key, { folder, car, bases: [] });
        out.get(key)!.bases.push(base);
      } catch (e) { log(e); }
    }
    return [...out.values()];
  }

  /** was beim Anlegen entstehen würde – damit vorher gefragt werden kann */
  function offers(files: string[], purpose: 'race' | 'quali'): Offer[] {
    const all = groups(files);
    return all.map((g) => {
      const cars = all.filter((x) => x.folder === g.folder).map((x) => x.car);
      const have = store.projects.filter((p) => p.out.startsWith('Telemu_') && p.folder === g.folder && p.purpose === purpose && carOf(p) === g.car);
      const names = (['dry', 'wet'] as const).filter((w) => !have.some((p) => p.weather === w)).map((w) => outName(g.folder, g.car, cars, purpose, w));
      return { ...g, names, exists: !names.length };
    });
  }

  function create(files: string[], wishes: Wish[]) {
    const all = groups(files);
    for (const w of wishes) {
      const g = all.find((x) => x.folder === w.folder && x.car === w.car);
      if (!g || !g.bases.includes(w.dry) || !g.bases.includes(w.wet)) throw new Error('forbidden');
      const cars = all.filter((x) => x.folder === w.folder).map((x) => x.car);
      for (const weather of ['dry', 'wet'] as const) {
        const same = store.projects.filter((p) => p.folder === w.folder && p.purpose === w.purpose && p.weather === weather && carOf(p) === w.car);
        if (same.some((p) => p.out.startsWith('Telemu_'))) continue;
        // Lernstand aus Version 0.43 (alter Dateiname) mitnehmen
        const old = same[0];
        const base = weather === 'dry' ? w.dry : w.wet;
        const p: Project = {
          id: `${Date.now().toString(36)}-${store.projects.length}`, name: w.car, base, folder: w.folder, car: w.car,
          out: outName(w.folder, w.car, cars, w.purpose, weather), purpose: w.purpose, weather,
          track: '', className: '', status: 'ready', offsets: { ...old?.offsets }, change: null, baseLaps: [], testLaps: [], blocked: old?.blocked ?? [], history: old?.history ?? [], note: '',
        };
        // eine Datei mit diesem Namen, die nicht von Telemu ist, wird nie angefasst
        writeOut(p);
        store.projects = [...store.projects.filter((x) => x !== old), p]; save();
      }
    }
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
    offers,
    create,
    remove(id: string) { store.projects = store.projects.filter((p) => p.id !== id); if (store.active === id) store.active = ''; save(); },
    pause(on: boolean) {
      store.paused = on;
      // nach einer Pause kann ein anderes Setup im Auto sein
      if (!on) for (const p of store.projects) if (p.status === 'measure' || p.status === 'testing') { p.status = 'ready'; p.session = ''; }
      save();
    },
    action(id: string, what: 'loaded' | 'lock' | 'unlock' | 'use' | Feeling) {
      const p = get(id);
      if (!p) return;
      // „Das fahre ich gerade“: das unbekannte Auto aus dem Spiel diesem Setup zuordnen
      if (what === 'use') { if (store.unknown) { p.gameCar = store.unknown; store.unknown = ''; } store.active = id; }
      else if (what === 'loaded' && p.status === 'ready') { store.active = id; p.status = p.change ? 'testing' : 'measure'; p.testLaps = []; p.session = ''; }
      else if (what === 'lock') { p.status = 'locked'; p.change = null; writeOut(p); }
      else if (what === 'unlock' && (p.status === 'locked' || p.status === 'done')) { p.blocked = []; p.status = 'ready'; p.baseLaps = []; p.testLaps = []; p.change = null; writeOut(p); }
      else if (what === 'push' || what === 'loose' || what === 'ok') {
        p.feeling = what;
        // schon genug gefahren: den Vorschlag sofort anpassen
        if (p.status === 'ready' && p.baseLaps.length) { next(p, params(p)); writeOut(p); }
      }
      save();
    },
    /** nach jeder gefahrenen Runde; gelernt wird nur in Telemu-Dateien, die zu Strecke und Auto passen */
    lap(track: string, gameCar: string, className: string, stats: LapStats, session: string): LearnEvent {
      if (store.paused || !store.projects.length) return null;
      try {
        const p = find(track, gameCar, weatherOf(stats), session);
        if (!p) {
          const unknown = store.projects.some((x) => folderMatches(x.folder, track)) ? gameCar : '';
          store.active = ''; store.unknown = unknown; save();
          return null;
        }
        const switched = store.active !== p.id;
        store.active = p.id; store.unknown = '';
        p.track = track; p.className = className; p.gameCar = gameCar;
        if (p.status === 'ready') { save(); return switched ? 'ready' : null; }
        // neue Session: das Spiel kann wieder ein anderes Setup geladen haben
        if ((p.status === 'measure' || p.status === 'testing') && p.session && p.session !== session) { p.status = 'ready'; p.session = ''; save(); return 'ready'; }
        p.session = session;
        const changed = learn(p, stats, params(p));
        if (changed) writeOut(p);
        save();
        return changed ? 'ready' : null;
      } catch (e) { log(e); return null; }
    },
  };
}
