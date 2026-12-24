export interface Series { color: string; points: [number, number][] }
/** Schlankes Liniendiagramm über der Streckenposition. */
export function Chart({ title, series, cursor, onCursor, maxD }: { title: string; series: Series[]; cursor: number | null; onCursor: (d: number | null) => void; maxD: number }) {
  const ys = series.flatMap((s) => s.points.map((p) => p[1]));
  if (!ys.length) return null;
  const min = ys.reduce((a, b) => Math.min(a, b), 0), max = ys.reduce((a, b) => Math.max(a, b), 0.001);
  const y = (v: number) => 100 - ((v - min) / (max - min || 1)) * 96 - 2;
  return (
    <div className="chart">
      <small>{title} ({min.toFixed(1)} … {max.toFixed(1)})</small>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" onMouseLeave={() => onCursor(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); onCursor(((e.clientX - r.left) / r.width) * maxD); }}>
        {series.map((s, i) => <polyline key={i} fill="none" stroke={s.color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={s.points.map(([d, v]) => `${(d / maxD) * 1000},${y(v)}`).join(' ')} />)}
        {cursor !== null && <line x1={(cursor / maxD) * 1000} x2={(cursor / maxD) * 1000} y1="0" y2="100" stroke="#fff" vectorEffect="non-scaling-stroke" opacity=".5" />}
      </svg>
    </div>
  );
}
