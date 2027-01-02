/** Telemu-Setup: speichert die Lernstände und schreibt die neuen Setup-Dateien. Eigene Setups bleiben unberührt. */
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { setupView, type ViewRow } from '../core/engine/setupView';
import { carMatches, carOfSetup, fileName, folderMatches, stamped } from '../core/engine/setupNames';
import { consensus, type Agreement } from '../core/engine/setupConsensus';
import { biasDirection, wishKeys, type WishId } from '../core/engine/setupWishes';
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
type Purpose = 'race' | 'quali';
type Style = 'safe' | 'normal' | 'fast';

export function createSetupLearn(file: string, setupDir: () => string, log: (e: unknown) => void) {
  let store: Store = { active: '', projects: [] };
  try { store = { ...store, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* noch nichts gelernt */ }
  store.waiting = 0; store.missing = null;
  // Ältere Versionen legten neue Kopien als „neue Werte“ an, obwohl nichts geändert war
  for (const p of store.projects) if (p.status === 'ready' && !p.change && !Object.keys(p.offsets ?? {}).length && !p.history?.length) p.status = 'measure';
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

  /** Nur Telemu-Dateien anlegen oder ersetzen. Jede Änderung bekommt Datum und Uhrzeit in den Namen, die vorige Datei wird entfernt. */
  function writeOut(p: Project, wished = false) {
    const path = (name: string) => join(setupDir(), p.folder, name);
    const before = existsSync(path(p.out)) ? readFileSync(path(p.out), 'latin1') : null;
    if (before !== null && !isTelemu(before)) throw new Error('err_setup_foreign');
    const text = writeSetup(baseText(p), offsetsFor(p));
    if (text === before) return;
    const at = new Date(), name = stamped(p.out, at), target = path(name);
    if (name !== p.out && existsSync(target) && !isTelemu(readFileSync(target, 'latin1'))) throw new Error('err_setup_foreign');
    writeFileSync(target, text, 'latin1');
    if (name !== p.out && before !== null) unlinkSync(path(p.out));
    p.out = name;
    const values = (t: string) => new Map([...t.matchAll(/^\[(.+)\]\s*$|^([A-Za-z0-9_]+)=(-?\d+)\/\//gm)].reduce<{ section: string; list: [string, string][] }>(
      (o, m) => { if (m[1]) o.section = m[1]; else o.list.push([`${o.section} · ${m[2].replace('Setting', '')}`, m[3]]); return o; }, { section: '', list: [] }).list);
    const old = before === null ? null : values(before);
    const changes = old ? [...values(text)].filter(([k, v]) => old.get(k) !== v).map(([k, v]) => `${k}: ${old.get(k) ?? '–'} → ${v}`) : [];
    const why = before === null ? 'created' : wished ? 'wish' : p.status === 'locked' ? 'locked' : p.change?.why ?? 'back';
    p.log = [...(p.log ?? []), { at: at.toISOString(), why, value: wished ? 0 : p.change?.value ?? 0, changes }].slice(-30);
  }

  /** was aus einem vorhandenen Setup entstehen würde */
  function preview(setup: string, purpose: Purpose = 'race'): Preview {
    const folder = dirname(setup), text = read(folder, basename(setup)), car = carOfSetup(text);
    if (folder === '.' || isTelemu(text) || !car || !Object.keys(readParams(text)).length) throw new Error('err_setup_empty');
    const maker = car.split('_')[0];
    // nur wenn der kurze Herstellername doppelt wäre, das volle Automodell
    const taken = store.projects.some((p) => p.folder === folder && carOf(p) !== car && carOf(p).split('_')[0] === maker);
    const have = store.projects.filter((p) => p.out.startsWith('Telemu_') && p.folder === folder && p.purpose === purpose && carOf(p) === car);
    const names = (['dry', 'wet'] as const).filter((w) => !have.some((p) => p.weather === w)).map((w) => fileName(folder, taken ? car : maker, purpose, w));
    return { folder, car, names };
  }

  /** zwei Kopien des Setups anlegen: Sonnig und Regen */
  function create(setup: string, purpose: Purpose = 'race', style: Style = 'normal', extra: { rain?: boolean; carry?: boolean } = {}) {
    const { folder, car, names } = preview(setup, purpose);
    if (!names.length) throw new Error('err_setup_exists');
    const base = basename(setup);
    for (const out of names) {
      const weather: Weather = out.endsWith('_Regen.svm') ? 'wet' : 'dry';
      // Lernstand aus Version 0.43 (alter Dateiname) mitnehmen
      const old = store.projects.find((p) => p.folder === folder && p.purpose === purpose && p.weather === weather && carOf(p) === car && !p.out.startsWith('Telemu_'));
      const p: Project = {
        id: `${Date.now().toString(36)}-${store.projects.length}`, name: car, base, folder, car, out, purpose, weather,
        track: '', className: '', status: 'measure', offsets: { ...old?.offsets }, change: null, baseLaps: [], testLaps: [], blocked: old?.blocked ?? [], history: old?.history ?? [], note: '',
      };
      const wishes: WishId[] = style === 'normal' ? [] : [style === 'safe' ? 'styleSafe' : 'styleFast'];
      // was du bei diesem Auto auf anderen Strecken gewählt hast (gleiches Wetter, zuletzt angelegte zuerst)
      if (extra.carry) {
        const from = [...store.projects].reverse().find((x) => x.wishes?.length && x.weather === weather && carOf(x) === car);
        for (const w of from?.wishes ?? []) if (!w.id.startsWith('style')) wishes.push(w.id);
      }
      if (extra.rain && weather === 'wet' && !wishes.includes('rain')) wishes.push('rain');
      for (const id of wishes) applyWish(p, id);
      writeOut(p);
      store.projects = [...store.projects.filter((x) => x !== old), p];
    }
    store.missing = null; save();
  }

  /** alle Dateien desselben Autos (für Klartexte und die Richtung der Bremsbalance) */
  function sameCar(car: string): string[] {
    const out: string[] = [];
    for (const name of stamps().keys()) { const text = readFileSync(join(setupDir(), name), 'latin1'); if (carOfSetup(text) === car) out.push(text); }
    return out;
  }

  /** Wunsch eintragen, ohne zu schreiben; false = dieses Auto gibt dafür nichts (mehr) her */
  function applyWish(p: Project, id: WishId): boolean {
    const base = baseText(p);
    const keys = wishKeys(id, {
      params: readParams(base), offsets: offsetsFor({ ...p, change: null }), gt3: /^VehicleClassSetting="[^"]*GT3/m.test(base),
      biasDir: biasDirection([base, ...sameCar(carOfSetup(base))].filter((t) => !isTelemu(t)).map(readParams)),
    });
    if (!Object.keys(keys).length) return false;
    p.wishes = [...(p.wishes ?? []), { id, keys }];
    return true;
  }

  /** nach einem Wunsch zählt neu: sonst würden Runden mit altem und neuem Setup verglichen */
  function restart(p: Project) {
    p.change = null; p.baseLaps = []; p.testLaps = []; p.blocked = [];
    ready(p); writeOut(p, true); save();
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

  /** Werte einer Setup-Datei; bei Telemu-Dateien gegen die Vorlage, aus der sie entstanden sind. */
  function view(setup: string): ViewRow[] {
    const p = store.projects.find((x) => join(x.folder, x.out) === join(setup));
    const folder = p?.folder ?? dirname(setup), base = p ? baseText(p) : read(folder, basename(setup)), car = carOfSetup(base);
    const others = sameCar(car);
    // die Dateien sind UTF-8, gelesen werden sie byteweise (damit das Schreiben nichts verändert)
    const utf8 = (t: string) => Buffer.from(t, 'latin1').toString('utf8');
    return setupView(utf8(base), p ? offsetsFor(p) : {}, others.map(utf8));
  }

  /** Werkstatt: nur bekannte, verstellbare Werte, wenige Stufen weit und nie unter null */
  function cleanOffsets(text: string, offsets: Record<string, number>) {
    const known = readParams(text), out: Record<string, number> = {};
    for (const [key, by] of Object.entries(offsets ?? {})) {
      if (!known[key] || !Number.isInteger(by)) continue;
      const fit = Math.max(-known[key].index, Math.max(-10, Math.min(10, by)));
      if (fit) out[key] = fit;
    }
    return out;
  }

  function edit(setup: string, offsets: Record<string, number>): ViewRow[] {
    const text = readFileSync(join(setupDir(), setup), 'latin1'), utf8 = (t: string) => Buffer.from(t, 'latin1').toString('utf8');
    return setupView(utf8(text), cleanOffsets(text, offsets), sameCar(carOfSetup(text)).map(utf8));
  }

  function editSave(setup: string, offsets: Record<string, number>): string {
    const folder = dirname(setup), base = read(folder, basename(setup)), by = cleanOffsets(base, offsets);
    if (!Object.keys(by).length) throw new Error('err_ws_none');
    const maker = carOfSetup(base).split('_')[0] || 'Auto';
    const name = stamped(`Telemu_${folder === '.' ? 'Alle' : basename(folder)}_${maker}_Eigen.svm`, new Date());
    // nie überschreiben
    let file = name, n = 2;
    while (existsSync(join(setupDir(), folder, file))) file = name.replace(/\.svm$/, `_${n++}.svm`);
    writeFileSync(join(setupDir(), folder, file), writeSetup(base, by), 'latin1');
    return file;
  }

  /** dein Setup gegen mehrere andere desselben Autos */
  function agree(mine: string, others: string[]): Agreement[] {
    const text = (n: string) => readFileSync(join(setupDir(), n), 'latin1');
    const own = text(mine), car = carOfSetup(own), rest = [...new Set(others)].filter((n) => n !== mine).map(text).filter((t) => !isTelemu(t));
    if (rest.some((t) => carOfSetup(t) !== car)) throw new Error('err_cmp_car');
    const utf8 = (t: string) => Buffer.from(t, 'latin1').toString('utf8');
    return consensus(readParams(utf8(own)), rest.map((t) => readParams(utf8(t))));
  }

  /** die gemeinsame Richtung als neue Telemu-Datei neben deinem Setup speichern */
  function agreeSave(mine: string, others: string[]): string {
    const list = agree(mine, others);
    if (!list.length) throw new Error('err_cmp_none');
    const folder = dirname(mine), base = read(folder, basename(mine));
    const maker = carOfSetup(base).split('_')[0];
    const name = stamped(`Telemu_${folder === '.' ? 'Alle' : basename(folder)}_${maker}_Vergleich.svm`, new Date());
    writeFileSync(join(setupDir(), folder, name), writeSetup(base, Object.fromEntries(list.map((a) => [a.key, a.delta]))), 'latin1');
    return name;
  }

  return {
    agree, agreeSave, edit, editSave,
    view,
    list: () => store,
    preview, create, poll,
    wish(id: string, wishId: WishId) {
      const p = get(id);
      if (!p || p.status === 'locked') return;
      if (!applyWish(p, wishId)) throw new Error(wishId === 'looseBrake' || wishId === 'lockFront' ? 'err_wish_bias' : 'err_wish_none');
      restart(p);
    },
    unwish(id: string, index: number) {
      const p = get(id);
      if (!p || p.status === 'locked' || !p.wishes?.[index]) return;
      p.wishes.splice(index, 1);
      restart(p);
    },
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
