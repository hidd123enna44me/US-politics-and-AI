import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe2,
  Layers,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import {
  ATLAS_STATUS_COLORS,
  getIndicatorCoverage,
  INDICATOR_BY_ID,
  INDICATOR_GROUPS,
  INDICATORS,
  POWER_METRIC_LABELS,
  type IndicatorScaleType,
} from '../config/indicators';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  AtlasStatusGroup,
  ChoroplethIndicatorId,
  FilterState,
  OverlayVisibility,
  PinnedTarget,
  PowerMetricId,
} from '../types';
import { computeBoundsZoom, getLevelNoun } from '../utils/aggregation';

interface ControlPanelProps {
  data: LoadedMapData;
  analysisLevel: AnalysisLevel;
  onChangeAnalysisLevel: (level: AnalysisLevel) => void;
  activeIndicator: ChoroplethIndicatorId;
  onChangeIndicator: (id: ChoroplethIndicatorId) => void;
  powerMetric: PowerMetricId;
  onChangePowerMetric: (m: PowerMetricId) => void;
  overlays: OverlayVisibility;
  onToggleOverlay: (key: keyof OverlayVisibility) => void;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  onSearchSelect: (target: PinnedTarget, px: [number, number] | null, zoomK: number) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const LEVEL_OPTIONS: { id: AnalysisLevel; label: string; short: string }[] = [
  { id: 'county', label: 'County', short: '3,142' },
  { id: 'state', label: 'State', short: '51' },
  { id: 'gridRegion', label: 'Grid Region', short: '11' },
  { id: 'cbsa', label: 'Metro Cluster', short: '924' },
];

const SCALE_LABELS: Record<IndicatorScaleType, string> = {
  diverging: 'Diverging',
  sequential: 'Sequential',
  log: 'Logarithmic',
  neutral: 'Neutral',
};

const ATLAS_STATUSES: AtlasStatusGroup[] = [
  'Operational',
  'Under Construction',
  'Permitted',
  'Announced',
  'Cancelled',
];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  data,
  analysisLevel,
  onChangeAnalysisLevel,
  activeIndicator,
  onChangeIndicator,
  powerMetric,
  onChangePowerMetric,
  overlays,
  onToggleOverlay,
  filters,
  onChangeFilters,
  onSearchSelect,
  collapsed,
  onToggleCollapse,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [varSearch, setVarSearch] = useState('');

  // Instant search results across Ballot Measures, Counties, Atlas Projects, States, Grid Regions, and CBSAs
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: {
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      target: PinnedTarget;
      px: [number, number] | null;
      zoomK: number;
    }[] = [];

    for (const m of data.ballotMeasures) {
      if (
        m.municipality.toLowerCase().includes(q) ||
        m.county.toLowerCase().includes(q) ||
        m.target.toLowerCase().includes(q)
      ) {
        results.push({
          id: `bm_${m.id}`,
          title: `${m.municipality}, ${m.state}`,
          subtitle: `${m.title} (${(m.yesPct * 100).toFixed(1)}% Yes)`,
          badge: 'Ballot',
          target: { kind: 'ballotMeasure', measure: m, county: data.countiesByFips[m.fips] },
          px: m.px ?? null,
          zoomK: 7,
        });
      }
      if (results.length >= 4) break;
    }

    for (const c of data.countyList) {
      if (`${c.n}, ${c.s}`.toLowerCase().includes(q) || c.f === q) {
        const feat = data.featureByFips[c.f];
        results.push({
          id: `cnty_${c.f}`,
          title: `${c.n}, ${c.s}`,
          subtitle:
            c.mwT > 0 ? `${c.mwT.toLocaleString('en-US')} MW Â· ${c.bldg} bldgs` : `FIPS ${c.f}`,
          badge: 'County',
          target: { kind: 'county', county: c },
          px: feat ? [feat.cx, feat.cy] : null,
          zoomK: 6.5,
        });
      }
      if (results.length >= 9) break;
    }

    for (const p of data.atlasProjects) {
      if (
        p.name.toLowerCase().includes(q) ||
        (p.operator && p.operator.toLowerCase().includes(q)) ||
        (p.owner && p.owner.toLowerCase().includes(q))
      ) {
        results.push({
          id: `atl_${p.id}`,
          title: p.name,
          subtitle: `${p.statusGroup} Â· ${p.operator || p.owner || 'US'}`,
          badge: 'Project',
          target: {
            kind: 'atlasProject',
            project: p,
            county: p.fips ? data.countiesByFips[p.fips] : undefined,
          },
          px: p.px ?? null,
          zoomK: 8.5,
        });
      }
      if (results.length >= 14) break;
    }

    for (const st of Object.values(data.aggregations.states)) {
      if (st.name.toLowerCase().includes(q) || st.code.toLowerCase() === q) {
        const feat = data.stateFeatureById[st.id];
        const fly = feat ? computeBoundsZoom(feat.bounds, 975, 610, 6) : null;
        results.push({
          id: `st_${st.id}`,
          title: `${st.name} (${st.code})`,
          subtitle: `${st.countyCount} counties Â· ${st.mwT.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW`,
          badge: 'State',
          target: { kind: 'region', unit: st },
          px: fly ? [fly.x, fly.y] : null,
          zoomK: fly ? fly.k : 3.5,
        });
      }
      if (results.length >= 17) break;
    }

    for (const gr of Object.values(data.aggregations.gridRegions)) {
      if (gr.name.toLowerCase().includes(q)) {
        const feat = data.gridRegionFeatureById[gr.id];
        const fly = feat ? computeBoundsZoom(feat.bounds, 975, 610, 4.5) : null;
        results.push({
          id: `gr_${gr.id}`,
          title: gr.name,
          subtitle: `${gr.countyCount} counties Â· ${gr.mwT.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW`,
          badge: 'Grid',
          target: { kind: 'region', unit: gr },
          px: fly ? [fly.x, fly.y] : null,
          zoomK: fly ? fly.k : 2.5,
        });
      }
      if (results.length >= 19) break;
    }

    for (const cb of Object.values(data.aggregations.cbsas)) {
      if (cb.name.toLowerCase().includes(q) || cb.code === q) {
        const feat = data.cbsaFeatureById[cb.id];
        const fly = feat ? computeBoundsZoom(feat.bounds, 975, 610, 8) : null;
        results.push({
          id: `cbsa_${cb.id}`,
          title: cb.name,
          subtitle: `${cb.cbsaType ?? 'CBSA'} Â· ${cb.countyCount} counties Â· ${cb.mwT.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW`,
          badge: 'CBSA',
          target: { kind: 'region', unit: cb },
          px: fly ? [fly.x, fly.y] : null,
          zoomK: fly ? fly.k : 5,
        });
      }
      if (results.length >= 22) break;
    }

    return results;
  }, [searchQuery, data]);

  // Variable search filtering
  const filteredIndicators = useMemo(() => {
    const q = varSearch.trim().toLowerCase();
    if (!q) return INDICATORS;
    return INDICATORS.filter((i) =>
      `${i.id} ${i.label} ${i.shortLabel} ${i.group} ${i.unit} ${i.source} ${i.description}`
        .toLowerCase()
        .includes(q),
    );
  }, [varSearch]);

  const selectValue = filteredIndicators.some((i) => i.id === activeIndicator)
    ? activeIndicator
    : '';

  const indConfig = INDICATOR_BY_ID[activeIndicator];
  const coverage = useMemo(
    () => getIndicatorCoverage(indConfig, analysisLevel, data),
    [indConfig, analysisLevel, data],
  );
  const levelNoun = getLevelNoun(analysisLevel);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        className="fixed top-16 left-3 z-30 flex items-center gap-2 rounded-xl bg-white/95 backdrop-blur-md shadow-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
        title="Expand Indicators & Layers Panel"
      >
        <Layers className="w-4 h-4 text-amber-600" />
        <span>Indicators & Layers</span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
      </button>
    );
  }

  return (
    <aside className="fixed top-16 left-3 bottom-3 z-30 w-[326px] max-w-[calc(100vw-24px)] flex flex-col rounded-2xl bg-white/94 backdrop-blur-md shadow-xl border border-slate-200/90 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-amber-600" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Indicators & Layers
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
          title="Collapse Panel"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto thin-scroll p-3.5 space-y-4 text-xs">
        {/* Search Box */}
        <div className="relative">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              data-testid="sidebar-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search county, state, grid, CBSA, project..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl bg-white shadow-xl border border-slate-200 z-40 divide-y divide-slate-100">
              {searchResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => {
                    onSearchSelect(res.target, res.px, res.zoomK);
                    setSearchQuery('');
                  }}
                  className="w-full text-left px-2.5 py-2 hover:bg-amber-50/70 flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{res.title}</div>
                    <div className="text-[10px] text-slate-500 truncate">{res.subtitle}</div>
                  </div>
                  <span className="shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {res.badge}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Section 0: Analysis Level Switcher (R1) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Analysis Level</span>
            </span>
            <span className="text-[10px] text-slate-400">Geographic Unit</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Analysis Level"
            data-testid="level-switcher"
            className="grid grid-cols-2 gap-1.5"
          >
            {LEVEL_OPTIONS.map((opt) => {
              const active = analysisLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={opt.label}
                  data-testid={`level-btn-${opt.id}`}
                  onClick={() => onChangeAnalysisLevel(opt.id)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`text-[9px] tabular-nums ${
                      active ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {opt.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 1: Base Map Choropleth Indicator (R2) */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Base Indicator
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              {INDICATORS.length} variables
            </span>
          </div>

          {/* Variable Search Filter */}
          <div className="relative flex items-center">
            <Search className="w-3 h-3 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              data-testid="indicator-search-input"
              aria-label="Search variables"
              value={varSearch}
              onChange={(e) => setVarSearch(e.target.value)}
              placeholder="Filter variables (e.g. electricity, CO2, turnout)..."
              className="w-full pl-7 pr-6 py-1 rounded-lg border border-slate-200 bg-slate-50/70 text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {varSearch && (
              <button
                type="button"
                aria-label="Clear variable search"
                onClick={() => setVarSearch('')}
                className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            data-testid="indicator-select"
            value={selectValue}
            onChange={(e) => {
              if (e.target.value) {
                onChangeIndicator(e.target.value as ChoroplethIndicatorId);
              }
            }}
            aria-label={analysisLevel === 'county' ? 'Base County Indicator' : 'Base Indicator'}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 cursor-pointer"
          >
            {filteredIndicators.length === 0 ? (
              <option value="" disabled>
                No matching variables
              </option>
            ) : (
              <>
                {selectValue === '' && (
                  <option value="" disabled>
                    Choose from {filteredIndicators.length} matching variablesâ€¦
                  </option>
                )}
                {INDICATOR_GROUPS.map((grp) => {
                  const grpItems = filteredIndicators.filter((i) => i.group === grp);
                  if (grpItems.length === 0) return null;
                  return (
                    <optgroup key={grp} label={grp}>
                      {grpItems.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.label}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </>
            )}
          </select>

          {filteredIndicators.length === 0 && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-600">
              <span>No variables match your search.</span>
              <button
                type="button"
                onClick={() => setVarSearch('')}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-slate-500">Map Opacity</span>
            <input
              type="range"
              aria-label="Map Opacity"
              min={0.2}
              max={1}
              step={0.05}
              value={filters.choroplethOpacity}
              onChange={(e) =>
                onChangeFilters({ ...filters, choroplethOpacity: parseFloat(e.target.value) })
              }
              className="w-36 accent-slate-700 cursor-pointer"
            />
          </div>

          {/* Indicator Metadata Card (R2) */}
          <div
            data-testid="indicator-metadata"
            className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 space-y-1.5 text-[10.5px]"
          >
            <p className="text-slate-600 leading-snug">{indConfig.description}</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1 border-t border-slate-200/70">
              <div>
                <span className="text-slate-400">Unit: </span>
                <span className="font-semibold text-slate-800">{indConfig.unit}</span>
              </div>
              <div>
                <span className="text-slate-400">Scale: </span>
                <span className="font-semibold text-slate-800">
                  {SCALE_LABELS[indConfig.scaleType]}
                </span>
              </div>
              <div className="col-span-2 truncate">
                <span className="text-slate-400">Source: </span>
                <span className="font-medium text-slate-700">{indConfig.source}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400">Coverage: </span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {coverage.reporting.toLocaleString('en-US')} /{' '}
                  {coverage.total.toLocaleString('en-US')} {levelNoun}
                </span>
              </div>
            </div>
            {indConfig.countyOnly && analysisLevel !== 'county' && (
              <div className="rounded-md bg-amber-50 border border-amber-200 px-2 py-1 text-[10px] text-amber-800">
                County-level metric only â€” switch to County level to view values.
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Overlay Indicator Layers */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Data Center & Thesis Layers
            </span>
            <span className="text-[10px] text-slate-400">Toggle</span>
          </div>

          {/* 1. Power Bubbles */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={overlays.powerBubbles}
                  onChange={() => onToggleOverlay('powerBubbles')}
                  className="rounded border-slate-300 accent-amber-500 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="w-3 h-3 rounded-full bg-amber-500 border border-slate-800 shrink-0" />
                <span className="font-semibold text-slate-800">AI Power Bubbles (MW)</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {data.metadata.powerCounties}
              </span>
            </label>

            {overlays.powerBubbles && (
              <div className="grid grid-cols-2 gap-1 pl-5">
                {(Object.keys(POWER_METRIC_LABELS) as PowerMetricId[]).map((mKey) => (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => onChangePowerMetric(mKey)}
                    className={`px-2 py-1 rounded text-[10px] font-medium text-left truncate cursor-pointer transition ${
                      powerMetric === mKey
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-amber-50'
                    }`}
                  >
                    {mKey === 'mwT'
                      ? 'Total MW'
                      : mKey === 'mwO'
                        ? 'Operating'
                        : mKey === 'mwC'
                          ? 'In Construction'
                          : 'Planned'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. 2026 Local Ballot Measures */}
          <label className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 cursor-pointer hover:bg-rose-50/40">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={overlays.ballotMeasures}
                onChange={() => onToggleOverlay('ballotMeasures')}
                className="rounded border-slate-300 accent-rose-600 w-3.5 h-3.5 cursor-pointer"
              />
              <svg viewBox="0 0 12 12" className="w-3.5 h-3.5 shrink-0">
                <polygon
                  points="6,1 11,10.5 1,10.5"
                  fill="#e11d48"
                  stroke="#881337"
                  strokeWidth="1"
                />
              </svg>
              <span className="font-semibold text-slate-800">2026 Ballot Bans & Caps</span>
            </div>
            <span className="text-[10px] font-semibold text-rose-700 tabular-nums">
              {data.metadata.ballotMeasureCount}
            </span>
          </label>

          {/* 3. Atlas AI Projects */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={overlays.atlasProjects}
                  onChange={() => onToggleOverlay('atlasProjects')}
                  className="rounded border-slate-300 accent-emerald-600 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="w-3 h-3 rounded-full bg-emerald-500 border border-slate-800 shrink-0" />
                <span className="font-semibold text-slate-800">Atlas AI Projects (2026)</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {data.metadata.atlasProjectCount}
              </span>
            </label>

            {overlays.atlasProjects && (
              <div className="flex flex-wrap gap-1 pl-5">
                {ATLAS_STATUSES.map((st) => {
                  const active = filters.atlasStatuses[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          atlasStatuses: { ...filters.atlasStatuses, [st]: !active },
                        })
                      }
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer transition ${
                        active
                          ? 'bg-white border-slate-300 text-slate-800 shadow-2xs'
                          : 'bg-slate-100 border-transparent text-slate-400 opacity-60'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: ATLAS_STATUS_COLORS[st] }}
                      />
                      {st}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. IM3 Campuses */}
          <label className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 cursor-pointer hover:bg-purple-50/40">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={overlays.im3Campuses}
                onChange={() => onToggleOverlay('im3Campuses')}
                className="rounded border-slate-300 accent-purple-600 w-3.5 h-3.5 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rotate-45 bg-purple-600 border border-white shrink-0" />
              <span className="font-semibold text-slate-800">IM3 Data Center Campuses</span>
            </div>
            <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
              {data.metadata.im3CampusCount}
            </span>
          </label>

          {/* 5. IM3 Buildings */}
          <label className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 cursor-pointer hover:bg-indigo-50/40">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={overlays.im3Buildings}
                onChange={() => onToggleOverlay('im3Buildings')}
                className="rounded border-slate-300 accent-indigo-600 w-3.5 h-3.5 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 border border-white shrink-0" />
              <span className="font-semibold text-slate-800">IM3 Facility Buildings</span>
            </div>
            <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
              {data.metadata.im3BuildingCount.toLocaleString('en-US')}
            </span>
          </label>

          {/* 5b. IM3 Point Facilities */}
          <label className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 cursor-pointer hover:bg-cyan-50/40">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(overlays.im3Points)}
                onChange={() => onToggleOverlay('im3Points')}
                className="rounded border-slate-300 accent-cyan-600 w-3.5 h-3.5 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 border border-slate-900 shrink-0" />
              <span className="font-semibold text-slate-800">IM3 Point Facilities</span>
            </div>
            <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
              {data.metadata.im3PointCount ?? data.im3Points.length}
            </span>
          </label>

          {/* 6. Hub Labels */}
          <label className="flex items-center justify-between px-1 py-0.5 cursor-pointer">
            <div className="flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={overlays.hubLabels}
                onChange={() => onToggleOverlay('hubLabels')}
                className="rounded border-slate-300 accent-slate-700 w-3.5 h-3.5 cursor-pointer"
              />
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-medium">Show Top Gigawatt Hub Labels</span>
            </div>
          </label>
        </div>

        {/* Section 3: Cross-Filters */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Study Filters
            </span>
            {(filters.gridRegion !== 'ALL' ||
              filters.minMw > 0 ||
              filters.operator !== 'ALL') && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    gridRegion: 'ALL',
                    minMw: 0,
                    operator: 'ALL',
                  })
                }
                className="text-[10px] font-semibold text-amber-700 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-medium text-slate-600 flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-500" />
              Grid Region (ISO / RTO)
            </label>
            <select
              value={filters.gridRegion}
              onChange={(e) => onChangeFilters({ ...filters, gridRegion: e.target.value })}
              aria-label="Filter by Grid Region"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 cursor-pointer"
            >
              <option value="ALL">All U.S. Grid Regions</option>
              {data.metadata.gridRegions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-600">
              <span>Min Power Bubble Threshold</span>
              <span className="font-bold text-slate-800 tabular-nums">{filters.minMw} MW</span>
            </div>
            <input
              type="range"
              aria-label="Min Power Bubble Threshold"
              min={0}
              max={2000}
              step={50}
              value={filters.minMw}
              onChange={(e) =>
                onChangeFilters({ ...filters, minMw: parseInt(e.target.value, 10) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-600">
              <span>Min Population</span>
              <span className="font-bold text-slate-800 tabular-nums">{filters.minPop.toLocaleString()}</span>
            </div>
            <input type="range" aria-label="Min Population" min={0} max={1000000} step={10000} value={filters.minPop} onChange={(e) => onChangeFilters({ ...filters, minPop: parseInt(e.target.value, 10) })} className="w-full accent-sky-600 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-600">
              <span>Min Pop. Density (per sq mi)</span>
              <span className="font-bold text-slate-800 tabular-nums">{filters.minPopDens.toLocaleString()}</span>
            </div>
            <input type="range" aria-label="Min Pop. Density (per sq mi)" min={0} max={2000} step={10} value={filters.minPopDens} onChange={(e) => onChangeFilters({ ...filters, minPopDens: parseInt(e.target.value, 10) })} className="w-full accent-sky-600 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-medium text-slate-600">
              Hyperscaler / Facility Operator
            </label>
            <select
              value={filters.operator}
              onChange={(e) => onChangeFilters({ ...filters, operator: e.target.value })}
              aria-label="Filter by Operator"
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 cursor-pointer"
            >
              <option value="ALL">All Operators</option>
              {data.metadata.topOperators.map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </aside>
  );
};
