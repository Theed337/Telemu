/** Ordnet Setup-Ordner, Autos und Dateinamen zu. */

// Ordner in LMU → Kürzel für den Dateinamen und Wörter, die im Streckennamen der Telemetrie vorkommen
const TRACKS: [folder: string, code: string, words: string[]][] = [
  ['spa', 'SPA', ['spa', 'francorchamps']], ['lemans', 'LEMANS', ['sarthe', 'lemans', 'le mans']], ['monza', 'MONZA', ['monza']],
  ['sebring', 'SEBRING', ['sebring']], ['bahrain', 'BAHRAIN', ['bahrain']], ['fuji', 'FUJI', ['fuji']],
  ['portimao', 'PORTIMAO', ['portimao', 'algarve']], ['qatar', 'QATAR', ['qatar', 'lusail']], ['imola', 'IMOLA', ['imola', 'dino ferrari']],
  ['interlagos', 'INTERLAGOS', ['interlagos', 'carlos pace']], ['circuit of the americas', 'COTA', ['americas', 'cota']],
  ['circuit de barcelona', 'BARCELONA', ['barcelona', 'catalunya']], ['paulricard', 'PAULRICARD', ['paul ricard', 'paulricard', 'castellet']],
  ['lagunaseca', 'LAGUNASECA', ['laguna seca', 'lagunaseca']], ['indianapolis road course', 'INDIANAPOLIS', ['indianapolis']],
  ['daytonarc', 'DAYTONA', ['daytona']], ['longbeach', 'LONGBEACH', ['long beach', 'longbeach']], ['road atlanta', 'ROADATLANTA', ['road atlanta']],
  ['silverstone', 'SILVERSTONE', ['silverstone']], ['watkins glen international', 'WATKINSGLEN', ['watkins']], ['watkinsglen short', 'WATKINSGLENSHORT', ['watkins']],
];
const plain = (s: string) => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

export function trackCode(folder: string): string {
  return TRACKS.find((t) => t[0] === folder.toLowerCase())?.[1] ?? folder.toUpperCase().replace(/[^A-Z0-9]+/g, '');
}

export function folderMatches(folder: string, track: string): boolean {
  const name = plain(track), f = folder.toLowerCase();
  if (f.startsWith('watkins') && f.includes('short') !== name.includes(' short ')) return false;
  const words = TRACKS.find((t) => t[0] === f)?.[2] ?? [folder];
  return words.some((w) => name.includes(plain(w)));
}

/** Autoname aus der Setup-Datei, z. B. „BMW_M4_LMGT3“. */
export function carOfSetup(text: string): string {
  const value = /^VehicleClassSetting="([^"]*)"/m.exec(text)?.[1] ?? '';
  const parts = value.split(/\s+/).filter((p) => p && !/^(WEC|ELMS)\d*$/i.test(p));
  return parts.find((p) => p.includes('_')) ?? parts[parts.length - 1] ?? '';
}

/** Passt der Fahrzeugname aus dem Spiel zum Auto der Setup-Datei? Hersteller und Modellnummer müssen vorkommen. */
export function carMatches(car: string, gameCar: string): boolean {
  const name = plain(gameCar), [maker, ...rest] = plain(car).trim().split(' ');
  if (!maker || !name.includes(maker)) return false;
  const model = rest.find((w) => /\d/.test(w) && !/^(lmgt3|gt3|lmp\d|gte)$/.test(w));
  return !model || name.replace(/ /g, '').includes(model);
}

export const fileName = (folder: string, car: string, purpose: 'race' | 'quali', weather: 'dry' | 'wet') =>
  `Telemu_${trackCode(folder)}_${car}${purpose === 'quali' ? '_Quali' : ''}_${weather === 'wet' ? 'Regen' : 'Sonnig'}.svm`;

const two = (n: number) => String(n).padStart(2, '0');
/** Dateiname mit Datum und Uhrzeit der letzten Änderung; ein früherer Zeitstempel wird ersetzt. */
export const stamped = (name: string, at: Date) => `${name.replace(/(_\d{4}-\d{2}-\d{2}_\d{2}-\d{2})?\.svm$/i, '')}_${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}_${two(at.getHours())}-${two(at.getMinutes())}.svm`;
