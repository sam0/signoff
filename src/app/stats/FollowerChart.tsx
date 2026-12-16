"use client";

import { useEffect, useRef, useState } from "react";

type Point = { t: number; v: number };

const PAD = { top: 12, right: 40, bottom: 22, left: 4 };

function niceStep(range: number): number {
  const raw = Math.max(range, 1) / 3;
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const s of [1, 2, 2.5, 5, 10]) if (s * p >= raw) return s * p;
  return 10 * p;
}

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function FollowerChart({ points }: { points: Point[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  // Draw in real pixels so text and lines keep their size on any screen.
  const [W, setW] = useState(360);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 600 ? 180 : 260;
  if (points.length === 0) return null;

  const t0 = points[0].t;
  const t1 = points.at(-1)!.t;
  const span = Math.max(t1 - t0, 1);
  const vMin = Math.min(...points.map((p) => p.v));
  const vMax = Math.max(...points.map((p) => p.v));
  const step = niceStep(vMax - vMin);
  const lo = Math.max(0, Math.floor(vMin / step) * step);
  const hi = Math.max(Math.ceil(vMax / step) * step, lo + step);
  const x = (t: number) => PAD.left + ((t - t0) / span) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD.top - PAD.bottom);

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const area = `${line}L${x(t1).toFixed(1)},${y(lo)}L${x(t0).toFixed(1)},${y(lo)}Z`;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const last = points.at(-1)!;

  const onMove = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i].t) - px) < Math.abs(x(points[best].t) - px)) best = i;
    setHover(best);
  };

  const h = hover !== null ? points[hover] : null;

  return (
    <div className="chart" ref={box}>
      {h && (
        <div className="chart-tip" style={{ left: `${(x(h.t) / W) * 100}%` }}>
          <b>{h.v.toLocaleString("en-US")}</b> followers · {day.format(new Date(h.t))}
        </div>
      )}
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Followers over time, now ${last.v}`}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="chart-axis" x={W - PAD.right + 6} y={y(t) + 4}>
              {Math.round(t).toLocaleString("en-US")}
            </text>
          </g>
        ))}
        <text className="chart-axis" x={PAD.left} y={H - 6}>
          {day.format(new Date(t0))}
        </text>
        <text className="chart-axis" x={W - PAD.right} y={H - 6} textAnchor="end">
          {day.format(new Date(t1))}
        </text>
        <path className="chart-area" d={area} />
        <path className="chart-line" d={line} />
        {h ? (
          <>
            <line className="chart-cross" x1={x(h.t)} x2={x(h.t)} y1={PAD.top} y2={H - PAD.bottom} />
            <circle className="chart-dot" cx={x(h.t)} cy={y(h.v)} r={5} />
          </>
        ) : (
          <circle className="chart-dot" cx={x(last.t)} cy={y(last.v)} r={5} />
        )}
        {/* Transparent hit area so the whole plot responds, not just the line */}
        <rect x={0} y={0} width={W} height={H} fill="transparent" />
      </svg>
      <details className="table-toggle">
        <summary>Show as table</summary>
        <table className="perf">
          <thead>
            <tr>
              <th>Date</th>
              <th className="r">Followers</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((p) => (
              <tr key={p.t}>
                <td>{day.format(new Date(p.t))}</td>
                <td className="r">{p.v.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
