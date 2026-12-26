/** OpenTrack so einstellen, dass es Telemus Kopfdaten annimmt. Nur die nötigen Zeilen werden geändert. */
export function setIni(text: string, section: string, key: string, value: string): string {
  const lines = text.split(/\r?\n/);
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  const start = lines.indexOf(`[${section}]`);
  if (start < 0) return [...lines, ...(lines.length ? [''] : []), `[${section}]`, `${key}=${value}`, ''].join('\r\n');
  let end = lines.findIndex((l, i) => i > start && l.startsWith('['));
  if (end < 0) end = lines.length;
  const at = lines.findIndex((l, i) => i > start && i < end && l.startsWith(key + '='));
  if (at >= 0) lines[at] = `${key}=${value}`;
  else { let i = end; while (!lines[i - 1]) i--; lines.splice(i, 0, `${key}=${value}`); }
  return [...lines, ''].join('\r\n');
}

/** Eingabe „UDP über Netzwerk“ mit Telemus Port, Ausgabe „freetrack 2.0 Enhanced“,
 *  kein zusätzlicher Filter: Telemu glättet schon selbst, zweimal Glätten macht träge. */
export const openTrackProfile = (text: string, port: number) =>
  setIni(setIni(setIni(setIni(text, 'modules', 'tracker-dll', 'udp'), 'modules', 'protocol-dll', 'freetrack'), 'modules', 'filter-dll', ''), 'udp-tracker', 'port', String(port));
