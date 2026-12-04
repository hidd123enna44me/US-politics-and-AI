import React, { useMemo } from 'react';
import { scaleLinear } from 'd3-scale';
import { computeHistogram, type ObservationPoint } from '../../utils/statistics';

interface DistributionPlotProps {
  points: ObservationPoint[];
  axis: 'x' | 'y';
  onChangeAxis: (axis: 'x' | 'y') => void;
  xLabel: string;
  yLabel: string;
  onSelectBinIds: (ids: Set<string>) => void;
}

const W = 540;
const H = 260;
const PAD = { top: 20, right: 18, bottom: 38, left: 48 };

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

export const DistributionPlot: React.FC<DistributionPlotProps> = ({
  points,
  axis,
  onChangeAxis,
  xLabel,
  yLabel,
  onSelectBinIds,
}) => {
  const { bins, mean, median, xScale, yScale, xTicks, yTicks } = useMemo(() => {
    const vals = points.map((p) => (axis === 'x' ? p.x : p.y));
    const ids = points.map((p) => p.id);
    const hosts = points.map((p) => p.isDcHost);
    const res = computeHistogram(vals, ids, hosts, 16);

    if (res.bins.length === 0) {
      const xs = scaleLinear().domain([0, 1]).range([PAD.left, W - PAD.right]);
      const ys = scaleLinear().domain([0, 1]).range([H - PAD.bottom, PAD.top]);
      return {
        ...res,
        xScale: xs,
        yScale: ys,
        xTicks: xs.ticks(5),
        yTicks: ys.ticks(4),
      };
    }

    const minX = res.bins[0].x0;
    const maxX = res.bins[res.bins.length - 1].x1;
    const maxCount = Math.max(1, ...res.bins.map((b) => b.count));

    const xs = scaleLinear()
      .domain([minX, maxX === minX ? minX + 1 : maxX])
      .range([PAD.left, W - PAD.right]);
    const ys = scaleLinear()
      .domain([0, maxCount * 1.1])
      .range([H - PAD.bottom, PAD.top]);

    return {
      ...res,
      xScale: xs,
      yScale: ys,
      xTicks: xs.ticks(5),
      yTicks: ys.ticks(4),
    };
  }, [points, axis]);

  const activeLabel = axis === 'x' ? xLabel : yLabel;

  return (
    <div data-testid="wb-plot-histogram" className="w-full space-y-1">
      <div className="flex items-center justify-between text-[10px] text-slate-600 px-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Variable:</span>
          <select
            data-testid="wb-hist-axis-select"
            value={axis}
            onChange={(e) => onChangeAxis(e.target.value as 'x' | 'y')}
            className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-800 cursor-pointer"
          >
            <option value="x">X: {xLabel}</option>
            <option value="y">Y: {yLabel}</option>
          </select>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          {mean !== null && (
            <span className="text-sky-700 font-semibold">Mean: {fmtTick(mean)}</span>
          )}
          {median !== null && (
            <span className="text-rose-700 font-semibold">Median: {fmtTick(median)}</span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[240px] bg-slate-50/90 rounded-xl border border-slate-200 select-none"
      >
        {yTicks.map((t) => {
          const y = yScale(t);
          return (
            <g key={`hy_${t}`}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#e2e8f0" strokeWidth={0.8} />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#64748b">
                {Math.round(t)}
              </text>
            </g>
          );
        })}
        {xTicks.map((t) => {
          const x = xScale(t);
          return (
            <text key={`hx_${t}`} x={x} y={H - PAD.bottom + 13} textAnchor="middle" fontSize={9} fill="#64748b">
              {fmtTick(t)}
            </text>
          );
        })}

        {/* Bars */}
        {bins.map((b, idx) => {
          const x = xScale(b.x0);
          const xEnd = xScale(b.x1);
          const bw = Math.max(2, xEnd - x - 1.5);
          const y = yScale(b.count);
          const bh = Math.max(0, H - PAD.bottom - y);
          const dcY = yScale(b.dcHostCount);
          const dcH = Math.max(0, H - PAD.bottom - dcY);

          return (
            <g
              key={`hb_${idx}`}
              className="cursor-pointer group"
              onClick={() => onSelectBinIds(new Set(b.ids))}
            >
              <rect
                data-testid="wb-hist-bar"
                x={x + 0.75}
                y={y}
                width={bw}
                height={bh}
                rx={1.5}
                fill="#94a3b8"
                fillOpacity={0.65}
                className="group-hover:fill-sky-500 transition-colors"
              >
                <title>
                  {fmtTick(b.x0)} – {fmtTick(b.x1)}: {b.count} units ({b.dcHostCount} DC hosts)
                </title>
              </rect>
              {b.dcHostCount > 0 && (
                <rect
                  x={x + 0.75}
                  y={dcY}
                  width={bw}
                  height={dcH}
                  rx={1.5}
                  fill="#f59e0b"
                  fillOpacity={0.85}
                  pointerEvents="none"
                />
              )}
            </g>
          );
        })}

        {/* Mean & Median lines */}
        {mean !== null && Number.isFinite(mean) && (
          <line
            x1={xScale(mean)}
            y1={PAD.top}
            x2={xScale(mean)}
            y2={H - PAD.bottom}
            stroke="#0284c7"
            strokeWidth={1.6}
            strokeDasharray="4,2"
          />
        )}
        {median !== null && Number.isFinite(median) && (
          <line
            x1={xScale(median)}
            y1={PAD.top}
            x2={xScale(median)}
            y2={H - PAD.bottom}
            stroke="#e11d48"
            strokeWidth={1.6}
          />
        )}

        {/* Axes */}
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />

        <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#334155">
          {activeLabel}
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
          Count
        </text>

        {bins.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={11} fill="#94a3b8">
            No valid observations for histogram
          </text>
        )}
      </svg>
    </div>
  );
};
