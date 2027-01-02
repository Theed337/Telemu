/** Liest docs/AENDERUNGEN.md in Versionsblöcke für den Tab „Neuigkeiten“. */
export interface Release { version: string; title: string; text: string[]; points: string[] }

export function parseChangelog(md: string): Release[] {
  const out: Release[] = [];
  for (const line of md.split(/\r?\n/)) {
    const head = /^\*\*Neu in (\d+\.\d+(?:\.\d+)?)(?:\s*[–-]\s*([^*]*?))?:?\*\*:?\s*(.*)$/.exec(line);
    if (head) out.push({ version: head[1], title: (head[2] ?? '').replace(/:$/, '').trim(), text: head[3] ? [head[3]] : [], points: [] });
    else if (!out.length || !line.trim() || line.startsWith('#')) continue;
    else if (line.startsWith('- ')) out[out.length - 1].points.push(line.slice(2));
    else out[out.length - 1].text.push(line);
  }
  return out;
}
