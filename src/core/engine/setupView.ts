/** Alle Werte eines Setups, dazu das, was Telemu daran verstellt hat. */
export interface ViewRow { section: string; key: string; base: string; now: string | null; steps: number }

const LINE = /^([A-Za-z0-9_]+)=(-?\d+)\/\/(.*)$/;
function parse(text: string) {
  const out: { section: string; key: string; index: number; note: string }[] = [];
  let section = '';
  for (const line of text.split(/\r?\n/)) {
    const head = line.match(/^\[(.+)\]\s*$/);
    if (head) { section = head[1]; continue; }
    const m = line.match(LINE);
    if (m) out.push({ section, key: m[1], index: Number(m[2]), note: m[3].trim() });
  }
  return out;
}
/** links und rechts haben dieselben Stufen */
const axle = (section: string) => section.replace(/LEFT|RIGHT/, '');

/**
 * `others`: weitere Setups desselben Autos. Aus ihnen stammt der Klartext zu einer neuen Stufe.
 * Kommt die Stufe nirgends vor, bleibt `now` leer und nur die Zahl der Stufen wird genannt – geraten wird nichts.
 */
export function setupView(base: string, offsets: Record<string, number>, others: string[] = []): ViewRow[] {
  const known = new Map<string, string>();
  for (const text of [base, ...others]) for (const v of parse(text)) if (v.note && v.note !== 'Telemu') known.set(`${axle(v.section)}.${v.key}.${v.index}`, v.note);
  return parse(base).filter((v) => v.note && !/^(N\/A|N\/D|Non-adjustable|Fixed)$/i.test(v.note)).map((v) => {
    const by = offsets[`${v.section}.${v.key}`] ?? 0;
    const steps = by ? Math.max(0, v.index + by) - v.index : 0;
    return { section: v.section, key: v.key, base: v.note, steps, now: steps ? known.get(`${axle(v.section)}.${v.key}.${v.index + steps}`) ?? null : null };
  });
}
