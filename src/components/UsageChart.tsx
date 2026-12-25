import type { Cycle, Forecast } from "@/lib/forecast";
import { daysBetween } from "@/lib/forecast";

// Cumulative units across the 60-day cycle against the 500 line (labelled
// tag on the threshold, as budget charts do), with the projection dashed.
export function UsageChart({ cycle, f, cliff, tag }: { cycle: Cycle; f: Forecast; cliff: number; tag: string }) {
  const W = 340;
  const H = 170;
  const padL = 8;
  const padR = 8;
  const padT = 16;
  const padB = 22;
  const maxY = Math.max(cliff * 1.15, f.projected * 1.05);
  const x = (d: number) => padL + (d / 60) * (W - padL - padR);
  const y = (u: number) => padT + (1 - u / maxY) * (H - padT - padB);

  const pts = [
    { d: 0, u: 0 },
    ...[...cycle.readings]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({ d: daysBetween(cycle.startDate, r.date), u: Math.max(0, r.value - cycle.startReading) })),
  ];
  const last = pts.at(-1)!;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.d).toFixed(1)},${y(p.u).toFixed(1)}`).join(" ");
  const over = f.projected > cliff;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Usage so far ${f.used} units, projected ${f.projected}`}>
      {[0, 15, 30, 45, 60].map((d) => (
        <g key={d}>
          <line x1={x(d)} x2={x(d)} y1={padT} y2={H - padB} className="chart-grid" />
          <text x={x(d)} y={H - 6} className="chart-axis" textAnchor={d === 0 ? "start" : d === 60 ? "end" : "middle"}>
            {d === 0 ? "DAY 0" : d}
          </text>
        </g>
      ))}
      <line x1={padL} x2={W - padR} y1={y(cliff)} y2={y(cliff)} className="chart-cliff" />
      {/* Tag sits at the left end of the line, away from the projected end-point. */}
      <g transform={`translate(${padL + 4},${y(cliff) - 13})`}>
        <rect x={0} y={-9} width={96} height={18} rx={3} className="chart-tag" />
        <text x={48} y={4} textAnchor="middle" className="chart-tag-text">
          {tag}
        </text>
      </g>
      <path d={path} className="chart-line" />
      <line x1={x(last.d)} y1={y(last.u)} x2={x(60)} y2={y(f.projected)} className={over ? "chart-proj chart-proj-over" : "chart-proj"} />
      {pts.slice(1).map((p, i) => (
        <circle key={i} cx={x(p.d)} cy={y(p.u)} r={3.5} className="chart-pt" />
      ))}
      <circle cx={x(60)} cy={y(f.projected)} r={5} className={over ? "chart-end chart-end-over" : "chart-end"} />
    </svg>
  );
}
