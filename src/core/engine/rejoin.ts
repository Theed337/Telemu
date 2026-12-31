/** „Wo komme ich raus?“: Klassenplatz nach einem Stopp, geschätzt aus den Abständen im Feld. */
import type { Frame } from '../types';

export interface Rejoin { place: number; passed: number; lossSec: number; stopKnown: boolean }

/** laneSec: Zeitverlust durch die Boxengasse (Einstellung); stopSec: Standzeit laut Spiel, falls bekannt. */
export function rejoin(f: Frame, laneSec: number, stopSec: number | null): Rejoin | null {
  const p = f.player, s = f.session;
  const me = f.cars.find((c) => c.isPlayer);
  if (!p || !s || !me || s.type !== 'race' || !s.trackLength || p.classPlace < 1 || p.inPits) return null;
  const lapSec = me.bestLap || me.estLap;
  if (!(lapSec > 0)) return null;
  const done = (c: { laps: number; lapDist: number }) => c.laps + c.lapDist / s.trackLength;
  const lossSec = laneSec + (stopSec ?? 0);
  const passed = f.cars.filter((c) => {
    if (c.isPlayer || c.inGarage || c.className !== me.className) return false;
    const behind = (done(me) - done(c)) * lapSec;
    return behind > 0 && behind < lossSec;
  }).length;
  return { place: p.classPlace + passed, passed, lossSec: Math.round(lossSec), stopKnown: stopSec !== null };
}
