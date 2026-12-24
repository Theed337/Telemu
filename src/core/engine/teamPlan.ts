/** Stintplan für Teams. Reine Rechnung aus den eingegebenen Werten (Schätzung). */
export interface Driver { name: string; offset: number } // offset: Sekunden pro Runde langsamer als die Basiszeit
export interface TeamInput {
  raceMin: number; lapTime: number; lapsPerStint: number; pitSec: number;
  maxInRow: number; minDriveMin: number; maxDriveMin: number; drivers: Driver[];
}
export interface Stint { n: number; driver: number; startAt: number; laps: number; duration: number }
export interface TeamPlan {
  stints: Stint[]; totals: { name: string; driveSec: number; laps: number; stints: number }[];
  warnings: { id: 'tooShort' | 'overMax'; driver: string }[];
}

export function planTeam(i: TeamInput): TeamPlan | null {
  const race = i.raceMin * 60, perStint = Math.floor(i.lapsPerStint);
  if (!(race > 0 && i.lapTime > 0 && perStint >= 1 && i.drivers.length) || race / i.lapTime > 20000) return null;
  const totals = i.drivers.map((d) => ({ name: d.name, driveSec: 0, laps: 0, stints: 0 }));
  const stints: Stint[] = [];
  const max = i.maxDriveMin > 0 ? i.maxDriveMin * 60 : Infinity;
  let clock = 0, last = -1, inRow = 0;
  while (clock < race) {
    // Wenigste Fahrzeit zuerst; wer noch nicht am Limit für Stints in Folge ist, darf weitermachen
    const order = i.drivers.map((_, k) => k).sort((a, b) => totals[a].driveSec - totals[b].driveSec || a - b);
    const free = order.filter((k) => !(k === last && inRow >= Math.max(1, i.maxInRow)));
    const pool = free.length ? free : order;
    const need = (k: number) => Math.min(perStint, Math.ceil((race - clock) / (i.lapTime + i.drivers[k].offset))) * (i.lapTime + i.drivers[k].offset);
    const driver = pool.find((k) => totals[k].driveSec + need(k) <= max) ?? pool[0];
    const lap = i.lapTime + i.drivers[driver].offset;
    if (!(lap > 0)) return null;
    const laps = Math.min(perStint, Math.ceil((race - clock) / lap));
    const duration = laps * lap;
    stints.push({ n: stints.length + 1, driver, startAt: clock, laps, duration });
    totals[driver].driveSec += duration; totals[driver].laps += laps; totals[driver].stints++;
    inRow = driver === last ? inRow + 1 : 1;
    last = driver;
    clock += duration + (clock + duration < race ? i.pitSec : 0);
  }
  const warnings: TeamPlan['warnings'] = [];
  for (const t of totals) {
    if (i.minDriveMin > 0 && t.driveSec < i.minDriveMin * 60) warnings.push({ id: 'tooShort', driver: t.name });
    if (t.driveSec > max) warnings.push({ id: 'overMax', driver: t.name });
  }
  return { stints, totals, warnings };
}
