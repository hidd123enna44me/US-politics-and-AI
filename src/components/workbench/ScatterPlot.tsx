import React, { useMemo, useRef, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import type { ObservationPoint, RegressionResult } from '../../utils/statistics';

interface ScatterPlotProps {
  points: ObservationPoint[];
  regression: RegressionResult;
  xLabel: string;
  yLabel: string;
  selectedIds: Set<string>;
  hoveredId: string | null;
  onHoverPoint: (pt: ObservationPoint | null, clientX?: number, clientY?: number) => void;
  onClickPoint: (pt: ObservationPoint) => void;
  onBrushSelect: (ids: Set<string>) => void;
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

export const ScatterPlot: React.FC<ScatterPlotProps> = ({
  points,
  regression,
  xLabel,
  yLabel,
  selectedIds,
  hoveredId,
  onHoverPoint,
  onClickPoint,
  onBrushSelect,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [brushBox, setBrushBox] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);

  const outlierSet = useMemo(() => new Set(regression.outlierIds), [regression.outlierIds]);

  const { xScale, yScale, xTicks, yTicks, curvePath } = useMemo(() => {
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;

    for (const pt of points) {
      if (pt.x < xMin) xMin = pt.x;
      if (pt.x > xMax) xMax = pt.x;
      if (pt.y < yMin) yMin = pt.y;
      if (pt.y > yMax) yMax = pt.y;
    }

    if (!Number.isFinite(xMin) || !Number.isFinite(yMin)) {
      xMin = 0;
      xMax = 1;
      yMin = 0;
      yMax = 1;
    }
    if (xMin === xMax) {
      xMin -= 1;
      xMax += 1;
    }
    if (yMin === yMax) {
      yMin -= 1;
      yMax += 1;
    }

    const xPad = (xMax - xMin) * 0.05;
    const yPad = (yMax - yMin) * 0.08;

    const xs = scaleLinear()
      .domain([xMin - xPad, xMax + xPad])
      .range([PAD.left, W - PAD.right]);
    const ys = scaleLinear()
      .domain([yMin - yPad, yMax + yPad])
      .range([H - PAD.bottom, PAD.top]);

    let d = '';
    if (regression.status === 'ok' && regression.curvePoints.length >= 2) {
      const validCurve = regression.curvePoints.filter(
        (cp) => Number.isFinite(cp.x) && Number.isFinite(cp.y),
      );
      if (validCurve.length >= 2) {
        d = validCurve
          .map((cp, idx) => `${idx === 0 ? 'M' : 'L'}${xs(cp.x).toFixed(2)},${ys(cp.y).toFixed(2)}`)
          .join(' ');
      }
    }

    return {
      xScale: xs,
      yScale: ys,
      xTicks: xs.ticks(5),
      yTicks: ys.ticks(5),
      curvePath: d,
    };
  }, [points, regression]);

  const toSvgCoords = (e: React.PointerEvent<SVGSVGElement>): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).tagName.toLowerCase() === 'circle') return;
    const pos = toSvgCoords(e);
    if (!pos) return;
    if (pos.x < PAD.left || pos.x > W - PAD.right || pos.y < PAD.top || pos.y > H - PAD.bottom) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setBrushBox({ x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!brushBox) return;
    const pos = toSvgCoords(e);
    if (!pos) return;
    setBrushBox((prev) =>
      prev
        ? {
            ...prev,
            x1: Math.max(PAD.left, Math.min(W - PAD.right, pos.x)),
            y1: Math.max(PAD.top, Math.min(H - PAD.bottom, pos.y)),
          }
        : null,
    );
  };

  const handlePointerUp = () => {
    if (!brushBox) return;
    const minX = Math.min(brushBox.x0, brushBox.x1);
    const maxX = Math.max(brushBox.x0, brushBox.x1);
    const minY = Math.min(brushBox.y0, brushBox.y1);
    const maxY = Math.max(brushBox.y0, brushBox.y1);

    if (maxX - minX > 6 && maxY - minY > 6) {
      const next = new Set<string>();
      for (const pt of points) {
        const px = xScale(pt.x);
        const py = yScale(pt.y);
        if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
          next.add(pt.id);
        }
      }
      onBrushSelect(next);
    }
    setBrushBox(null);
  };

  const hasSelection = selectedIds.size > 0;

  return (
    <div data-testid="wb-plot-scatter" className="w-full space-y-1">
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
        <span>Drag on plot to brush-select · Click point to pin on map</span>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            DC Host
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            Control
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            Outlier (|z|≥2)
          </span>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[240px] bg-slate-50/90 rounded-xl border border-slate-200 select-none cursor-crosshair"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Grid lines */}
        {yTicks.map((t) => {
          const y = yScale(t);
          return (
            <g key={`yg_${t}`}>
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
            <g key={`xg_${t}`}>
              <line x1={x} y1={PAD.top} x2={x} y2={H - PAD.bottom} stroke="#e2e8f0" strokeWidth={0.8} />
              <text x={x} y={H - PAD.bottom + 13} textAnchor="middle" fontSize={9} fill="#64748b">
                {fmtTick(t)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="#94a3b8" strokeWidth={1} />

        {/* Axis labels */}
        <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#334155">
          {xLabel}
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

        {/* Points */}
        {points.map((pt) => {
          const cx = xScale(pt.x);
          const cy = yScale(pt.y);
          const isOutlier = outlierSet.has(pt.id);
          const isSelected = selectedIds.has(pt.id);
          const isHovered = hoveredId === pt.id;

          const fill = isSelected
            ? '#2563eb'
            : isOutlier
              ? '#e11d48'
              : pt.isDcHost
                ? '#f59e0b'
                : '#64748b';
          const opacity = isHovered || isSelected ? 0.98 : hasSelection ? 0.2 : isOutlier ? 0.85 : 0.58;
          const r = isHovered ? 5.5 : isSelected ? 4.2 : points.length > 1000 ? 2.6 : 3.6;

          return (
            <circle
              key={pt.id}
              data-testid="wb-scatter-point"
              data-unit-id={pt.id}
              cx={cx}
              cy={cy}
              r={r}
              fill={fill}
              fillOpacity={opacity}
              stroke={isHovered || isSelected ? '#0f172a' : 'none'}
              strokeWidth={isHovered ? 1.5 : 0.8}
              className="cursor-pointer"
              onPointerEnter={(e) => onHoverPoint(pt, e.clientX, e.clientY)}
              onPointerLeave={() => onHoverPoint(null)}
              onClick={(e) => {
                e.stopPropagation();
                onClickPoint(pt);
              }}
            />
          );
        })}

        {/* Fitted regression line / curve */}
        {curvePath && (
          <path
            data-testid="wb-fitted-line"
            d={curvePath}
            fill="none"
            stroke="#0f172a"
            strokeWidth={2}
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}

        {/* Active brush rectangle */}
        {brushBox && (
          <rect
            x={Math.min(brushBox.x0, brushBox.x1)}
            y={Math.min(brushBox.y0, brushBox.y1)}
            width={Math.abs(brushBox.x1 - brushBox.x0)}
            height={Math.abs(brushBox.y1 - brushBox.y0)}
            fill="#3b82f6"
            fillOpacity={0.14}
            stroke="#2563eb"
            strokeWidth={1.2}
            strokeDasharray="3,2"
            pointerEvents="none"
          />
        )}

        {points.length === 0 && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={11} fill="#94a3b8">
            No valid observations to plot
          </text>
        )}
      </svg>
    </div>
  );
};
