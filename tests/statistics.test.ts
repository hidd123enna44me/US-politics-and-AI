import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  COUNTY_ONLY_INDICATORS,
  INDICATOR_VALUE_GETTERS,
  buildRegressionDataset,
  computeBinnedQuantiles,
  computeBivariateOLS,
  computeHistogram,
  computeLogLinearOLS,
  computeMultivariateOLS,
  computePearson,
  computeQuadraticOLS,
  computeSpearman,
  computeWeightedOLS,
  fTestPValue,
  getIndicatorValue,
  isDcHostUnit,
  runRegressionModel,
  studentTTwoTailedPValue,
  transformValue,
  type BuiltDataset,
  type ObservationPoint,
} from '../src/utils/statistics.ts';
import type { LoadedMapData } from '../src/hooks/useMapData.ts';
import type {
  AggregatedUnitRecord,
  AggregationsData,
  ChoroplethIndicatorId,
  CountyRecord,
  FilterState,
} from '../src/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEBAPP_ROOT = path.resolve(__dirname, '..');

function assertNear(actual: number | null, expected: number, tol: number, label: string) {
  assert.notEqual(actual, null, `${label}: expected number, got null`);
  assert.ok(Number.isFinite(actual as number), `${label}: expected finite, got ${actual}`);
  assert.ok(
    Math.abs((actual as number) - expected) <= tol,
    `${label}: got ${actual}, expected ${expected} (diff=${Math.abs((actual as number) - expected)}, tol=${tol})`,
  );
}

function assertNoNaN(value: unknown, trail = 'root') {
  if (typeof value === 'number') {
    assert.ok(!Number.isNaN(value), `Found NaN at ${trail}`);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      assertNoNaN(value[i], `${trail}[${i}]`);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'unit') continue;
      assertNoNaN(v, `${trail}.${k}`);
    }
  }
}

function defaultStudyFilters(overrides: Partial<FilterState> = {}): FilterState {
  return {
    gridRegion: 'ALL',
    minMw: 0,
    minPop: 0,
    minPopDens: 0,
    operator: 'ALL',
    atlasStatuses: {
      Operational: true,
      'Under Construction': true,
      Permitted: true,
      Announced: true,
      Cancelled: false,
    },
    choroplethOpacity: 0.85,
    ...overrides,
  };
}

function makeCounty(overrides: Partial<CountyRecord> & { f: string }): CountyRecord {
  const f = overrides.f;
  return {
    f,
    n: `County ${f}`,
    s: 'VA',
    sn: 'Virginia',
    reg: 'PJM',
    regM: 'PJM',
    baCode: null,
    baName: null,
    nerc: null,
    utilName: null,
    rucc: 1,
    urbanClass: 'Large Metro',
    cbsaCode: '47900',
    cbsaTitle: 'Washington-Arlington-Alexandria',
    cbsaType: 'Metro',
    censusDiv: 'South Atlantic',
    nearestDcKm: 10,
    dcWithin10km: 2,
    c: [-77.5, 39.0],
    pop: 100000,
    vap: 75000,
    areaSqMi: 500,
    popDens: 200,
    popG: 2.0,
    mig: 5.0,
    intlMig: 1.5,
    natChg: 2.5,
    gqPct: 1.2,
    medAge: 38.0,
    pct65: 15.0,
    inc: 80000,
    pov: 8.5,
    childPov: 10.0,
    mwT: 0,
    mwO: 0,
    mwC: 0,
    mwP: 0,
    mwCap: 0,
    mwDens: 0,
    mwPlanShare: null,
    mwOpShare: null,
    pipeRatio: null,
    bldg: 0,
    campN: 0,
    im3Pts: 0,
    sqft: 0,
    ops: 0,
    atlasN: 0,
    atlasOp: 0,
    atlasCon: 0,
    atlasPlan: 0,
    atlasCanc: 0,
    h26: { d: 600, r: 400, t: 1000, ds: 0.6 },
    s26: { d: 550, r: 450, t: 1000, ds: 0.55 },
    g26: { d: 520, r: 480, t: 1000, ds: 0.52 },
    b26: { d: 600, r: 400, t: 1000, ds: 0.6, o: 'U.S. House' },
    h22: { d: 540, r: 460, t: 1000, ds: 0.54 },
    p24: { d: 580, r: 420, t: 1000, ds: 0.58 },
    p20: { d: 570, r: 430, t: 1000, ds: 0.57 },
    sh2226: 0.06,
    sh2426: 0.02,
    sh2024: 0.01,
    turn20: 0.72,
    turn22: 0.52,
    turn24: 0.70,
    turn26: 0.55,
    turnChg2024: -0.02,
    turnChg2226: 0.05,
    margin24: 0.16,
    margin26: 0.20,
    comp24: 0.84,
    splitHS26: 0.05,
    splitHG26: 0.08,
    splitH22P20: -0.03,
    elecRes: 14.5,
    elecInd: 8.2,
    elecResChg: 12.0,
    elecLoadChg: 8.5,
    co2Rate: 700,
    renPct: 35,
    droughtD1: 5,
    ...overrides,
  };
}

function makeAggUnit(
  overrides: Partial<AggregatedUnitRecord> & { id: string; level: AggregatedUnitRecord['level'] },
): AggregatedUnitRecord {
  const { id, level } = overrides;
  return {
    id,
    level,
    name: `Unit ${id}`,
    code: id,
    countyCount: 1,
    powerCountyCount: 0,
    dcCountyCount: 0,
    countyFips: [],
    topCounties: [],
    reportingCounts: {},
    ballotN: 0,
    c: [-77.5, 39.0],
    pop: 100000,
    vap: 75000,
    areaSqMi: 500,
    popDens: 200,
    popG: 2.0,
    mig: 5.0,
    intlMig: 1.5,
    natChg: 2.5,
    gqPct: 1.2,
    medAge: 38.0,
    pct65: 15.0,
    inc: 80000,
    pov: 8.5,
    childPov: 10.0,
    mwT: 0,
    mwO: 0,
    mwC: 0,
    mwP: 0,
    mwCap: 0,
    mwDens: 0,
    mwPlanShare: null,
    mwOpShare: null,
    pipeRatio: null,
    bldg: 0,
    campN: 0,
    im3Pts: 0,
    sqft: 0,
    ops: 0,
    atlasN: 0,
    atlasOp: 0,
    atlasCon: 0,
    atlasPlan: 0,
    atlasCanc: 0,
    h26: { d: 600, r: 400, t: 1000, ds: 0.6 },
    s26: { d: 550, r: 450, t: 1000, ds: 0.55 },
    g26: { d: 520, r: 480, t: 1000, ds: 0.52 },
    b26: { d: 600, r: 400, t: 1000, ds: 0.6, o: 'U.S. House' },
    h22: { d: 540, r: 460, t: 1000, ds: 0.54 },
    p24: { d: 580, r: 420, t: 1000, ds: 0.58 },
    p20: { d: 570, r: 430, t: 1000, ds: 0.57 },
    sh2226: 0.06,
    sh2426: 0.02,
    sh2024: 0.01,
    turn20: 0.72,
    turn22: 0.52,
    turn24: 0.70,
    turn26: 0.55,
    turnChg2024: -0.02,
    turnChg2226: 0.05,
    margin24: 0.16,
    margin26: 0.20,
    comp24: 0.84,
    splitHS26: 0.05,
    splitHG26: 0.08,
    splitH22P20: -0.03,
    elecRes: 14.5,
    elecInd: 8.2,
    elecResChg: 12.0,
    elecLoadChg: 8.5,
    co2Rate: 700,
    renPct: 35,
    droughtD1: 5,
    ...overrides,
  };
}

function buildMockMapData(
  counties: CountyRecord[],
  states: Record<string, AggregatedUnitRecord> = {},
  cbsas: Record<string, AggregatedUnitRecord> = {},
): LoadedMapData {
  const countiesByFips: Record<string, CountyRecord> = {};
  for (const c of counties) countiesByFips[c.f] = c;

  return {
    countiesByFips,
    countyList: counties,
    countyFeatures: [],
    featureByFips: {},
    stateFeatures: [],
    stateFeatureById: {},
    gridRegionFeatures: [],
    gridRegionFeatureById: {},
    gridRegionMeshD: '',
    cbsaFeatures: [],
    cbsaFeatureById: {},
    nonCbsaOutlineD: '',
    statesMeshD: '',
    nationOutlineD: '',
    aggregations: {
      states,
      gridRegions: {},
      cbsas,
      ruccTiers: {},
      censusDivisions: {},
    },
    analytics: {} as LoadedMapData['analytics'],
    atlasProjects: [],
    im3Campuses: [],
    im3Buildings: [],
    im3Points: [],
    ballotMeasures: [],
    metadata: {} as LoadedMapData['metadata'],
  };
}

// ============================================================================
// Group A — Special Functions (studentTTwoTailedPValue, fTestPValue)
// ============================================================================

test('Group A: studentTTwoTailedPValue & fTestPValue closed-form values', () => {
  assertNear(studentTTwoTailedPValue(0, 5), 1, 1e-12, 't(0, 5)');
  assertNear(fTestPValue(0, 2, 5), 1, 1e-12, 'F(0, 2, 5)');
  assertNear(studentTTwoTailedPValue(1, 1), 0.5, 1e-10, 't(1, 1)');
  assertNear(
    studentTTwoTailedPValue(Math.sqrt(3), 1),
    1 / 3,
    1e-10,
    't(sqrt(3), 1)',
  );
  assertNear(
    studentTTwoTailedPValue(Math.SQRT2, 2),
    1 - Math.SQRT2 / 2,
    1e-10,
    't(sqrt(2), 2)',
  );
  assertNear(
    studentTTwoTailedPValue(2.2281388519649385, 10),
    0.05,
    1e-10,
    't(2.228139, 10)',
  );
  assertNear(
    studentTTwoTailedPValue(1.959963984540054, 1e12),
    0.05,
    1e-10,
    't(1.95996, 1e12) normal fallback',
  );
  assertNear(
    fTestPValue(2.5 * 2.5, 1, 7),
    studentTTwoTailedPValue(2.5, 7),
    1e-12,
    'F(t^2, 1, df) == t(t, df)',
  );
  assertNear(fTestPValue(9.35, 2, 2), 1 / 10.35, 1e-10, 'F(9.35, 2, 2)');
  assertNear(
    fTestPValue(3.09839121214078, 3, 20),
    0.05,
    1e-10,
    'F(3.09839, 3, 20)',
  );

  // Invalid / non-finite edge cases never throw or return NaN
  const invalids = [
    studentTTwoTailedPValue(Number.NaN, 5),
    studentTTwoTailedPValue(2, 0),
    studentTTwoTailedPValue(2, -3),
    studentTTwoTailedPValue(Number.POSITIVE_INFINITY, 5),
    fTestPValue(Number.NaN, 2, 5),
    fTestPValue(-1, 2, 5),
    fTestPValue(5, 0, 5),
    fTestPValue(Number.POSITIVE_INFINITY, 2, 5),
  ];
  for (const v of invalids) {
    assert.ok(Number.isFinite(v), `Expected finite fallback, got ${v}`);
  }
});

// ============================================================================
// Group B — Correlations (computePearson, computeSpearman)
// ============================================================================

test('Group B: Pearson and tie-adjusted Spearman correlations', () => {
  const xs = [1, 2, 3, 4, 5];
  const ys = [3, 5, 4, 8, 10];

  const p = computePearson(xs, ys);
  assertNear(p.r, 17 / Math.sqrt(340), 1e-12, 'Pearson r');
  assertNear(p.pValue, 0.025864584078718722, 1e-10, 'Pearson p');

  const sNoTie = computeSpearman(xs, ys);
  assertNear(sNoTie.r, 0.9, 1e-12, 'Spearman r (no ties)');
  assertNear(sNoTie.pValue, 0.0373860734684972, 1e-10, 'Spearman p (no ties)');

  // Ties: avg ranks rx = [1, 2.5, 2.5, 4, 5], ry = [1, 2, 3.5, 3.5, 5] -> 35/38
  const sTie = computeSpearman([10, 20, 20, 30, 40], [5, 10, 15, 15, 25]);
  assertNear(sTie.r, 35 / 38, 1e-12, 'Spearman r (with ties)');
  assertNear(sTie.pValue, 0.0263105196855769, 1e-10, 'Spearman p (with ties)');

  const sNeg = computeSpearman([1, 2, 3, 4], [100, 50, 20, -5]);
  assertNear(sNeg.r, -1, 1e-12, 'Spearman r (-1)');
  assertNear(sNeg.pValue, 0, 1e-12, 'Spearman p (-1)');

  const c1 = computePearson([5, 5, 5, 5], [1, 2, 3, 4]);
  assert.equal(c1.r, null);
  assert.equal(c1.pValue, null);

  const c2 = computeSpearman([1, 2], [3, 4]);
  assert.equal(c2.r, 1);
  assert.equal(c2.pValue, null);
  assertNoNaN(c2);
});

// ============================================================================
// Group C — Bivariate OLS (computeBivariateOLS)
// ============================================================================

test('Group C: Bivariate OLS closed-form fit and outlier detection', () => {
  const res = computeBivariateOLS([1, 2, 3, 4, 5], [3, 5, 4, 8, 10]);
  assert.equal(res.status, 'ok');
  assert.equal(res.n, 5);
  assert.equal(res.dfModel, 1);
  assert.equal(res.dfResidual, 3);
  assertNear(res.slope, 1.7, 1e-12, 'slope');
  assertNear(res.intercept, 0.9, 1e-12, 'intercept');
  assertNear(res.r2, 0.85, 1e-12, 'r2');
  assertNear(res.adjR2, 0.8, 1e-12, 'adjR2');
  assertNear(res.pearsonR, 17 / Math.sqrt(340), 1e-12, 'pearsonR');
  assertNear(res.spearmanR, 0.9, 1e-12, 'spearmanR');
  assertNear(res.standardError, Math.sqrt(1.7), 1e-12, 'standardError');
  assertNear(res.slopeStandardError, Math.sqrt(0.17), 1e-12, 'slopeSE');
  assertNear(res.tStat, Math.sqrt(17), 1e-12, 'tStat');
  assertNear(res.fStat, 17, 1e-12, 'fStat');
  assertNear(res.pValue, 0.025864584078718722, 1e-10, 'pValue');
  assertNear(res.fPValue, 0.025864584078718722, 1e-10, 'fPValue');

  const expectedFitted = [2.6, 4.3, 6.0, 7.7, 9.4];
  const expectedRes = [0.4, 0.7, -2.0, 0.3, 0.6];
  for (let i = 0; i < 5; i++) {
    assertNear(res.fitted[i], expectedFitted[i], 1e-12, `fitted[${i}]`);
    assertNear(res.residuals[i], expectedRes[i], 1e-12, `residuals[${i}]`);
  }
  assert.equal(res.curvePoints.length, 2);
  assert.ok(res.curvePoints[0].x < res.curvePoints[1].x);
  assertNear(res.curvePoints[0].y, 0.9 + 1.7 * 1, 1e-12, 'curve[0].y');
  assertNear(res.curvePoints[1].y, 0.9 + 1.7 * 5, 1e-12, 'curve[1].y');
  assertNoNaN(res);

  // Outlier detection via runRegressionModel
  const pts: ObservationPoint[] = Array.from({ length: 10 }, (_, i) => {
    const xv = i + 1;
    const yv = i === 9 ? 100 : 2 * xv;
    const c = makeCounty({ f: `0000${i}`, mwT: xv, inc: yv });
    return {
      id: `u${i}`,
      label: `u${i}`,
      sublabel: '',
      level: 'county',
      rawX: xv,
      rawY: yv,
      x: xv,
      y: yv,
      pop: 1000,
      isDcHost: true,
      unit: c,
    };
  });
  const ds: BuiltDataset = {
    points: pts,
    totalUnitsInLevel: 10,
    subsetCount: 10,
    droppedMissing: 0,
    droppedInvalidTransform: 0,
  };
  const outRes = runRegressionModel(ds, 'ols');
  assert.equal(outRes.status, 'ok');
  assert.ok(outRes.outlierIds.includes('u9'), 'Expected u9 in outlierIds');
  assert.ok(Math.abs(outRes.standardizedResiduals[9]) >= 2);
});

// ============================================================================
// Group D — Transforms & Dataset Builder
// ============================================================================

test('Group D: transformValue, isDcHostUnit, and buildRegressionDataset', () => {
  assert.equal(transformValue(0, 'linear'), 0);
  assert.equal(transformValue(-5, 'linear'), -5);
  assert.equal(transformValue(Number.NaN, 'linear'), null);
  assert.equal(transformValue(Number.POSITIVE_INFINITY, 'linear'), null);

  assert.equal(transformValue(0, 'log1p'), 0);
  assertNear(transformValue(Math.E - 1, 'log1p'), 1, 1e-12, 'log1p(e-1)');
  assertNear(transformValue(-0.5, 'log1p'), Math.log(0.5), 1e-12, 'log1p(-0.5)');
  assert.equal(transformValue(-1, 'log1p'), null);
  assert.equal(transformValue(-2, 'log1p'), null);
  assert.equal(transformValue(Number.NEGATIVE_INFINITY, 'log1p'), null);

  // DC Host unit definition
  assert.equal(isDcHostUnit(makeCounty({ f: '1', mwT: 0, bldg: 0, atlasN: 0, campN: 0, im3Pts: 0 })), false);
  assert.equal(isDcHostUnit(makeCounty({ f: '2', mwT: 10 })), true);
  assert.equal(isDcHostUnit(makeCounty({ f: '3', bldg: 1 })), true);
  assert.equal(isDcHostUnit(makeCounty({ f: '4', atlasN: 1 })), true);
  assert.equal(isDcHostUnit(makeCounty({ f: '5', campN: 1 })), true);
  assert.equal(isDcHostUnit(makeCounty({ f: '6', im3Pts: 1 })), true);
  assert.equal(isDcHostUnit(makeAggUnit({ id: '01', level: 'state', dcCountyCount: 0 })), false);
  assert.equal(isDcHostUnit(makeAggUnit({ id: '51', level: 'state', dcCountyCount: 3 })), true);

  // log1p exact linear recovery + subset/drop tracking
  const c0 = makeCounty({ f: '00001', mwT: 0, inc: 10, regM: 'PJM', pop: 50000, popDens: 100 });
  const c1 = makeCounty({ f: '00002', mwT: Math.E - 1, inc: 12, regM: 'PJM', pop: 150000, popDens: 300 });
  const c2 = makeCounty({ f: '00003', mwT: Math.E ** 2 - 1, inc: 14, regM: 'ERCOT', pop: 250000, popDens: 500 });
  const c3 = makeCounty({ f: '00004', mwT: Math.E ** 3 - 1, inc: 16, regM: 'PJM', pop: 350000, popDens: 700 });
  const cMissing = makeCounty({ f: '00005', mwT: 10, inc: null, regM: 'PJM', pop: 400000, popDens: 800 });
  const cNeg = makeCounty({ f: '00006', mwT: -2, inc: 20, regM: 'PJM', pop: 400000, popDens: 800 });

  const mockData = buildMockMapData([c0, c1, c2, c3, cMissing, cNeg]);

  const builtLog = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'log1p',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(builtLog.totalUnitsInLevel, 6);
  assert.equal(builtLog.subsetCount, 6);
  assert.equal(builtLog.droppedMissing, 1);
  assert.equal(builtLog.droppedInvalidTransform, 1);
  assert.equal(builtLog.points.length, 4);

  const fitLog = runRegressionModel(builtLog, 'ols');
  assert.equal(fitLog.status, 'ok');
  assertNear(fitLog.slope, 2, 1e-12, 'log1p recovered slope');
  assertNear(fitLog.intercept, 10, 1e-12, 'log1p recovered intercept');
  assertNear(fitLog.r2, 1, 1e-12, 'log1p recovered r2');

  // dcHost subset
  const builtDc = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'dcHost',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(builtDc.subsetCount, 4); // c1, c2, c3, cMissing

  // studyFilters + countyMinPop override
  const builtStudy = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'studyFilters',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters({ gridRegion: 'PJM', minPop: 100000 }),
  });
  assert.equal(builtStudy.subsetCount, 4); // c1, c3, cMissing, cNeg (c0 pop=50k, c2 ERCOT)

  const builtSlider = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
    countyMinPop: 200000,
    countyMinPopDens: 400,
  });
  assert.equal(builtSlider.subsetCount, 4); // c2, c3, cMissing, cNeg

  // State/CBSA studyFilters (gridRegion + unitPopStats via countyFips)
  const st1 = makeAggUnit({ id: '51', level: 'state', countyFips: ['00001', '00002'] });
  const st2 = makeAggUnit({ id: '48', level: 'state', countyFips: ['00003'] });
  const stData = buildMockMapData([c0, c1, c2], { '51': st1, '48': st2 });
  const stBuilt = buildRegressionDataset(stData, {
    level: 'state',
    xId: 'mwT',
    yId: 'inc',
    subset: 'studyFilters',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters({ gridRegion: 'PJM', minPop: 100000 }),
  });
  assert.equal(stBuilt.subsetCount, 1);
  assert.equal(stBuilt.points[0].id, '51');
});

// ============================================================================
// Group E — Weighted OLS (computeWeightedOLS)
// ============================================================================

test('Group E: Weighted OLS closed-form, scale invariance, and non-positive weight guard', () => {
  const xs = [1, 2, 3, 4];
  const ys = [2, 3, 5, 10];
  const w1 = [4, 4, 1, 1];
  const res1 = computeWeightedOLS(xs, ys, w1);

  assert.equal(res1.status, 'ok');
  assertNear(res1.slope, 205 / 89, 1e-12, 'WLS slope');
  assertNear(res1.intercept, -78 / 89, 1e-12, 'WLS intercept');
  assertNear(res1.r2, 8405 / 9701, 1e-12, 'WLS r2');
  assertNear(res1.terms[0].standardError, Math.sqrt(14580) / 89, 1e-12, 'WLS intercept SE');
  assertNear(res1.terms[1].standardError, Math.sqrt(3240) / 89, 1e-12, 'WLS slope SE');

  const resScaled = computeWeightedOLS(xs, ys, [4000, 4000, 1000, 1000]);
  assertNear(resScaled.slope, res1.slope!, 1e-12, 'WLS scale-inv slope');
  assertNear(resScaled.intercept, res1.intercept!, 1e-12, 'WLS scale-inv intercept');
  assertNear(resScaled.r2, res1.r2!, 1e-12, 'WLS scale-inv r2');
  assertNear(resScaled.tStat, res1.tStat!, 1e-12, 'WLS scale-inv tStat');
  assertNear(resScaled.pValue, res1.pValue!, 1e-12, 'WLS scale-inv pValue');
  assertNear(resScaled.fStat, res1.fStat!, 1e-12, 'WLS scale-inv fStat');

  const resIgnoreBadW = computeWeightedOLS(
    [1, 2, 3, 4, 5, 6],
    [2, 3, 5, 10, 999, -999],
    [4, 4, 1, 1, 0, -5],
  );
  assert.equal(resIgnoreBadW.n, 4);
  assertNear(resIgnoreBadW.slope, 205 / 89, 1e-12, 'WLS ignores <=0 weights');

  const resTooFew = computeWeightedOLS([1, 2, 3], [2, 3, 5], [1, 1, 0]);
  assert.equal(resTooFew.status, 'insufficient_df');
  assertNoNaN(resTooFew);
});

// ============================================================================
// Group F — Quadratic OLS (computeQuadraticOLS)
// ============================================================================

test('Group F: Quadratic OLS orthogonal-residual, large offset stability, and degenerate X', () => {
  const res = computeQuadraticOLS([-2, -1, 0, 1, 2], [11, 3.5, 2, 1.5, -3]);
  assert.equal(res.status, 'ok');
  assert.equal(res.n, 5);
  assert.equal(res.dfModel, 2);
  assert.equal(res.dfResidual, 2);
  assertNear(res.intercept, 2, 1e-12, 'quad intercept');
  assertNear(res.slope, -3, 1e-12, 'quad slope');
  assertNear(res.quadraticTerm, 0.5, 1e-12, 'quad x^2');
  assertNear(res.r2, 93.5 / 103.5, 1e-12, 'quad r2');
  assertNear(res.standardError, Math.sqrt(5), 1e-12, 'quad SE');
  assertNear(res.terms[0].standardError, Math.sqrt(17 / 7), 1e-12, 'quad intercept SE');
  assertNear(res.terms[1].standardError, Math.sqrt(0.5), 1e-12, 'quad x SE');
  assertNear(res.terms[2].standardError, Math.sqrt(5 / 14), 1e-12, 'quad x^2 SE');
  assertNear(res.fStat, 9.35, 1e-12, 'quad fStat');
  assertNear(res.fPValue, 1 / 10.35, 1e-10, 'quad fPValue');
  assert.ok(res.curvePoints.length >= 10);
  for (const pt of res.curvePoints) {
    assertNear(pt.y, 2 - 3 * pt.x + 0.5 * pt.x * pt.x, 1e-11, 'quad curve point');
  }

  // Large offset stability: x + 1e6
  const xBig = [-2, -1, 0, 1, 2].map((v) => v + 1e6);
  const yExact = [-2, -1, 0, 1, 2].map((z) => 3 + 2 * z + 0.5 * z * z);
  const resBig = computeQuadraticOLS(xBig, yExact);
  assert.equal(resBig.status, 'ok');
  assertNear(resBig.quadraticTerm, 0.5, 1e-8, 'large-offset quad x^2');
  assertNear(resBig.r2, 1, 1e-12, 'large-offset quad r2');
  for (let i = 0; i < xBig.length; i++) {
    assertNear(resBig.fitted[i], yExact[i], 1e-9, `large-offset fitted[${i}]`);
  }

  // Degenerate 2 distinct X values -> singular_matrix
  const resSing = computeQuadraticOLS([0, 1, 0, 1, 0], [1, 2, 1, 3, 2]);
  assert.equal(resSing.status, 'singular_matrix');
  assertNoNaN(resSing);
});

// ============================================================================
// Group G — Log-Linear OLS (computeLogLinearOLS)
// ============================================================================

test('Group G: Log-linear OLS and strict Y > 0 domain validation', () => {
  const xs = [0, 1, 2, 3, 4];
  const ys = [
    Math.exp(1),
    Math.exp(1.6),
    Math.exp(1.8),
    Math.exp(2.6),
    Math.exp(3.0),
  ];

  // 2-argument call
  const res2 = computeLogLinearOLS(xs, ys);
  assert.equal(res2.status, 'ok');
  assert.equal(res2.n, 5);
  assert.equal(res2.dfModel, 1);
  assert.equal(res2.dfResidual, 3);
  assertNear(res2.intercept, 1.0, 1e-12, 'logLinear intercept');
  assertNear(res2.slope, 0.5, 1e-12, 'logLinear slope');
  assertNear(res2.r2, 2.5 / 2.56, 1e-12, 'logLinear r2');
  assertNear(res2.standardError, Math.sqrt(0.02), 1e-12, 'logLinear SE');
  for (const pt of res2.curvePoints) {
    assertNear(pt.y, Math.exp(1 + 0.5 * pt.x), 1e-10, 'logLinear curve');
  }

  // 3-argument call
  const res3 = computeLogLinearOLS(xs, ys, [-1, 5]);
  assert.equal(res3.status, 'ok');
  assertNear(res3.curvePoints[0].x, -1, 1e-12, 'logLinear 3-arg min x');
  assertNear(res3.curvePoints[res3.curvePoints.length - 1].x, 5, 1e-12, 'logLinear 3-arg max x');

  // Strict domain checks
  const invAllZero = computeLogLinearOLS([1, 2, 3, 4], [0, -1, -2, 0]);
  assert.equal(invAllZero.status, 'invalid_log_linear_domain');
  assertNoNaN(invAllZero);

  const invPartial = computeLogLinearOLS([1, 2, 3, 4], [0, -1, 2, 3]);
  assert.equal(invPartial.status, 'invalid_log_linear_domain');
  assertNoNaN(invPartial);
});

// ============================================================================
// Group H — Multivariate OLS (computeMultivariateOLS)
// ============================================================================

test('Group H: Hadamard-orthogonal multivariate OLS and collinearity detection', () => {
  const X = [
    [-1, -1, -1],
    [1, -1, -1],
    [-1, 1, -1],
    [1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [-1, 1, 1],
    [1, 1, 1],
  ];
  const y = [5, 9, -1, 7, 13, 21, 11, 15];
  const res = computeMultivariateOLS(y, X, ['x', 'c1', 'c2']);

  assert.equal(res.status, 'ok');
  assert.equal(res.n, 8);
  assert.equal(res.dfModel, 3);
  assert.equal(res.dfResidual, 4);
  assertNear(res.intercept, 10, 1e-12, 'mv intercept');
  assertNear(res.slope, 3, 1e-12, 'mv slope');
  assert.equal(res.terms.length, 4);
  assertNear(res.terms[0].estimate, 10, 1e-12, 'term 0');
  assertNear(res.terms[1].estimate, 3, 1e-12, 'term 1');
  assertNear(res.terms[2].estimate, -2, 1e-12, 'term 2');
  assertNear(res.terms[3].estimate, 5, 1e-12, 'term 3');

  for (let i = 0; i < 4; i++) {
    assertNear(res.terms[i].standardError, 0.5, 1e-12, `mv SE[${i}]`);
  }
  assertNear(res.terms[0].tStat, 20, 1e-12, 'mv t0');
  assertNear(res.terms[1].tStat, 6, 1e-12, 'mv t1');
  assertNear(res.terms[2].tStat, -4, 1e-12, 'mv t2');
  assertNear(res.terms[3].tStat, 10, 1e-12, 'mv t3');

  assertNear(res.pValue, 0.00388253704696051, 1e-10, 'mv p1');
  assertNear(res.terms[2].pValue, 0.01613008990009246, 1e-10, 'mv p2');
  assertNear(res.terms[3].pValue, 0.000562003622715968, 1e-10, 'mv p3');

  assertNear(res.r2, 38 / 39, 1e-12, 'mv r2');
  assertNear(res.adjR2, 149 / 156, 1e-12, 'mv adjR2');
  assertNear(res.standardError, Math.SQRT2, 1e-12, 'mv RSE');
  assertNear(res.fStat, 152 / 3, 1e-12, 'mv fStat');
  assertNear(res.fPValue, 0.0012221541825680614, 1e-10, 'mv fPValue');

  // Collinear matrix: c2 = 2*x + 3*c1
  const XSing = X.map(([xv, c1]) => [xv, c1, 2 * xv + 3 * c1]);
  const resSing = computeMultivariateOLS(y, XSing, ['x', 'c1', 'c2']);
  assert.equal(resSing.status, 'singular_matrix');
  assertNoNaN(resSing);
});

// ============================================================================
// Group I — Histogram & Binned Quantiles
// ============================================================================

test('Group I: computeHistogram and computeBinnedQuantiles', () => {
  const vals = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const ids = vals.map((v) => `u${v}`);
  const hosts = vals.map((v) => v % 2 === 0);

  const hist = computeHistogram(vals, ids, hosts, 5);
  assertNear(hist.mean, 4.5, 1e-12, 'hist mean');
  assertNear(hist.median, 4.5, 1e-12, 'hist median');
  assert.equal(hist.bins.length, 5);
  assert.equal(hist.bins.reduce((s, b) => s + b.count, 0), 10);
  assert.equal(hist.bins.reduce((s, b) => s + b.dcHostCount, 0), 5);
  const collectedIds = hist.bins.flatMap((b) => b.ids).sort();
  assert.deepEqual(collectedIds, ids.slice().sort());

  const emptyHist = computeHistogram([]);
  assert.deepEqual(emptyHist, { bins: [], mean: null, median: null });

  const constHist = computeHistogram([5, 5, 5, 5]);
  assert.equal(constHist.mean, 5);
  assert.equal(constHist.median, 5);
  assert.equal(constHist.bins.length, 1);
  assert.equal(constHist.bins[0].count, 4);

  const qBins = computeBinnedQuantiles(
    [1, 2, 3, 4, 5, 6, 7, 8],
    [10, 20, 30, 40, 100, 101, 102, 1000],
    ['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'],
    2,
  );
  assert.equal(qBins.length, 2);
  assert.equal(qBins[0].count, 4);
  assert.equal(qBins[0].min, 10);
  assert.equal(qBins[0].median, 25);
  assert.equal(qBins[0].max, 40);
  for (const b of qBins) {
    assert.ok(b.min <= b.p10 && b.p10 <= b.q1 && b.q1 <= b.median && b.median <= b.q3 && b.q3 <= b.p90 && b.p90 <= b.max);
  }
  assert.ok(qBins[1].outlierValues.includes(1000));
  assert.ok(qBins[1].outlierIds.includes('u7'));

  assert.deepEqual(computeBinnedQuantiles([], []), []);
  const constQ = computeBinnedQuantiles([3, 3, 3], [1, 2, 3]);
  assert.equal(constQ.length, 1);
  assert.equal(constQ[0].count, 3);
  assertNoNaN({ hist, constHist, qBins, constQ });
});

// ============================================================================
// Group J — Complete Edge-Case Matrix (All 7 RegressionStatus & NaN-Free)
// ============================================================================

test('Group J: Edge-case matrix across all regression models', () => {
  const emptyOls = computeBivariateOLS([], []);
  assert.equal(emptyOls.status, 'empty');

  const insOls = computeBivariateOLS([1, 2], [3, 4]);
  assert.equal(insOls.status, 'insufficient_df');

  const insQuad = computeQuadraticOLS([1, 2, 3], [1, 4, 9]);
  assert.equal(insQuad.status, 'insufficient_df');

  const insMv = computeMultivariateOLS(
    [1, 2, 3, 4],
    [
      [1, 2, 1],
      [2, 3, 4],
      [3, 5, 2],
      [4, 7, 9],
    ],
    ['x', 'c1', 'c2'],
  );
  assert.equal(insMv.status, 'insufficient_df');

  const constX = computeBivariateOLS([5, 5, 5, 5], [1, 2, 3, 4]);
  assert.equal(constX.status, 'constant_x');

  // Float-noise constant check (0.1 repeated)
  const constFloatNoise = computeBivariateOLS([0.1, 0.1, 0.1, 0.1], [1, 2, 3, 4]);
  assert.equal(constFloatNoise.status, 'constant_x');

  const constY = computeBivariateOLS([1, 2, 3, 4], [7, 7, 7, 7]);
  assert.equal(constY.status, 'constant_y');

  // Non-finite values dropped safely
  const nonFiniteOls = computeBivariateOLS(
    [1, 2, Number.NaN, 3, Number.POSITIVE_INFINITY, 4],
    [2, 4, 10, 6, 20, 8],
  );
  assert.equal(nonFiniteOls.status, 'ok');
  assert.equal(nonFiniteOls.n, 4);
  assertNear(nonFiniteOls.slope, 2, 1e-12, 'non-finite filtered slope');

  // countyOnly indicators on state / cbsa -> empty
  const st = makeAggUnit({ id: '51', level: 'state', countyFips: ['51107'] });
  const cbsa = makeAggUnit({ id: '47900', level: 'cbsa', countyFips: ['51107'] });
  const c = makeCounty({ f: '51107' });
  const mock = buildMockMapData([c], { '51': st }, { '47900': cbsa });

  for (const ind of COUNTY_ONLY_INDICATORS) {
    const stDs = buildRegressionDataset(mock, {
      level: 'state',
      xId: ind,
      yId: 'inc',
      subset: 'all',
      xTransform: 'linear',
      yTransform: 'linear',
      studyFilters: defaultStudyFilters(),
    });
    assert.equal(stDs.points.length, 0);
    assert.equal(stDs.droppedMissing, 1);
    const stFit = runRegressionModel(stDs, 'ols');
    assert.equal(stFit.status, 'empty');
    assertNoNaN(stFit);
  }

  for (const result of [
    emptyOls,
    insOls,
    insQuad,
    insMv,
    constX,
    constFloatNoise,
    constY,
    nonFiniteOls,
  ]) {
    assertNoNaN(result);
  }
});

// ============================================================================
// Group K — Real-Data Smoke Tests & 58-Indicator Parity Check
// ============================================================================

test('Group K1: Real public/data/*.json smoke test', () => {
  const countiesPath = path.join(WEBAPP_ROOT, 'public', 'data', 'counties.json');
  const aggsPath = path.join(WEBAPP_ROOT, 'public', 'data', 'aggregations.json');

  const countiesByFips = JSON.parse(
    fs.readFileSync(countiesPath, 'utf-8'),
  ) as Record<string, CountyRecord>;
  const aggregations = JSON.parse(
    fs.readFileSync(aggsPath, 'utf-8'),
  ) as AggregationsData;
  const countyList = Object.values(countiesByFips);

  const realData: LoadedMapData = {
    countiesByFips,
    countyList,
    countyFeatures: [],
    featureByFips: {},
    stateFeatures: [],
    stateFeatureById: {},
    gridRegionFeatures: [],
    gridRegionFeatureById: {},
    gridRegionMeshD: '',
    cbsaFeatures: [],
    cbsaFeatureById: {},
    nonCbsaOutlineD: '',
    statesMeshD: '',
    nationOutlineD: '',
    aggregations,
    analytics: {} as LoadedMapData['analytics'],
    atlasProjects: [],
    im3Campuses: [],
    im3Buildings: [],
    im3Points: [],
    ballotMeasures: [],
    metadata: {} as LoadedMapData['metadata'],
  };

  // 1. County mwT vs b26_ds
  const cAll = buildRegressionDataset(realData, {
    level: 'county',
    xId: 'mwT',
    yId: 'b26_ds',
    subset: 'all',
    xTransform: 'log1p',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(cAll.totalUnitsInLevel, 3142);
  assert.equal(
    cAll.subsetCount,
    cAll.points.length + cAll.droppedMissing + cAll.droppedInvalidTransform,
  );
  const cAllFit = runRegressionModel(cAll, 'ols');
  assert.equal(cAllFit.status, 'ok');
  assertNoNaN(cAllFit);

  const cDc = buildRegressionDataset(realData, {
    level: 'county',
    xId: 'mwT',
    yId: 'b26_ds',
    subset: 'dcHost',
    xTransform: 'log1p',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(cDc.subsetCount, 557);

  const cPopFiltered = buildRegressionDataset(realData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'log1p',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
    countyMinPop: 100000,
  });
  assert.ok(cPopFiltered.subsetCount < 3142 && cPopFiltered.subsetCount > 0);

  // 2. elecLoadChg log1p drops 111 counties <= -1
  const cElec = buildRegressionDataset(realData, {
    level: 'county',
    xId: 'elecLoadChg',
    yId: 'inc',
    subset: 'all',
    xTransform: 'log1p',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(cElec.droppedInvalidTransform, 111);

  // 3. State level across all 5 regression models
  const stDs = buildRegressionDataset(realData, {
    level: 'state',
    xId: 'inc',
    yId: 'b26_ds',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(stDs.totalUnitsInLevel, 51);
  for (const model of ['ols', 'weighted', 'quadratic', 'multivariate'] as const) {
    const res =
      model === 'multivariate'
        ? runRegressionModel(stDs, model, ['pov', 'medAge'])
        : runRegressionModel(stDs, model);
    assert.equal(res.status, 'ok', `State model ${model} should be ok`);
    assertNoNaN(res, `state-${model}`);
  }
  // b26_ds includes Nebraska = 0, so logLinear rightly reports invalid_log_linear_domain
  const stLogB26 = runRegressionModel(stDs, 'logLinear');
  assert.equal(stLogB26.status, 'invalid_log_linear_domain');
  assertNoNaN(stLogB26, 'state-logLinear-b26');

  // State p24_ds is strictly > 0 across reporting states, so logLinear succeeds
  const stP24Ds = buildRegressionDataset(realData, {
    level: 'state',
    xId: 'inc',
    yId: 'p24_ds',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  const stLogP24 = runRegressionModel(stP24Ds, 'logLinear');
  assert.equal(stLogP24.status, 'ok', 'State model logLinear on p24_ds should be ok');
  assertNoNaN(stLogP24, 'state-logLinear-p24');

  // 4. CBSA pop vs mwT (both log1p)
  const cbsaDs = buildRegressionDataset(realData, {
    level: 'cbsa',
    xId: 'pop',
    yId: 'mwT',
    subset: 'all',
    xTransform: 'log1p',
    yTransform: 'log1p',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(cbsaDs.totalUnitsInLevel, 924);
  const cbsaFit = runRegressionModel(cbsaDs, 'ols');
  assert.equal(cbsaFit.status, 'ok');
  assertNoNaN(cbsaFit);

  // 5. countyOnly on state & cbsa
  const stCountyOnly = buildRegressionDataset(realData, {
    level: 'state',
    xId: 'nearestDcKm',
    yId: 'inc',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(stCountyOnly.droppedMissing, 51);
  assert.equal(runRegressionModel(stCountyOnly, 'ols').status, 'empty');

  // 6. Histogram & quantiles on real county data
  const histReal = computeHistogram(
    cAll.points.map((p) => p.x),
    cAll.points.map((p) => p.id),
    cAll.points.map((p) => p.isDcHost),
  );
  assert.equal(
    histReal.bins.reduce((s, b) => s + b.count, 0),
    cAll.points.length,
  );
  const boxReal = computeBinnedQuantiles(
    cAll.points.map((p) => p.x),
    cAll.points.map((p) => p.y),
    cAll.points.map((p) => p.id),
  );
  assert.equal(
    boxReal.reduce((s, b) => s + b.count, 0),
    cAll.points.length,
  );
  assertNoNaN({ histReal, boxReal });
});

test('Group K2: 58-indicator parity with src/config/indicators.ts via registerHooks', async () => {
  // Register temporary extensionless .ts resolve hook for src/config/indicators.ts
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        !path.extname(specifier) &&
        context.parentURL
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const candidate = path.resolve(parentDir, `${specifier}.ts`);
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });

  const indicatorsMod = (await import('../src/config/indicators.ts')) as {
    INDICATORS: Array<{
      id: ChoroplethIndicatorId;
      countyOnly?: boolean;
      getValue: (u: CountyRecord | AggregatedUnitRecord) => number | null;
    }>;
  };

  assert.equal(indicatorsMod.INDICATORS.length, 58);
  assert.equal(Object.keys(INDICATOR_VALUE_GETTERS).length, 58);

  const sampleCounty = makeCounty({ f: '51107', mwT: 123.4, nearestDcKm: 4.2, rucc: 1 });
  const sampleCountyNulls = makeCounty({
    f: '00000',
    b26: null,
    h26: null,
    sh2226: null,
    inc: null,
    mwDens: null,
  });
  const sampleState = makeAggUnit({ id: '51', level: 'state', mwT: 500 });

  for (const ind of indicatorsMod.INDICATORS) {
    assert.equal(
      COUNTY_ONLY_INDICATORS.has(ind.id),
      Boolean(ind.countyOnly),
      `countyOnly mismatch for ${ind.id}`,
    );
    for (const unit of [sampleCounty, sampleCountyNulls, sampleState]) {
      assert.equal(
        getIndicatorValue(unit, ind.id),
        ind.getValue(unit),
        `getIndicatorValue mismatch for ${ind.id}`,
      );
    }
  }
});

// ============================================================================
// Group L — Iteration 2 Regression & Adversarial Edge-Case Tests
// ============================================================================

test('Group L1: Multivariate default covariates when points[0] has null (synthetic & real 15005)', () => {
  // 1. Synthetic dataset via buildRegressionDataset where points[0] has co2Rate: null
  const counties: CountyRecord[] = Array.from({ length: 12 }, (_, i) =>
    makeCounty({
      f: `5100${i}`,
      mwT: i + 1,
      pct65: 10 + 0.5 * i + (i % 3 === 0 ? 1.2 : -0.4),
      pop: 50000 + i * 17000 + (i % 2) * 9000,
      popDens: 100 + i * 35 + (i % 4) * 15,
      inc: 60000 + i * 3500 + (i % 5) * 1100,
      co2Rate: i === 0 ? null : 400 + i * 45 + (i % 3) * 30,
    }),
  );
  const mockData = buildMockMapData(counties);
  const ds = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'pct65',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  assert.equal(ds.xId, 'mwT');
  assert.equal(ds.yId, 'pct65');
  assert.equal(ds.yTransform, 'linear');

  const mvPt0Null = runRegressionModel(ds, 'multivariate');
  assert.equal(mvPt0Null.status, 'ok');
  assert.equal(mvPt0Null.n, 11);
  assert.ok(
    mvPt0Null.terms.some((t) => t.name === 'co2Rate'),
    'co2Rate must remain in default multivariate terms when points[0] has null',
  );
  assertNoNaN(mvPt0Null);

  // 2. Synthetic BuiltDataset fixture omitting xId/yId with points[0] lacking co2Rate
  const syntheticNoMeta: BuiltDataset = {
    points: ds.points.map((pt) => ({ ...pt })),
    totalUnitsInLevel: ds.totalUnitsInLevel,
    subsetCount: ds.subsetCount,
    droppedMissing: 0,
    droppedInvalidTransform: 0,
  };
  const mvSynthetic = runRegressionModel(syntheticNoMeta, 'multivariate');
  assert.equal(mvSynthetic.status, 'ok');
  assert.equal(mvSynthetic.n, 11);
  assert.ok(mvSynthetic.terms.some((t) => t.name === 'co2Rate'));

  // 3. Real data check with Kalawao County (15005, inc: null) placed at index 0 vs last
  const countiesPath = path.join(WEBAPP_ROOT, 'public', 'data', 'counties.json');
  const aggsPath = path.join(WEBAPP_ROOT, 'public', 'data', 'aggregations.json');
  const countiesByFips = JSON.parse(
    fs.readFileSync(countiesPath, 'utf-8'),
  ) as Record<string, CountyRecord>;
  const aggregations = JSON.parse(
    fs.readFileSync(aggsPath, 'utf-8'),
  ) as AggregationsData;

  const kalawao = countiesByFips['15005'];
  assert.ok(kalawao && kalawao.inc === null, 'Kalawao County 15005 must have inc === null');
  const others = Object.values(countiesByFips)
    .filter((c) => c.f !== '15005')
    .slice(0, 60);

  const makeRealOrderDs = (ordered: CountyRecord[]) =>
    buildRegressionDataset(
      {
        countiesByFips,
        countyList: ordered,
        countyFeatures: [],
        featureByFips: {},
        stateFeatures: [],
        stateFeatureById: {},
        gridRegionFeatures: [],
        gridRegionFeatureById: {},
        gridRegionMeshD: '',
        cbsaFeatures: [],
        cbsaFeatureById: {},
        nonCbsaOutlineD: '',
        statesMeshD: '',
        nationOutlineD: '',
        aggregations,
        analytics: {} as LoadedMapData['analytics'],
        atlasProjects: [],
        im3Campuses: [],
        im3Buildings: [],
        im3Points: [],
        ballotMeasures: [],
        metadata: {} as LoadedMapData['metadata'],
      },
      {
        level: 'county',
        xId: 'mwT',
        yId: 'pct65',
        subset: 'all',
        xTransform: 'linear',
        yTransform: 'linear',
        studyFilters: defaultStudyFilters(),
      },
    );

  const mvFirst = runRegressionModel(
    makeRealOrderDs([kalawao, ...others]),
    'multivariate',
  );
  const mvLast = runRegressionModel(
    makeRealOrderDs([...others, kalawao]),
    'multivariate',
  );
  assert.equal(mvFirst.status, 'ok');
  assert.equal(mvLast.status, 'ok');
  assert.equal(mvFirst.n, mvLast.n);
  assert.deepEqual(
    mvFirst.terms.map((t) => t.name),
    mvLast.terms.map((t) => t.name),
  );
  assert.ok(
    mvFirst.terms.some((t) => t.name === 'inc'),
    'inc must not be dropped when 15005 is at index 0',
  );
});

test('Group L2: Extreme-span computeHistogram and computeBinnedQuantiles without overflow or crash', () => {
  const h1 = computeHistogram(
    [-1e308, 1e308, 0],
    ['neg', 'pos', 'zero'],
    [true, false, true],
  );
  assert.ok(h1.bins.length >= 4);
  assert.equal(
    h1.bins.reduce((s, b) => s + b.count, 0),
    3,
  );
  assert.equal(
    h1.bins.reduce((s, b) => s + b.dcHostCount, 0),
    2,
  );
  for (const b of h1.bins) {
    assert.ok(Number.isFinite(b.x0) && Number.isFinite(b.x1) && b.x0 <= b.x1);
  }
  assert.ok(Number.isFinite(h1.mean as number));
  assert.ok(Number.isFinite(h1.median as number));
  assertNoNaN(h1);

  const hConst = computeHistogram([1e308, 1e308]);
  assert.equal(hConst.bins.length, 1);
  assert.equal(hConst.mean, 1e308);
  assert.equal(hConst.median, 1e308);
  assertNoNaN(hConst);

  const q1 = computeBinnedQuantiles(
    [1e308, -1e308, 0.99e308],
    [1, 2, 3],
    ['hi', 'lo', 'mid'],
  );
  assert.ok(q1.length >= 1);
  assert.equal(
    q1.reduce((s, b) => s + b.count, 0),
    3,
  );
  assertNoNaN(q1);
});

test('Group L3: logLinear + yTransform=log1p aligns curvePoints with pt.y space', () => {
  const counties = [1, 2, 3, 4, 5, 6, 7, 8].map((xv) =>
    makeCounty({
      f: `0000${xv}`,
      mwT: xv,
      inc: Math.exp(1 + 0.5 * xv),
    }),
  );
  const mockData = buildMockMapData(counties);

  const dsLog1p = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'log1p',
    studyFilters: defaultStudyFilters(),
  });
  const resLog1p = runRegressionModel(dsLog1p, 'logLinear');
  assert.equal(resLog1p.status, 'ok');
  assertNear(resLog1p.intercept, 1.0, 1e-12, 'logLinear log1p intercept');
  assertNear(resLog1p.slope, 0.5, 1e-12, 'logLinear log1p slope');
  assert.ok(resLog1p.curvePoints.length > 0);
  for (const cp of resLog1p.curvePoints) {
    assertNear(
      cp.y,
      Math.log1p(Math.exp(1 + 0.5 * cp.x)),
      1e-10,
      'logLinear log1p curvePoint matches log1p(rawY)',
    );
  }
  const lastCurve = resLog1p.curvePoints[resLog1p.curvePoints.length - 1];
  assertNear(lastCurve.y, dsLog1p.points[7].y, 1e-10, 'endpoint matches pt.y');

  const dsLinear = buildRegressionDataset(mockData, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });
  const resLinear = runRegressionModel(dsLinear, 'logLinear');
  assert.equal(resLinear.status, 'ok');
  for (const cp of resLinear.curvePoints) {
    assertNear(
      cp.y,
      Math.exp(1 + 0.5 * cp.x),
      1e-10,
      'logLinear linear curvePoint stays in exp(eta) space',
    );
  }
});

test('Group L4: Centered fitted & curvePoints under 1e14 X-offset + Pearson large-SS overflow guard', () => {
  const base = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const xOff = base.map((v) => 1e14 + v);
  const y = base.map((v, i) => 1e-6 * v + (i % 2 === 0 ? 1e-7 : -1e-7));
  const w = [1, 2, 3, 4, 5, 4, 3, 2, 1];

  const olsBase = computeBivariateOLS(base, y);
  const olsOff = computeBivariateOLS(xOff, y);
  assert.equal(olsOff.status, 'ok');
  assert.ok(
    Math.abs(olsOff.standardError! - olsBase.standardError!) / olsBase.standardError! < 1e-12,
    'Bivariate OLS SE invariant under 1e14 offset',
  );
  assert.ok(
    Math.abs(olsOff.slopeStandardError! - olsBase.slopeStandardError!) / olsBase.slopeStandardError! < 1e-12,
  );
  assertNear(olsOff.curvePoints[0].y, olsBase.curvePoints[0].y, 1e-12, 'OLS curve[0].y');
  assertNear(olsOff.curvePoints[1].y, olsBase.curvePoints[1].y, 1e-12, 'OLS curve[1].y');

  const wlsBase = computeWeightedOLS(base, y, w);
  const wlsOff = computeWeightedOLS(xOff, y, w);
  assert.equal(wlsOff.status, 'ok');
  assert.ok(
    Math.abs(wlsOff.standardError! - wlsBase.standardError!) / wlsBase.standardError! < 1e-12,
    'Weighted OLS SE invariant under 1e14 offset',
  );
  assert.ok(
    Math.abs(wlsOff.slopeStandardError! - wlsBase.slopeStandardError!) / wlsBase.slopeStandardError! < 1e-12,
  );
  assertNear(wlsOff.curvePoints[0].y, wlsBase.curvePoints[0].y, 1e-12, 'WLS curve[0].y');
  assertNear(wlsOff.curvePoints[1].y, wlsBase.curvePoints[1].y, 1e-12, 'WLS curve[1].y');

  const pBig = computePearson([0, 1e150, 2e150], [0, 2e150, 4e150]);
  assertNear(pBig.r, 1, 1e-12, 'Pearson 1e150 r');
  assertNear(pBig.pValue, 0, 1e-12, 'Pearson 1e150 p');
});

test('Group L5: fTestPValue large-df (1e6..1e9) symmetry and Infinity df handling', () => {
  for (const df of [1e6, 1e7, 1e8, 1e9]) {
    const p = fTestPValue(1, df, df);
    assert.ok(
      Math.abs(p - 0.5) < 1e-8,
      `fTestPValue(1, ${df}, ${df}) expected ~0.5, got ${p}`,
    );
  }

  assertNear(fTestPValue(5, 2, Infinity), Math.exp(-5), 1e-12, 'F(5, 2, Inf)');
  assertNear(fTestPValue(2, 1e9, 3), fTestPValue(2, Infinity, 3), 1e-6, 'F(2, 1e9, 3) vs Inf');
  assertNear(fTestPValue(2, Infinity, 10), 0.10882198108584895, 1e-8, 'F(2, Inf, 10)');
  assert.equal(fTestPValue(0.5, Infinity, Infinity), 1);
  assert.equal(fTestPValue(1, Infinity, Infinity), 0.5);
  assert.equal(fTestPValue(2, Infinity, Infinity), 0);
});

test('Group L6: computeLogLinearOLS (<3 positive vs mixed) & countyMinPop=0 override & CBSA studyFilters', () => {
  const llInsufficient = computeLogLinearOLS([1, 2], [2, 4]);
  assert.equal(llInsufficient.status, 'insufficient_df');
  assertNoNaN(llInsufficient);

  const llMixed = computeLogLinearOLS([1, 2, 3], [2, 4, 0]);
  assert.equal(llMixed.status, 'invalid_log_linear_domain');
  assertNoNaN(llMixed);

  const cLow = makeCounty({ f: '51001', regM: 'PJM', pop: 5000, popDens: 50, mwT: 1, inc: 40000 });
  const cHigh = makeCounty({ f: '51002', regM: 'PJM', pop: 150000, popDens: 300, mwT: 2, inc: 60000 });
  const cOther = makeCounty({ f: '48001', regM: 'ERCOT', pop: 200000, popDens: 400, mwT: 3, inc: 70000 });
  const cb1 = makeAggUnit({ id: 'CB1', level: 'cbsa', countyFips: ['51001'] });
  const cb2 = makeAggUnit({ id: 'CB2', level: 'cbsa', countyFips: ['51002'] });
  const cb3 = makeAggUnit({ id: 'CB3', level: 'cbsa', countyFips: ['48001'] });
  const data = buildMockMapData([cLow, cHigh, cOther], {}, { CB1: cb1, CB2: cb2, CB3: cb3 });

  // countyMinPop: 0 overrides studyFilters.minPop: 100000
  const dsOverrideZero = buildRegressionDataset(data, {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'studyFilters',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters({ gridRegion: 'PJM', minPop: 100000 }),
    countyMinPop: 0,
  });
  assert.deepEqual(
    dsOverrideZero.points.map((p) => p.id),
    ['51001', '51002'],
  );

  // studyFilters on cbsa uses gridRegion + unitPopStats and ignores countyMinPop
  const dsCbsa = buildRegressionDataset(data, {
    level: 'cbsa',
    xId: 'mwT',
    yId: 'inc',
    subset: 'studyFilters',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters({ gridRegion: 'PJM', minPop: 100000, minPopDens: 200 }),
    countyMinPop: 9999999,
  });
  assert.deepEqual(
    dsCbsa.points.map((p) => p.id),
    ['CB2'],
  );
});

// ============================================================================
// Group M — Iteration 3 Precision, Continuity & Polish Regression Tests
// ============================================================================

test('Group M1: fTestPValue Infinity-df tail accuracy for df 1e6..1e9 (gammaQ Wilson-Hilferty)', () => {
  for (const df of [1e6, 1e7, 1e8, 1e9]) {
    const delta = 1 / (3 * Math.sqrt(Math.PI * df));
    const pRightInf = fTestPValue(1, df, Infinity);
    const pLeftInf = fTestPValue(1, Infinity, df);
    assertNear(pRightInf, 0.5 - delta, 1e-6, `fTestPValue(1, ${df}, Infinity)`);
    assertNear(pLeftInf, 0.5 + delta, 1e-6, `fTestPValue(1, Infinity, ${df})`);
    assert.ok(pRightInf < 0.5 && pLeftInf > 0.5);
  }
});

test('Group M2: fTestPValue continuity across 1e3 and 1e7 thresholds and Wilson-Hilferty agreement', () => {
  const f = 1.01;
  // Across (1e3, 1e7) -> (1e3, 1e7+1) -> (1e3+1, 1e7+1)
  const p1 = fTestPValue(f, 1e3, 1e7);
  const p2 = fTestPValue(f, 1e3, 1e7 + 1);
  const p3 = fTestPValue(f, 1e3 + 1, 1e7 + 1);
  assert.ok(Math.abs(p1 - p2) < 1e-5, `Jump (1e3, 1e7)->(1e3, 1e7+1): ${Math.abs(p1 - p2)}`);
  assert.ok(Math.abs(p2 - p3) < 1e-5, `Jump (1e3, 1e7+1)->(1e3+1, 1e7+1): ${Math.abs(p2 - p3)}`);

  // Across (1e5, 1e7) -> (1e5, 1e7+1) -> (1e5+1, 1e7+1)
  const q1 = fTestPValue(f, 1e5, 1e7);
  const q2 = fTestPValue(f, 1e5, 1e7 + 1);
  const q3 = fTestPValue(f, 1e5 + 1, 1e7 + 1);
  assert.ok(Math.abs(q1 - q2) < 1e-5, `Jump (1e5, 1e7)->(1e5, 1e7+1): ${Math.abs(q1 - q2)}`);
  assert.ok(Math.abs(q2 - q3) < 1e-5, `Jump (1e5, 1e7+1)->(1e5+1, 1e7+1): ${Math.abs(q2 - q3)}`);
  assertNear(q2, 0.013243313, 1e-6, 'fTestPValue(1.01, 1e5, 1e7+1) Wilson-Hilferty agreement');

  // Across (1e7, 1e5) -> (1e7+1, 1e5) -> (1e7+1, 1e5+1)
  const r1 = fTestPValue(f, 1e7, 1e5);
  const r2 = fTestPValue(f, 1e7 + 1, 1e5);
  const r3 = fTestPValue(f, 1e7 + 1, 1e5 + 1);
  assert.ok(Math.abs(r1 - r2) < 1e-5, `Jump (1e7, 1e5)->(1e7+1, 1e5): ${Math.abs(r1 - r2)}`);
  assert.ok(Math.abs(r2 - r3) < 1e-5, `Jump (1e7+1, 1e5)->(1e7+1, 1e5+1): ${Math.abs(r2 - r3)}`);
});

test('Group M3: computeBinnedQuantiles tied values have zero 1-ULP overshoot', () => {
  const xs = [1, 1, 1, 1, 1, 1, 1, 2, 2, 2];
  const ys = [471.7, 471.7, 471.7, 471.7, 471.7, 471.7, 471.7, 123.45, 123.45, 123.45];
  const bins = computeBinnedQuantiles(xs, ys, undefined, 2);
  assert.ok(bins.length >= 1);
  for (const bin of bins) {
    assert.ok(bin.min <= bin.p10, `min > p10: ${bin.min} > ${bin.p10}`);
    assert.ok(bin.p10 <= bin.q1, `p10 > q1: ${bin.p10} > ${bin.q1}`);
    assert.ok(bin.q1 <= bin.median, `q1 > median: ${bin.q1} > ${bin.median}`);
    assert.ok(bin.median <= bin.q3, `median > q3: ${bin.median} > ${bin.q3}`);
    assert.ok(bin.q3 <= bin.p90, `q3 > p90: ${bin.q3} > ${bin.p90}`);
    assert.ok(bin.p90 <= bin.max, `p90 > max: ${bin.p90} > ${bin.max}`);
  }
  const tiedBin = bins.find((b) => b.count === 7);
  assert.ok(tiedBin);
  assert.equal(tiedBin.min, 471.7);
  assert.equal(tiedBin.p10, 471.7);
  assert.equal(tiedBin.q1, 471.7);
  assert.equal(tiedBin.median, 471.7);
  assert.equal(tiedBin.q3, 471.7);
  assert.equal(tiedBin.p90, 471.7);
  assert.equal(tiedBin.max, 471.7);
});

test('Group M4: computeMultivariateOLS centered curvePoints under 1e14 X0-offset', () => {
  const baseX0 = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const x1 = [2, -1, 3, 0, -2, 1, -3, 2, -2];
  const y = baseX0.map((x0, i) => 10 + 2 * x0 - 0.5 * x1[i] + (i % 2 === 0 ? 0.1 : -0.1));
  const XBase = baseX0.map((x0, i) => [x0, x1[i]]);
  const XOff = baseX0.map((x0, i) => [1e14 + x0, x1[i]]);

  const resBase = computeMultivariateOLS(y, XBase, ['x0', 'x1']);
  const resOff = computeMultivariateOLS(y, XOff, ['x0', 'x1']);
  assert.equal(resBase.status, 'ok');
  assert.equal(resOff.status, 'ok');
  assertNear(resOff.slope, resBase.slope!, 1e-10, 'multivariate 1e14 slope');
  assertNear(resOff.curvePoints[0].y, resBase.curvePoints[0].y, 1e-10, 'multivariate 1e14 curve[0].y');
  assertNear(resOff.curvePoints[1].y, resBase.curvePoints[1].y, 1e-10, 'multivariate 1e14 curve[1].y');
});

test('Group M5: runRegressionModel multivariate with empty [] covariates matches undefined', () => {
  const counties = Array.from({ length: 12 }, (_, i) =>
    makeCounty({
      f: `5110${i}`,
      mwT: i + 1,
      inc: 50000 + i * 2500 + (i % 3) * 700,
      pct65: 12 + 0.4 * i + (i % 2) * 0.9,
      pop: 40000 + i * 15000 + (i % 4) * 3000,
      popDens: 80 + i * 25 + (i % 3) * 11,
      co2Rate: 300 + i * 40 + (i % 5) * 19,
    }),
  );
  const ds = buildRegressionDataset(buildMockMapData(counties), {
    level: 'county',
    xId: 'inc',
    yId: 'pct65',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'linear',
    studyFilters: defaultStudyFilters(),
  });

  const resUndef = runRegressionModel(ds, 'multivariate');
  const resEmpty = runRegressionModel(ds, 'multivariate', []);
  assert.equal(resUndef.status, 'ok');
  assert.equal(resEmpty.status, 'ok');
  assert.deepEqual(
    resEmpty.terms.map((t) => t.name),
    resUndef.terms.map((t) => t.name),
  );
  assert.ok(!resEmpty.terms.some((t) => t.name === 'inc' || t.name === 'pct65'));
  assertNear(resEmpty.slope, resUndef.slope!, 1e-12, 'multivariate [] vs undefined slope');
  assertNear(resEmpty.r2, resUndef.r2!, 1e-12, 'multivariate [] vs undefined r2');
});

test('Group M6: computeWeightedOLS subnormal-weight SE guard, shifted dx, and logLinear eta > 700', () => {
  // 1. Extreme subnormal weight + 1e150 response must not produce Infinity SE
  const wlsExtreme = computeWeightedOLS(
    [5e-324, 1e14, -1e308, -0.999999999999, -0.999999999999],
    [-0.999999999999, -1e155, -1e308, -1, -1e150],
    [5e-324, -2, -1e-308, 1e14, 1e-12],
  );
  assert.ok(wlsExtreme.status === 'singular_matrix' || wlsExtreme.status === 'constant_x');
  assertNoNaN(wlsExtreme);
  for (const t of wlsExtreme.terms) {
    assert.ok(Number.isFinite(t.standardError));
  }

  // 2. Weighted OLS standardizedResiduals invariance under 1e14 X-offset (shifted dx)
  const base = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const xOff = base.map((v) => 1e14 + v);
  const y = base.map((v, i) => 1e-6 * v + (i % 2 === 0 ? 1e-7 : -1e-7));
  const w = [1, 2, 3, 4, 5, 4, 3, 2, 1];
  const wBase = computeWeightedOLS(base, y, w);
  const wOff = computeWeightedOLS(xOff, y, w);
  assert.equal(wBase.status, 'ok');
  assert.equal(wOff.status, 'ok');
  for (let i = 0; i < base.length; i++) {
    assertNear(
      wOff.standardizedResiduals[i],
      wBase.standardizedResiduals[i],
      1e-10,
      `wls stdResid[${i}]`,
    );
  }

  // 3. logLinear + yTransform === 'log1p' for eta > 700 (no 700 clamp)
  const countiesBigEta = [695, 697, 699, 701, 703, 705].map((eta, idx) =>
    makeCounty({
      f: `0900${idx}`,
      mwT: eta,
      inc: Math.exp(eta),
    }),
  );
  const dsBigEta = buildRegressionDataset(buildMockMapData(countiesBigEta), {
    level: 'county',
    xId: 'mwT',
    yId: 'inc',
    subset: 'all',
    xTransform: 'linear',
    yTransform: 'log1p',
    studyFilters: defaultStudyFilters(),
  });
  const resBigEta = runRegressionModel(dsBigEta, 'logLinear');
  assert.equal(resBigEta.status, 'ok');
  const lastCp = resBigEta.curvePoints[resBigEta.curvePoints.length - 1];
  assertNear(lastCp.y, 705, 1e-9, 'logLinear log1p curvePoint at eta=705 matches 705');
});
