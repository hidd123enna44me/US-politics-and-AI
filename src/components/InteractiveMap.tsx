import React, { useEffect, useMemo, useRef, useState } from 'react';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, type ZoomBehavior, type D3ZoomEvent } from 'd3-zoom';
import {
  ATLAS_STATUS_COLORS,
  getIndicatorDomain,
  INDICATOR_BY_ID,
  TOP_HUB_CALLOUTS,
} from '../config/indicators';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  ChoroplethIndicatorId,
  FilterState,
  GeoUnitBase,
  HoverTarget,
  OverlayVisibility,
  PinnedTarget,
  PowerMetricId,
} from '../types';
import {
  getAggregationsBucket,
  getFeatureById,
  getFeaturesForLevel,
  passesPopFilter,
} from '../utils/aggregation';

export interface ZoomCommand {
  x: number;
  y: number;
  k: number;
  seq: number;
}

interface InteractiveMapProps {
  data: LoadedMapData;
  analysisLevel: AnalysisLevel;
  activeIndicator: ChoroplethIndicatorId;
  powerMetric: PowerMetricId;
  overlays: OverlayVisibility;
  filters: FilterState;
  pinnedTarget: PinnedTarget | null;
  externalHover?: { level: AnalysisLevel; id: string } | null;
  selectionFilter?: { level: AnalysisLevel; ids: Set<string>; label?: string } | null;
  zoomCommand: ZoomCommand | null;
  zoomStepCommand: { delta: number; seq: number } | null;
  onHover: (target: HoverTarget | null) => void;
  onSelect: (target: PinnedTarget) => void;
  onZoomChange?: (k: number) => void;
}

const VIEW_W = 975;
const VIEW_H = 610;

interface ChoroplethLayerProps {
  data: LoadedMapData;
  analysisLevel: AnalysisLevel;
  activeIndicator: ChoroplethIndicatorId;
  gridRegion: string;
  choroplethOpacity: number;
  minPop: number;
  minPopDens: number;
  selectionIds: Set<string> | null;
  onHoverUnit: (id: string, x: number, y: number) => void;
  onLeave: () => void;
  onClickUnit: (id: string) => void;
}

const LEVEL_STROKE: Record<
  AnalysisLevel,
  { stroke: string; strokeWidth: number; strokeOpacity: number }
> = {
  county: { stroke: '#ffffff', strokeWidth: 0.28, strokeOpacity: 0.75 },
  state: { stroke: '#ffffff', strokeWidth: 0.7, strokeOpacity: 0.85 },
  gridRegion: { stroke: '#1e293b', strokeWidth: 0.95, strokeOpacity: 0.8 },
  cbsa: { stroke: '#ffffff', strokeWidth: 0.45, strokeOpacity: 0.85 },
};

const ChoroplethLayer = React.memo<ChoroplethLayerProps>(
  ({
    data,
    analysisLevel,
    activeIndicator,
    gridRegion,
    choroplethOpacity,
    minPop,
    minPopDens,
    selectionIds,
    onHoverUnit,
    onLeave,
    onClickUnit,
  }) => {
    const config = INDICATOR_BY_ID[activeIndicator];
    const domain = getIndicatorDomain(config, analysisLevel);
    const hasRegionFilter = gridRegion !== 'ALL';

    const features = useMemo(
      () => getFeaturesForLevel(data, analysisLevel),
      [data, analysisLevel],
    );

    const unitLookup = useMemo<Record<string, GeoUnitBase>>(() => {
      if (analysisLevel === 'county') return data.countiesByFips;
      return getAggregationsBucket(data, analysisLevel);
    }, [data, analysisLevel]);

    const matchingUnitIds = useMemo<Set<string> | null>(() => {
      if (!hasRegionFilter) return null;
      const set = new Set<string>();
      if (analysisLevel === 'county') {
        for (const c of data.countyList) {
          if (c.regM === gridRegion) set.add(c.f);
        }
      } else if (analysisLevel === 'gridRegion') {
        set.add(gridRegion);
      } else {
        const bucket = getAggregationsBucket(data, analysisLevel);
        for (const [id, unit] of Object.entries(bucket)) {
          if (unit.countyFips.some((f) => data.countiesByFips[f]?.regM === gridRegion)) {
            set.add(id);
          }
        }
      }
      return set;
    }, [hasRegionFilter, analysisLevel, gridRegion, data]);

    const { stroke, strokeWidth, strokeOpacity } = LEVEL_STROKE[analysisLevel];

    return (
      <g className="counties-layer" data-testid="choropleth-layer">
        {features.map((feat) => {
          const unit = unitLookup[feat.id];
          const val = unit ? config.getValue(unit) : null;
          const fill = config.getColor(val, domain);
          const matchesRegion = !matchingUnitIds || matchingUnitIds.has(feat.id);
          const passes = unit ? passesPopFilter(data, unit, minPop, minPopDens) : true;
          const matchesSelection = !selectionIds || selectionIds.has(feat.id);
          const fillOpacity = !matchesSelection
            ? 0.06
            : !passes
              ? 0.04
              : matchesRegion
                ? choroplethOpacity
                : 0.14;
          const isSelectedUnit = Boolean(selectionIds && selectionIds.has(feat.id));

          return (
            <path
              key={`${analysisLevel}_${feat.id}`}
              data-unit-id={feat.id}
              data-selected={isSelectedUnit ? 'true' : undefined}
              d={feat.d}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke={isSelectedUnit ? '#2563eb' : stroke}
              strokeWidth={isSelectedUnit ? Math.max(strokeWidth * 2, 0.9) : strokeWidth}
              strokeOpacity={isSelectedUnit ? 0.95 : strokeOpacity}
              className="cursor-pointer transition-opacity duration-150"
              onPointerEnter={(e) => onHoverUnit(feat.id, e.clientX, e.clientY)}
              onPointerMove={(e) => onHoverUnit(feat.id, e.clientX, e.clientY)}
              onPointerLeave={onLeave}
              onClick={(e) => {
                e.stopPropagation();
                onClickUnit(feat.id);
              }}
            />
          );
        })}
      </g>
    );
  },
);
ChoroplethLayer.displayName = 'ChoroplethLayer';

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  data,
  analysisLevel,
  activeIndicator,
  powerMetric,
  overlays,
  filters,
  pinnedTarget,
  externalHover,
  selectionFilter,
  zoomCommand,
  zoomStepCommand,
  onHover,
  onSelect,
  onZoomChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gRef = useRef<SVGGElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  const [zoomK, setZoomK] = useState<number>(1);
  const [hoveredHighlight, setHoveredHighlight] = useState<{
    level: AnalysisLevel;
    id: string;
  } | null>(null);

  // Clear hover highlight if analysis level changes
  useEffect(() => {
    setHoveredHighlight(null);
  }, [analysisLevel]);

  // Initialize d3-zoom once
  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const svgEl = select(svgRef.current);
    const gEl = select(gRef.current);

    const zb = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 24])
      .translateExtent([
        [-120, -80],
        [VIEW_W + 120, VIEW_H + 80],
      ])
      .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
        gEl.attr('transform', event.transform.toString());
        const nextK = event.transform.k;
        setZoomK(nextK);
        onZoomChangeRef.current?.(nextK);
      });

    svgEl.call(zb);
    zoomBehaviorRef.current = zb;

    return () => {
      svgEl.on('.zoom', null);
    };
  }, []);

  // Execute programmatic zoom fly-to commands (Quick-Jumps, Search, Drill-Down)
  useEffect(() => {
    if (!zoomCommand || !svgRef.current || !zoomBehaviorRef.current) return;
    const svgEl = select(svgRef.current);
    const { x, y, k } = zoomCommand;
    const transform =
      k <= 1.01
        ? zoomIdentity
        : zoomIdentity
            .translate(VIEW_W / 2, VIEW_H / 2)
            .scale(k)
            .translate(-x, -y);

    svgEl.transition().duration(550).call(zoomBehaviorRef.current.transform, transform);
  }, [zoomCommand]);

  // Execute + / - zoom button steps
  useEffect(() => {
    if (!zoomStepCommand || !svgRef.current || !zoomBehaviorRef.current) return;
    const svgEl = select(svgRef.current);
    if (zoomStepCommand.delta === 0) {
      svgEl.transition().duration(450).call(zoomBehaviorRef.current.transform, zoomIdentity);
    } else {
      const factor = zoomStepCommand.delta > 0 ? 1.65 : 1 / 1.65;
      svgEl.transition().duration(250).call(zoomBehaviorRef.current.scaleBy, factor);
    }
  }, [zoomStepCommand]);

  // Scale factor so markers stay sharp and readable across all zoom levels
  const invScale = 1 / Math.pow(zoomK, 0.58);

  // Filtered Power Bubbles (sorted descending so small bubbles render on top)
  const powerBubbles = useMemo(() => {
    if (!overlays.powerBubbles) return [];
    const list: { county: (typeof data.countyList)[number]; mw: number; cx: number; cy: number }[] =
      [];
    for (const c of data.countyList) {
      const mw = c[powerMetric];
      if (!mw || mw <= 0 || mw < filters.minMw) continue;
      if (filters.gridRegion !== 'ALL' && c.regM !== filters.gridRegion) continue;
      const feat = data.featureByFips[c.f];
      if (!feat) continue;
      list.push({ county: c, mw, cx: feat.cx, cy: feat.cy });
    }
    list.sort((a, b) => b.mw - a.mw);
    return list;
  }, [data, overlays.powerBubbles, powerMetric, filters.minMw, filters.gridRegion]);

  // Filtered IM3 Buildings
  const visibleBuildings = useMemo(() => {
    if (!overlays.im3Buildings) return [];
    return data.im3Buildings.filter((b) => {
      if (!b.px) return false;
      if (filters.gridRegion !== 'ALL' && b.regM !== filters.gridRegion) return false;
      if (filters.operator !== 'ALL' && b.operator !== filters.operator) return false;
      return true;
    });
  }, [data.im3Buildings, overlays.im3Buildings, filters.gridRegion, filters.operator]);

  // Filtered IM3 Campuses
  const visibleCampuses = useMemo(() => {
    if (!overlays.im3Campuses) return [];
    return data.im3Campuses.filter((c) => {
      if (!c.px) return false;
      if (filters.gridRegion !== 'ALL' && c.regM !== filters.gridRegion) return false;
      if (filters.operator !== 'ALL' && c.operator !== filters.operator) return false;
      return true;
    });
  }, [data.im3Campuses, overlays.im3Campuses, filters.gridRegion, filters.operator]);

  // Filtered IM3 Point Facilities (105 unmerged points)
  const visibleIm3Points = useMemo(() => {
    if (!overlays.im3Points) return [];
    return data.im3Points.filter((pt) => {
      if (!pt.px) return false;
      if (filters.gridRegion !== 'ALL' && pt.regM !== filters.gridRegion) return false;
      if (filters.operator !== 'ALL' && pt.operator !== filters.operator) return false;
      return true;
    });
  }, [data.im3Points, overlays.im3Points, filters.gridRegion, filters.operator]);

  // Filtered Atlas AI Projects
  const visibleAtlas = useMemo(() => {
    if (!overlays.atlasProjects) return [];
    return data.atlasProjects.filter((p) => {
      if (!p.px) return false;
      if (!filters.atlasStatuses[p.statusGroup]) return false;
      if (filters.gridRegion !== 'ALL' && p.regM !== filters.gridRegion) return false;
      if (filters.operator !== 'ALL' && p.operator !== filters.operator) return false;
      return true;
    });
  }, [
    data.atlasProjects,
    overlays.atlasProjects,
    filters.atlasStatuses,
    filters.gridRegion,
    filters.operator,
  ]);

  // Filtered 2026 Ballot Measures
  const visibleBallots = useMemo(() => {
    if (!overlays.ballotMeasures) return [];
    return data.ballotMeasures.filter((m) => Boolean(m.px));
  }, [data.ballotMeasures, overlays.ballotMeasures]);

  const handleHoverUnit = (id: string, x: number, y: number) => {
    setHoveredHighlight({ level: analysisLevel, id });
    if (analysisLevel === 'county') {
      const county = data.countiesByFips[id];
      if (county) {
        const passes = passesPopFilter(data, county, filters.minPop, filters.minPopDens);
        onHover({ kind: 'county', county, x, y, excludedByFilter: !passes });
      }
    } else {
      const unit = getAggregationsBucket(data, analysisLevel)[id];
      if (unit) {
        const passes = passesPopFilter(data, unit, filters.minPop, filters.minPopDens);
        onHover({ kind: 'region', unit, x, y, excludedByFilter: !passes });
      }
    }
  };

  const handleLeave = () => {
    setHoveredHighlight(null);
    onHover(null);
  };

  const handleClickUnit = (id: string) => {
    if (analysisLevel === 'county') {
      const county = data.countiesByFips[id];
      if (county) onSelect({ kind: 'county', county });
    } else {
      const unit = getAggregationsBucket(data, analysisLevel)[id];
      if (unit) onSelect({ kind: 'region', unit });
    }
  };

  const effectiveHover = externalHover ?? hoveredHighlight;
  const hoverFeature = effectiveHover
    ? getFeatureById(data, effectiveHover.level, effectiveHover.id) ?? null
    : null;
  const activeSelectionIds =
    selectionFilter && selectionFilter.level === analysisLevel ? selectionFilter.ids : null;

  const pinnedFeature = (() => {
    if (!pinnedTarget) return null;
    if (pinnedTarget.kind === 'county') {
      return data.featureByFips[pinnedTarget.county.f] ?? null;
    }
    if (pinnedTarget.kind === 'region') {
      if (pinnedTarget.unit.level !== analysisLevel) return null;
      return getFeatureById(data, analysisLevel, pinnedTarget.unit.id) ?? null;
    }
    return pinnedTarget.county ? (data.featureByFips[pinnedTarget.county.f] ?? null) : null;
  })();

  return (
    <svg
      ref={svgRef}
      data-testid="map-svg"
      aria-label="Interactive US Data Center and Elections Map"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-full bg-[#e9eff5] block touch-none"
      onClick={() => onHover(null)}
    >
      <g ref={gRef}>
        {/* Nation outer drop shadow / base */}
        <path
          d={data.nationOutlineD}
          fill="#f8fafc"
          stroke="#94a3b8"
          strokeWidth={0.9 * invScale}
        />

        {/* Non-CBSA Rural Backdrop (outside choropleth-layer to preserve path counts & fills) */}
        {analysisLevel === 'cbsa' && data.nonCbsaOutlineD && (
          <path
            d={data.nonCbsaOutlineD}
            fill="#cbd5e1"
            fillOpacity={0.55}
            stroke="#94a3b8"
            strokeWidth={0.4 * invScale}
            className="non-cbsa-backdrop"
            pointerEvents="none"
          />
        )}

        {/* Base Multi-Level Choropleth */}
        <ChoroplethLayer
          data={data}
          analysisLevel={analysisLevel}
          activeIndicator={activeIndicator}
          gridRegion={filters.gridRegion}
          choroplethOpacity={filters.choroplethOpacity}
          minPop={filters.minPop}
          minPopDens={filters.minPopDens}
          selectionIds={activeSelectionIds}
          onHoverUnit={handleHoverUnit}
          onLeave={handleLeave}
          onClickUnit={handleClickUnit}
        />

        {/* Crisp State Boundaries */}
        <path
          d={data.statesMeshD}
          fill="none"
          stroke="#475569"
          strokeWidth={0.75 * invScale}
          strokeOpacity={analysisLevel === 'gridRegion' ? 0.42 : 0.72}
          pointerEvents="none"
        />

        {/* Dissolved Grid Region Boundaries when viewing Grid Region level */}
        {analysisLevel === 'gridRegion' && data.gridRegionMeshD && (
          <path
            d={data.gridRegionMeshD}
            fill="none"
            stroke="#0f172a"
            strokeWidth={1.15 * invScale}
            strokeOpacity={0.75}
            pointerEvents="none"
          />
        )}

        {/* Hovered Feature Highlight Outline */}
        {hoverFeature && (
          <path
            d={hoverFeature.d}
            fill="none"
            stroke="#0f172a"
            strokeWidth={1.6 * invScale}
            pointerEvents="none"
          />
        )}

        {/* Pinned Feature Highlight Outline */}
        {pinnedFeature && (
          <path
            d={pinnedFeature.d}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={2.2 * invScale}
            pointerEvents="none"
          />
        )}

        {/* Layer 1: ICARUS County Power Bubbles */}
        {overlays.powerBubbles && (
          <g className="power-bubbles-layer">
            {powerBubbles.map(({ county, mw, cx, cy }) => {
              const baseR = Math.max(2.3, Math.min(20, Math.sqrt(mw) * 0.175));
              const r = baseR * invScale;
              return (
                <circle
                  key={`pw_${county.f}`}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="#f59e0b"
                  fillOpacity={0.78}
                  stroke="#1e293b"
                  strokeWidth={0.95 * invScale}
                  className="cursor-pointer hover:fill-amber-400 transition-colors"
                  onPointerEnter={(e) => {
                    setHoveredHighlight({ level: 'county', id: county.f });
                    onHover({
                      kind: 'powerBubble',
                      county,
                      metric: powerMetric,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'powerBubble',
                      county,
                      metric: powerMetric,
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ kind: 'county', county });
                  }}
                />
              );
            })}
          </g>
        )}

        {/* Layer 2: IM3 Individual Data Center Buildings (1,239) */}
        {overlays.im3Buildings && (
          <g className="im3-buildings-layer">
            {visibleBuildings.map((b) => {
              const [px, py] = b.px!;
              return (
                <circle
                  key={b.id}
                  cx={px}
                  cy={py}
                  r={2.1 * invScale}
                  fill="#4f46e5"
                  fillOpacity={0.78}
                  stroke="#ffffff"
                  strokeWidth={0.45 * invScale}
                  className="cursor-pointer"
                  onPointerEnter={(e) => {
                    if (b.fips) setHoveredHighlight({ level: 'county', id: b.fips });
                    onHover({
                      kind: 'im3Building',
                      facility: b,
                      county: b.fips ? data.countiesByFips[b.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'im3Building',
                      facility: b,
                      county: b.fips ? data.countiesByFips[b.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      kind: 'im3Building',
                      facility: b,
                      county: b.fips ? data.countiesByFips[b.fips] : undefined,
                    });
                  }}
                />
              );
            })}
          </g>
        )}

        {/* Layer 2b: Optional IM3 Point Facilities (105 unmerged GPKG points) */}
        {overlays.im3Points && (
          <g className="im3-points-layer">
            {visibleIm3Points.map((pt) => {
              const [px, py] = pt.px!;
              return (
                <circle
                  key={pt.id}
                  cx={px}
                  cy={py}
                  r={2.8 * invScale}
                  fill="#06b6d4"
                  fillOpacity={0.88}
                  stroke="#0f172a"
                  strokeWidth={0.55 * invScale}
                  className="cursor-pointer"
                  onPointerEnter={(e) => {
                    if (pt.fips) setHoveredHighlight({ level: 'county', id: pt.fips });
                    onHover({
                      kind: 'im3Point',
                      facility: pt,
                      county: pt.fips ? data.countiesByFips[pt.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'im3Point',
                      facility: pt,
                      county: pt.fips ? data.countiesByFips[pt.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      kind: 'im3Point',
                      facility: pt,
                      county: pt.fips ? data.countiesByFips[pt.fips] : undefined,
                    });
                  }}
                />
              );
            })}
          </g>
        )}

        {/* Layer 3: IM3 Data Center Campuses (135 diamonds) */}
        {overlays.im3Campuses && (
          <g className="im3-campuses-layer">
            {visibleCampuses.map((c) => {
              const [px, py] = c.px!;
              const size = 5.4 * invScale;
              return (
                <rect
                  key={c.id}
                  x={px - size / 2}
                  y={py - size / 2}
                  width={size}
                  height={size}
                  transform={`rotate(45 ${px} ${py})`}
                  fill="#9333ea"
                  fillOpacity={0.86}
                  stroke="#ffffff"
                  strokeWidth={0.7 * invScale}
                  className="cursor-pointer"
                  onPointerEnter={(e) => {
                    if (c.fips) setHoveredHighlight({ level: 'county', id: c.fips });
                    onHover({
                      kind: 'im3Campus',
                      facility: c,
                      county: c.fips ? data.countiesByFips[c.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'im3Campus',
                      facility: c,
                      county: c.fips ? data.countiesByFips[c.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      kind: 'im3Campus',
                      facility: c,
                      county: c.fips ? data.countiesByFips[c.fips] : undefined,
                    });
                  }}
                />
              );
            })}
          </g>
        )}

        {/* Layer 4: Data Center Atlas AI Projects (466 status-colored points) */}
        {overlays.atlasProjects && (
          <g className="atlas-projects-layer">
            {visibleAtlas.map((p) => {
              const [px, py] = p.px!;
              const color = ATLAS_STATUS_COLORS[p.statusGroup];
              return (
                <circle
                  key={p.id}
                  cx={px}
                  cy={py}
                  r={3.2 * invScale}
                  fill={color}
                  fillOpacity={0.9}
                  stroke="#0f172a"
                  strokeWidth={0.65 * invScale}
                  className="cursor-pointer"
                  onPointerEnter={(e) => {
                    if (p.fips) setHoveredHighlight({ level: 'county', id: p.fips });
                    onHover({
                      kind: 'atlasProject',
                      project: p,
                      county: p.fips ? data.countiesByFips[p.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'atlasProject',
                      project: p,
                      county: p.fips ? data.countiesByFips[p.fips] : undefined,
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      kind: 'atlasProject',
                      project: p,
                      county: p.fips ? data.countiesByFips[p.fips] : undefined,
                    });
                  }}
                />
              );
            })}
          </g>
        )}

        {/* Layer 5: November 2026 Local Data Center Ballot Measures (17 crimson stars/pins) */}
        {overlays.ballotMeasures && (
          <g className="ballot-measures-layer">
            {visibleBallots.map((m) => {
              const [px, py] = m.px!;
              const rOuter = 4.8 * invScale;
              return (
                <g
                  key={m.id}
                  transform={`translate(${px}, ${py})`}
                  className="cursor-pointer"
                  onPointerEnter={(e) => {
                    setHoveredHighlight({ level: 'county', id: m.fips });
                    onHover({
                      kind: 'ballotMeasure',
                      measure: m,
                      county: data.countiesByFips[m.fips],
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onPointerMove={(e) =>
                    onHover({
                      kind: 'ballotMeasure',
                      measure: m,
                      county: data.countiesByFips[m.fips],
                      x: e.clientX,
                      y: e.clientY,
                    })
                  }
                  onPointerLeave={handleLeave}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({
                      kind: 'ballotMeasure',
                      measure: m,
                      county: data.countiesByFips[m.fips],
                    });
                  }}
                >
                  <circle r={rOuter * 1.25} fill="#ffffff" fillOpacity={0.9} pointerEvents="none" />
                  <polygon
                    points={`0,${-rOuter} ${rOuter * 0.86},${rOuter * 0.55} ${-rOuter * 0.86},${rOuter * 0.55}`}
                    fill="#e11d48"
                    stroke="#881337"
                    strokeWidth={0.85 * invScale}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 6: Optional Hub Callout Labels */}
        {overlays.hubLabels && zoomK < 4.5 && (
          <g className="hub-labels-layer" pointerEvents="none">
            {TOP_HUB_CALLOUTS.map((hub) => {
              const feat = data.featureByFips[hub.fips];
              const county = data.countiesByFips[hub.fips];
              if (!feat || !county) return null;
              if (filters.gridRegion !== 'ALL' && county.regM !== filters.gridRegion) return null;
              const tx = feat.cx + hub.dx * invScale;
              const ty = feat.cy + hub.dy * invScale;
              const fontSize = 8.5 * invScale;
              const padX = 4 * invScale;
              const boxW = hub.label.length * fontSize * 0.54 + padX * 2;
              const boxH = 13 * invScale;
              return (
                <g key={`lbl_${hub.fips}`}>
                  <line
                    x1={feat.cx}
                    y1={feat.cy}
                    x2={tx}
                    y2={ty}
                    stroke="#334155"
                    strokeWidth={0.75 * invScale}
                  />
                  <rect
                    x={hub.dx < 0 ? tx - boxW : tx}
                    y={ty - boxH / 2}
                    width={boxW}
                    height={boxH}
                    rx={3 * invScale}
                    fill="#ffffff"
                    fillOpacity={0.92}
                    stroke="#94a3b8"
                    strokeWidth={0.6 * invScale}
                  />
                  <text
                    x={hub.dx < 0 ? tx - boxW / 2 : tx + boxW / 2}
                    y={ty + fontSize * 0.34}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight={700}
                    fill="#0f172a"
                  >
                    {hub.label}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
};


