import React, { useMemo } from 'react';
import { scaleLinear } from 'd3-scale';
import type { ObservationPoint, RegressionResult } from '../../utils/statistics';

interface ResidualsPlotProps {
  points: ObservationPoint[];
  regression: RegressionResult;
  selectedIds: Set<string>;
  hoveredId: string | null;
  onHoverPoint: (pt: ObservationPoint | null, clientX?: number, clientY?: number) => void;
  onClickPoint: (pt: ObservationPoint) => void;
}

const W = 540;
const H = 260;
const PAD = { top: 16, right: 18, bottom: 38, left: 52 };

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

export const ResidualsPlot: React.FC<ResidualsPlotProps> = ({
  points,
  regression,
  selectedIds,
  hoveredId,
  onHoverPoint,
  onClickPoint,
}) => {
  const { items, xScale, yScale, xTicks, yTicks, sd2Pos, sd2Neg } = useMemo(() => {
    if (
      regression.status !== 'ok' ||
      regression.fitted.length !== points.length ||
      regression.residuals.length !== points.length
    ) {
      const xs = scaleLinear().domain([0, 1]).range([PAD.left, W - PAD.right]);
      const ys = scaleLinear().domain([-1, 1]).range([H - PAD.bottom, PAD.top]);
      return {
        items: [] as { pt: ObservationPoint; fitted: number; resid: number; z: number }[],
        xScale: xs,
        yScale: ys,
        xTicks: xs.ticks(5),
        yTicks: ys.ticks(5),
        sd2Pos: null as number | null,
        sd2Neg: null as number | null,
      };
    }

    const list: { pt: ObservationPoint; fitted: number; resid: number; z: number }[] = [];
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMaxAbs = 0;

    for (let i = 0; i < points.length; i++) {
      const fitted = regression.fitted[i];
      const resid = regression.residuals[i];
      const z = regression.standardizedResiduals[i] ?? 0;
      if (!Number.isFinite(fitted) || !Number.isFinite(resid)) continue;
      if (fitted < xMin) xMin = fitted;
      if (fitted > xMax) xMax = fitted;
      if (Math.abs(resid) > yMaxAbs) yMaxAbs = Math.abs(resid);
      list.push({ pt: points[i], fitted, resid, z });
    }

    const se = regression.standardError && Number.isFinite(regression.standardError)
      ? regression.standardError
      : null;
    if (se !== null && se * 2.2 > yMaxAbs) {
      yMaxAbs = se * 2.2;
    }

    if (!Number.isFinite(xMin) || xMin === xMax) {
      xMin = 0;
      xMax = 1;
    }
    if (yMaxAbs === 0) yMaxAbs = 1;

    const xPad = (xMax - xMin) * 0.05;
    const xs = scaleLinear()
      .domain([xMin - xPad, xMax + xPad])
      .range([PAD.left, W - PAD.right]);
    const ys = scaleLinear()
      .domain([-yMaxAbs * 1.08, yMaxAbs * 1.08])
      .range([H - PAD.bottom, PAD.top]);

    return {
      items: list,
      xScale: xs,
      yScale: ys,
      xTicks: xs.ticks(5),
      yTicks: ys.ticks(5),
      sd2Pos: se !== null ? se * 2 : null,
      sd2Neg: se !== null ? -se * 2 : null,
    };
  }, [points, regression]);

  const hasSelection = selectedIds.size > 0;
  const zeroY = yScale(0);

  return (
    <div data-testid="wb-plot-residuals" className="w-full space-y-1">
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
        <span>Residuals vs. Fitted Values (dashed lines = ±2 SE outlier threshold)</span>
        <span>Outliers: {regression.outlierIds.length}</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[240px] bg-slate-50/90 rounded-xl border border-slate-200 select-none"
      >
        {yTicks.map((t) => {
          const y = yScale(t);
          return (
            <g key={`ryg_${t}`}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#e2e8f0" strokeWidth={0.8} />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#64748b">
                {fmtTick(t)}
              </text>
            </g>
          );
        })}
        {xTicks.map((t) => {
          const x = xScale(t);
          return (
            <g key={`rxg_${t}`}>
              <line x1={x} y1={PAD.top} x2={x} y2={H - PAD.bottom} stroke="#e2e8f0" strokeWidth={0.8} />
              <text x={x} y={H - PAD.bottom + 13} textAnchor="middle" fontSize={9} fill="#64748b">
                {fmtTick(t)}
              </text>
            </g>
          );
        })}

        {/* Zero line & ±2 SE lines */}
        <line
          x1={PAD.left}
          y1={zeroY}
          x2={W - PAD.right}
          y2={zeroY}
          stroke="#0f172a"
          strokeWidth={1.2}
        />
        {sd2Pos !== null && (
          <line
            x1={PAD.left}
            y1={yScale(sd2Pos)}
            x2={W - PAD.right}
            y2={yScale(sd2Pos)}
            stroke="#e11d48"
            strokeWidth={1}
            strokeDasharray="4,3"
          />
        )}
        {sd2Neg !== null && (
          <line
            x1={PAD.left}
            y1={yScale(sd2Neg)}
            x2={W - PAD.right}
            y2={yScale(sd2Neg)}
            stroke="#e11d48"
            strokeWidth={1}
            strokeDasharray="4,3"
          />
        )}

        {/* Axes */}
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />

        <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#334155">
          Fitted Value (ŷ)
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
          Residual (y − ŷ)
        </text>

        {items.map(({ pt, fitted, resid, z }) => {
          const isOutlier = Math.abs(z) >= 2;
          const isSelected = selectedIds.has(pt.id);
          const isHovered = hoveredId === pt.id;
          const fill = isSelected ? '#2563eb' : isOutlier ? '#e11d48' : '#0284c7';
          const opacity = isHovered || isSelected ? 0.98 : hasSelection ? 0.2 : isOutlier ? 0.85 : 0.55;
          const r = isHovered ? 5.5 : isSelected ? 4.2 : items.length > 1000 ? 2.6 : 3.5;

          return (
            <circle
              key={pt.id}
              data-testid="wb-residual-point"
              data-unit-id={pt.id}
              cx={xScale(fitted)}
              cy={yScale(resid)}
              r={r}
              fill={fill}
              fillOpacity={opacity}
              stroke={isHovered || isSelected ? '#0f172a' : 'none'}
              strokeWidth={1.2}
              className="cursor-pointer"
              onPointerEnter={(e) => onHoverPoint(pt, e.clientX, e.clientY)}
              onPointerLeave={() => onHoverPoint(null)}
              onClick={() => onClickPoint(pt)}
            />
          );
        })}

        {items.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={11} fill="#94a3b8">
            {regression.statusMessage ?? 'Residuals unavailable for current model'}
          </text>
        )}
      </svg>
    </div>
  );
};
