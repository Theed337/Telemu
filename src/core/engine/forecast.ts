/** Wettervorhersage in „in wie vielen Minuten“ und Sprit bis dahin. */
export interface ForecastStep { inSec: number; tempC: number; rain: number; litres: number | null }

export function forecastSteps(nodes: { at: number; tempC: number; rain: number }[], currentET: number, remaining: number | null, avgLap: number | null, perLap: number | null): ForecastStep[] {
  if (remaining === null || !(remaining > 0)) return [];
  const length = currentET + remaining;
  return nodes.map((n) => ({ inSec: Math.round(n.at * length - currentET), tempC: n.tempC, rain: n.rain, litres: null as number | null }))
    .filter((n) => n.inSec > 0)
    .map((n) => ({ ...n, litres: avgLap && perLap ? (n.inSec / avgLap) * perLap : null }));
}
