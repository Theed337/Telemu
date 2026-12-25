/** Kleines Liniendiagramm als HTML, für Kacheln und Fenster über dem Spiel. */
import { fmt } from './i18n';

export const WHEEL_COLORS = ['#a78bfa', '#f472b6', '#4ade80', '#fbbf24'];
export interface Series { name: string; color: string; values: number[] }

export function lineChart(series: Series[], unit: string, digits = 0): string {
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  if (all.length < 2 * series.length) return '';
  let min = Math.min(...all), max = Math.max(...all);
  if (max - min < 4) { const mid = (max + min) / 2; min = mid - 2; max = mid + 2; }
  const n = Math.max(...series.map((s) => s.values.length));
  const line = (v: number[]) => v.map((y, i) => `${((i / (n - 1)) * 300).toFixed(1)},${(100 - ((y - min) / (max - min)) * 100).toFixed(1)}`).join(' ');
  return `<div class="chartbox"><span class="max">${fmt(max, digits)} ${unit}</span><svg class="chart" viewBox="0 -3 300 106" preserveAspectRatio="none">${series.map((s) => `<polyline points="${line(s.values)}" fill="none" stroke="${s.color}" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}</svg><span class="min">${fmt(min, digits)} ${unit}</span></div>`
    + `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${s.name} <b>${fmt(s.values[s.values.length - 1], digits)}</b></span>`).join('')}</div>`;
}
