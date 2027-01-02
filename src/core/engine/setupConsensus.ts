/** „Von anderen Setups lernen“: wo sind sich mehrere Setups desselben Autos einig und weichen von deinem ab?
 *  Verglichen werden nur die Stufen, die das Spiel selbst in die Datei schreibt; nichts davon wird mitgeliefert. */
import type { Param } from './setupCoach';

export interface Agreement { key: string; from: string; to: string; delta: number; count: number; of: number }

// Tankmenge, Energie und Reifenwahl sind Rennstrategie, kein Fahrverhalten
const SKIP = /Fuel|Energy|Compound|Pit/i;

export function consensus(mine: Record<string, Param>, others: Record<string, Param>[]): Agreement[] {
  const out: Agreement[] = [];
  if (others.length < 2) return out;
  for (const [key, own] of Object.entries(mine)) {
    if (SKIP.test(key)) continue;
    const have = others.map((o) => o[key]).filter(Boolean).sort((a, b) => a.index - b.index);
    if (have.length < 2) continue;
    const higher = have.filter((p) => p.index > own.index), lower = have.filter((p) => p.index < own.index);
    const side = higher.length >= lower.length ? higher : lower;
    // mindestens zwei und mindestens zwei Drittel müssen in dieselbe Richtung gehen
    if (side.length < 2 || side.length * 3 < have.length * 2) continue;
    // mittlerer Wert der Einigen, zur eigenen Seite hin gerundet (vorsichtig)
    const pick = side[side === higher ? Math.floor((side.length - 1) / 2) : Math.ceil((side.length - 1) / 2)];
    out.push({ key, from: own.note, to: pick.note, delta: pick.index - own.index, count: side.length, of: have.length });
  }
  return out;
}
