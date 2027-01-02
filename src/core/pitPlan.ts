/** Boxenplan: vorab festlegen, was beim Stopp passieren soll, und das Boxenmenü von LMU danach einstellen.
 *  Rein rechnend. Die Zeilennamen kommen vom Spiel; was nicht erkannt wird, bleibt unverändert und wird gemeldet. */
export interface MenuRow { name: string; currentSetting: number; settings: { text: string }[]; [more: string]: unknown }
export interface PitPlanConfig {
  /** Telemu darf das Boxenmenü setzen */
  on: boolean;
  /** von selbst, sobald du die Box anforderst oder diese Runde stoppen musst */
  auto: boolean;
  energy: 'keep' | 'finish' | 'full' | 'fixed'; fixed: number;
  tyres: 'keep' | 'none' | 'all' | 'front' | 'rear';
  compound: 'keep' | 'soft' | 'medium' | 'hard' | 'wet';
  repair: 'keep' | 'all' | 'body' | 'none';
}
export const PIT_PLAN_DEFAULT: PitPlanConfig = { on: false, auto: false, energy: 'finish', fixed: 100, tyres: 'keep', compound: 'keep', repair: 'keep' };
export const PIT_CHOICES = {
  energy: ['keep', 'finish', 'full', 'fixed'], tyres: ['keep', 'none', 'all', 'front', 'rear'], compound: ['keep', 'soft', 'medium', 'hard', 'wet'], repair: ['keep', 'all', 'body', 'none'],
} as const;
export function fitPitPlan(v: unknown): PitPlanConfig {
  const x = (v ?? {}) as Partial<PitPlanConfig>, d = PIT_PLAN_DEFAULT;
  const one = <K extends keyof typeof PIT_CHOICES>(k: K) => ((PIT_CHOICES[k] as readonly string[]).includes(x[k] as string) ? x[k] : d[k]) as PitPlanConfig[K];
  return { on: x.on === true, auto: x.auto === true, energy: one('energy'), fixed: Math.min(100, Math.max(1, Math.round(Number(x.fixed) || d.fixed))), tyres: one('tyres'), compound: one('compound'), repair: one('repair') };
}
export function parseMenu(v: unknown): MenuRow[] | null {
  if (!Array.isArray(v) || !v.length) return null;
  const ok = v.every((r) => r && typeof r.name === 'string' && Number.isInteger(r.currentSetting) && Array.isArray(r.settings) && r.settings.every((s: { text?: unknown }) => typeof s?.text === 'string'));
  return ok ? (v as MenuRow[]) : null;
}

/** Bedarf bis ins Ziel: Energie in Prozent, Sprit in Litern; null = unbekannt (z. B. im Training) */
export interface PitNeed { vePct: number | null; fuelL: number | null }
export type PitItem = 'energy' | 'tyres' | 'repair';
export interface PitResult { rows: MenuRow[]; done: { name: string; text: string }[]; missed: PitItem[] }

const clean = (s: string) => s.replace(/[:\s]+$/, '').trim();
const NOCHANGE = /no\s*change|keep|^none$|^-+$|^n\/a$/i;
const amount = (text: string, unit: '%' | 'l') => {
  const m = (unit === '%' ? /(\d+(?:[.,]\d+)?)\s*%/ : /(\d+(?:[.,]\d+)?)\s*(?:l|lit)\b/i).exec(text);
  return m ? Number(m[1].replace(',', '.')) : null;
};
/** kleinste Stufe, die reicht; sonst die größte */
function reach(row: MenuRow, unit: '%' | 'l', need: number): number | null {
  const steps = row.settings.map((s, i) => ({ i, v: amount(s.text, unit) })).filter((s): s is { i: number; v: number } => s.v !== null).sort((a, b) => a.v - b.v);
  if (!steps.length) return null;
  return (steps.find((s) => s.v >= need - 0.01) ?? steps[steps.length - 1]).i;
}

export function applyPitPlan(menu: MenuRow[], plan: PitPlanConfig, need: PitNeed): PitResult {
  const rows = menu.map((r) => ({ ...r }));
  const done: PitResult['done'] = [], missed: PitItem[] = [];
  const put = (row: MenuRow, i: number) => { row.currentSetting = i; done.push({ name: clean(row.name), text: row.settings[i].text }); };

  if (plan.energy !== 'keep') {
    const ve = rows.find((r) => /virtual\s*energy/i.test(r.name));
    const row = ve ?? rows.find((r) => /^\s*fuel\s*:?\s*$/i.test(r.name));
    const unit = ve ? '%' : 'l';
    const want = plan.energy === 'full' ? Infinity : plan.energy === 'fixed' ? (ve ? plan.fixed : null) : ve ? need.vePct : need.fuelL;
    const i = row && want !== null ? reach(row, unit, want) : null;
    if (row && i !== null) put(row, i); else missed.push('energy');
  }

  if (plan.tyres !== 'keep') {
    const tyre = rows.filter((r) => /t[iy]res?\b|\bt[iy]res?/i.test(r.name) && !/press/i.test(r.name));
    let hit = 0;
    for (const row of tyre) {
      const front = /\b(fl|fr|front)\b|^\s*f\s*t/i.test(row.name), rear = /\b(rl|rr|rear)\b|^\s*r\s*t/i.test(row.name);
      // eine Zeile für alle Räder kann nicht nur vorne oder hinten
      if ((plan.tyres === 'front' || plan.tyres === 'rear') && !front && !rear) continue;
      const change = plan.tyres === 'all' || (plan.tyres === 'front' && front) || (plan.tyres === 'rear' && rear);
      let i: number;
      if (!change) i = row.settings.findIndex((s) => NOCHANGE.test(s.text));
      else if (plan.compound !== 'keep') i = row.settings.findIndex((s) => new RegExp(plan.compound === 'wet' ? 'wet|rain' : plan.compound, 'i').test(s.text));
      else {
        i = NOCHANGE.test(row.settings[row.currentSetting]?.text ?? '') ? row.settings.findIndex((s) => /medium/i.test(s.text)) : row.currentSetting;
        if (i < 0) i = row.settings.findIndex((s) => !NOCHANGE.test(s.text));
      }
      if (i >= 0) { put(row, i); hit++; }
    }
    if (!hit) missed.push('tyres');
  }

  if (plan.repair !== 'keep') {
    const row = rows.find((r) => /damage|repair/i.test(r.name));
    const want = plan.repair === 'all' ? /\ball\b/i : plan.repair === 'body' ? /body/i : /do not|don't|^none|no repair/i;
    const i = row ? row.settings.findIndex((s) => want.test(s.text)) : -1;
    // ohne Schaden bietet das Spiel nur „N/A“ an: dann ist nichts zu tun
    if (row && i >= 0) put(row, i); else if (!row || row.settings.length > 1) missed.push('repair');
  }
  return { rows, done, missed };
}
