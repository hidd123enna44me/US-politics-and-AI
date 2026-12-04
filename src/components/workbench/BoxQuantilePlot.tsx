import React, { useMemo } from 'react';
import { scaleLinear } from 'd3-scale';
import { computeBinnedQuantiles, type ObservationPoint } from '../../utils/statistics';

interface BoxQuantilePlotProps {
  points: ObservationPoint[];
  xLabel: string;
  yLabel: string;
}

const W = 540;
const H = 260;
const PAD = { top: 18, right: 18, bottom: 44, left: 52 };

function fmtTick(v: number): string {
  if (!Number.isFinite(v)) return '';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(v / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  if (abs >= 10) return v.toFixed(0);
  if (abs >= 1) return v.toFixed(1);
  return v.toFixed(2);
}

export const BoxQuantilePlot: React.FC<BoxQuantilePlotProps> = ({
  points,
  xLabel,
  yLabel,
}) => {
  const { bins, yScale, yTicks } = useMemo(() => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const ids = points.map((p) => p.id);
    const qBins = computeBinnedQuantiles(xs, ys, ids, 5);

    if (qBins.length === 0) {
      const ySc = scaleLinear().domain([0, 1]).range([H - PAD.bottom, PAD.top]);
      return { bins: qBins, yScale: ySc, yTicks: ySc.ticks(5) };
    }

    let yMin = Infinity;
    let yMax = -Infinity;
    for (const b of qBins) {
      if (b.min < yMin) yMin = b.min;
      if (b.max > yMax) yMax = b.max;
    }
    if (!Number.isFinite(yMin) || yMin === yMax) {
      yMin = 0;
      yMax = 1;
    }
    const pad = (yMax - yMin) * 0.08;
    const ySc = scaleLinear()
      .domain([yMin - pad, yMax + pad])
      .range([H - PAD.bottom, PAD.top]);

    return { bins: qBins, yScale: ySc, yTicks: ySc.ticks(5) };
  }, [points]);

  const innerW = W - PAD.left - PAD.right;
  const step = bins.length > 0 ? innerW / bins.length : innerW;
  const boxW = Math.min(46, Math.max(16, step * 0.48));

  return (
    <div data-testid="wb-plot-boxplot" className="w-full space-y-1">
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
        <span>Binned Quantile Plot (Box = Q1–Q3, Line = Median, Whiskers = P10–P90)</span>
        <span>{bins.length} X bins</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[240px] bg-slate-50/90 rounded-xl border border-slate-200 select-none"
      >
        {yTicks.map((t) => {
          const y = yScale(t);
          return (
            <g key={`by_${t}`}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#e2e8f0" strokeWidth={0.8} />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#64748b">
                {fmtTick(t)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />

        {/* Box bins */}
        {bins.map((b, i) => {
          const cx = PAD.left + step * (i + 0.5);
          const yP90 = yScale(b.p90);
          const yP10 = yScale(b.p10);
          const yQ3 = yScale(b.q3);
          const yQ1 = yScale(b.q1);
          const yMed = yScale(b.median);

          return (
            <g key={`box_${b.binIndex}`} data-testid="wb-box-bin">
              <title>
                {b.label} (n={b.count}) · Median: {fmtTick(b.median)} · IQR: {fmtTick(b.q1)}–{fmtTick(b.q3)}
              </title>
              {/* Whisker stem */}
              <line x1={cx} y1={yP90} x2={cx} y2={yP10} stroke="#475569" strokeWidth={1.2} />
              {/* Whisker caps */}
              <line x1={cx - boxW * 0.3} y1={yP90} x2={cx + boxW * 0.3} y2={yP90} stroke="#475569" strokeWidth={1.2} />
              <line x1={cx - boxW * 0.3} y1={yP10} x2={cx + boxW * 0.3} y2={yP10} stroke="#475569" strokeWidth={1.2} />
              {/* IQR Box */}
              <rect
                x={cx - boxW / 2}
                y={Math.min(yQ3, yQ1)}
                width={boxW}
                height={Math.max(2, Math.abs(yQ1 - yQ3))}
                fill="#f59e0b"
                fillOpacity={0.35}
                stroke="#b45309"
                strokeWidth={1.2}
                rx={2}
              />
              {/* Median */}
              <line
                x1={cx - boxW / 2}
                y1={yMed}
                x2={cx + boxW / 2}
                y2={yMed}
                stroke="#0f172a"
                strokeWidth={2}
              />
              {/* Outliers */}
              {b.outlierValues.slice(0, 25).map((ov, oi) => (
                <circle
                  key={`ov_${oi}`}
                  cx={cx}
                  cy={yScale(ov)}
                  r={2}
                  fill="#e11d48"
                  fillOpacity={0.65}
                />
              ))}
              {/* Bin label */}
              <text x={cx} y={H - PAD.bottom + 12} textAnchor="middle" fontSize={8} fill="#475569">
                {fmtTick(b.xMin)}–{fmtTick(b.xMax)}
              </text>
              <text x={cx} y={H - PAD.bottom + 22} textAnchor="middle" fontSize={7.5} fill="#94a3b8">
                n={b.count}
              </text>
            </g>
          );
        })}

        <text x={(PAD.left + W - PAD.right) / 2} y={H - 5} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#334155">
          {xLabel} (Quantile Bins)
        </text>
        <text
          x={13}
          y={(PAD.top + H - PAD.bottom) / 2}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={600}
          fill="#334155"
          transform={`rotate(-90, 13, ${(PAD.top + H - PAD.bottom) / 2})`}
        >
          {yLabel}
        </text>

        {bins.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={11} fill="#94a3b8">
            Not enough observations for binned quantile plot
          </text>
        )}
      </svg>
    </div>
  );
};
