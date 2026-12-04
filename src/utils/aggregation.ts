import type { GeoUnitGeom, LoadedMapData } from '../hooks/useMapData';
import type {
  AggregatedUnitRecord,
  AnalysisLevel,
  CountyRecord,
  ExtendedAggregationLevel,
  GeoUnitBase,
  MetadataSummary,
} from '../types';

export function isCountyRecord(u: GeoUnitBase): u is CountyRecord {
  return 'f' in u;
}

export function isAggregatedUnit(u: GeoUnitBase): u is AggregatedUnitRecord {
  return 'countyFips' in u;
}

export function getUnitId(u: GeoUnitBase): string {
  if (isCountyRecord(u)) return u.f;
  if (isAggregatedUnit(u)) return u.id;
  return '';
}

export function getUnitDisplayName(u: GeoUnitBase): string {
  if (isCountyRecord(u)) return `${u.n}, ${u.s}`;
  if (isAggregatedUnit(u)) {
    return u.level === 'state' ? `${u.name} (${u.code})` : u.name;
  }
  return '';
}

export function getUnitSublabel(u: GeoUnitBase): string {
  if (isCountyRecord(u)) {
    return `FIPS ${u.f} · ${u.regM}`;
  }
  if (isAggregatedUnit(u)) {
    return `${u.countyCount} counties · ${u.powerCountyCount} w/ power`;
  }
  return '';
}

export function getLevelLabel(level: ExtendedAggregationLevel): string {
  switch (level) {
    case 'county':
      return 'County';
    case 'state':
      return 'State';
    case 'gridRegion':
      return 'Grid Region';
    case 'cbsa':
      return 'Metro Cluster';
    case 'ruccTier':
      return 'Urban / Rural Tier';
    case 'censusDivision':
      return 'Census Division';
  }
}

export function getLevelNoun(level: ExtendedAggregationLevel): string {
  switch (level) {
    case 'county':
      return 'counties';
    case 'state':
      return 'states';
    case 'gridRegion':
      return 'grid regions';
    case 'cbsa':
      return 'CBSAs';
    case 'ruccTier':
      return 'tiers';
    case 'censusDivision':
      return 'divisions';
  }
}

export function getAggregationsBucket(
  data: LoadedMapData,
  level: Exclude<ExtendedAggregationLevel, 'county'>,
): Record<string, AggregatedUnitRecord> {
  switch (level) {
    case 'state':
      return data.aggregations.states;
    case 'gridRegion':
      return data.aggregations.gridRegions;
    case 'cbsa':
      return data.aggregations.cbsas;
    case 'ruccTier':
      return data.aggregations.ruccTiers;
    case 'censusDivision':
      return data.aggregations.censusDivisions;
  }
}

export function getUnitsForLevel(
  data: LoadedMapData,
  level: ExtendedAggregationLevel,
): GeoUnitBase[] {
  if (level === 'county') return data.countyList;
  return Object.values(getAggregationsBucket(data, level));
}

export function getUnitById(
  data: LoadedMapData,
  level: ExtendedAggregationLevel,
  id: string,
): GeoUnitBase | undefined {
  if (level === 'county') return data.countiesByFips[id];
  return getAggregationsBucket(data, level)[id];
}

export function getFeaturesForLevel(
  data: LoadedMapData,
  level: AnalysisLevel,
): GeoUnitGeom[] {
  switch (level) {
    case 'county':
      return data.countyFeatures;
    case 'state':
      return data.stateFeatures;
    case 'gridRegion':
      return data.gridRegionFeatures;
    case 'cbsa':
      return data.cbsaFeatures;
  }
}

export function getFeatureById(
  data: LoadedMapData,
  level: AnalysisLevel,
  id: string,
): GeoUnitGeom | undefined {
  switch (level) {
    case 'county':
      return data.featureByFips[id];
    case 'state':
      return data.stateFeatureById[id];
    case 'gridRegion':
      return data.gridRegionFeatureById[id];
    case 'cbsa':
      return data.cbsaFeatureById[id];
  }
}

export function getCountiesForUnit(
  data: LoadedMapData,
  unit: AggregatedUnitRecord,
): CountyRecord[] {
  const out: CountyRecord[] = [];
  for (const fips of unit.countyFips) {
    const c = data.countiesByFips[fips];
    if (c) out.push(c);
  }
  return out;
}

const INDICATOR_TO_COVERAGE_KEY: Record<string, string> = {
  b26_ds: 'b26',
  h26_ds: 'h26',
  s26_ds: 's26',
  g26_ds: 'g26',
  h22_ds: 'h22',
  p24_ds: 'p24',
  p20_ds: 'p20',
};

export function mapIndicatorToCoverageKey(coverageKey: string): string {
  return INDICATOR_TO_COVERAGE_KEY[coverageKey] ?? coverageKey;
}

export function getReportingCount(
  unit: GeoUnitBase,
  coverageKey: string,
  metadata?: MetadataSummary,
): number | null {
  const mappedKey = mapIndicatorToCoverageKey(coverageKey);
  if (isAggregatedUnit(unit)) {
    if (mappedKey === 'countyCount') return unit.countyCount;
    return unit.reportingCounts[mappedKey] ?? unit.countyCount;
  }
  if (metadata) {
    if (mappedKey === 'countyCount') return metadata.countyCount;
    return metadata.coverage[mappedKey] ?? null;
  }
  return null;
}

export function computeBoundsZoom(
  bounds: [[number, number], [number, number]],
  viewW = 975,
  viewH = 610,
  maxK = 10,
): { x: number; y: number; k: number } {
  const [[x0, y0], [x1, y1]] = bounds;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const dx = Math.max(12, x1 - x0);
  const dy = Math.max(12, y1 - y0);
  const k = Math.max(1, Math.min(maxK, 0.78 / Math.max(dx / viewW, dy / viewH)));
  return {
    x: Number.isFinite(cx) ? cx : viewW / 2,
    y: Number.isFinite(cy) ? cy : viewH / 2,
    k: Number.isFinite(k) ? k : 1,
  };
}

export function unitPopStats(data: LoadedMapData, u: GeoUnitBase): { pop: number; dens: number } {
  if (isCountyRecord(u)) return { pop: u.pop ?? 0, dens: u.popDens ?? 0 };
  let pop = 0;
  let area = 0;
  if (isAggregatedUnit(u)) {
    for (const f of u.countyFips) {
      const c = data.countiesByFips[f];
      if (c) {
        pop += c.pop ?? 0;
        area += c.areaSqMi ?? 0;
      }
    }
  }
  return { pop, dens: area > 0 ? pop / area : 0 };
}

export function passesPopFilter(
  data: LoadedMapData,
  u: GeoUnitBase,
  minPop: number,
  minDens: number,
): boolean {
  if (minPop <= 0 && minDens <= 0) return true;
  const s = unitPopStats(data, u);
  return s.pop >= minPop && s.dens >= minDens;
}
