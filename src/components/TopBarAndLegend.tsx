import React, { useMemo, useState } from 'react';
import { BarChart2, Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  ATLAS_STATUS_COLORS,
  getIndicatorCoverage,
  getIndicatorDomain,
  getIndicatorTicks,
  INDICATOR_BY_ID,
  POWER_METRIC_LABELS,
  QUICK_JUMPS,
  type QuickJumpPreset,
} from '../config/indicators';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  AtlasStatusGroup,
  ChoroplethIndicatorId,
  FilterState,
  GeoUnitBase,
  HoverTarget,
  OverlayVisibility,
  PowerMetricId,
} from '../types';
import {
  getUnitId,
  getUnitsForLevel,
  passesPopFilter,
  isAggregatedUnit,
  isCountyRecord,
} from '../utils/aggregation';

interface TopBarAndLegendProps {
  data: LoadedMapData;
  analysisLevel: AnalysisLevel;
  activeIndicator: ChoroplethIndicatorId;
  powerMetric: PowerMetricId;
  overlays: OverlayVisibility;
  filters: FilterState;
  zoomK: number;
  isDrawerOpen: boolean;
  onQuickJump: (preset: QuickJumpPreset) => void;
  onZoomStep: (delta: number) => void;
  onHoverScatter: (target: HoverTarget | null) => void;
  onOpenAnalytics?: () => void;
  onToggleWorkbench?: () => void;
  workbenchOpen?: boolean;
  workbenchDock?: 'right' | 'bottom';
  selectionFilterLabel?: string | null;
  onClearSelectionFilter?: () => void;
  headerRightSlot?: React.ReactNode;
  legendOverride?: React.ReactNode;
}

const LEVEL_BADGE: Record<AnalysisLevel, string> = {
  county: '3,142 Counties',
  state: '51 States',
  gridRegion: '11 Grid Regions',
  cbsa: '924 CBSAs',
};

export const TopBarAndLegend: React.FC<TopBarAndLegendProps> = ({
  data,
  analysisLevel,
  activeIndicator,
  powerMetric,
  overlays,
  filters,
  zoomK,
  isDrawerOpen,
  onQuickJump,
  onZoomStep,
  onHoverScatter,
  onOpenAnalytics,
  onToggleWorkbench,
  workbenchOpen,
  workbenchDock,
  selectionFilterLabel,
  onClearSelectionFilter,
  headerRightSlot,
  legendOverride,
}) => {
  const [showScatter, setShowScatter] = useState(false);

  const indConfig = INDICATOR_BY_ID[activeIndicator];
  const domain = useMemo(
    () => getIndicatorDomain(indConfig, analysisLevel),
    [indConfig, analysisLevel],
  );
  const ticks = useMemo(
    () => getIndicatorTicks(indConfig, analysisLevel),
    [indConfig, analysisLevel],
  );
  const coverage = useMemo(
    () => getIndicatorCoverage(indConfig, analysisLevel, data),
    [indConfig, analysisLevel, data],
  );

  // Live filtered KPI summary
  const stats = useMemo(() => {
    let visibleUnits = 0;
    let passingUnits = 0;
    let visibleMw = 0;
    let dcSwingSum = 0;
    let dcSwingN = 0;
    let ctrlSwingSum = 0;
    let ctrlSwingN = 0;

    const units = getUnitsForLevel(data, analysisLevel);

    for (const u of units) {
      if (filters.gridRegion !== 'ALL') {
        if (isCountyRecord(u) && u.regM !== filters.gridRegion) continue;
        if (isAggregatedUnit(u)) {
          if (u.level === 'gridRegion' && u.id !== filters.gridRegion) continue;
          if (
            u.level !== 'gridRegion' &&
            !u.countyFips.some((f) => data.countiesByFips[f]?.regM === filters.gridRegion)
          ) {
            continue;
          }
        }
      }
      visibleUnits += 1;
      const passes = passesPopFilter(data, u, filters.minPop, filters.minPopDens);
      if (passes) {
        passingUnits += 1;
      }
    }

    for (const c of data.countyList) {
      if (filters.gridRegion !== 'ALL' && c.regM !== filters.gridRegion) continue;
      const mw = c[powerMetric] || 0;
      if (mw >= filters.minMw) visibleMw += mw;

      if (c.sh2226 !== null) {
        if (c.mwT > 0 || c.bldg > 0 || c.atlasN > 0) {
          dcSwingSum += c.sh2226;
          dcSwingN += 1;
        } else {
          ctrlSwingSum += c.sh2226;
          ctrlSwingN += 1;
        }
      }
    }

    const dcAvg = dcSwingN > 0 ? (dcSwingSum / dcSwingN) * 100 : null;
    const ctrlAvg = ctrlSwingN > 0 ? (ctrlSwingSum / ctrlSwingN) * 100 : null;
    return { visibleUnits, passingUnits, visibleMw, dcAvg, ctrlAvg };
  }, [data, analysisLevel, filters.gridRegion, filters.minMw, filters.minPop, filters.minPopDens, powerMetric]);

  // Gradient CSS for legend bar
  const gradientStops = useMemo(() => {
    const [d0, d1] = domain;
    const mul = indConfig.logMultiplier ?? 1;
    const stops: string[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const val =
        indConfig.scaleType === 'log'
          ? (Math.pow(10, t * Math.log10(Math.max(1e-6, d1 * mul + 1))) - 1) / mul
          : d0 + t * (d1 - d0);
      stops.push(indConfig.getColor(val, domain));
    }
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }, [domain, indConfig]);

  // Mini scatter plot points (log MW vs active indicator across active level)
  const scatterData = useMemo(() => {
    if (!showScatter || activeIndicator === 'none') {
      return { pts: [] as { unit: GeoUnitBase; id: string; x: number; y: number }[], maxMw: 13000 };
    }
    const units = getUnitsForLevel(data, analysisLevel);
    const filtered: { unit: GeoUnitBase; val: number }[] = [];
    let maxMw = 10;

    for (const u of units) {
      if (u.mwT <= 0) continue;
      if (!passesPopFilter(data, u, filters.minPop, filters.minPopDens)) continue;
      if (filters.gridRegion !== 'ALL') {
        if (isCountyRecord(u) && u.regM !== filters.gridRegion) continue;
        if (isAggregatedUnit(u)) {
          if (u.level === 'gridRegion' && u.id !== filters.gridRegion) continue;
          if (
            u.level !== 'gridRegion' &&
            !u.countyFips.some((f) => data.countiesByFips[f]?.regM === filters.gridRegion)
          ) {
            continue;
          }
        }
      }
      const val = indConfig.getValue(u);
      if (val === null || !Number.isFinite(val)) continue;
      if (u.mwT > maxMw) maxMw = u.mwT;
      filtered.push({ unit: u, val });
    }

    const [d0, d1] = domain;
    const span = d1 - d0 || 1;
    const maxLog = Math.log10(maxMw * 1.05 + 1);
    const pts = filtered.map(({ unit, val }) => {
      const xNorm = Math.max(0, Math.min(1, Math.log10(unit.mwT + 1) / maxLog));
      const yNorm = Math.max(0, Math.min(1, (val - d0) / span));
      return {
        unit,
        id: getUnitId(unit),
        x: 24 + xNorm * 224,
        y: 120 - yNorm * 100,
      };
    });

    return { pts, maxMw };
  }, [showScatter, activeIndicator, analysisLevel, data, filters.gridRegion, filters.minPop, filters.minPopDens, indConfig, domain]);

  return (
    <>
      {/* Top Floating Header Bar */}
      <header className="fixed top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
        {/* Title & KPIs */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white/94 backdrop-blur-md shadow-lg border border-slate-200/90 px-3.5 py-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-900 leading-none">
                Power, Pixels & the Polls
              </h1>
              <span className="hidden sm:inline-block text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                {LEVEL_BADGE[analysisLevel]}
              </span>
              {(filters.minPop > 0 || filters.minPopDens > 0) && (
                <span className="hidden sm:inline-block text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                  {stats.passingUnits.toLocaleString()} / {stats.visibleUnits.toLocaleString()} shown
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 hidden sm:block">
              BA Thesis Interactive Explorer · AI Data Centers vs. U.S. Elections (2020–2026)
            </p>
          </div>

          <div className="hidden xl:flex items-center gap-2 pl-3 border-l border-slate-200 text-[10px]">
            <div className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/70">
              <span className="text-amber-800 font-medium">Visible Grid Power: </span>
              <strong className="text-amber-950 tabular-nums">
                {(stats.visibleMw / 1000).toFixed(1)} GW
              </strong>
            </div>
            {stats.dcAvg !== null && stats.ctrlAvg !== null && (
              <div className="px-2 py-1 rounded-lg bg-blue-50 border border-blue-200/70">
                <span className="text-blue-800 font-medium">22→26 Swing (DC vs Ctrl): </span>
                <strong className="text-blue-950 tabular-nums">
                  {stats.dcAvg >= 0 ? '+' : ''}
                  {stats.dcAvg.toFixed(1)}pp vs {stats.ctrlAvg >= 0 ? '+' : ''}
                  {stats.ctrlAvg.toFixed(1)}pp
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* Right Header Controls: Workbench Pill + Analytics Pill + Quick-Jump Region Pills */}
        <div className="flex items-center gap-2 pointer-events-none">
          {selectionFilterLabel && onClearSelectionFilter && (
            <div
              data-testid="map-selection-banner"
              className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-blue-600 text-white text-[11px] font-bold shadow-lg"
            >
              <span className="truncate max-w-[200px]">{selectionFilterLabel}</span>
              <button
                type="button"
                onClick={onClearSelectionFilter}
                className="p-0.5 rounded-full hover:bg-blue-700 cursor-pointer"
                title="Clear Map Selection Filter"
                aria-label="Clear Map Selection Filter"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {onToggleWorkbench && (
            <button
              type="button"
              data-testid="workbench-toggle-btn"
              onClick={onToggleWorkbench}
              className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-2xl font-bold text-xs shadow-lg transition cursor-pointer ${
                workbenchOpen
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-sky-600 hover:bg-sky-700 text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Workbench</span>
            </button>
          )}

          {onOpenAnalytics && (
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-lg transition cursor-pointer"
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Analytics & OLS</span>
            </button>
          )}

          {headerRightSlot && <div className="pointer-events-auto">{headerRightSlot}</div>}

          <div className="pointer-events-auto hidden md:flex items-center gap-1 rounded-2xl bg-white/94 backdrop-blur-md shadow-lg border border-slate-200/90 px-2 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1.5">
              Jump:
            </span>
            {QUICK_JUMPS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onQuickJump(preset)}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-amber-100/80 hover:text-amber-900 transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Bottom-Right Floating Legend & Zoom Controls */}
      <div
        className={`fixed z-30 flex items-end gap-2.5 pointer-events-none transition-all duration-200 ${
          workbenchOpen && workbenchDock === 'bottom' ? 'bottom-[calc(46vh+12px)]' : 'bottom-3'
        } ${
          workbenchOpen && workbenchDock === 'right'
            ? 'right-[472px] xl:right-[512px]'
            : isDrawerOpen
              ? 'right-[364px]'
              : 'right-3'
        }`}
      >
        {/* Optional Mini Scatter Plot */}
        {showScatter && activeIndicator !== 'none' && !legendOverride && (
          <div className="pointer-events-auto w-[270px] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-slate-200 p-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">
                MW vs {indConfig.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => setShowScatter(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <svg
              viewBox="0 0 264 140"
              className="w-full h-32 bg-slate-50 rounded-lg border border-slate-100"
            >
              <line x1={24} y1={120} x2={252} y2={120} stroke="#cbd5e1" strokeWidth={1} />
              <line x1={24} y1={16} x2={24} y2={120} stroke="#cbd5e1" strokeWidth={1} />
              <text x={138} y={134} textAnchor="middle" fontSize={8} fill="#64748b">
                Log Data Center MW (max {(scatterData.maxMw / 1000).toFixed(1)} GW)
              </text>
              {scatterData.pts.map((pt) => (
                <circle
                  key={`sc_${pt.id}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={analysisLevel === 'gridRegion' ? 4.2 : analysisLevel === 'state' ? 3.5 : 2.8}
                  fill="#f59e0b"
                  fillOpacity={0.75}
                  stroke="#1e293b"
                  strokeWidth={0.5}
                  className="cursor-pointer hover:fill-rose-500"
                  onPointerEnter={(e) => {
                    if (isCountyRecord(pt.unit)) {
                      onHoverScatter({
                        kind: 'county',
                        county: pt.unit,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    } else if (isAggregatedUnit(pt.unit)) {
                      onHoverScatter({
                        kind: 'region',
                        unit: pt.unit,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }
                  }}
                  onPointerLeave={() => onHoverScatter(null)}
                />
              ))}
            </svg>
          </div>
        )}

        {/* Dynamic Legend Box */}
        <div
          data-testid="map-legend"
          className="pointer-events-auto w-[265px] rounded-2xl bg-white/94 backdrop-blur-md shadow-xl border border-slate-200/90 p-3 space-y-2.5 text-[11px]"
        >
          {legendOverride ? (
            legendOverride
          ) : (
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-slate-800 truncate">{indConfig.shortLabel}</span>
                  {activeIndicator !== 'none' && indConfig.unit !== '—' && (
                    <span className="shrink-0 text-[9px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                      {indConfig.unit}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowScatter((s) => !s)}
                  className={`p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0 ${
                    showScatter ? 'bg-amber-100 text-amber-800' : ''
                  }`}
                  title="Toggle MW vs Indicator Scatter Plot"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeIndicator !== 'none' && (
                <>
                  <div
                    className="h-2.5 w-full rounded-full border border-slate-200"
                    style={{ background: gradientStops }}
                  />
                  <div className="flex justify-between text-[9.5px] text-slate-600 font-medium mt-1 tabular-nums">
                    {ticks.map((tk) => (
                      <span key={tk.label}>{tk.label}</span>
                    ))}
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-1.5 mt-1 text-[9.5px] text-slate-500">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-xs border border-slate-300 shrink-0 ${
                      indConfig.scaleType === 'log' ? 'bg-[#f1f5f9]' : 'bg-[#e2e8f0]'
                    }`}
                  />
                  <span className="truncate">{indConfig.missingLabel}</span>
                </div>
                <span className="shrink-0 tabular-nums text-slate-400">
                  {coverage.reporting}/{coverage.total}
                </span>
              </div>

              {analysisLevel === 'cbsa' && (
                <div className="flex items-center gap-1.5 mt-1 text-[9.5px] text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#cbd5e1] border border-slate-400 shrink-0" />
                  <span className="truncate">Non-CBSA Rural (outside Metro/Micro)</span>
                </div>
              )}
            </div>
          )}

          {/* Active Overlay Legend Items */}
          {(overlays.powerBubbles ||
            overlays.ballotMeasures ||
            overlays.atlasProjects ||
            overlays.im3Campuses ||
            overlays.im3Buildings ||
            overlays.im3Points) && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[10px]">
              {overlays.powerBubbles && (
                <div className="flex items-center justify-between text-slate-700">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-amber-500 border border-slate-800" />
                    <span className="font-medium">{POWER_METRIC_LABELS[powerMetric]}</span>
                  </div>
                  <span className="text-slate-400">Size ∝ √MW</span>
                </div>
              )}

              {overlays.ballotMeasures && (
                <div className="flex items-center gap-1.5 text-slate-700">
                  <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0">
                    <polygon
                      points="6,1 11,10.5 1,10.5"
                      fill="#e11d48"
                      stroke="#881337"
                      strokeWidth="1"
                    />
                  </svg>
                  <span className="font-medium">Nov 2026 Local Ballot Ban / Cap (100% Passed)</span>
                </div>
              )}

              {overlays.atlasProjects && (
                <div className="space-y-1">
                  <div className="font-semibold text-slate-600">Atlas AI Projects:</div>
                  <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
                    {(Object.keys(ATLAS_STATUS_COLORS) as AtlasStatusGroup[]).map((st) => (
                      <span key={st} className="inline-flex items-center gap-1 text-slate-600">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: ATLAS_STATUS_COLORS[st] }}
                        />
                        {st === 'Under Construction' ? 'Building' : st}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(overlays.im3Campuses || overlays.im3Buildings || overlays.im3Points) && (
                <div className="flex flex-wrap items-center gap-3 text-slate-700">
                  {overlays.im3Campuses && (
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rotate-45 bg-purple-600" />
                      IM3 Campus
                    </span>
                  )}
                  {overlays.im3Buildings && (
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-indigo-600" />
                      IM3 Bldg
                    </span>
                  )}
                  {overlays.im3Points && (
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-cyan-500 border border-slate-900" />
                      IM3 Point
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="pointer-events-auto flex flex-col rounded-2xl bg-white/94 backdrop-blur-md shadow-xl border border-slate-200/90 overflow-hidden">
          <button
            type="button"
            onClick={() => onZoomStep(1)}
            className="p-2 hover:bg-slate-100 text-slate-700 border-b border-slate-100 cursor-pointer"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onZoomStep(-1)}
            className="p-2 hover:bg-slate-100 text-slate-700 border-b border-slate-100 cursor-pointer"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onZoomStep(0)}
            className="p-2 hover:bg-slate-100 text-slate-700 cursor-pointer flex flex-col items-center"
            title="Reset Full US View (R)"
            aria-label="Reset Zoom"
          >
            {zoomK > 1.05 ? (
              <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </>
  );
};


