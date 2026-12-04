import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Filter,
  PanelBottom,
  PanelRight,
  RotateCcw,
  ScatterChart,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { INDICATOR_BY_ID, INDICATOR_GROUPS, INDICATORS } from '../config/indicators';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  ChoroplethIndicatorId,
  FilterState,
  HoverTarget,
  PinnedTarget,
} from '../types';
import {
  buildRegressionDataset,
  computeBivariateOLS,
  computeMultivariateOLS,
  DEFAULT_COVARIATE_IDS,
  runRegressionModel,
  type ObservationPoint,
  type RegressionModelType,
  type TransformMode,
  type WorkbenchSubsetMode,
  type WorkbenchUnitLevel,
} from '../utils/statistics';
import { isCountyRecord } from '../utils/aggregation';
import { ScatterPlot } from './workbench/ScatterPlot';
import { ResidualsPlot } from './workbench/ResidualsPlot';
import { DistributionPlot } from './workbench/DistributionPlot';
import { BoxQuantilePlot } from './workbench/BoxQuantilePlot';

export interface WorkbenchSelectionFilter {
  level: AnalysisLevel;
  ids: Set<string>;
  label: string;
}

interface RegressionWorkbenchProps {
  data: LoadedMapData;
  isOpen: boolean;
  dock: 'right' | 'bottom';
  analysisLevel: AnalysisLevel;
  studyFilters: FilterState;
  activeSelectionFilter: WorkbenchSelectionFilter | null;
  onClose: () => void;
  onToggleDock: () => void;
  onSyncAnalysisLevel: (level: WorkbenchUnitLevel) => void;
  onHoverUnit: (
    hover: { level: AnalysisLevel; id: string } | null,
    tooltipTarget: HoverTarget | null,
  ) => void;
  onPinUnit: (target: PinnedTarget) => void;
  onApplyMapSelection: (filter: WorkbenchSelectionFilter | null) => void;
}

type PlotTab = 'scatter' | 'residuals' | 'histogram' | 'boxplot';

const MODEL_OPTIONS: { id: RegressionModelType; label: string }[] = [
  { id: 'ols', label: 'Bivariate OLS' },
  { id: 'weighted', label: 'Pop-Weighted OLS' },
  { id: 'quadratic', label: 'Quadratic (Degree 2)' },
  { id: 'logLinear', label: 'Log-Linear (ln Y ~ X)' },
  { id: 'multivariate', label: 'Multivariate OLS (+Controls)' },
];

const COVARIATE_CHOICES: { id: ChoroplethIndicatorId; label: string }[] = [
  { id: 'pctBach', label: "% Bachelor's+" },
  { id: 'pctSomeColl', label: '% Some College' },
  { id: 'pct18_24', label: '% Age 18–24' },
  { id: 'pct25_44', label: '% Age 25–44' },
  { id: 'medAge', label: 'Median Age' },
  { id: 'pct65', label: '% Age 65+' },
  { id: 'gqPct', label: 'Group Quarters %' },
  { id: 'inc', label: 'Median Income' },
  { id: 'pov', label: 'Poverty %' },
  { id: 'unemp23', label: 'Unemployment %' },
  { id: 'pctBroadband', label: 'Broadband %' },
  { id: 'pop', label: 'Population' },
  { id: 'popDens', label: 'Pop Density' },
  { id: 'rucc', label: 'RUCC (Rural)' },
  { id: 'popG', label: 'Pop Growth %' },
  { id: 'p24_ds', label: '2024 Dem Share' },
  { id: 'mwT', label: 'Data Center MW' },
  { id: 'aiUserPct', label: 'AI User Share' },
  { id: 'co2Rate', label: 'Grid CO2' },
];

const COVARIATE_PRESETS: { label: string; ids: ChoroplethIndicatorId[] }[] = [
  {
    label: 'Demographics & Ed.',
    ids: ['pctBach', 'pct18_24', 'pct25_44', 'medAge', 'gqPct', 'inc', 'popDens', 'pctBroadband'],
  },
  {
    label: 'Full Controls',
    ids: ['pctBach', 'pct18_24', 'medAge', 'gqPct', 'inc', 'pov', 'unemp23', 'pctBroadband', 'pop', 'popDens', 'rucc'],
  },
];

function fmtStat(v: number | null | undefined, decimals = 4): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs > 0 && abs < 0.0001) return v.toExponential(2);
  if (abs >= 10000) return v.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return v.toFixed(decimals);
}

function fmtPValue(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (v < 0.0001) return '< 0.0001';
  return v.toFixed(4);
}

export const RegressionWorkbench: React.FC<RegressionWorkbenchProps> = ({
  data,
  isOpen,
  dock,
  analysisLevel,
  studyFilters,
  activeSelectionFilter,
  onClose,
  onToggleDock,
  onSyncAnalysisLevel,
  onHoverUnit,
  onPinUnit,
  onApplyMapSelection,
}) => {
  const initialUnit: WorkbenchUnitLevel =
    analysisLevel === 'state' || analysisLevel === 'cbsa' ? analysisLevel : 'county';

  const [unitLevel, setUnitLevel] = useState<WorkbenchUnitLevel>(initialUnit);
  const [xId, setXId] = useState<ChoroplethIndicatorId>('mwT');
  const [yId, setYId] = useState<ChoroplethIndicatorId>('sh2226');
  const [subset, setSubset] = useState<WorkbenchSubsetMode>('all');
  const [xTransform, setXTransform] = useState<TransformMode>('log1p');
  const [yTransform, setYTransform] = useState<TransformMode>('linear');
  const [model, setModel] = useState<RegressionModelType>('ols');
  const [countyMinPop, setCountyMinPop] = useState<number>(studyFilters.minPop);
  const [countyMinPopDens, setCountyMinPopDens] = useState<number>(studyFilters.minPopDens);
  const [covariateIds, setCovariateIds] = useState<ChoroplethIndicatorId[]>([
    ...DEFAULT_COVARIATE_IDS.slice(0, 3),
  ]);

  const [plotTab, setPlotTab] = useState<PlotTab>('scatter');
  const [histAxis, setHistAxis] = useState<'x' | 'y'>('x');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const availableIndicators = useMemo(
    () => INDICATORS.filter((ind) => ind.id !== 'none'),
    [],
  );

  const activeCovariates = useMemo(
    () => (model === 'multivariate' ? covariateIds.filter((id) => id !== xId && id !== yId) : []),
    [model, covariateIds, xId, yId],
  );

  const dataset = useMemo(
    () =>
      buildRegressionDataset(data, {
        level: unitLevel,
        xId,
        yId,
        subset,
        xTransform,
        yTransform,
        studyFilters,
        countyMinPop: unitLevel === 'county' ? countyMinPop : undefined,
        countyMinPopDens: unitLevel === 'county' ? countyMinPopDens : undefined,
        covariateIds: activeCovariates,
      }),
    [
      data,
      unitLevel,
      xId,
      yId,
      subset,
      xTransform,
      yTransform,
      studyFilters,
      countyMinPop,
      countyMinPopDens,
      activeCovariates,
    ],
  );

  const regression = useMemo(
    () => runRegressionModel(dataset, model, activeCovariates),
    [dataset, model, activeCovariates],
  );

  // R² Decomposition for Multivariate OLS: compare X alone vs Controls only vs Full model
  const r2Decomposition = useMemo(() => {
    if (
      model !== 'multivariate' ||
      regression.status !== 'ok' ||
      activeCovariates.length === 0 ||
      dataset.points.length < 3
    ) {
      return null;
    }

    // Match the exact usable covariates & complete-case sample used by runRegressionModel
    const usedCovIds = regression.terms
      .slice(2)
      .map((t) => (t.name === 'log1p(pop)' ? 'pop' : t.name) as ChoroplethIndicatorId)
      .filter((cid) => activeCovariates.includes(cid));

    if (usedCovIds.length === 0) return null;

    const resolveCov = (pt: ObservationPoint, cid: ChoroplethIndicatorId): number | null => {
      const raw = pt.covariates?.[cid];
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
      if (cid === 'pop') return raw > -1 ? Math.log1p(raw) : null;
      return raw;
    };

    const samplePts: ObservationPoint[] = [];
    const ctrlRows: number[][] = [];
    for (const pt of dataset.points) {
      const row: number[] = [];
      let ok = true;
      for (const cid of usedCovIds) {
        const v = resolveCov(pt, cid);
        if (v === null) {
          ok = false;
          break;
        }
        row.push(v);
      }
      if (ok) {
        samplePts.push(pt);
        ctrlRows.push(row);
      }
    }

    if (samplePts.length < 3) return null;

    const ys = samplePts.map((p) => p.y);
    const xs = samplePts.map((p) => p.x);

    const biv = computeBivariateOLS(xs, ys);
    const ctrlOnly = computeMultivariateOLS(ys, ctrlRows, usedCovIds);

    const bivR2 = biv.status === 'ok' ? biv.r2 : null;
    const ctrlR2 = ctrlOnly.status === 'ok' ? ctrlOnly.r2 : null;
    const fullR2 = regression.r2;
    const deltaR2 =
      fullR2 !== null && ctrlR2 !== null ? Math.max(0, fullR2 - ctrlR2) : null;

    const xTerm = regression.terms[1];
    const partialR2 =
      xTerm && Number.isFinite(xTerm.tStat) && regression.dfResidual > 0
        ? (xTerm.tStat * xTerm.tStat) / (xTerm.tStat * xTerm.tStat + regression.dfResidual)
        : null;

    const retentionPct =
      bivR2 !== null && bivR2 > 1e-6 && deltaR2 !== null ? (deltaR2 / bivR2) * 100 : null;

    return {
      n: samplePts.length,
      ctrlCount: usedCovIds.length,
      bivR2,
      bivSlope: biv.status === 'ok' ? biv.slope : null,
      bivPValue: biv.status === 'ok' ? biv.pValue : null,
      ctrlR2,
      fullR2,
      adjR2: regression.adjR2,
      deltaR2,
      partialR2,
      retentionPct,
    };
  }, [model, regression, activeCovariates, dataset.points]);

  if (!isOpen) return null;

  const xConfig = INDICATOR_BY_ID[xId];
  const yConfig = INDICATOR_BY_ID[yId];
  const xLabel = `${xConfig.shortLabel}${xTransform === 'log1p' ? ' (log1p)' : ''}`;
  const yLabel = `${yConfig.shortLabel}${yTransform === 'log1p' ? ' (log1p)' : ''}`;

  const handleUnitChange = (next: WorkbenchUnitLevel) => {
    setUnitLevel(next);
    setSelectedIds(new Set());
    onSyncAnalysisLevel(next);
  };

  const handleHoverPoint = (pt: ObservationPoint | null, clientX?: number, clientY?: number) => {
    if (!pt) {
      setHoveredId(null);
      onHoverUnit(null, null);
      return;
    }
    setHoveredId(pt.id);
    const x = clientX ?? 200;
    const y = clientY ?? 200;
    const tooltipTarget: HoverTarget = isCountyRecord(pt.unit)
      ? { kind: 'county', county: pt.unit, x, y }
      : { kind: 'region', unit: pt.unit, x, y };
    onHoverUnit({ level: pt.level, id: pt.id }, tooltipTarget);
  };

  const handleClickPoint = (pt: ObservationPoint) => {
    setSelectedIds(new Set([pt.id]));
    onSyncAnalysisLevel(pt.level);
    const target: PinnedTarget = isCountyRecord(pt.unit)
      ? { kind: 'county', county: pt.unit }
      : { kind: 'region', unit: pt.unit };
    onPinUnit(target);
  };

  const handleSelectOutliers = () => {
    const next = new Set(regression.outlierIds);
    setSelectedIds(next);
  };

  const handleFilterMapToSelection = () => {
    const targetIds =
      selectedIds.size > 0 ? new Set(selectedIds) : new Set(regression.outlierIds);
    if (targetIds.size === 0) return;
    const label =
      selectedIds.size > 0
        ? `Workbench Selection (${targetIds.size} ${unitLevel === 'county' ? 'counties' : unitLevel === 'state' ? 'states' : 'CBSAs'})`
        : `Regression Outliers |z|≥2 (${targetIds.size})`;
    onSyncAnalysisLevel(unitLevel);
    onApplyMapSelection({
      level: unitLevel,
      ids: targetIds,
      label,
    });
  };

  const handleClearMapFilter = () => {
    setSelectedIds(new Set());
    onApplyMapSelection(null);
  };

  const toggleCovariate = (id: ChoroplethIndicatorId) => {
    setCovariateIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const isRight = dock === 'right';

  return (
    <aside
      data-testid="regression-workbench"
      data-dock={dock}
      className={`fixed z-35 bg-white/97 backdrop-blur-md shadow-2xl border-slate-200 flex flex-col overflow-hidden transition-all duration-200 ${
        isRight
          ? 'top-14 right-0 bottom-0 w-full sm:w-[460px] xl:w-[500px] border-l'
          : 'left-0 right-0 bottom-0 h-[46vh] min-h-[340px] max-h-[520px] border-t'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-200 bg-slate-50/90 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-amber-500 text-white shadow-xs shrink-0">
            <TrendingUp className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-extrabold text-slate-900 truncate">
              Regression & Plotting Workbench
            </h2>
            <p className="text-[10px] text-slate-500 truncate">
              {dataset.points.length.toLocaleString()} valid obs · {dataset.droppedMissing} missing
              {dataset.droppedInvalidTransform > 0
                ? ` · ${dataset.droppedInvalidTransform} invalid transform`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="workbench-dock-toggle"
            onClick={onToggleDock}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/80 transition cursor-pointer flex items-center gap-1 text-[10px] font-semibold"
            title={isRight ? 'Dock to Bottom' : 'Dock to Right'}
          >
            {isRight ? <PanelBottom className="w-3.5 h-3.5" /> : <PanelRight className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isRight ? 'Bottom' : 'Right'}</span>
          </button>
          <button
            type="button"
            data-testid="workbench-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/80 hover:text-slate-800 transition cursor-pointer"
            title="Close Workbench"
            aria-label="Close Workbench"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`flex-1 overflow-y-auto thin-scroll p-3 ${
          isRight ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-3'
        }`}
      >
        {/* Controls Column */}
        <div className={isRight ? 'space-y-2.5' : 'lg:col-span-5 space-y-2.5'}>
          {/* Unit, Subset & Model Row */}
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                Unit
              </label>
              <select
                data-testid="wb-unit-select"
                value={unitLevel}
                onChange={(e) => handleUnitChange(e.target.value as WorkbenchUnitLevel)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 cursor-pointer"
              >
                <option value="county">Counties (3,142)</option>
                <option value="state">States (51)</option>
                <option value="cbsa">Metro CBSAs (924)</option>
              </select>
            </div>

            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                Subset
              </label>
              <select
                data-testid="wb-subset-select"
                value={subset}
                onChange={(e) => setSubset(e.target.value as WorkbenchSubsetMode)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 cursor-pointer"
              >
                <option value="all">All Units</option>
                <option value="dcHost">DC Hosts Only</option>
                <option value="studyFilters">Active Study Filters</option>
              </select>
            </div>

            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                Model
              </label>
              <select
                data-testid="wb-model-select"
                value={model}
                onChange={(e) => setModel(e.target.value as RegressionModelType)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 cursor-pointer"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* X & Y Variable Pickers + Transforms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  X Variable (Predictor)
                </label>
                <select
                  data-testid="wb-x-transform"
                  value={xTransform}
                  onChange={(e) => setXTransform(e.target.value as TransformMode)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="linear">linear</option>
                  <option value="log1p">log1p</option>
                </select>
              </div>
              <select
                data-testid="wb-x-select"
                value={xId}
                onChange={(e) => setXId(e.target.value as ChoroplethIndicatorId)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 cursor-pointer"
              >
                {INDICATOR_GROUPS.map((grp) => {
                  const items = availableIndicators.filter((i) => i.group === grp);
                  if (items.length === 0) return null;
                  return (
                    <optgroup key={grp} label={grp}>
                      {items.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.shortLabel}
                          {ind.countyOnly ? ' (County)' : ''}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  Y Variable (Outcome)
                </label>
                <select
                  data-testid="wb-y-transform"
                  value={yTransform}
                  onChange={(e) => setYTransform(e.target.value as TransformMode)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="linear">linear</option>
                  <option value="log1p">log1p</option>
                </select>
              </div>
              <select
                data-testid="wb-y-select"
                value={yId}
                onChange={(e) => setYId(e.target.value as ChoroplethIndicatorId)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 cursor-pointer"
              >
                {INDICATOR_GROUPS.map((grp) => {
                  const items = availableIndicators.filter((i) => i.group === grp);
                  if (items.length === 0) return null;
                  return (
                    <optgroup key={grp} label={grp}>
                      {items.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.shortLabel}
                          {ind.countyOnly ? ' (County)' : ''}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>

          {/* County Population & Density Sliders */}
          {unitLevel === 'county' && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 grid grid-cols-2 gap-2.5">
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span className="flex items-center gap-1">
                    <SlidersHorizontal className="w-3 h-3 text-sky-600" />
                    Min Pop
                  </span>
                  <strong className="tabular-nums text-slate-800">
                    {countyMinPop.toLocaleString()}
                  </strong>
                </div>
                <input
                  type="range"
                  data-testid="wb-county-min-pop"
                  min={0}
                  max={1000000}
                  step={10000}
                  value={countyMinPop}
                  onChange={(e) => setCountyMinPop(parseInt(e.target.value, 10))}
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Min Density (/mi²)</span>
                  <strong className="tabular-nums text-slate-800">
                    {countyMinPopDens.toLocaleString()}
                  </strong>
                </div>
                <input
                  type="range"
                  data-testid="wb-county-min-pop-dens"
                  min={0}
                  max={2000}
                  step={10}
                  value={countyMinPopDens}
                  onChange={(e) => setCountyMinPopDens(parseInt(e.target.value, 10))}
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Multivariate Control Checkboxes */}
          {model === 'multivariate' && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-bold text-slate-600">
                  Control Covariates (Multivariate OLS):
                </span>
                <div className="flex items-center gap-1">
                  {COVARIATE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCovariateIds(preset.ids)}
                      className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-amber-50 hover:border-amber-300 text-[9.5px] font-semibold text-slate-700 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCovariateIds([])}
                    className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-[9.5px] font-medium text-slate-500 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {COVARIATE_CHOICES.map((cov) => {
                  const disabled = cov.id === xId || cov.id === yId;
                  const checked = !disabled && covariateIds.includes(cov.id);
                  return (
                    <label
                      key={cov.id}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] border cursor-pointer ${
                        disabled
                          ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200'
                          : checked
                            ? 'bg-amber-100 border-amber-300 text-amber-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={checked}
                        onChange={() => toggleCovariate(cov.id)}
                        className="w-3 h-3 accent-amber-500"
                      />
                      {cov.label}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Status Banner for fallback / edge cases */}
          {regression.status !== 'ok' && (
            <div
              data-testid="wb-status-banner"
              className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 font-medium"
            >
              {regression.statusMessage ?? `Model status: ${regression.status}`}
            </div>
          )}

          {/* R2 Live Statistical Readout */}
          <div
            data-testid="wb-stats-summary"
            className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-50 border border-slate-200/90 p-2 text-center"
          >
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">N</div>
              <div data-testid="wb-stat-n" className="text-xs font-extrabold text-slate-900 tabular-nums">
                {regression.n.toLocaleString()}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">Slope (β₁)</div>
              <div data-testid="wb-stat-slope" className="text-xs font-extrabold text-slate-900 tabular-nums">
                {fmtStat(regression.slope)}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">Intercept</div>
              <div data-testid="wb-stat-intercept" className="text-xs font-extrabold text-slate-900 tabular-nums">
                {fmtStat(regression.intercept)}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">R²</div>
              <div data-testid="wb-stat-r2" className="text-xs font-extrabold text-amber-700 tabular-nums">
                {regression.r2 !== null && Number.isFinite(regression.r2)
                  ? `${(regression.r2 * 100).toFixed(2)}%`
                  : '—'}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">Pearson r</div>
              <div data-testid="wb-stat-pearson" className="text-xs font-bold text-slate-800 tabular-nums">
                {fmtStat(regression.pearsonR, 3)}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">Spearman ρ</div>
              <div data-testid="wb-stat-spearman" className="text-xs font-bold text-slate-800 tabular-nums">
                {fmtStat(regression.spearmanR, 3)}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">Std Error</div>
              <div data-testid="wb-stat-se" className="text-xs font-bold text-slate-800 tabular-nums">
                {fmtStat(regression.standardError)}
              </div>
            </div>
            <div className="bg-white rounded-lg p-1.5 border border-slate-100">
              <div className="text-[9px] uppercase text-slate-400 font-semibold">p-value</div>
              <div
                data-testid="wb-stat-pvalue"
                className={`text-xs font-extrabold tabular-nums ${
                  regression.pValue !== null && regression.pValue < 0.05
                    ? 'text-emerald-700'
                    : 'text-slate-700'
                }`}
              >
                {fmtPValue(regression.pValue)}
              </div>
            </div>
          </div>

          {/* Predictor R² Decomposition Table (Multivariate OLS) */}
          {r2Decomposition && (
            <div
              data-testid="wb-r2-decomposition"
              className="rounded-xl border border-amber-200/90 bg-amber-50/40 overflow-hidden"
            >
              <div className="px-2.5 py-1.5 bg-amber-100/60 border-b border-amber-200/70 flex items-center justify-between text-[10px]">
                <span className="font-bold text-amber-950">
                  R² Decomposition: Does {xConfig.shortLabel} hold?
                </span>
                <span className="text-amber-800 font-medium tabular-nums">
                  Same N = {r2Decomposition.n.toLocaleString()}
                </span>
              </div>
              <table className="w-full text-[10px] text-left">
                <thead className="bg-white/70 text-slate-500 uppercase border-b border-amber-100">
                  <tr>
                    <th className="py-1 px-2">Specification</th>
                    <th className="py-1 px-2 text-right">R²</th>
                    <th className="py-1 px-2 text-right">β (X)</th>
                    <th className="py-1 px-2 text-right">p (X)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100/70 bg-white/90 tabular-nums">
                  <tr>
                    <td className="py-1 px-2 text-slate-700 font-medium truncate max-w-[175px]">
                      1. {xConfig.shortLabel} alone
                    </td>
                    <td className="py-1 px-2 text-right font-bold text-slate-900">
                      {r2Decomposition.bivR2 !== null
                        ? `${(r2Decomposition.bivR2 * 100).toFixed(2)}%`
                        : '—'}
                    </td>
                    <td className="py-1 px-2 text-right">{fmtStat(r2Decomposition.bivSlope)}</td>
                    <td
                      className={`py-1 px-2 text-right font-semibold ${
                        r2Decomposition.bivPValue !== null && r2Decomposition.bivPValue < 0.05
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {fmtPValue(r2Decomposition.bivPValue)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 px-2 text-slate-600 truncate max-w-[175px]">
                      2. Controls only ({r2Decomposition.ctrlCount} vars, no X)
                    </td>
                    <td className="py-1 px-2 text-right font-semibold text-slate-700">
                      {r2Decomposition.ctrlR2 !== null
                        ? `${(r2Decomposition.ctrlR2 * 100).toFixed(2)}%`
                        : '—'}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-400">—</td>
                    <td className="py-1 px-2 text-right text-slate-400">—</td>
                  </tr>
                  <tr>
                    <td className="py-1 px-2 text-slate-800 font-semibold truncate max-w-[175px]">
                      3. Full model (X + controls)
                    </td>
                    <td className="py-1 px-2 text-right font-bold text-slate-900">
                      {r2Decomposition.fullR2 !== null
                        ? `${(r2Decomposition.fullR2 * 100).toFixed(2)}%`
                        : '—'}
                    </td>
                    <td className="py-1 px-2 text-right font-semibold">
                      {fmtStat(regression.slope)}
                    </td>
                    <td
                      className={`py-1 px-2 text-right font-bold ${
                        regression.pValue !== null && regression.pValue < 0.05
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {fmtPValue(regression.pValue)}
                    </td>
                  </tr>
                  <tr className="bg-amber-50/90 font-bold">
                    <td className="py-1.5 px-2 text-amber-950">
                      Unique X R² (ΔR² = Full − Ctrls)
                    </td>
                    <td className="py-1.5 px-2 text-right text-amber-800">
                      {r2Decomposition.deltaR2 !== null
                        ? `+${(r2Decomposition.deltaR2 * 100).toFixed(2)}%`
                        : '—'}
                    </td>
                    <td
                      colSpan={2}
                      className="py-1.5 px-2 text-right text-[9.5px] font-semibold text-slate-600"
                    >
                      {r2Decomposition.partialR2 !== null
                        ? `Part. R² ${(r2Decomposition.partialR2 * 100).toFixed(2)}%`
                        : ''}
                      {r2Decomposition.retentionPct !== null
                        ? ` · ${r2Decomposition.retentionPct.toFixed(0)}% of raw R² left`
                        : ''}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Multivariate / Quadratic Terms Table */}
          {regression.status === 'ok' && regression.terms.length > 2 && (
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-[10px] text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-1 px-2">Term</th>
                    <th className="py-1 px-2 text-right">Est.</th>
                    <th className="py-1 px-2 text-right">SE</th>
                    <th className="py-1 px-2 text-right">Part. R²</th>
                    <th className="py-1 px-2 text-right">p</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {regression.terms.map((t, idx) => {
                    const isMainX = model === 'multivariate' && idx === 1 && t.name === 'x';
                    const lookupId = t.name === 'log1p(pop)' ? 'pop' : (t.name as ChoroplethIndicatorId);
                    const friendlyName =
                      t.name === 'Intercept'
                        ? 'Intercept'
                        : isMainX
                          ? `${xConfig.shortLabel} (X)`
                          : t.name === 'log1p(pop)'
                            ? 'Population (log1p)'
                            : INDICATOR_BY_ID[lookupId]?.shortLabel ?? t.name;
                    const termPartialR2 =
                      idx > 0 && Number.isFinite(t.tStat) && regression.dfResidual > 0
                        ? ((t.tStat * t.tStat) / (t.tStat * t.tStat + regression.dfResidual)) * 100
                        : null;

                    return (
                      <tr key={t.name} className={isMainX ? 'bg-amber-50/70' : undefined}>
                        <td
                          className={`py-1 px-2 truncate max-w-[140px] ${
                            isMainX ? 'font-bold text-amber-950' : 'font-semibold text-slate-700'
                          }`}
                        >
                          {friendlyName}
                        </td>
                        <td className="py-1 px-2 text-right">{fmtStat(t.estimate)}</td>
                        <td className="py-1 px-2 text-right text-slate-500">
                          {fmtStat(t.standardError)}
                        </td>
                        <td className="py-1 px-2 text-right text-slate-600">
                          {termPartialR2 !== null ? `${termPartialR2.toFixed(2)}%` : '—'}
                        </td>
                        <td
                          className={`py-1 px-2 text-right font-semibold ${
                            t.pValue < 0.05 ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {fmtPValue(t.pValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Plots & Map Linkage Column */}
        <div className={isRight ? 'space-y-2.5' : 'lg:col-span-7 space-y-2.5'}>
          {/* Plot Tabs */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-semibold">
              <button
                type="button"
                data-testid="wb-tab-scatter"
                onClick={() => setPlotTab('scatter')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  plotTab === 'scatter' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ScatterChart className="w-3 h-3" />
                Scatter
              </button>
              <button
                type="button"
                data-testid="wb-tab-residuals"
                onClick={() => setPlotTab('residuals')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  plotTab === 'residuals' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Residuals
              </button>
              <button
                type="button"
                data-testid="wb-tab-histogram"
                onClick={() => setPlotTab('histogram')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  plotTab === 'histogram' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3 h-3" />
                Histogram
              </button>
              <button
                type="button"
                data-testid="wb-tab-boxplot"
                onClick={() => setPlotTab('boxplot')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  plotTab === 'boxplot' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Box / Quantile
              </button>
            </div>
          </div>

          {/* Active Plot */}
          {plotTab === 'scatter' && (
            <ScatterPlot
              points={dataset.points}
              regression={regression}
              xLabel={xLabel}
              yLabel={yLabel}
              selectedIds={selectedIds}
              hoveredId={hoveredId}
              onHoverPoint={handleHoverPoint}
              onClickPoint={handleClickPoint}
              onBrushSelect={setSelectedIds}
            />
          )}

          {plotTab === 'residuals' && (
            <ResidualsPlot
              points={dataset.points}
              regression={regression}
              selectedIds={selectedIds}
              hoveredId={hoveredId}
              onHoverPoint={handleHoverPoint}
              onClickPoint={handleClickPoint}
            />
          )}

          {plotTab === 'histogram' && (
            <DistributionPlot
              points={dataset.points}
              axis={histAxis}
              onChangeAxis={setHistAxis}
              xLabel={xLabel}
              yLabel={yLabel}
              onSelectBinIds={setSelectedIds}
            />
          )}

          {plotTab === 'boxplot' && (
            <BoxQuantilePlot
              points={dataset.points}
              xLabel={xLabel}
              yLabel={yLabel}
            />
          )}

          {/* R4 Map Linkage Action Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                data-testid="wb-select-outliers"
                onClick={handleSelectOutliers}
                disabled={regression.outlierIds.length === 0}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-40 cursor-pointer flex items-center gap-1 transition"
              >
                <Sparkles className="w-3 h-3" />
                Select Outliers ({regression.outlierIds.length})
              </button>

              <button
                type="button"
                data-testid="wb-filter-map-selection"
                onClick={handleFilterMapToSelection}
                disabled={selectedIds.size === 0 && regression.outlierIds.length === 0}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer flex items-center gap-1 shadow-xs transition"
              >
                <Filter className="w-3 h-3" />
                Filter map to {selectedIds.size > 0 ? `selection (${selectedIds.size})` : 'outliers'}
              </button>

              {(selectedIds.size > 0 || activeSelectionFilter) && (
                <button
                  type="button"
                  data-testid="wb-clear-map-filter"
                  onClick={handleClearMapFilter}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer flex items-center gap-1 transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            {selectedIds.size > 0 && (
              <span className="text-[10px] font-semibold text-blue-700 tabular-nums">
                {selectedIds.size} selected
              </span>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
