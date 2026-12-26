/** Telemu-Setup: speichert die Lernstände und schreibt die neuen Setup-Dateien. Eigene Setups bleiben unberührt. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { learn, next, offsetsFor, readParams, weatherOf, writeSetup, type Feeling, type LapStats, type Project } from '../core/engine/setupCoach';

interface Store { active: string; projects: Project[] }
export type LearnEvent = 'ready' | 'done' | null;

export function createSetupLearn(file: string, setupDir: () => string, log: (e: unknown) => void) {
  let store: Store = { active: '', projects: [] };
  try { store = { ...store, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* noch nichts gelernt */ }
  const save = () => writeFileSync(file, JSON.stringify(store));
  const baseText = (p: Project) => readFileSync(join(setupDir(), p.folder, p.base), 'latin1');
  const params = (p: Project) => readParams(baseText(p));

  /** nur Dateien anlegen oder ersetzen, die von Telemu stammen */
  function writeOut(p: Project) {
    const target = join(setupDir(), p.folder, p.out);
    if (existsSync(target) && !/^Notes="Telemu"/m.test(readFileSync(target, 'latin1'))) throw new Error('err_setup_foreign');
    writeFileSync(target, writeSetup(baseText(p), offsetsFor(p)), 'latin1');
  }
  const outName = (base: string, purpose: string, weather: string) => `Telemu ${basename(base, '.svm').replace(/^Telemu /, '')} ${purpose === 'quali' ? 'Quali' : 'Rennen'}${weather === 'wet' ? ' Regen' : ''}.svm`;
  const get = (id: string) => store.projects.find((p) => p.id === id);
  const blank = (folder: string, base: string, purpose: 'race' | 'quali', weather: 'dry' | 'wet'): Project => ({
    id: `${Date.now().toString(36)}${store.projects.length}`, name: basename(base, '.svm'), base, folder, out: outName(base, purpose, weather), purpose, weather,
    track: '', className: '', status: 'measure', offsets: {}, change: null, baseLaps: [], testLaps: [], blocked: [], history: [], note: '',
  });

  return {
    list: () => store,
    create(setup: string, purpose: 'race' | 'quali') {
      const folder = dirname(setup), base = basename(setup);
      if (!Object.keys(readParams(readFileSync(join(setupDir(), folder, base), 'latin1'))).length) throw new Error('err_setup_empty');
      const old = store.projects.find((p) => p.folder === folder && p.base === base && p.purpose === purpose && p.weather === 'dry');
      const p = old ?? blank(folder, base, purpose, 'dry');
      if (!old) store.projects.push(p);
      store.active = p.id;
      writeOut(p); save();
    },
    remove(id: string) { store.projects = store.projects.filter((p) => p.id !== id); if (store.active === id) store.active = ''; save(); },
    action(id: string, what: 'loaded' | 'lock' | 'unlock' | 'use' | Feeling) {
      const p = get(id);
      if (!p) return;
      if (what === 'use') store.active = id;
      else if (what === 'loaded' && p.status === 'ready') { p.status = p.change ? 'testing' : 'measure'; p.testLaps = []; p.session = ''; }
      else if (what === 'lock') { p.status = 'locked'; p.change = null; writeOut(p); }
      else if (what === 'unlock' && (p.status === 'locked' || p.status === 'done')) { p.blocked = []; p.status = 'measure'; p.baseLaps = []; p.testLaps = []; p.change = null; writeOut(p); }
      else if (what === 'push' || what === 'loose' || what === 'ok') {
        p.feeling = what;
        // schon genug gefahren: den Vorschlag sofort anpassen
        if (p.status === 'ready' && p.baseLaps.length) { next(p, params(p)); writeOut(p); }
      }
      save();
    },
    /** nach jeder gefahrenen Runde */
    lap(track: string, className: string, stats: LapStats, session: string): LearnEvent {
      let p = get(store.active);
      if (!p || (p.track && (p.track !== track || p.className !== className))) return null;
      try {
        const weather = weatherOf(stats);
        if (weather !== p.weather) {
          // für Regen (oder wieder trocken) ein eigenes Setup, ausgehend vom Stand des bisherigen
          const from = p;
          let other = store.projects.find((x) => x.folder === from.folder && x.base === from.base && x.purpose === from.purpose && x.weather === weather);
          if (!other) { other = { ...blank(from.folder, from.base, from.purpose, weather), offsets: { ...from.offsets }, track, className }; store.projects.push(other); writeOut(other); }
          p = other; store.active = p.id;
          // im Auto ist noch das andere Setup: erst laden und bestätigen
          if (p.status === 'measure' || p.status === 'testing') { p.status = 'ready'; p.session = ''; save(); return 'ready'; }
          save(); return null;
        }
        // neue Session: das Spiel kann wieder ein anderes Setup geladen haben
        if ((p.status === 'measure' || p.status === 'testing') && p.session && p.session !== session) { p.status = 'ready'; p.session = ''; save(); return 'ready'; }
        p.session = session;
        p.track = track; p.className = className;
        const changed = learn(p, stats, params(p));
        if (changed) writeOut(p);
        save();
        return changed ? (p.status === 'done' ? 'done' : 'ready') : null;
      } catch (e) { log(e); return null; }
    },
  };
}
