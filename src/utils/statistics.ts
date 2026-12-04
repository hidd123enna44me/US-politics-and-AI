import type { LoadedMapData } from '../hooks/useMapData.ts';
import type {
  AggregatedUnitRecord,
  ChoroplethIndicatorId,
  CountyRecord,
  FilterState,
  GeoUnitBase,
} from '../types.ts';
import {
  getUnitDisplayName,
  getUnitId,
  getUnitSublabel,
  getUnitsForLevel,
  isAggregatedUnit,
  isCountyRecord,
  passesPopFilter,
} from './aggregation.ts';

// ============================================================================
// Public Contract Types (PROJECT.md § Interface Contracts (1))
// ============================================================================

export type WorkbenchUnitLevel = 'county' | 'state' | 'cbsa';
export type WorkbenchSubsetMode = 'all' | 'dcHost' | 'studyFilters';
export type TransformMode = 'linear' | 'log1p';
export type RegressionModelType =
  | 'ols'
  | 'weighted'
  | 'quadratic'
  | 'logLinear'
  | 'multivariate';

export type RegressionStatus =
  | 'ok'
  | 'empty'
  | 'insufficient_df'
  | 'constant_x'
  | 'constant_y'
  | 'invalid_log_linear_domain'
  | 'singular_matrix';

export interface DatasetBuildOptions {
  level: WorkbenchUnitLevel;
  xId: ChoroplethIndicatorId;
  yId: ChoroplethIndicatorId;
  subset: WorkbenchSubsetMode;
  xTransform: TransformMode;
  yTransform: TransformMode;
  studyFilters: FilterState;
  countyMinPop?: number;
  countyMinPopDens?: number;
  covariateIds?: ChoroplethIndicatorId[];
}

export interface ObservationPoint {
  id: string;
  label: string;
  sublabel: string;
  level: WorkbenchUnitLevel;
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  pop: number;
  isDcHost: boolean;
  covariates?: Record<string, number>;
  unit: CountyRecord | AggregatedUnitRecord;
}

export interface BuiltDataset {
  points: ObservationPoint[];
  totalUnitsInLevel: number;
  subsetCount: number;
  droppedMissing: number;
  droppedInvalidTransform: number;
  xId?: ChoroplethIndicatorId;
  yId?: ChoroplethIndicatorId;
  yTransform?: TransformMode;
}

export interface RegressionTerm {
  name: string;
  estimate: number;
  standardError: number;
  tStat: number;
  pValue: number;
}

export interface RegressionResult {
  status: RegressionStatus;
  statusMessage: string | null;
  model: RegressionModelType;
  n: number;
  dfModel: number;
  dfResidual: number;
  slope: number | null;
  intercept: number | null;
  quadraticTerm: number | null;
  terms: RegressionTerm[];
  r2: number | null;
  adjR2: number | null;
  pearsonR: number | null;
  pearsonP: number | null;
  spearmanR: number | null;
  spearmanP: number | null;
  standardError: number | null;
  slopeStandardError: number | null;
  tStat: number | null;
  pValue: number | null;
  fStat: number | null;
  fPValue: number | null;
  fitted: number[];
  residuals: number[];
  standardizedResiduals: number[];
  outlierIds: string[];
  curvePoints: Array<{ x: number; y: number }>;
}

export interface HistogramBin {
  x0: number;
  x1: number;
  count: number;
  dcHostCount: number;
  ids: string[];
}

export interface QuantileBoxBin {
  binIndex: number;
  label: string;
  xMin: number;
  xMax: number;
  count: number;
  min: number;
  p10: number;
  q1: number;
  median: number;
  q3: number;
  p90: number;
  max: number;
  outlierValues: number[];
  outlierIds: string[];
}

// ============================================================================
// Indicator Extraction (Zero Runtime Dependency on src/config/indicators.ts)
// ============================================================================

export const COUNTY_ONLY_INDICATORS: ReadonlySet<ChoroplethIndicatorId> = new Set<
  ChoroplethIndicatorId
>(['nearestDcKm', 'dcWithin10km', 'rucc']);

export const DEFAULT_COVARIATE_IDS: readonly ChoroplethIndicatorId[] = [
  'pop',
  'popDens',
  'inc',
  'pct65',
  'co2Rate',
];

export const INDICATOR_VALUE_GETTERS: Record<
  ChoroplethIndicatorId,
  (u: GeoUnitBase) => number | null
> = {
  b26_ds: (u) => u.b26?.ds ?? null,
  h26_ds: (u) => u.h26?.ds ?? null,
  s26_ds: (u) => u.s26?.ds ?? null,
  g26_ds: (u) => u.g26?.ds ?? null,
  margin26: (u) => u.margin26 ?? null,
  splitHS26: (u) => u.splitHS26 ?? null,
  splitHG26: (u) => u.splitHG26 ?? null,
  sh2226: (u) => u.sh2226 ?? null,
  sh2426: (u) => u.sh2426 ?? null,
  sh2024: (u) => u.sh2024 ?? null,
  splitH22P20: (u) => u.splitH22P20 ?? null,
  p24_ds: (u) => u.p24?.ds ?? null,
  p20_ds: (u) => u.p20?.ds ?? null,
  h22_ds: (u) => u.h22?.ds ?? null,
  margin24: (u) => u.margin24 ?? null,
  comp24: (u) => u.comp24 ?? null,
  turn26: (u) => u.turn26 ?? null,
  turn24: (u) => u.turn24 ?? null,
  turn22: (u) => u.turn22 ?? null,
  turn20: (u) => u.turn20 ?? null,
  turnChg2226: (u) => u.turnChg2226 ?? null,
  turnChg2024: (u) => u.turnChg2024 ?? null,
  mwT: (u) => u.mwT,
  mwO: (u) => u.mwO,
  mwC: (u) => u.mwC,
  mwP: (u) => u.mwP,
  mwCap: (u) => u.mwCap,
  mwDens: (u) => u.mwDens ?? null,
  mwPlanShare: (u) => u.mwPlanShare ?? null,
  mwOpShare: (u) => u.mwOpShare ?? null,
  pipeRatio: (u) => u.pipeRatio ?? null,
  sqft: (u) => u.sqft,
  bldg: (u) => u.bldg,
  ops: (u) => u.ops,
  atlasN: (u) => u.atlasN,
  nearestDcKm: (u) => (isCountyRecord(u) ? (u.nearestDcKm ?? null) : null),
  dcWithin10km: (u) => (isCountyRecord(u) ? (u.dcWithin10km ?? null) : null),
  aiUserPct: (u) => u.aiUserPct ?? null,
  claudeIdx: (u) => u.claudeIdx ?? null,
  claudeWorkPct: (u) => u.claudeWorkPct ?? null,
  btosAiBizPct: (u) => u.btosAiBizPct ?? null,
  btosGenAiPct: (u) => u.btosGenAiPct ?? null,
  elecRes: (u) => u.elecRes ?? null,
  elecInd: (u) => u.elecInd ?? null,
  elecResChg: (u) => u.elecResChg ?? null,
  elecLoadChg: (u) => u.elecLoadChg ?? null,
  co2Rate: (u) => u.co2Rate ?? null,
  renPct: (u) => u.renPct ?? null,
  droughtD1: (u) => u.droughtD1 ?? null,
  inc: (u) => u.inc ?? null,
  pov: (u) => u.pov ?? null,
  childPov: (u) => u.childPov ?? null,
  popG: (u) => u.popG ?? null,
  mig: (u) => u.mig ?? null,
  intlMig: (u) => u.intlMig ?? null,
  natChg: (u) => u.natChg ?? null,
  popDens: (u) => u.popDens ?? null,
  medAge: (u) => u.medAge ?? null,
  pct65: (u) => u.pct65 ?? null,
  gqPct: (u) => u.gqPct ?? null,
  pctBach: (u) => u.pctBach ?? null,
  pctSomeColl: (u) => u.pctSomeColl ?? null,
  pct18_24: (u) => u.pct18_24 ?? null,
  pct25_44: (u) => u.pct25_44 ?? null,
  pctBroadband: (u) => u.pctBroadband ?? null,
  unemp23: (u) => u.unemp23 ?? null,
  rucc: (u) => (isCountyRecord(u) ? (u.rucc ?? null) : null),
  pop: (u) => u.pop ?? null,
  none: () => null,
};

export function getIndicatorValue(
  unit: GeoUnitBase,
  id: ChoroplethIndicatorId,
): number | null {
  const getter = INDICATOR_VALUE_GETTERS[id];
  if (!getter) return null;
  const val = getter(unit);
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

// ============================================================================
// Subset & Transformation Helpers
// ============================================================================

export function isDcHostUnit(unit: CountyRecord | AggregatedUnitRecord): boolean {
  if (isCountyRecord(unit)) {
    return (
      (unit.mwT ?? 0) > 0 ||
      (unit.bldg ?? 0) > 0 ||
      (unit.atlasN ?? 0) > 0 ||
      (unit.campN ?? 0) > 0 ||
      (unit.im3Pts ?? 0) > 0
    );
  }
  if (isAggregatedUnit(unit)) {
    return (unit.dcCountyCount ?? 0) > 0;
  }
  return false;
}

export function transformValue(value: number, mode: TransformMode): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (mode === 'linear') {
    return value === 0 ? 0 : value;
  }
  // mode === 'log1p'
  if (value <= -1) return null;
  const out = Math.log1p(value);
  if (!Number.isFinite(out)) return null;
  return out === 0 ? 0 : out;
}

export function buildRegressionDataset(
  data: LoadedMapData,
  options: DatasetBuildOptions,
): BuiltDataset {
  const rawUnits = getUnitsForLevel(data, options.level) as Array<
    CountyRecord | AggregatedUnitRecord
  >;
  const totalUnitsInLevel = rawUnits.length;

  let subsetCount = 0;
  let droppedMissing = 0;
  let droppedInvalidTransform = 0;
  const points: ObservationPoint[] = [];

  const covCandidateSet = new Set<ChoroplethIndicatorId>();
  for (const c of DEFAULT_COVARIATE_IDS) {
    if (c !== 'none' && c !== options.xId && c !== options.yId) {
      covCandidateSet.add(c);
    }
  }
  if (options.covariateIds) {
    for (const c of options.covariateIds) {
      if (c !== 'none' && c !== options.xId && c !== options.yId) {
        covCandidateSet.add(c);
      }
    }
  }
  const covCandidates = Array.from(covCandidateSet);

  const effectiveMinPop =
    options.level === 'county'
      ? options.countyMinPop !== undefined
        ? options.countyMinPop
        : options.subset === 'studyFilters'
          ? options.studyFilters.minPop
          : 0
      : options.subset === 'studyFilters'
        ? options.studyFilters.minPop
        : 0;

  const effectiveMinPopDens =
    options.level === 'county'
      ? options.countyMinPopDens !== undefined
        ? options.countyMinPopDens
        : options.subset === 'studyFilters'
          ? options.studyFilters.minPopDens
          : 0
      : options.subset === 'studyFilters'
        ? options.studyFilters.minPopDens
        : 0;

  const regionFilter =
    options.subset === 'studyFilters' && options.studyFilters.gridRegion !== 'ALL'
      ? options.studyFilters.gridRegion
      : null;

  for (const unit of rawUnits) {
    if (options.subset === 'dcHost' && !isDcHostUnit(unit)) {
      continue;
    }

    if (regionFilter !== null) {
      if (isCountyRecord(unit)) {
        if (unit.regM !== regionFilter) continue;
      } else if (isAggregatedUnit(unit)) {
        const hasRegion = unit.countyFips.some(
          (fips) => data.countiesByFips[fips]?.regM === regionFilter,
        );
        if (!hasRegion) continue;
      }
    }

    if (effectiveMinPop > 0 || effectiveMinPopDens > 0) {
      if (!passesPopFilter(data, unit, effectiveMinPop, effectiveMinPopDens)) {
        continue;
      }
    }

    subsetCount++;

    const rawX = getIndicatorValue(unit, options.xId);
    const rawY = getIndicatorValue(unit, options.yId);
    if (rawX === null || rawY === null) {
      droppedMissing++;
      continue;
    }

    const x = transformValue(rawX, options.xTransform);
    const y = transformValue(rawY, options.yTransform);
    if (x === null || y === null) {
      droppedInvalidTransform++;
      continue;
    }

    const covariates: Record<string, number> = {};
    for (const covId of covCandidates) {
      const covVal = getIndicatorValue(unit, covId);
      if (covVal !== null) {
        covariates[covId] = covVal;
      }
    }

    points.push({
      id: getUnitId(unit),
      label: getUnitDisplayName(unit),
      sublabel: getUnitSublabel(unit),
      level: options.level,
      rawX,
      rawY,
      x,
      y,
      pop:
        typeof unit.pop === 'number' && Number.isFinite(unit.pop) ? unit.pop : 0,
      isDcHost: isDcHostUnit(unit),
      covariates,
      unit,
    });
  }

  return {
    points,
    totalUnitsInLevel,
    subsetCount,
    droppedMissing,
    droppedInvalidTransform,
    xId: options.xId,
    yId: options.yId,
    yTransform: options.yTransform,
  };
}

// ============================================================================
// Special Mathematical Functions (Gamma, Regularized Incomplete Beta, Erfc)
// ============================================================================

const LANCZOS_COEFFS = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function gammaln(z: number): number {
  if (z < 0.5) {
    return (
      Math.log(Math.PI / Math.sin(Math.PI * z)) - gammaln(1 - z)
    );
  }
  const x = z - 1;
  let ser = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i++) {
    ser += LANCZOS_COEFFS[i] / (x + i);
  }
  const t = x + 7.5;
  return 0.9189385332046727 + (x + 0.5) * Math.log(t) - t + Math.log(ser);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 300;
  const EPS = 3e-14;
  const FPMIN = 1e-300;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) <= EPS) break;
  }

  return h;
}

function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  const logBt =
    gammaln(a + b) -
    gammaln(a) -
    gammaln(b) +
    a * Math.log(x) +
    b * Math.log1p(-x);
  const bt = logBt < -745 ? 0 : Math.exp(logBt);

  if (x < (a + 1) / (a + b + 2)) {
    return clamp01((bt * betacf(a, b, x)) / a);
  }
  return clamp01(1 - (bt * betacf(b, a, 1 - x)) / b);
}

// Upper regularized incomplete gamma Q(a, x) = Gamma(a, x) / Gamma(a)
function gammaQ(a: number, x: number): number {
  if (Number.isNaN(a) || Number.isNaN(x) || a <= 0) return 1;
  if (x <= 0) return 1;
  if (!Number.isFinite(x)) return 0;

  if (a > 5e4) {
    if (!Number.isFinite(a)) return 0;
    const inv9a = 1 / (9 * a);
    const z = (Math.cbrt(x / a) - (1 - inv9a)) / Math.sqrt(inv9a);
    return z >= 0
      ? clamp01(0.5 * erfcApprox(z * Math.SQRT1_2))
      : clamp01(1 - 0.5 * erfcApprox(-z * Math.SQRT1_2));
  }

  const gln = gammaln(a);
  const maxIter = Math.max(
    1000,
    Math.min(20000, Math.ceil(20 * Math.sqrt(a) + 200)),
  );

  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let i = 0; i < maxIter; i++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) <= Math.abs(sum) * 3e-16) break;
    }
    const logPref = -x + a * Math.log(x) - gln;
    const p = logPref < -745 ? 0 : sum * Math.exp(logPref);
    return clamp01(1 - p);
  }

  const FPMIN = 1e-300;
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= maxIter; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) <= 3e-15) break;
  }
  const logPref = -x + a * Math.log(x) - gln;
  if (logPref < -745) return 0;
  return clamp01(Math.exp(logPref) * h);
}

// Exact erfc(x) via upper regularized incomplete gamma Q(0.5, x^2) (~1e-15 precision)
function erfcApprox(xInput: number): number {
  const x = Math.abs(xInput);
  if (x === 0) return 1;
  if (!Number.isFinite(x)) return xInput > 0 ? 0 : 2;

  const res = gammaQ(0.5, x * x);
  return xInput < 0 ? 2 - res : res;
}

export function studentTTwoTailedPValue(tAbs: number, df: number): number {
  if (Number.isNaN(tAbs) || Number.isNaN(df) || df <= 0) return 1;
  if (df === Infinity) {
    const t = Math.abs(tAbs);
    if (t === 0) return 1;
    if (!Number.isFinite(t)) return 0;
    return clamp01(erfcApprox(t * Math.SQRT1_2));
  }
  if (!Number.isFinite(df)) return 1;

  const t = Math.abs(tAbs);
  if (t === 0) return 1;
  if (!Number.isFinite(t)) return 0;

  if (df > 1e7) {
    return clamp01(erfcApprox(t * Math.SQRT1_2));
  }

  const u = t / Math.sqrt(df);
  const x = 1 / (1 + u * u);
  return betai(df / 2, 0.5, x);
}

export function fTestPValue(fStat: number, df1: number, df2: number): number {
  if (
    Number.isNaN(fStat) ||
    Number.isNaN(df1) ||
    Number.isNaN(df2) ||
    df1 <= 0 ||
    df2 <= 0
  ) {
    return 1;
  }
  if (df1 === Infinity && df2 === Infinity) {
    return fStat < 1 ? 1 : fStat > 1 ? 0 : 0.5;
  }
  if (fStat <= 0) return 1;
  if (!Number.isFinite(fStat)) return 0;

  if (df2 === Infinity) {
    return gammaQ(df1 / 2, (df1 * fStat) / 2);
  }
  if (df1 === Infinity) {
    return clamp01(1 - gammaQ(df2 / 2, df2 / (2 * fStat)));
  }
  if (df1 === 1) {
    return studentTTwoTailedPValue(Math.sqrt(fStat), df2);
  }
  if (df1 > 1e3 && df2 > 1e3) {
    const a = 2 / (9 * df1);
    const b = 2 / (9 * df2);
    const f13 = Math.cbrt(fStat);
    const z = ((1 - b) * f13 - (1 - a)) / Math.sqrt(b * f13 * f13 + a);
    return z >= 0
      ? clamp01(0.5 * erfcApprox(z * Math.SQRT1_2))
      : clamp01(1 - 0.5 * erfcApprox(-z * Math.SQRT1_2));
  }
  if (df2 > 1e7 && df1 <= 1e3) {
    return gammaQ(df1 / 2, (df1 * fStat) / 2);
  }
  if (df1 > 1e7 && df2 <= 1e3) {
    return clamp01(1 - gammaQ(df2 / 2, df2 / (2 * fStat)));
  }

  const x = 1 / (1 + (df1 / df2) * fStat);
  return betai(df2 / 2, df1 / 2, x);
}

// ============================================================================
// Numeric / Summary Helpers
// ============================================================================

function isConstantSeries(min: number, max: number, ss: number): boolean {
  if (min === max || !Number.isFinite(ss) || ss <= 0) return true;
  const scale = Math.max(Math.abs(min), Math.abs(max));
  return max - min <= 1e-14 * scale;
}

function twoPassStats(values: number[]): {
  n: number;
  mean: number;
  min: number;
  max: number;
  ss: number;
} {
  const n = values.length;
  if (n === 0) return { n: 0, mean: 0, min: 0, max: 0, ss: 0 };

  let sum = 0;
  let min = values[0];
  let max = values[0];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const mean = sum / n;

  let ss = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    ss += d * d;
  }

  return { n, mean, min, max, ss };
}

function filterFinitePairs(
  xs: number[],
  ys: number[],
): { x: number[]; y: number[] } {
  const len = Math.min(xs.length, ys.length);
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < len; i++) {
    const xi = xs[i];
    const yi = ys[i];
    if (
      typeof xi === 'number' &&
      typeof yi === 'number' &&
      Number.isFinite(xi) &&
      Number.isFinite(yi)
    ) {
      x.push(xi);
      y.push(yi);
    }
  }
  return { x, y };
}

function createFallbackResult(
  model: RegressionModelType,
  status: RegressionStatus,
  statusMessage: string,
  n: number,
  dfModel: number,
  dfResidual: number,
): RegressionResult {
  return {
    status,
    statusMessage,
    model,
    n,
    dfModel,
    dfResidual,
    slope: null,
    intercept: null,
    quadraticTerm: null,
    terms: [],
    r2: null,
    adjR2: null,
    pearsonR: null,
    pearsonP: null,
    spearmanR: null,
    spearmanP: null,
    standardError: null,
    slopeStandardError: null,
    tStat: null,
    pValue: null,
    fStat: null,
    fPValue: null,
    fitted: [],
    residuals: [],
    standardizedResiduals: [],
    outlierIds: [],
    curvePoints: [],
  };
}

function linearQuantile(sortedAsc: number[], q: number): number {
  const n = sortedAsc.length;
  if (n === 0) return 0;
  if (n === 1) return sortedAsc[0];
  const pos = Math.max(0, Math.min(1, q)) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi || sortedAsc[lo] === sortedAsc[hi]) return sortedAsc[lo];
  const frac = pos - lo;
  return sortedAsc[lo] * (1 - frac) + sortedAsc[hi] * frac;
}

// ============================================================================
// Correlations (Pearson & Tie-Adjusted Spearman)
// ============================================================================

export function computePearson(
  xs: number[],
  ys: number[],
): { r: number | null; pValue: number | null } {
  const { x, y } = filterFinitePairs(xs, ys);
  const n = x.length;
  if (n < 2) return { r: null, pValue: null };

  const statsX = twoPassStats(x);
  const statsY = twoPassStats(y);
  if (
    isConstantSeries(statsX.min, statsX.max, statsX.ss) ||
    isConstantSeries(statsY.min, statsY.max, statsY.ss)
  ) {
    return { r: null, pValue: null };
  }

  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - statsX.mean) * (y[i] - statsY.mean);
  }

  const prod = statsX.ss * statsY.ss;
  const denom =
    Number.isFinite(prod) && prod > 0
      ? Math.sqrt(prod)
      : Math.sqrt(statsX.ss) * Math.sqrt(statsY.ss);
  if (!Number.isFinite(denom) || denom <= 0) {
    return { r: null, pValue: null };
  }

  const rawR = sxy / denom;
  if (!Number.isFinite(rawR)) return { r: null, pValue: null };
  const r = Math.max(-1, Math.min(1, rawR));

  if (n === 2) {
    return { r, pValue: null };
  }

  const df = n - 2;
  if (Math.abs(r) >= 1 - 1e-15) {
    return { r, pValue: 0 };
  }
  const t = Math.abs(r) * Math.sqrt(df / (1 - r * r));
  const pValue = studentTTwoTailedPValue(t, df);
  return { r, pValue };
}

function computeAverageRanks(values: number[]): number[] {
  const n = values.length;
  const indexed = values.map((v, idx) => ({ v, idx }));
  indexed.sort((a, b) => a.v - b.v);

  const ranks = new Array<number>(n);
  let i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && indexed[j].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) {
      ranks[indexed[k].idx] = avgRank;
    }
    i = j;
  }
  return ranks;
}

export function computeSpearman(
  xs: number[],
  ys: number[],
): { r: number | null; pValue: number | null } {
  const { x, y } = filterFinitePairs(xs, ys);
  const n = x.length;
  if (n < 2) return { r: null, pValue: null };

  const rx = computeAverageRanks(x);
  const ry = computeAverageRanks(y);
  return computePearson(rx, ry);
}

// ============================================================================
// Regression Models
// ============================================================================

export function computeBivariateOLS(
  xs: number[],
  ys: number[],
): RegressionResult {
  const { x, y } = filterFinitePairs(xs, ys);
  const n = x.length;

  if (n === 0) {
    return createFallbackResult(
      'ols',
      'empty',
      'No valid observations.',
      0,
      1,
      0,
    );
  }
  if (n < 3) {
    return createFallbackResult(
      'ols',
      'insufficient_df',
      `Need at least 3 observations for bivariate OLS (got ${n}).`,
      n,
      1,
      0,
    );
  }

  const statsX = twoPassStats(x);
  if (isConstantSeries(statsX.min, statsX.max, statsX.ss)) {
    return createFallbackResult(
      'ols',
      'constant_x',
      'X has zero variance across selected observations.',
      n,
      1,
      n - 2,
    );
  }

  const statsY = twoPassStats(y);
  if (isConstantSeries(statsY.min, statsY.max, statsY.ss)) {
    return createFallbackResult(
      'ols',
      'constant_y',
      'Y has zero variance across selected observations.',
      n,
      1,
      n - 2,
    );
  }

  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - statsX.mean) * (y[i] - statsY.mean);
  }

  const slope = sxy / statsX.ss;
  const intercept = statsY.mean - slope * statsX.mean;
  const dfModel = 1;
  const dfResidual = n - 2;

  const fitted = new Array<number>(n);
  const residuals = new Array<number>(n);
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const f = statsY.mean + slope * (x[i] - statsX.mean);
    const r = y[i] - f;
    fitted[i] = f;
    residuals[i] = r;
    sse += r * r;
  }

  const isExactFit = sse <= 1e-26 * statsY.ss;
  if (isExactFit) sse = 0;

  const r2 = isExactFit ? 1 : clamp01(1 - sse / statsY.ss);
  const adjR2 = isExactFit ? 1 : 1 - (1 - r2) * ((n - 1) / dfResidual);
  const standardError = isExactFit ? 0 : Math.sqrt(sse / dfResidual);
  const slopeStandardError = isExactFit
    ? 0
    : standardError / Math.sqrt(statsX.ss);
  const interceptStandardError = isExactFit
    ? 0
    : standardError *
      Math.sqrt(1 / n + (statsX.mean * statsX.mean) / statsX.ss);

  const tSlope = isExactFit
    ? slope === 0
      ? 0
      : Math.sign(slope) * 1e12
    : slopeStandardError > 0
      ? slope / slopeStandardError
      : 0;
  const pSlope = isExactFit
    ? slope === 0
      ? 1
      : 0
    : studentTTwoTailedPValue(Math.abs(tSlope), dfResidual);

  const tIntercept = isExactFit
    ? intercept === 0
      ? 0
      : Math.sign(intercept) * 1e12
    : interceptStandardError > 0
      ? intercept / interceptStandardError
      : 0;
  const pIntercept = isExactFit
    ? intercept === 0
      ? 1
      : 0
    : studentTTwoTailedPValue(Math.abs(tIntercept), dfResidual);

  const ssr = Math.max(0, statsY.ss - sse);
  const fStat = isExactFit
    ? 1e24
    : sse > 0
      ? ssr / dfModel / (sse / dfResidual)
      : 0;
  const fPValue = isExactFit ? 0 : fTestPValue(fStat, dfModel, dfResidual);

  const standardizedResiduals = new Array<number>(n);
  if (isExactFit || standardError === 0) {
    standardizedResiduals.fill(0);
  } else {
    for (let i = 0; i < n; i++) {
      const dx = x[i] - statsX.mean;
      const h = 1 / n + (dx * dx) / statsX.ss;
      const denom = standardError * Math.sqrt(Math.max(1e-12, 1 - h));
      standardizedResiduals[i] = denom > 0 ? residuals[i] / denom : 0;
    }
  }

  const pearson = computePearson(x, y);
  const spearman = computeSpearman(x, y);

  return {
    status: 'ok',
    statusMessage: null,
    model: 'ols',
    n,
    dfModel,
    dfResidual,
    slope,
    intercept,
    quadraticTerm: null,
    terms: [
      {
        name: '(Intercept)',
        estimate: intercept,
        standardError: interceptStandardError,
        tStat: tIntercept,
        pValue: pIntercept,
      },
      {
        name: 'x',
        estimate: slope,
        standardError: slopeStandardError,
        tStat: tSlope,
        pValue: pSlope,
      },
    ],
    r2,
    adjR2,
    pearsonR: pearson.r,
    pearsonP: pearson.pValue,
    spearmanR: spearman.r,
    spearmanP: spearman.pValue,
    standardError,
    slopeStandardError,
    tStat: tSlope,
    pValue: pSlope,
    fStat,
    fPValue,
    fitted,
    residuals,
    standardizedResiduals,
    outlierIds: [],
    curvePoints: [
      { x: statsX.min, y: statsY.mean + slope * (statsX.min - statsX.mean) },
      { x: statsX.max, y: statsY.mean + slope * (statsX.max - statsX.mean) },
    ],
  };
}

export function computeWeightedOLS(
  xs: number[],
  ys: number[],
  weights: number[],
): RegressionResult {
  const len = Math.min(xs.length, ys.length, weights.length);
  const x: number[] = [];
  const y: number[] = [];
  const w: number[] = [];

  for (let i = 0; i < len; i++) {
    const xi = xs[i];
    const yi = ys[i];
    const wi = weights[i];
    if (
      typeof xi === 'number' &&
      typeof yi === 'number' &&
      typeof wi === 'number' &&
      Number.isFinite(xi) &&
      Number.isFinite(yi) &&
      Number.isFinite(wi) &&
      wi > 0
    ) {
      x.push(xi);
      y.push(yi);
      w.push(wi);
    }
  }

  const n = x.length;
  if (n === 0) {
    return createFallbackResult(
      'weighted',
      'empty',
      'No valid positive-weight observations.',
      0,
      1,
      0,
    );
  }
  if (n < 3) {
    return createFallbackResult(
      'weighted',
      'insufficient_df',
      `Need at least 3 positive-weight observations for weighted OLS (got ${n}).`,
      n,
      1,
      0,
    );
  }

  const statsX = twoPassStats(x);
  if (isConstantSeries(statsX.min, statsX.max, statsX.ss)) {
    return createFallbackResult(
      'weighted',
      'constant_x',
      'X has zero variance across selected observations.',
      n,
      1,
      n - 2,
    );
  }

  const statsY = twoPassStats(y);
  if (isConstantSeries(statsY.min, statsY.max, statsY.ss)) {
    return createFallbackResult(
      'weighted',
      'constant_y',
      'Y has zero variance across selected observations.',
      n,
      1,
      n - 2,
    );
  }

  let sumW = 0;
  for (let i = 0; i < n; i++) sumW += w[i];
  if (!Number.isFinite(sumW) || sumW <= 0) {
    return createFallbackResult(
      'weighted',
      'empty',
      'Total weight must be positive.',
      0,
      1,
      0,
    );
  }

  const useShiftedX = Number.isFinite(statsX.max - statsX.min);
  const useShiftedY = Number.isFinite(statsY.max - statsY.min);
  const x0 = useShiftedX ? x[0] : 0;
  const y0 = useShiftedY ? y[0] : 0;
  let deltaXw = 0;
  let deltaYw = 0;
  for (let i = 0; i < n; i++) {
    const wn = w[i] / sumW;
    deltaXw += wn * (x[i] - x0);
    deltaYw += wn * (y[i] - y0);
  }
  const meanXw = x0 + deltaXw;
  const meanYw = y0 + deltaYw;

  let sxxW = 0;
  let syyW = 0;
  let sxyW = 0;
  for (let i = 0; i < n; i++) {
    const dx = useShiftedX ? x[i] - x0 - deltaXw : x[i] - meanXw;
    const dy = useShiftedY ? y[i] - y0 - deltaYw : y[i] - meanYw;
    sxxW += w[i] * dx * dx;
    syyW += w[i] * dy * dy;
    sxyW += w[i] * dx * dy;
  }

  if (!Number.isFinite(sxxW) || sxxW <= 0) {
    return createFallbackResult(
      'weighted',
      'constant_x',
      'Weighted X variance is zero.',
      n,
      1,
      n - 2,
    );
  }
  if (!Number.isFinite(syyW) || syyW <= 0) {
    return createFallbackResult(
      'weighted',
      'constant_y',
      'Weighted Y variance is zero.',
      n,
      1,
      n - 2,
    );
  }

  const slope = sxyW / sxxW;
  const intercept = meanYw - slope * meanXw;
  const dfModel = 1;
  const dfResidual = n - 2;

  const fitted = new Array<number>(n);
  const residuals = new Array<number>(n);
  let sseW = 0;
  for (let i = 0; i < n; i++) {
    const dx = useShiftedX ? x[i] - x0 - deltaXw : x[i] - meanXw;
    const f = meanYw + slope * dx;
    const r = y[i] - f;
    fitted[i] = f;
    residuals[i] = r;
    sseW += w[i] * r * r;
  }

  const isExactFit = sseW <= 1e-26 * syyW;
  if (isExactFit) sseW = 0;

  const r2 = isExactFit ? 1 : clamp01(1 - sseW / syyW);
  const adjR2 = isExactFit ? 1 : 1 - (1 - r2) * ((n - 1) / dfResidual);
  const standardError = isExactFit ? 0 : Math.sqrt(sseW / dfResidual);
  const slopeStandardError = isExactFit
    ? 0
    : standardError / Math.sqrt(sxxW);
  const interceptStandardError = isExactFit
    ? 0
    : standardError * Math.sqrt(1 / sumW + (meanXw * meanXw) / sxxW);

  if (
    !Number.isFinite(slope) ||
    !Number.isFinite(intercept) ||
    !Number.isFinite(standardError) ||
    !Number.isFinite(interceptStandardError) ||
    !Number.isFinite(slopeStandardError)
  ) {
    return createFallbackResult(
      'weighted',
      'singular_matrix',
      'Weighted regression is numerically ill-conditioned.',
      n,
      1,
      dfResidual,
    );
  }

  const tSlope = isExactFit
    ? slope === 0
      ? 0
      : Math.sign(slope) * 1e12
    : slopeStandardError > 0
      ? slope / slopeStandardError
      : 0;
  const pSlope = isExactFit
    ? slope === 0
      ? 1
      : 0
    : studentTTwoTailedPValue(Math.abs(tSlope), dfResidual);

  const tIntercept = isExactFit
    ? intercept === 0
      ? 0
      : Math.sign(intercept) * 1e12
    : interceptStandardError > 0
      ? intercept / interceptStandardError
      : 0;
  const pIntercept = isExactFit
    ? intercept === 0
      ? 1
      : 0
    : studentTTwoTailedPValue(Math.abs(tIntercept), dfResidual);

  const ssrW = Math.max(0, syyW - sseW);
  const fStat = isExactFit
    ? 1e24
    : sseW > 0
      ? ssrW / dfModel / (sseW / dfResidual)
      : 0;
  const fPValue = isExactFit ? 0 : fTestPValue(fStat, dfModel, dfResidual);

  const standardizedResiduals = new Array<number>(n);
  if (isExactFit || standardError === 0) {
    standardizedResiduals.fill(0);
  } else {
    for (let i = 0; i < n; i++) {
      const dx = useShiftedX ? x[i] - x0 - deltaXw : x[i] - meanXw;
      const h = w[i] / sumW + (w[i] * dx * dx) / sxxW;
      const denom = standardError * Math.sqrt(Math.max(1e-12, 1 - h));
      standardizedResiduals[i] =
        denom > 0 ? (Math.sqrt(w[i]) * residuals[i]) / denom : 0;
    }
  }

  const pearson = computePearson(x, y);
  const spearman = computeSpearman(x, y);

  return {
    status: 'ok',
    statusMessage: null,
    model: 'weighted',
    n,
    dfModel,
    dfResidual,
    slope,
    intercept,
    quadraticTerm: null,
    terms: [
      {
        name: '(Intercept)',
        estimate: intercept,
        standardError: interceptStandardError,
        tStat: tIntercept,
        pValue: pIntercept,
      },
      {
        name: 'x',
        estimate: slope,
        standardError: slopeStandardError,
        tStat: tSlope,
        pValue: pSlope,
      },
    ],
    r2,
    adjR2,
    pearsonR: pearson.r,
    pearsonP: pearson.pValue,
    spearmanR: spearman.r,
    spearmanP: spearman.pValue,
    standardError,
    slopeStandardError,
    tStat: tSlope,
    pValue: pSlope,
    fStat,
    fPValue,
    fitted,
    residuals,
    standardizedResiduals,
    outlierIds: [],
    curvePoints: [
      {
        x: statsX.min,
        y:
          meanYw +
          slope *
            (useShiftedX ? statsX.min - x0 - deltaXw : statsX.min - meanXw),
      },
      {
        x: statsX.max,
        y:
          meanYw +
          slope *
            (useShiftedX ? statsX.max - x0 - deltaXw : statsX.max - meanXw),
      },
    ],
  };
}

// ============================================================================
// Householder QR Core for Quadratic & Multivariate OLS
// ============================================================================

interface QRCoreResult {
  singular: boolean;
  beta: number[];
  standardErrors: number[];
  seFactorMatrix: number[][]; // M such that Cov(beta) = sigma^2 * M * M^T
  fitted: number[];
  residuals: number[];
  leverages: number[];
  sse: number;
  standardError: number;
  isExactFit: boolean;
}

function solveLinearCenteredQR(
  y: number[],
  X: number[][],
  syy: number,
): QRCoreResult {
  const n = y.length;
  const k = X[0]?.length ?? 0;
  const p = k + 1;

  const colMeans = new Array<number>(k).fill(0);
  const colScales = new Array<number>(k).fill(1);
  for (let j = 0; j < k; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += X[i][j];
    const m = s / n;
    colMeans[j] = m;
    let ss = 0;
    for (let i = 0; i < n; i++) {
      const d = X[i][j] - m;
      ss += d * d;
    }
    const rms = Math.sqrt(ss / n);
    if (!Number.isFinite(rms) || rms <= 0) {
      return {
        singular: true,
        beta: [],
        standardErrors: [],
        seFactorMatrix: [],
        fitted: [],
        residuals: [],
        leverages: [],
        sse: 0,
        standardError: 0,
        isExactFit: false,
      };
    }
    colScales[j] = rms;
  }

  // Scaled design matrix A (n x p): col 0 is 1, col j+1 is (X[i][j] - mu_j) / s_j
  const A: number[][] = new Array(n);
  const AOrig: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    const row = new Array<number>(p);
    const orig = new Array<number>(p);
    row[0] = 1;
    orig[0] = 1;
    for (let j = 0; j < k; j++) {
      const val = (X[i][j] - colMeans[j]) / colScales[j];
      row[j + 1] = val;
      orig[j + 1] = val;
    }
    A[i] = row;
    AOrig[i] = orig;
  }
  const rhs = y.slice();

  // In-place Householder QR on A and rhs
  for (let col = 0; col < p; col++) {
    let normSq = 0;
    for (let i = col; i < n; i++) {
      const v = A[i][col];
      normSq += v * v;
    }
    const norm = Math.sqrt(normSq);
    if (!Number.isFinite(norm) || norm <= 1e-10 * Math.sqrt(n)) {
      return {
        singular: true,
        beta: [],
        standardErrors: [],
        seFactorMatrix: [],
        fitted: [],
        residuals: [],
        leverages: [],
        sse: 0,
        standardError: 0,
        isExactFit: false,
      };
    }

    const alpha = A[col][col] >= 0 ? -norm : norm;
    const v0 = A[col][col] - alpha;
    A[col][col] = v0;

    let vNormSq = v0 * v0;
    for (let i = col + 1; i < n; i++) {
      const vi = A[i][col];
      vNormSq += vi * vi;
    }

    if (vNormSq > 0) {
      const scale = 2 / vNormSq;
      for (let j = col + 1; j < p; j++) {
        let dot = 0;
        for (let i = col; i < n; i++) {
          dot += A[i][col] * A[i][j];
        }
        const factor = scale * dot;
        for (let i = col; i < n; i++) {
          A[i][j] -= factor * A[i][col];
        }
      }

      let dotY = 0;
      for (let i = col; i < n; i++) {
        dotY += A[i][col] * rhs[i];
      }
      const factorY = scale * dotY;
      for (let i = col; i < n; i++) {
        rhs[i] -= factorY * A[i][col];
      }
    }

    A[col][col] = alpha;
  }

  // Rank check on R diagonal
  for (let col = 0; col < p; col++) {
    const diag = A[col][col];
    if (!Number.isFinite(diag) || Math.abs(diag) <= 1e-10 * Math.sqrt(n)) {
      return {
        singular: true,
        beta: [],
        standardErrors: [],
        seFactorMatrix: [],
        fitted: [],
        residuals: [],
        leverages: [],
        sse: 0,
        standardError: 0,
        isExactFit: false,
      };
    }
  }

  // Back-substitute R * gamma = rhs[0..p-1]
  const gamma = new Array<number>(p).fill(0);
  for (let i = p - 1; i >= 0; i--) {
    let sum = rhs[i];
    for (let j = i + 1; j < p; j++) {
      sum -= A[i][j] * gamma[j];
    }
    gamma[i] = sum / A[i][i];
  }

  // Compute upper triangular R^{-1}
  const Rinv: number[][] = Array.from({ length: p }, () =>
    new Array<number>(p).fill(0),
  );
  for (let col = 0; col < p; col++) {
    for (let i = col; i >= 0; i--) {
      let sum = i === col ? 1 : 0;
      for (let j = i + 1; j <= col; j++) {
        sum -= A[i][j] * Rinv[j][col];
      }
      Rinv[i][col] = sum / A[i][i];
    }
  }

  // Unscale beta = T * gamma and M = T * Rinv
  const beta = new Array<number>(p).fill(0);
  beta[0] = gamma[0];
  for (let j = 0; j < k; j++) {
    const b = gamma[j + 1] / colScales[j];
    beta[j + 1] = b;
    beta[0] -= colMeans[j] * b;
  }

  const M: number[][] = Array.from({ length: p }, () =>
    new Array<number>(p).fill(0),
  );
  for (let col = 0; col < p; col++) {
    let row0Val = Rinv[0][col];
    for (let j = 0; j < k; j++) {
      const scaled = Rinv[j + 1][col] / colScales[j];
      M[j + 1][col] = scaled;
      row0Val -= colMeans[j] * scaled;
    }
    M[0][col] = row0Val;
  }

  // Fitted values and residuals in centered coordinates (avoids cancellation)
  const fitted = new Array<number>(n);
  const residuals = new Array<number>(n);
  let sse = 0;
  for (let i = 0; i < n; i++) {
    let f = 0;
    for (let j = 0; j < p; j++) {
      f += gamma[j] * AOrig[i][j];
    }
    const r = y[i] - f;
    fitted[i] = f;
    residuals[i] = r;
    sse += r * r;
  }

  const dfResidual = n - p;
  const isExactFit = sse <= 1e-26 * syy;
  if (isExactFit) sse = 0;
  const standardError = isExactFit ? 0 : Math.sqrt(sse / dfResidual);

  const standardErrors = new Array<number>(p).fill(0);
  if (!isExactFit) {
    for (let r = 0; r < p; r++) {
      let rowNormSq = 0;
      for (let c = 0; c < p; c++) {
        rowNormSq += M[r][c] * M[r][c];
      }
      standardErrors[r] = standardError * Math.sqrt(rowNormSq);
    }
  }

  // Leverages h_ii = ||R^{-T} a_i||^2 via forward substitution R^T q = a_i
  const leverages = new Array<number>(n);
  const qVec = new Array<number>(p);
  for (let i = 0; i < n; i++) {
    let h = 0;
    for (let c = 0; c < p; c++) {
      let sum = AOrig[i][c];
      for (let r = 0; r < c; r++) {
        sum -= A[r][c] * qVec[r];
      }
      const qVal = sum / A[c][c];
      qVec[c] = qVal;
      h += qVal * qVal;
    }
    leverages[i] = Math.max(0, Math.min(1, h));
  }

  return {
    singular: false,
    beta,
    standardErrors,
    seFactorMatrix: M,
    fitted,
    residuals,
    leverages,
    sse,
    standardError,
    isExactFit,
  };
}

export function computeQuadraticOLS(
  xs: number[],
  ys: number[],
): RegressionResult {
  const { x, y } = filterFinitePairs(xs, ys);
  const n = x.length;

  if (n === 0) {
    return createFallbackResult(
      'quadratic',
      'empty',
      'No valid observations.',
      0,
      2,
      0,
    );
  }
  if (n < 4) {
    return createFallbackResult(
      'quadratic',
      'insufficient_df',
      `Need at least 4 observations for quadratic OLS (got ${n}).`,
      n,
      2,
      0,
    );
  }

  const statsX = twoPassStats(x);
  if (isConstantSeries(statsX.min, statsX.max, statsX.ss)) {
    return createFallbackResult(
      'quadratic',
      'constant_x',
      'X has zero variance across selected observations.',
      n,
      2,
      n - 3,
    );
  }

  const statsY = twoPassStats(y);
  if (isConstantSeries(statsY.min, statsY.max, statsY.ss)) {
    return createFallbackResult(
      'quadratic',
      'constant_y',
      'Y has zero variance across selected observations.',
      n,
      2,
      n - 3,
    );
  }

  // Pre-center and scale x -> z = (x - mu) / sx before squaring to keep condition number O(1)
  const mu = statsX.mean;
  const sx = Math.sqrt(statsX.ss / n);
  const XZ: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    const z = (x[i] - mu) / sx;
    XZ[i] = [z, z * z];
  }

  const qr = solveLinearCenteredQR(y, XZ, statsY.ss);
  if (qr.singular) {
    return createFallbackResult(
      'quadratic',
      'singular_matrix',
      'Quadratic design matrix is singular (fewer than 3 distinct X values or collinear).',
      n,
      2,
      n - 3,
    );
  }

  // Back-transform z = (x - mu) / sx -> original x polynomial:
  // beta_x = A_quad * beta_z, M_x = A_quad * M_z
  const [g0, g1, g2] = qr.beta;
  const invS = 1 / sx;
  const invS2 = invS * invS;
  const AQuad: number[][] = [
    [1, -mu * invS, mu * mu * invS2],
    [0, invS, -2 * mu * invS2],
    [0, 0, invS2],
  ];

  const intercept =
    AQuad[0][0] * g0 + AQuad[0][1] * g1 + AQuad[0][2] * g2;
  const slope = AQuad[1][1] * g1 + AQuad[1][2] * g2;
  const quadraticTerm = AQuad[2][2] * g2;
  const betas = [intercept, slope, quadraticTerm];

  const seOrig = [0, 0, 0];
  if (!qr.isExactFit) {
    for (let r = 0; r < 3; r++) {
      let normSq = 0;
      for (let c = 0; c < 3; c++) {
        let mrc = 0;
        for (let t = 0; t < 3; t++) {
          mrc += AQuad[r][t] * qr.seFactorMatrix[t][c];
        }
        normSq += mrc * mrc;
      }
      seOrig[r] = qr.standardError * Math.sqrt(normSq);
    }
  }

  const dfModel = 2;
  const dfResidual = n - 3;
  const r2 = qr.isExactFit ? 1 : clamp01(1 - qr.sse / statsY.ss);
  const adjR2 = qr.isExactFit ? 1 : 1 - (1 - r2) * ((n - 1) / dfResidual);
  const ssr = Math.max(0, statsY.ss - qr.sse);
  const fStat = qr.isExactFit
    ? 1e24
    : qr.sse > 0
      ? ssr / dfModel / (qr.sse / dfResidual)
      : 0;
  const fPValue = qr.isExactFit ? 0 : fTestPValue(fStat, dfModel, dfResidual);

  const termLabels = ['(Intercept)', 'x', 'x^2'];
  const terms: RegressionTerm[] = betas.map((est, idx) => {
    const se = seOrig[idx];
    const tStat = qr.isExactFit
      ? est === 0
        ? 0
        : Math.sign(est) * 1e12
      : se > 0
        ? est / se
        : 0;
    const pValue = qr.isExactFit
      ? est === 0
        ? 1
        : 0
      : studentTTwoTailedPValue(Math.abs(tStat), dfResidual);
    return {
      name: termLabels[idx],
      estimate: est,
      standardError: se,
      tStat,
      pValue,
    };
  });

  const standardizedResiduals = new Array<number>(n);
  if (qr.isExactFit || qr.standardError === 0) {
    standardizedResiduals.fill(0);
  } else {
    for (let i = 0; i < n; i++) {
      const denom =
        qr.standardError * Math.sqrt(Math.max(1e-12, 1 - qr.leverages[i]));
      standardizedResiduals[i] = denom > 0 ? qr.residuals[i] / denom : 0;
    }
  }

  const curveCount = 60;
  const curvePoints: Array<{ x: number; y: number }> = [];
  const spanX = statsX.max - statsX.min;
  for (let i = 0; i < curveCount; i++) {
    const cx = statsX.min + (spanX * i) / (curveCount - 1);
    const cz = (cx - mu) * invS;
    const cy = g0 + g1 * cz + g2 * cz * cz;
    curvePoints.push({ x: cx, y: cy });
  }

  const pearson = computePearson(x, y);
  const spearman = computeSpearman(x, y);

  return {
    status: 'ok',
    statusMessage: null,
    model: 'quadratic',
    n,
    dfModel,
    dfResidual,
    slope,
    intercept,
    quadraticTerm,
    terms,
    r2,
    adjR2,
    pearsonR: pearson.r,
    pearsonP: pearson.pValue,
    spearmanR: spearman.r,
    spearmanP: spearman.pValue,
    standardError: qr.standardError,
    slopeStandardError: terms[1].standardError,
    tStat: terms[1].tStat,
    pValue: terms[1].pValue,
    fStat,
    fPValue,
    fitted: qr.fitted,
    residuals: qr.residuals,
    standardizedResiduals,
    outlierIds: [],
    curvePoints,
  };
}

export function computeLogLinearOLS(
  xs: number[],
  rawOrTransformedY: number[],
  xsInput: number[] = xs,
): RegressionResult {
  const { x, y } = filterFinitePairs(xs, rawOrTransformedY);
  const n = x.length;

  if (n === 0) {
    return createFallbackResult(
      'logLinear',
      'empty',
      'No valid observations.',
      0,
      1,
      0,
    );
  }

  let nonPositiveCount = 0;
  for (let i = 0; i < n; i++) {
    if (y[i] <= 0) nonPositiveCount++;
  }
  if (nonPositiveCount > 0) {
    return createFallbackResult(
      'logLinear',
      'invalid_log_linear_domain',
      `Log-linear model requires all Y values > 0 (${nonPositiveCount} observation(s) have Y <= 0).`,
      n,
      1,
      Math.max(0, n - 2),
    );
  }

  if (n < 3) {
    return createFallbackResult(
      'logLinear',
      'insufficient_df',
      `Need at least 3 positive-Y observations for log-linear OLS (got ${n}).`,
      n,
      1,
      0,
    );
  }

  const lnY = y.map((v) => Math.log(v));
  const ols = computeBivariateOLS(x, lnY);
  if (ols.status !== 'ok') {
    return {
      ...ols,
      model: 'logLinear',
    };
  }

  const finiteXsInput = xsInput.filter(
    (v) => typeof v === 'number' && Number.isFinite(v),
  );
  const rangeXs = finiteXsInput.length > 0 ? finiteXsInput : x;
  let minX = rangeXs[0];
  let maxX = rangeXs[0];
  for (let i = 1; i < rangeXs.length; i++) {
    if (rangeXs[i] < minX) minX = rangeXs[i];
    if (rangeXs[i] > maxX) maxX = rangeXs[i];
  }

  const intercept = ols.intercept ?? 0;
  const slope = ols.slope ?? 0;
  const curveCount = 60;
  const curvePoints: Array<{ x: number; y: number }> = [];
  const spanX = maxX - minX;
  for (let i = 0; i < curveCount; i++) {
    const cx = spanX === 0 ? minX : minX + (spanX * i) / (curveCount - 1);
    const eta = Math.max(-700, Math.min(700, intercept + slope * cx));
    curvePoints.push({ x: cx, y: Math.exp(eta) });
  }

  const spearman = computeSpearman(x, y);

  return {
    ...ols,
    model: 'logLinear',
    spearmanR: spearman.r,
    spearmanP: spearman.pValue,
    curvePoints,
  };
}

export function computeMultivariateOLS(
  y: number[],
  X: number[][],
  termNames: string[],
): RegressionResult {
  const rawRowCount = Math.min(y.length, X.length);
  const k = X[0]?.length ?? 0;

  if (rawRowCount === 0 || k === 0) {
    return createFallbackResult(
      'multivariate',
      'empty',
      'No valid observations or predictors.',
      0,
      k,
      0,
    );
  }

  const cleanY: number[] = [];
  const cleanX: number[][] = [];
  for (let i = 0; i < rawRowCount; i++) {
    const yi = y[i];
    const row = X[i];
    if (
      typeof yi !== 'number' ||
      !Number.isFinite(yi) ||
      !Array.isArray(row) ||
      row.length !== k
    ) {
      continue;
    }
    let allFinite = true;
    for (let j = 0; j < k; j++) {
      if (typeof row[j] !== 'number' || !Number.isFinite(row[j])) {
        allFinite = false;
        break;
      }
    }
    if (allFinite) {
      cleanY.push(yi);
      cleanX.push(row.slice());
    }
  }

  const n = cleanY.length;
  const p = k + 1;
  if (n === 0) {
    return createFallbackResult(
      'multivariate',
      'empty',
      'No complete finite observations.',
      0,
      k,
      0,
    );
  }
  if (n < p + 1) {
    return createFallbackResult(
      'multivariate',
      'insufficient_df',
      `Need at least ${p + 1} complete observations for ${k} predictor(s) (got ${n}).`,
      n,
      k,
      0,
    );
  }

  const x0Col = cleanX.map((row) => row[0]);
  const statsX0 = twoPassStats(x0Col);
  if (isConstantSeries(statsX0.min, statsX0.max, statsX0.ss)) {
    return createFallbackResult(
      'multivariate',
      'constant_x',
      'Primary predictor X has zero variance across selected observations.',
      n,
      k,
      n - p,
    );
  }

  const statsY = twoPassStats(cleanY);
  if (isConstantSeries(statsY.min, statsY.max, statsY.ss)) {
    return createFallbackResult(
      'multivariate',
      'constant_y',
      'Y has zero variance across selected observations.',
      n,
      k,
      n - p,
    );
  }

  for (let j = 1; j < k; j++) {
    const col = cleanX.map((row) => row[j]);
    const st = twoPassStats(col);
    if (isConstantSeries(st.min, st.max, st.ss)) {
      return createFallbackResult(
        'multivariate',
        'singular_matrix',
        `Covariate "${termNames[j] ?? `x${j + 1}`}" has zero variance.`,
        n,
        k,
        n - p,
      );
    }
  }

  const qr = solveLinearCenteredQR(cleanY, cleanX, statsY.ss);
  if (qr.singular) {
    return createFallbackResult(
      'multivariate',
      'singular_matrix',
      'Predictor matrix is singular or collinear.',
      n,
      k,
      n - p,
    );
  }

  const dfModel = k;
  const dfResidual = n - p;
  const r2 = qr.isExactFit ? 1 : clamp01(1 - qr.sse / statsY.ss);
  const adjR2 = qr.isExactFit ? 1 : 1 - (1 - r2) * ((n - 1) / dfResidual);
  const ssr = Math.max(0, statsY.ss - qr.sse);
  const fStat = qr.isExactFit
    ? 1e24
    : qr.sse > 0
      ? ssr / dfModel / (qr.sse / dfResidual)
      : 0;
  const fPValue = qr.isExactFit ? 0 : fTestPValue(fStat, dfModel, dfResidual);

  const fullNames = ['(Intercept)'];
  for (let j = 0; j < k; j++) {
    fullNames.push(termNames[j] ?? (j === 0 ? 'x' : `x${j + 1}`));
  }

  const terms: RegressionTerm[] = qr.beta.map((est, idx) => {
    const se = qr.standardErrors[idx];
    const tStat = qr.isExactFit
      ? est === 0
        ? 0
        : Math.sign(est) * 1e12
      : se > 0
        ? est / se
        : 0;
    const pValue = qr.isExactFit
      ? est === 0
        ? 1
        : 0
      : studentTTwoTailedPValue(Math.abs(tStat), dfResidual);
    return {
      name: fullNames[idx],
      estimate: est,
      standardError: se,
      tStat,
      pValue,
    };
  });

  const standardizedResiduals = new Array<number>(n);
  if (qr.isExactFit || qr.standardError === 0) {
    standardizedResiduals.fill(0);
  } else {
    for (let i = 0; i < n; i++) {
      const denom =
        qr.standardError * Math.sqrt(Math.max(1e-12, 1 - qr.leverages[i]));
      standardizedResiduals[i] = denom > 0 ? qr.residuals[i] / denom : 0;
    }
  }

  // Marginal fitted curve across [minX0, maxX0] holding covariates j >= 1 at sample means
  const intercept = qr.beta[0];
  const slope = qr.beta[1];
  const curvePoints: Array<{ x: number; y: number }> = [
    {
      x: statsX0.min,
      y: statsY.mean + slope * (statsX0.min - statsX0.mean),
    },
    {
      x: statsX0.max,
      y: statsY.mean + slope * (statsX0.max - statsX0.mean),
    },
  ];

  const pearson = computePearson(x0Col, cleanY);
  const spearman = computeSpearman(x0Col, cleanY);

  return {
    status: 'ok',
    statusMessage: null,
    model: 'multivariate',
    n,
    dfModel,
    dfResidual,
    slope,
    intercept,
    quadraticTerm: null,
    terms,
    r2,
    adjR2,
    pearsonR: pearson.r,
    pearsonP: pearson.pValue,
    spearmanR: spearman.r,
    spearmanP: spearman.pValue,
    standardError: qr.standardError,
    slopeStandardError: terms[1].standardError,
    tStat: terms[1].tStat,
    pValue: terms[1].pValue,
    fStat,
    fPValue,
    fitted: qr.fitted,
    residuals: qr.residuals,
    standardizedResiduals,
    outlierIds: [],
    curvePoints,
  };
}

// ============================================================================
// High-Level Dataset Model Runner
// ============================================================================

function computeOutlierIds(
  points: ObservationPoint[],
  standardizedResiduals: number[],
): string[] {
  const outliers: string[] = [];
  const len = Math.min(points.length, standardizedResiduals.length);
  for (let i = 0; i < len; i++) {
    const z = standardizedResiduals[i];
    if (Number.isFinite(z) && Math.abs(z) >= 2) {
      outliers.push(points[i].id);
    }
  }
  return outliers;
}

function resolveCovariateValue(
  pt: ObservationPoint,
  covId: ChoroplethIndicatorId,
): number | null {
  let raw: number | null = null;
  if (pt.covariates && covId in pt.covariates) {
    const v = pt.covariates[covId];
    raw = typeof v === 'number' && Number.isFinite(v) ? v : null;
  } else {
    raw = getIndicatorValue(pt.unit, covId);
  }
  if (raw === null) return null;
  if (covId === 'pop') {
    return raw > -1 ? Math.log1p(raw) : null;
  }
  return raw;
}

export function runRegressionModel(
  dataset: BuiltDataset,
  model: RegressionModelType,
  covariateIds?: ChoroplethIndicatorId[],
): RegressionResult {
  const points = dataset.points;
  if (points.length === 0) {
    return createFallbackResult(
      model,
      'empty',
      'No valid observations in current subset.',
      0,
      model === 'quadratic' ? 2 : 1,
      0,
    );
  }

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);

  switch (model) {
    case 'ols': {
      const res = computeBivariateOLS(xs, ys);
      return {
        ...res,
        outlierIds: computeOutlierIds(points, res.standardizedResiduals),
      };
    }

    case 'weighted': {
      const validPoints = points.filter(
        (p) => Number.isFinite(p.pop) && p.pop > 0,
      );
      if (validPoints.length === 0) {
        return createFallbackResult(
          'weighted',
          'empty',
          'No observations with positive population weights.',
          0,
          1,
          0,
        );
      }
      let sumPop = 0;
      for (let i = 0; i < validPoints.length; i++) sumPop += validPoints[i].pop;
      const meanPop = sumPop / validPoints.length;
      const wXs = validPoints.map((p) => p.x);
      const wYs = validPoints.map((p) => p.y);
      const weights = validPoints.map((p) => p.pop / meanPop);
      const res = computeWeightedOLS(wXs, wYs, weights);
      return {
        ...res,
        outlierIds: computeOutlierIds(validPoints, res.standardizedResiduals),
      };
    }

    case 'quadratic': {
      const res = computeQuadraticOLS(xs, ys);
      return {
        ...res,
        outlierIds: computeOutlierIds(points, res.standardizedResiduals),
      };
    }

    case 'logLinear': {
      const rawYs = points.map((p) => p.rawY);
      const res = computeLogLinearOLS(xs, rawYs, xs);
      const curvePoints =
        dataset.yTransform === 'log1p' && res.status === 'ok'
          ? res.curvePoints.map((cp) => {
              const eta = (res.intercept ?? 0) + (res.slope ?? 0) * cp.x;
              const yLog1p =
                eta > 50
                  ? eta
                  : cp.y <= 0
                    ? 0
                    : Math.log1p(cp.y);
              return { x: cp.x, y: yLog1p };
            })
          : res.curvePoints;
      return {
        ...res,
        curvePoints,
        outlierIds: computeOutlierIds(points, res.standardizedResiduals),
      };
    }

    case 'multivariate': {
      const requested =
        covariateIds && covariateIds.length > 0
          ? covariateIds
          : Array.from(DEFAULT_COVARIATE_IDS);
      const hasCovariateMaps = points.some((pt) => pt.covariates !== undefined);
      const candidates: ChoroplethIndicatorId[] = [];
      const seen = new Set<ChoroplethIndicatorId>();
      for (const c of requested) {
        if (c === 'none' || seen.has(c)) continue;
        // Skip covariates that were intentionally excluded as xId/yId
        if (!covariateIds || covariateIds.length === 0) {
          if (c === dataset.xId || c === dataset.yId) continue;
          if (
            dataset.xId === undefined &&
            dataset.yId === undefined &&
            hasCovariateMaps &&
            !points.some((pt) => pt.covariates !== undefined && c in pt.covariates)
          ) {
            continue;
          }
        }
        seen.add(c);
        candidates.push(c);
      }

      // Drop covariates with < 3 finite values across points
      const availCovs = candidates.filter((covId) => {
        let count = 0;
        for (const pt of points) {
          if (resolveCovariateValue(pt, covId) !== null) count++;
        }
        return count >= 3;
      });

      // Complete-case points over remaining candidate covariates
      const completePoints: ObservationPoint[] = [];
      for (const pt of points) {
        let ok = true;
        for (const covId of availCovs) {
          if (resolveCovariateValue(pt, covId) === null) {
            ok = false;
            break;
          }
        }
        if (ok) completePoints.push(pt);
      }

      if (completePoints.length === 0) {
        return createFallbackResult(
          'multivariate',
          'empty',
          'No complete observations across covariates.',
          0,
          1,
          0,
        );
      }

      // Drop zero-variance covariates or covariates identical to X on completePoints
      const usableCovs = availCovs.filter((covId) => {
        const vals = completePoints.map(
          (pt) => resolveCovariateValue(pt, covId) as number,
        );
        const st = twoPassStats(vals);
        if (isConstantSeries(st.min, st.max, st.ss)) return false;
        let sameAsX = true;
        for (let i = 0; i < completePoints.length; i++) {
          if (vals[i] !== completePoints[i].x) {
            sameAsX = false;
            break;
          }
        }
        return !sameAsX;
      });

      const compY = completePoints.map((pt) => pt.y);
      const compX = completePoints.map((pt) => {
        const row = [pt.x];
        for (const covId of usableCovs) {
          row.push(resolveCovariateValue(pt, covId) as number);
        }
        return row;
      });
      const termNames = [
        'x',
        ...usableCovs.map((c) => (c === 'pop' ? 'log1p(pop)' : c)),
      ];

      const res = computeMultivariateOLS(compY, compX, termNames);
      return {
        ...res,
        outlierIds: computeOutlierIds(completePoints, res.standardizedResiduals),
      };
    }
  }
}

// ============================================================================
// Distributions: Histogram & Binned Box / Quantile Plot
// ============================================================================

function lerpFinite(min: number, max: number, t: number): number {
  if (t <= 0) return min;
  if (t >= 1) return max;
  const raw =
    min < 0 && max > 0 ? min * (1 - t) + max * t : min + (max - min) * t;
  if (!Number.isFinite(raw)) return t < 0.5 ? min : max;
  return Math.max(min, Math.min(max, raw));
}

export function computeHistogram(
  values: number[],
  ids?: string[],
  isDcHosts?: boolean[],
  binCount?: number,
): { bins: HistogramBin[]; mean: number | null; median: number | null } {
  const validVals: number[] = [];
  const validIds: string[] = [];
  const validHosts: boolean[] = [];

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === 'number' && Number.isFinite(v)) {
      validVals.push(v);
      validIds.push(ids?.[i] ?? String(i));
      validHosts.push(Boolean(isDcHosts?.[i]));
    }
  }

  const n = validVals.length;
  if (n === 0) {
    return { bins: [], mean: null, median: null };
  }

  const stats = twoPassStats(validVals);
  let mean = stats.mean;
  if (!Number.isFinite(mean)) {
    mean = 0;
    for (let i = 0; i < n; i++) mean += validVals[i] / n;
  }
  const sorted = validVals.slice().sort((a, b) => a - b);
  const median = linearQuantile(sorted, 0.5);

  if (stats.min === stats.max) {
    const pad = stats.min === 0 ? 0.5 : Math.abs(stats.min) * 0.05;
    let dcHostCount = 0;
    for (let i = 0; i < n; i++) {
      if (validHosts[i]) dcHostCount++;
    }
    const x0 = Number.isFinite(stats.min - pad) ? stats.min - pad : stats.min;
    const x1 = Number.isFinite(stats.max + pad) ? stats.max + pad : stats.max;
    return {
      bins: [
        {
          x0,
          x1,
          count: n,
          dcHostCount,
          ids: validIds,
        },
      ],
      mean,
      median,
    };
  }

  const halfSpan = stats.max * 0.5 - stats.min * 0.5;

  let k: number;
  if (binCount !== undefined && Number.isFinite(binCount)) {
    k = Math.max(1, Math.min(100, Math.round(binCount)));
  } else {
    const q1 = linearQuantile(sorted, 0.25);
    const q3 = linearQuantile(sorted, 0.75);
    const halfIqr = q3 * 0.5 - q1 * 0.5;
    const sturges = Math.ceil(Math.log2(n) + 1);
    if (halfIqr > 0 && n > 1) {
      const fdRatio = ((halfSpan * 0.5) / halfIqr) * Math.cbrt(n);
      const fdBins = Number.isFinite(fdRatio) ? Math.ceil(fdRatio) : sturges;
      k = Math.max(4, Math.min(40, fdBins));
    } else {
      k = Math.max(4, Math.min(40, sturges));
    }
  }

  const bins: HistogramBin[] = Array.from({ length: k }, (_, b) => ({
    x0: b === 0 ? stats.min : lerpFinite(stats.min, stats.max, b / k),
    x1: b === k - 1 ? stats.max : lerpFinite(stats.min, stats.max, (b + 1) / k),
    count: 0,
    dcHostCount: 0,
    ids: [],
  }));

  for (let i = 0; i < n; i++) {
    const v = validVals[i];
    const t = halfSpan > 0 ? (v * 0.5 - stats.min * 0.5) / halfSpan : 0;
    const rawIdx = v >= stats.max ? k - 1 : Math.floor(t * k);
    const idx = Number.isFinite(rawIdx)
      ? Math.max(0, Math.min(k - 1, rawIdx))
      : 0;
    bins[idx].count++;
    if (validHosts[i]) bins[idx].dcHostCount++;
    bins[idx].ids.push(validIds[i]);
  }

  return {
    bins,
    mean,
    median,
  };
}

function formatBinEdge(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return '0';
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  if (abs >= 10) return v.toFixed(1);
  if (abs >= 1) return v.toFixed(2);
  return v.toPrecision(2);
}

export function computeBinnedQuantiles(
  xs: number[],
  ys: number[],
  ids?: string[],
  binCount?: number,
): QuantileBoxBin[] {
  const len = Math.min(xs.length, ys.length);
  const entries: Array<{ x: number; y: number; id: string }> = [];
  for (let i = 0; i < len; i++) {
    const xi = xs[i];
    const yi = ys[i];
    if (
      typeof xi === 'number' &&
      typeof yi === 'number' &&
      Number.isFinite(xi) &&
      Number.isFinite(yi)
    ) {
      entries.push({ x: xi, y: yi, id: ids?.[i] ?? String(i) });
    }
  }

  const n = entries.length;
  if (n === 0) return [];

  let minX = entries[0].x;
  let maxX = entries[0].x;
  const distinctX = new Set<number>();
  for (let i = 0; i < n; i++) {
    const xv = entries[i].x;
    if (xv < minX) minX = xv;
    if (xv > maxX) maxX = xv;
    distinctX.add(xv);
  }

  let k: number;
  if (binCount !== undefined && Number.isFinite(binCount)) {
    k = Math.max(1, Math.min(30, Math.round(binCount)));
  } else if (minX === maxX) {
    k = 1;
  } else {
    const sturges = Math.ceil(Math.log2(n) + 1);
    k = Math.min(8, Math.max(1, Math.min(distinctX.size, sturges)));
  }

  const buckets: Array<Array<{ x: number; y: number; id: string }>> =
    Array.from({ length: k }, () => []);

  if (minX === maxX || k === 1) {
    for (let i = 0; i < n; i++) buckets[0].push(entries[i]);
  } else {
    const halfSpanX = maxX * 0.5 - minX * 0.5;
    for (let i = 0; i < n; i++) {
      const e = entries[i];
      const t = halfSpanX > 0 ? (e.x * 0.5 - minX * 0.5) / halfSpanX : 0;
      const rawIdx = e.x >= maxX ? k - 1 : Math.floor(t * k);
      const idx = Number.isFinite(rawIdx)
        ? Math.max(0, Math.min(k - 1, rawIdx))
        : 0;
      buckets[idx].push(e);
    }
  }

  const out: QuantileBoxBin[] = [];
  let binIndex = 0;
  for (let b = 0; b < k; b++) {
    const bucket = buckets[b];
    if (bucket.length === 0) continue;

    let bxMin = bucket[0].x;
    let bxMax = bucket[0].x;
    for (let i = 1; i < bucket.length; i++) {
      if (bucket[i].x < bxMin) bxMin = bucket[i].x;
      if (bucket[i].x > bxMax) bxMax = bucket[i].x;
    }

    const sortedEntries = bucket.slice().sort((a, b2) => a.y - b2.y);
    const sortedY = sortedEntries.map((e) => e.y);
    const count = sortedY.length;

    const min = sortedY[0];
    const p10 = linearQuantile(sortedY, 0.1);
    const q1 = linearQuantile(sortedY, 0.25);
    const median = linearQuantile(sortedY, 0.5);
    const q3 = linearQuantile(sortedY, 0.75);
    const p90 = linearQuantile(sortedY, 0.9);
    const max = sortedY[count - 1];

    const iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr;
    const hiFence = q3 + 1.5 * iqr;
    const outlierValues: number[] = [];
    const outlierIds: string[] = [];
    for (let i = 0; i < count; i++) {
      const e = sortedEntries[i];
      if (e.y < loFence || e.y > hiFence) {
        outlierValues.push(e.y);
        outlierIds.push(e.id);
      }
    }

    const label =
      bxMin === bxMax
        ? formatBinEdge(bxMin)
        : `${formatBinEdge(bxMin)}–${formatBinEdge(bxMax)}`;

    out.push({
      binIndex,
      label,
      xMin: bxMin,
      xMax: bxMax,
      count,
      min,
      p10,
      q1,
      median,
      q3,
      p90,
      max,
      outlierValues,
      outlierIds,
    });
    binIndex++;
  }

  return out;
}
