/** Was die Online-KI über die Fahrt erfährt: nur eigene Werte, keine Namen anderer Fahrer. */
import type { Snapshot } from '../core';

const r = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

export function aiContext(s: Snapshot): string {
  const p = s.frame.player, x = s.frame.session, f = s.plan;
  if (!p || !x) return 'Keine Daten vom Spiel.';
  return JSON.stringify({
    strecke: x.track, session: x.type, auto: p.vehicle, klasse: p.className,
    runde: p.lap, restMinuten: r(x.remaining === null ? null : x.remaining / 60, 0), maxRunden: x.maxLaps,
    platz: p.place, klassenplatz: p.classPlace, letzteRundeSek: r(p.lastLap, 3), besteRundeSek: r(p.bestLap, 3),
    abstandVorneSek: r(p.extra?.gapAhead), abstandHintenSek: r(p.extra?.gapBehind),
    spritLiter: r(p.fuel), virtuelleEnergieProzent: r(p.virtualEnergy === null ? null : p.virtualEnergy * 100),
    verbrauchLiterJeRunde: r(f?.fuel.avg5, 2), rundenMitSprit: r(f?.lapsOnFuel), rundenMitEnergie: r(f?.lapsOnVe), boxSpaetestensRunde: f?.pitByLap, noetigeStopps: f?.stopsNeeded,
    reifenVLVRHLHR: p.wheels.map((w) => ({ gradC: r(w.coreC ?? w.tempC, 0), druckKPa: r(w.pressureKPa, 0), profilProzent: r(w.treadLeft * 100, 0), platt: w.flat || undefined })),
    abriebJeRundeProzent: s.wearPerLap?.map((v) => r(v * 100, 2)),
    regenJetztProzent: r(x.rain * 100, 0), naesseProzent: r(x.wetness * 100, 0), luftC: r(x.ambientC, 0), streckeC: r(x.trackC, 0),
    regenVorhersageProzent: s.lmu?.weather.map((w) => Math.round(w.rain * 100)),
    standzeitBoxSek: r(s.lmu?.pitSeconds), flagge: p.flag ?? null, strafen: p.penalties,
    schaden: p.extra ? p.extra.dents.some((v) => v > 0) || p.extra.partsLost : p.damage > 0,
    coachHinweise: s.coach?.tips.slice(0, 4),
  });
}
