// A tiny, non-interactive trend line for summary cards.
export function Sparkline({ values, label, dot = true }: { values: number[]; label: string; dot?: boolean }) {
  if (values.length < 2) return null;
  const W = 240;
  const H = 56;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - ((v - lo) / span) * (H - 8)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={`${line}L${W},${H}L0,${H}Z`} className="spark-area" />
      <path d={line} className="spark-line" />
      {dot && <circle cx={lx} cy={ly} r="4" className="spark-dot" />}
    </svg>
  );
}
