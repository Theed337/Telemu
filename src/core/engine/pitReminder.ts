/** Erinnerung an die Box kurz vor der Einfahrt. */

/** Merkt sich, wo auf der Runde die Boxeneinfahrt liegt: der Wechsel „Strecke → Boxengasse“ bei normaler Fahrt. */
export class PitEntryFinder {
  private last: { d: number; pits: boolean; at: number } | null = null;
  update(lapDist: number, inPits: boolean, speedKmh: number, now: number): number | null {
    const was = this.last;
    this.last = { d: lapDist, pits: inPits, at: now };
    // Sprünge (Garage, zurück an die Box) zählen nicht: kurz vorher noch auf der Strecke, kaum bewegt, in Fahrt
    return was && !was.pits && inPits && speedKmh > 40 && now - was.at < 1000 && Math.abs(lapDist - was.d) < 100 ? Math.round(lapDist) : null;
  }
}

/** Ebenso die Stelle, an der die Boxengasse endet. */
export class PitExitFinder {
  private last: { d: number; pits: boolean; at: number } | null = null;
  update(lapDist: number, inPits: boolean, speedKmh: number, now: number): number | null {
    const was = this.last;
    this.last = { d: lapDist, pits: inPits, at: now };
    return was && was.pits && !inPits && speedKmh > 40 && now - was.at < 1000 && Math.abs(lapDist - was.d) < 100 ? Math.round(lapDist) : null;
  }
}

/** 0 = noch nichts, 1 = etwa zwei Kurven vor der Einfahrt, 2 = letzte Kurve davor.
 *  braking = Bremspunkte der Vergleichsrunde; entry unbekannt = kurz vor Start/Ziel angenommen. */
export function pitStage(lapDist: number, trackLength: number, entry: number | undefined, braking: number[]): 0 | 1 | 2 {
  if (!(trackLength > 500)) return 0;
  const at = entry ?? trackLength - 150;
  const ahead = (((at - lapDist) % trackLength) + trackLength) % trackLength;
  // Abstände der Bremszonen vor der Einfahrt, die nächste zuerst
  const before = braking.map((d) => (((at - d) % trackLength) + trackLength) % trackLength).filter((d) => d > 100).sort((a, b) => a - b);
  const near = Math.min(700, Math.max(250, before[0] ?? 350));
  const far = Math.min(1800, Math.max(near + 250, before[1] ?? 900));
  return ahead < 30 || ahead > far ? 0 : ahead <= near ? 2 : 1;
}
