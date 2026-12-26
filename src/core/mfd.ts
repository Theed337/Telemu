/** MFD: ein Fenster, mehrere Seiten, die man beim Fahren durchschaltet. Jede Seite ist ein vorhandenes Widget. */
export const MFD_PAGES = ['standings', 'relative', 'car', 'controls', 'fuel', 'energy', 'engine', 'live', 'chassis', 'pressure', 'wear', 'recommend', 'laps', 'sectors', 'timing', 'classbest', 'coast', 'weather', 'map', 'status'];
export const MFD_DEFAULT = ['standings', 'relative', 'car', 'controls', 'fuel', 'live'];
/** Gespeicherte Auswahl bereinigen: nur bekannte Seiten, keine doppelt, nie leer. */
export function fitPages(v: unknown): string[] {
  const own = Array.isArray(v) ? [...new Set(v.filter((x): x is string => MFD_PAGES.includes(x as string)))] : [];
  return own.length ? own : [...MFD_DEFAULT];
}
export const pageAt = (index: number, length: number) => ((index % length) + length) % length;
