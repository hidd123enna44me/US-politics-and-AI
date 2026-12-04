import { expect, test } from '@playwright/test';
import {
  assertNoNaNOrUndefinedText,
  assertWorkbenchNonOccluding,
  attachErrorGuards,
  brushAroundPlotPoint,
  brushEmptyScatterCorner,
  choroplethLayer,
  choroplethPaths,
  clickPlotPoint,
  closePinnedDrawerIfOpen,
  closeWorkbench,
  controlPanelCollapseBtn,
  controlPanelGridRegionSelect,
  controlPanelMinPopDensSlider,
  controlPanelMinPopSlider,
  countSvgFiniteGeometry,
  ensureWorkbenchDockMode,
  getChoroplethOpacityStats,
  getPinnedOutlineD,
  getPlotSvg,
  getSelectedWorkbenchUnit,
  getUnitPathD,
  hasNonChoroplethHoverOutlineForUnit,
  hoverPlotPoint,
  hoverTooltip,
  mapSelectionBanner,
  openPlotView,
  openWorkbench,
  parseZoomScale,
  pinnedDrawer,
  readStatNumber,
  readStatsSnapshot,
  resetZoomBtn,
  selectHistAxis,
  selectWorkbenchModel,
  selectWorkbenchSubset,
  selectWorkbenchUnit,
  selectWorkbenchX,
  selectWorkbenchY,
  setRangeSliderValue,
  setWorkbenchSlider,
  setWorkbenchTransform,
  switchToLevel,
  waitForMapReady,
  wbBoxBins,
  wbClearMapFilterBtn,
  wbCountyMinPop,
  wbCountyMinPopDens,
  wbFilterMapSelectionBtn,
  wbHistBars,
  wbResidualPoints,
  wbScatterPoints,
  wbSelectOutliersBtn,
  wbStatusBanner,
  workbenchPanel,
} from './workbench-helpers';

test.describe('Tier 2: Boundary, Corner-Case & Domain-Error Tests (F1–F15)', () => {
  // =========================================================================
  // F1 Boundaries: Unit Level Switching
  // =========================================================================

  test('T2-F1-01: Rapid cycling county -> state -> cbsa -> county preserves exact path counts and zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');

    await selectWorkbenchUnit(page, 'state');
    await expect(choroplethPaths(page)).toHaveCount(51);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await selectWorkbenchUnit(page, 'cbsa');
    await expect(choroplethPaths(page)).toHaveCount(924);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(924);

    await selectWorkbenchUnit(page, 'county');
    await expect(choroplethPaths(page)).toHaveCount(3142);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F1-02: Switching ControlPanel to gridRegion (absent from workbench unit list) causes zero crashes or NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await switchToLevel(page, 'gridRegion');
    await expect(choroplethPaths(page)).toHaveCount(11);
    await expect(workbenchPanel(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F1-03: State dcHost subset excludes exactly Alaska (02) leaving 50 states', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'dcHost');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(50);
    await openPlotView(page, 'scatter');
    await expect(wbScatterPoints(page)).toHaveCount(50);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F1-04: CBSA dcHost subset filters 924 CBSAs down to exactly 293 DC-hosting CBSAs', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'dcHost');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(293);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F1-05: County slider state does not leak into state-level regression when unit switches', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    await setWorkbenchSlider(wbCountyMinPop(page), 500000);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(200);

    await selectWorkbenchUnit(page, 'state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F2 Boundaries: Indicators (countyOnly, sparse, nulls, zeros)
  // =========================================================================

  test('T2-F2-01: countyOnly indicator nearestDcKm on state level yields empty fallback and recovers on county', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'nearestDcKm');
    await selectWorkbenchY(page, 'inc');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3141);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F2-02: countyOnly indicators dcWithin10km and rucc on cbsa level yield empty fallback without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'dcWithin10km');
    await selectWorkbenchY(page, 'pop');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await selectWorkbenchX(page, 'rucc');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F2-03: Sparse indicator mwPlanShare (452 counties) intersected with inc (1 null) yields valid stats', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'mwPlanShare');
    await selectWorkbenchY(page, 'inc');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(452);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.r2).toBeGreaterThanOrEqual(0);
    expect(stats.r2).toBeLessThanOrEqual(1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F2-04: Sparse s26_ds (1839 valid w/ Miami KS null ds) vs splitHG26 (1223) computes valid OLS', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 's26_ds');
    await selectWorkbenchY(page, 'splitHG26');

    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThan(1000);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThanOrEqual(1223);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.pearson).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F2-05: Zero-heavy indicators mwC (2974 zeros) vs mwP (2910 zeros) avoid divide-by-zero', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'mwC');
    await selectWorkbenchY(page, 'mwP');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.se).toBeGreaterThanOrEqual(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F3 Boundaries: Subset Filtering
  // =========================================================================

  test('T2-F3-01: studyFilters with single-state CAISO grid region isolates 57 California counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'popDens');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(57);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F3-02: studyFilters updates cleanly between WECC / West (368) and ALL (3142)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');

    await controlPanelGridRegionSelect(page).selectOption('WECC / West');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(368);

    await controlPanelGridRegionSelect(page).selectOption('ALL');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F3-03: studyFilters + ControlPanel minPopDens=2000 isolates 70 dense counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 2000);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(70);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F3-04: studyFilters ISO-NE + minPop=1000000 + minPopDens=1500 yields n=1 insufficient_df', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1500);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(1);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F3-05: studyFilters SPP + minPop=900000 yields n=0 empty fallback state', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');
    await controlPanelGridRegionSelect(page).selectOption('SPP');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 900000);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F4 Boundaries: County Sliders
  // =========================================================================

  test('T2-F4-01: wb-county-min-pop at min (0) vs max boundary clamps and filters without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await setWorkbenchSlider(wbCountyMinPop(page), 0);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    const maxPop = await setWorkbenchSlider(wbCountyMinPop(page), 1000000);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    expect(maxPop).toBeGreaterThan(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F4-02: wb-county-min-pop-dens at max boundary (2000) narrows dataset to dense urban counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');

    const snapped = await setWorkbenchSlider(wbCountyMinPopDens(page), 2000);
    if (snapped === 2000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(70);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F4-03: Both county sliders at (1000000, 2000) yield 21 counties with valid OLS stats', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    const sPop = await setWorkbenchSlider(wbCountyMinPop(page), 1000000);
    const sDens = await setWorkbenchSlider(wbCountyMinPopDens(page), 2000);

    if (sPop === 1000000 && sDens === 2000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(21);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThanOrEqual(3);
    }
    const stats = await readStatsSnapshot(page);
    expect(stats.r2).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F4-04: Combining high county sliders with dcHost subset handles tiny valid subset cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await setWorkbenchSlider(wbCountyMinPop(page), 1000000);
    await setWorkbenchSlider(wbCountyMinPopDens(page), 2000);

    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThanOrEqual(0);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F4-05: Step-aligned slider updates across multiple increments never produce NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');

    for (const popVal of [10000, 100000, 500000]) {
      await setWorkbenchSlider(wbCountyMinPop(page), popVal);
      const n = await readStatNumber(page, 'n');
      expect(n).not.toBeNull();
      expect(n!).toBeGreaterThan(0);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F5 Boundaries: Linear & log1p Domain Guards (<= -1 vs > -1)
  // =========================================================================

  test('T2-F5-01: log1p on margin26 rejects exact -1 boundary points cleanly (35 -> 34 states)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'margin26');
    await selectWorkbenchY(page, 'pop');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(35);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(34);

    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F5-02: log1p on elecLoadChg drops values < -1 (-3.51) across state and county levels', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'elecLoadChg');
    await selectWorkbenchY(page, 'elecInd');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(48);

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3031);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F5-03: log1p on popG, mig, and natChg drops <= -1 values without crashing', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchY(page, 'inc');

    await selectWorkbenchX(page, 'popG');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(47);

    await selectWorkbenchX(page, 'mig');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(29);

    await selectWorkbenchX(page, 'natChg');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(46);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F5-04: log1p on intlMig drops 5 counties <= -1 (3142 -> 3137) while keeping all 51 states', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchX(page, 'intlMig');
    await selectWorkbenchY(page, 'pop');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3137);

    await selectWorkbenchUnit(page, 'state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F5-05: log1p on turnChg2226 (min -0.9708 > -1) keeps 100% of observations', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'turnChg2226');
    await selectWorkbenchY(page, 'pop');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(32);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(32);

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(1986);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F6 Boundaries: Bivariate OLS & Correlations Edge Cases
  // =========================================================================

  test('T2-F6-01: Identity regression with log1p on both axes preserves slope=1 and R^2=1', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'pop');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await setWorkbenchTransform(page, 'y', 'log1p');

    const stats = await readStatsSnapshot(page);
    expect(stats.n).toBe(51);
    expect(stats.slope!).toBeCloseTo(1, 2);
    expect(stats.r2!).toBeCloseTo(1, 2);
    expect(stats.se ?? 0).toBeCloseTo(0, 2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F6-02: Identity regression on sparse s26_ds (1839 counties) filters nulls cleanly and yields R^2=1', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 's26_ds');
    await selectWorkbenchY(page, 's26_ds');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(1839);

    const stats = await readStatsSnapshot(page);
    expect(stats.slope!).toBeCloseTo(1, 2);
    expect(stats.r2!).toBeCloseTo(1, 2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F6-03: Discrete integer rucc (1..9) with heavy rank ties yields valid Spearman r', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'rucc');
    await selectWorkbenchY(page, 'popDens');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    const stats = await readStatsSnapshot(page);
    expect(stats.spearman).not.toBeNull();
    expect(stats.spearman!).toBeLessThan(-0.3);
    expect(stats.spearman!).toBeGreaterThanOrEqual(-1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F6-04: Extreme scale disparity (pop ~10^7 vs comp24 ~0.5) avoids underflow or NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'comp24');

    const stats = await readStatsSnapshot(page);
    expect(stats.n).toBe(51);
    expect(stats.slope).not.toBeNull();
    expect(stats.r2).toBeGreaterThanOrEqual(0);
    expect(stats.se).toBeGreaterThanOrEqual(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F6-05: Kalawao HI (15005) missing inc/pov drops exact 1 county (3142 -> 3141)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'pov');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3141);

    const stats = await readStatsSnapshot(page);
    expect(stats.pearson!).toBeLessThan(-0.5);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F7 Boundaries: Additional Exploratory Models
  // =========================================================================

  test('T2-F7-01: logLinear on state + sh2024 (all <= -0.00412) shows domain fallback banner without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'sh2024');
    await selectWorkbenchModel(page, 'logLinear');

    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F7-02: logLinear on CAISO + mwC (all 57 counties = 0) handles zero-positive domain cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwC');
    await selectWorkbenchModel(page, 'logLinear');

    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F7-03: logLinear on FRCC (Florida) + sh2024 (all 60 <= 0) shows domain error banner cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('FRCC (Florida)');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'sh2024');
    await selectWorkbenchModel(page, 'logLinear');

    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F7-04: Quadratic and multivariate models on n=2 subset return insufficient_df without crash', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');

    await selectWorkbenchModel(page, 'quadratic');
    await expect(wbStatusBanner(page)).toBeVisible();

    await selectWorkbenchModel(page, 'multivariate');
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F7-05: Multivariate model with X equal to a default covariate (pop) handles collinearity gracefully', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchModel(page, 'multivariate');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F8 Boundaries: Edge-Case & Fallback States
  // =========================================================================

  test('T2-F8-01: n=1 county subset triggers insufficient_df banner across OLS, weighted, quadratic, and multivariate', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1500);

    for (const model of ['ols', 'weighted', 'quadratic', 'multivariate'] as const) {
      await selectWorkbenchModel(page, model);
      await expect(wbStatusBanner(page)).toBeVisible();
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F8-02: n=2 county subset triggers insufficient_df banner cleanly', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('WECC / West');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1000);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(2);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F8-03: constant_x (CAISO + elecInd) shows status banner and zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'inc');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(57);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F8-04: constant_y (FRCC (Florida) + co2Rate) shows status banner and zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('FRCC (Florida)');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'co2Rate');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(60);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F8-05: Both constant_x and constant_y (NYISO + elecRes vs renPct) displays fallback cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('NYISO');
    await selectWorkbenchX(page, 'elecRes');
    await selectWorkbenchY(page, 'renPct');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(62);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F9 Boundaries: Scatter Plot Edge Cases
  // =========================================================================

  test('T2-F9-01: Scatter plot on empty (n=0) dataset renders 0 points and zero NaN coordinates', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'nearestDcKm');
    await openPlotView(page, 'scatter');

    await expect(wbScatterPoints(page)).toHaveCount(0);
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F9-02: Scatter plot on n=1 degenerate single-point domain renders without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1500);
    await openPlotView(page, 'scatter');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F9-03: Scatter plot on constant_x (CAISO + elecInd) renders finite vertical alignment', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'scatter');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(geom.count).toBe(57);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F9-04: Scatter plot with extreme mwCap outlier (Storey NV 145,018) keeps all SVG geometry finite', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwCap');
    await openPlotView(page, 'scatter');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(geom.count).toBe(557);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F9-05: Brushing empty scatter corner whitespace does not crash or corrupt map state', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'scatter');

    await brushEmptyScatterCorner(page, await getPlotSvg(page, 'scatter'));
    await expect(workbenchPanel(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F10 Boundaries: Residuals Plot Edge Cases
  // =========================================================================

  test('T2-F10-01: Residuals plot on empty (n=0) dataset renders 0 points and zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'rucc');
    await openPlotView(page, 'residuals');

    await expect(wbResidualPoints(page)).toHaveCount(0);
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F10-02: Residuals plot on insufficient_df (n=2) handles fallback gracefully without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await openPlotView(page, 'residuals');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F10-03: Residuals plot on identity regression (zero residual SD) produces finite SVG coordinates', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'popDens');
    await openPlotView(page, 'residuals');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F10-04: Residuals plot on constant_x (ERCOT + elecInd) handles fallback cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ERCOT');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'residuals');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F10-05: Residuals plot under logLinear model (state popDens vs elecRes) renders 51 finite points', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'elecRes');
    await selectWorkbenchModel(page, 'logLinear');
    await openPlotView(page, 'residuals');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.count).toBe(51);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F11 Boundaries: Histogram / Distribution Plot
  // =========================================================================

  test('T2-F11-01: Histogram on empty (n=0) dataset renders cleanly with zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'nearestDcKm');
    await openPlotView(page, 'histogram');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'histogram'), '[data-testid="wb-hist-bar"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F11-02: Histogram on zero-variance constant variable (CAISO elecInd) avoids 0-width bin NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'histogram'), '[data-testid="wb-hist-bar"]');
    expect(geom.count).toBeGreaterThanOrEqual(1);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F11-03: Histogram on n=1 single observation handles collapsed min===max domain cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1500);
    await openPlotView(page, 'histogram');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'histogram'), '[data-testid="wb-hist-bar"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F11-04: Histogram on extreme right-skew mwCap (2690 zeros to 145,018) renders finite bars', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'mwCap');
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');

    const heights = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => parseFloat(e.getAttribute('height') ?? '0')),
    );
    expect(heights.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...heights)).toBeGreaterThan(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F11-05: Histogram axis switch onto zero-variance Y (ERCOT renPct) renders cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ERCOT');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'renPct');
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'y');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'histogram'), '[data-testid="wb-hist-bar"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F12 Boundaries: Binned Box / Quantile Plot
  // =========================================================================

  test('T2-F12-01: Box/quantile plot on empty (n=0) dataset renders cleanly with zero NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'rucc');
    await openPlotView(page, 'boxplot');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F12-02: Box/quantile plot on n=1 dataset avoids binning crash or NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);
    await setRangeSliderValue(controlPanelMinPopDensSlider(page), 1500);
    await openPlotView(page, 'boxplot');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F12-03: Box/quantile plot on constant_x (CAISO elecInd) handles zero X-span cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'boxplot');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F12-04: Box/quantile plot on discrete integer rucc (1..9) bins across categories cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'rucc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'boxplot');

    const bins = await wbBoxBins(page).count();
    expect(bins).toBeGreaterThanOrEqual(2);
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F12-05: Box/quantile plot on skewed state mwT renders finite boxes and quantile markers', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'boxplot');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.count).toBeGreaterThanOrEqual(2);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F13 Boundaries: Viewport & Non-Occluding Layout
  // =========================================================================

  test('T2-F13-01: Narrow desktop viewport 1280x720 in right dock remains disjoint and inside viewport', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await assertWorkbenchNonOccluding(page, 'right', 1280, 720);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F13-02: Narrow desktop viewport 1280x720 in bottom dock remains disjoint and inside viewport', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1280, 720);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F13-03: Compact viewport 1024x768 in bottom dock remains disjoint with readable map', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1024, 768);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F13-04: Compact viewport 1024x768 with collapsed sidebar in right dock keeps map disjoint and >= 360px wide', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    await waitForMapReady(page);
    await controlPanelCollapseBtn(page).click();
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await assertWorkbenchNonOccluding(page, 'right', 1024, 768, { sidebarCollapsed: true });

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F13-05: Repeatedly closing and reopening workbench across dock modes preserves layout integrity', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');
    await closeWorkbench(page);

    await openWorkbench(page);
    await assertWorkbenchNonOccluding(page, 'bottom', 1440, 900);
    await ensureWorkbenchDockMode(page, 'right');
    await closeWorkbench(page);

    await openWorkbench(page);
    await assertWorkbenchNonOccluding(page, 'right', 1440, 900);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F14 Boundaries: Map Hover & Pin Linkage Edge Cases
  // =========================================================================

  test('T2-F14-01: Switching subset to empty while hovering clears stale hover outline on map', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    const hovered = await hoverPlotPoint(page, wbScatterPoints(page));
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(true);

    await selectWorkbenchX(page, 'nearestDcKm');
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F14-02: Pinning a state via scatter click then switching unit level to county leaves zero errors', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await clickPlotPoint(wbScatterPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('county');
    await expect(choroplethPaths(page)).toHaveCount(3142);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F14-03: Hovering legacy zero-MW dcHost Santa Clara (06085) or Alaska (02) shows clean tooltip without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchSubset(page, 'all');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'residuals');

    await hoverPlotPoint(page, wbResidualPoints(page), '02');
    await expect(hoverTooltip(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F14-04: Pressing Escape after blurring inputs closes scatter-pinned drawer and clears #f59e0b outline', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'scatter');

    await clickPlotPoint(wbScatterPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();

    await page.getByRole('heading', { name: 'Power, Pixels & the Polls' }).click();
    await page.keyboard.press('Escape');

    await expect(pinnedDrawer(page)).toBeHidden();
    await expect.poll(() => getPinnedOutlineD(page)).toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F14-05: Clicking two distinct scatter points moves #f59e0b pin outline to the second unit', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'pov');
    await openPlotView(page, 'scatter');

    // Both low-income states sit on the left side (normX < 5%), clear of right-side PinnedDetailDrawer
    const first = await clickPlotPoint(wbScatterPoints(page), '28');
    const firstD = await getUnitPathD(page, first.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(firstD);

    const second = await clickPlotPoint(wbScatterPoints(page), '54');
    const secondD = await getUnitPathD(page, second.unitId);
    expect(secondD).not.toBe(firstD);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(secondD);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F15 Boundaries: Filter Map to Selection / Outliers & Reset
  // =========================================================================

  test('T2-F15-01: Selecting outliers on identity regression (0 outliers) does not break or hide all map paths', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'popDens');
    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();

    await expect(workbenchPanel(page)).toBeVisible();
    await expect(choroplethLayer(page).locator('path[data-unit-id]')).toHaveCount(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F15-02: Filtering map to outliers then switching unit level clears or resets cleanly without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    await selectWorkbenchUnit(page, 'county');
    await expect(choroplethPaths(page)).toHaveCount(3142);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F15-03: Filtering map to outliers then changing subset recomputes cleanly without crash', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await wbFilterMapSelectionBtn(page).click();

    await selectWorkbenchSubset(page, 'dcHost');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(50);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F15-04: Clearing selection filter and clicking Reset Zoom restores full map opacity and scale ~1', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await brushAroundPlotPoint(page, await getPlotSvg(page, 'scatter'), '51107');

    await wbFilterMapSelectionBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.15);

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await resetZoomBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeCloseTo(1, 1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F15-05: Re-applying outlier filter after clearing re-activates banner and path dimming deterministically', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');

    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();
    const firstFilter = await getChoroplethOpacityStats(page);
    expect(firstFilter.dimmed).toBeGreaterThan(0);

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();
    const secondFilter = await getChoroplethOpacityStats(page);
    expect(secondFilter.dimmed).toBeGreaterThan(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });
});
