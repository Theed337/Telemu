/** LMU-Setupdateien (.svm) lesen und vergleichen. Nur lesend. */
export interface SetupValue { key: string; value: string }
export interface SetupDiff { key: string; a: string; b: string }

/** Zeilen wie `PressureSetting=10//150 kPa`: der Text nach // ist der angezeigte Wert. */
export function parseSetup(text: string): SetupValue[] {
  const out: SetupValue[] = [];
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const head = line.match(/^\[(.+)\]$/);
    if (head) { section = head[1]; continue; }
    const m = line.match(/^([^/=][^=]*)=(.*)$/);
    if (!m) continue;
    const [index, ...shown] = m[2].split('//');
    out.push({ key: section ? `${section} · ${m[1]}` : m[1], value: shown.join('//').trim() || index.trim() });
  }
  return out;
}

export function diffSetups(a: SetupValue[], b: SetupValue[]): SetupDiff[] {
  const x = new Map(a.map((v) => [v.key, v.value])), y = new Map(b.map((v) => [v.key, v.value]));
  return [...new Set([...x.keys(), ...y.keys()])].map((key) => ({ key, a: x.get(key) ?? '–', b: y.get(key) ?? '–' })).filter((d) => d.a !== d.b);
}
