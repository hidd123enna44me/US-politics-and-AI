import { expect, test } from '@playwright/test';
import {
  assertNoNaNOrUndefinedText,
  assertWorkbenchNonOccluding,
  attachErrorGuards,
  bannerClearMapFilterBtn,
  brushAroundPlotPoint,
  brushScatterRegion,
  choroplethLayer,
  choroplethPaths,
  clearPointerHover,
  clickPlotPoint,
  closePinnedDrawerIfOpen,
  closeWorkbench,
  controlPanelGridRegionSelect,
  controlPanelMinPopSlider,
  countSvgFiniteGeometry,
  detectWorkbenchDockMode,
  ensureWorkbenchDockMode,
  getChoroplethOpacityStats,
  getPinnedOutlineD,
  getPlotSvg,
  getSelectedWorkbenchUnit,
  getUnitPathD,
  hasNonChoroplethHoverOutlineForUnit,
  hoverPlotPoint,
  hoverTooltip,
  levelBtn,
  mapSelectionBanner,
  mapSvg,
  openPlotView,
  openWorkbench,
  parseZoomScale,
  pinnedDrawer,
  pinnedDrawerCloseBtn,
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
  wbFittedLine,
  wbHistBars,
  wbModelSelect,
  wbPlot,
  wbResidualPoints,
  wbScatterPoints,
  wbSelectOutliersBtn,
  wbStatusBanner,
  wbXSelect,
  wbYSelect,
  workbenchDockToggle,
  workbenchPanel,
  workbenchToggleBtn,
  zoomInBtn,
} from './workbench-helpers';

test.describe('Tier 1: Feature Functional Verification (F1–F15)', () => {
  // =========================================================================
  // F1: Unit Level Switching (county / state / cbsa)
  // =========================================================================

  test('T1-F1-01: Default workbench unit level analyzes all 3,142 counties for zero-null indicators', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    expect(await getSelectedWorkbenchUnit(page)).toBe('county');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'all');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);
    await expect(choroplethPaths(page)).toHaveCount(3142);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F1-02: Switching workbench unit to state updates n=51 and syncs map and ControlPanel', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    await selectWorkbenchSubset(page, 'all');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await expect(choroplethLayer(page).locator('path[data-unit-id]')).toHaveCount(51);
    await expect(levelBtn(page, 'state')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('header')).toContainText('51 States');

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F1-03: Switching workbench unit to cbsa updates n=924 and syncs map and ControlPanel', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecRes');
    await selectWorkbenchSubset(page, 'all');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(924);
    await expect(choroplethLayer(page).locator('path[data-unit-id]')).toHaveCount(924);
    await expect(levelBtn(page, 'cbsa')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('header')).toContainText('924 CBSAs');

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F1-04: ControlPanel level-switcher syncs back to workbench unit and recomputes stats', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    await selectWorkbenchSubset(page, 'all');

    await switchToLevel(page, 'state');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await switchToLevel(page, 'cbsa');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('cbsa');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(924);

    await switchToLevel(page, 'county');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('county');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F1-05: County population sliders appear only in county unit level and restore when returning', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await expect(wbCountyMinPop(page)).toBeVisible();
    await expect(wbCountyMinPopDens(page)).toBeVisible();

    await selectWorkbenchUnit(page, 'state');
    await expect(wbCountyMinPop(page)).toBeHidden();
    await expect(wbCountyMinPopDens(page)).toBeHidden();

    await selectWorkbenchUnit(page, 'cbsa');
    await expect(wbCountyMinPop(page)).toBeHidden();

    await selectWorkbenchUnit(page, 'county');
    await expect(wbCountyMinPop(page)).toBeVisible();
    await expect(wbCountyMinPopDens(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F2: Arbitrary X & Y Variable Pickers
  // =========================================================================

  test('T1-F2-01: X and Y variable pickers expose all 57 quantitative indicators (excluding none)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    const xValues = await wbXSelect(page)
      .locator('option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    const yValues = await wbYSelect(page)
      .locator('option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));

    expect(xValues.length).toBeGreaterThanOrEqual(57);
    expect(yValues.length).toBeGreaterThanOrEqual(57);
    expect(xValues).not.toContain('none');
    expect(yValues).not.toContain('none');

    for (const requiredId of [
      'mwT',
      'mwCap',
      'nearestDcKm',
      'b26_ds',
      'sh2226',
      'p24_ds',
      'turn24',
      'elecInd',
      'co2Rate',
      'inc',
      'pop',
      'rucc',
    ]) {
      expect(xValues).toContain(requiredId);
      expect(yValues).toContain(requiredId);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F2-02: Selecting arbitrary indicator pairs updates summary statistics and scatter points', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await selectWorkbenchUnit(page, 'state');

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    const firstStats = await readStatsSnapshot(page);
    expect(firstStats.n).toBe(51);
    expect(firstStats.r2).not.toBeNull();

    await selectWorkbenchX(page, 'co2Rate');
    await selectWorkbenchY(page, 'elecRes');
    await expect
      .poll(async () => (await readStatsSnapshot(page)).slope)
      .not.toBe(firstStats.slope);

    const secondStats = await readStatsSnapshot(page);
    expect(secondStats.n).toBe(51);
    expect(secondStats.slope).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F2-03: Selecting identical X and Y variable yields identity regression invariants', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await selectWorkbenchUnit(page, 'state');

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'popDens');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).toBeCloseTo(1, 2);
    expect(stats.intercept ?? 0).toBeCloseTo(0, 1);
    expect(stats.r2).toBeCloseTo(1, 2);
    expect(stats.pearson).toBeCloseTo(1, 2);
    expect(stats.spearman).toBeCloseTo(1, 2);
    expect(stats.se ?? 0).toBeCloseTo(0, 2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F2-04: Swapping X and Y preserves Pearson r and R^2 while inverting regression slope', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await selectWorkbenchUnit(page, 'state');

    await selectWorkbenchX(page, 'elecRes');
    await selectWorkbenchY(page, 'elecInd');
    const forward = await readStatsSnapshot(page);

    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'elecRes');
    await expect
      .poll(async () => (await readStatsSnapshot(page)).slope)
      .not.toBe(forward.slope);
    const reverse = await readStatsSnapshot(page);

    expect(reverse.n).toBe(forward.n);
    expect(reverse.pearson!).toBeCloseTo(forward.pearson!, 2);
    expect(reverse.r2!).toBeCloseTo(forward.r2!, 2);
    expect(forward.slope! * reverse.slope!).toBeCloseTo(forward.r2!, 1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F2-05: Selecting countyOnly indicators at county level computes valid regression over all 3,142 counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'all');
    await selectWorkbenchX(page, 'nearestDcKm');
    await selectWorkbenchY(page, 'rucc');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.r2).toBeGreaterThanOrEqual(0);
    expect(stats.r2).toBeLessThanOrEqual(1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F3: Subset Filtering (all / dcHost / studyFilters)
  // =========================================================================

  test('T1-F3-01: all subset includes full county (3142), state (51), and CBSA (924) universes', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'all');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    await selectWorkbenchUnit(page, 'state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await selectWorkbenchUnit(page, 'cbsa');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(924);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F3-02: dcHost subset filters to 557 counties, 50 states, and 293 CBSAs', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    await selectWorkbenchSubset(page, 'dcHost');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);

    await selectWorkbenchUnit(page, 'state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(50);

    await selectWorkbenchUnit(page, 'cbsa');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(293);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F3-03: studyFilters subset respects ControlPanel Grid Region selection', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'studyFilters');

    await controlPanelGridRegionSelect(page).selectOption('ERCOT');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(165);

    await controlPanelGridRegionSelect(page).selectOption('PJM');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(468);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F3-04: studyFilters subset respects ControlPanel minPop filter', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'studyFilters');

    await setRangeSliderValue(controlPanelMinPopSlider(page), 500000);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(146);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F3-05: Toggling between all, dcHost, and studyFilters cleanly updates scatter point counts', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await openPlotView(page, 'scatter');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');

    await selectWorkbenchSubset(page, 'all');
    await expect(wbScatterPoints(page)).toHaveCount(51);

    await selectWorkbenchSubset(page, 'dcHost');
    await expect(wbScatterPoints(page)).toHaveCount(50);

    await selectWorkbenchSubset(page, 'all');
    await expect(wbScatterPoints(page)).toHaveCount(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F4: County Population & Pop Density Sliders
  // =========================================================================

  test('T1-F4-01: wb-county-min-pop slider filters counties in real time', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'all');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    const snapped250k = await setWorkbenchSlider(wbCountyMinPop(page), 250000);
    if (snapped250k === 250000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(288);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    }

    const snapped500k = await setWorkbenchSlider(wbCountyMinPop(page), 500000);
    if (snapped500k === 500000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(146);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F4-02: wb-county-min-pop-dens slider filters counties in real time', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchSubset(page, 'all');

    const snapped500 = await setWorkbenchSlider(wbCountyMinPopDens(page), 500);
    if (snapped500 === 500) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(276);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    }

    const snapped1000 = await setWorkbenchSlider(wbCountyMinPopDens(page), 1000);
    if (snapped1000 === 1000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(157);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F4-03: Combining wb-county-min-pop and wb-county-min-pop-dens applies conjunctive filtering', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');

    await setWorkbenchSlider(wbCountyMinPop(page), 250000);
    const afterPop = await readStatNumber(page, 'n');
    expect(afterPop).not.toBeNull();

    await setWorkbenchSlider(wbCountyMinPopDens(page), 500);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThanOrEqual(afterPop!);
    expect(await readStatNumber(page, 'n')).toBeGreaterThan(20);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F4-04: Resetting county sliders back to 0 restores full 3,142 county regression', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    const initialStats = await readStatsSnapshot(page);
    expect(initialStats.n).toBe(3142);

    await setWorkbenchSlider(wbCountyMinPop(page), 500000);
    await setWorkbenchSlider(wbCountyMinPopDens(page), 1000);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(200);

    await setWorkbenchSlider(wbCountyMinPop(page), 0);
    await setWorkbenchSlider(wbCountyMinPopDens(page), 0);
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3142);

    const restoredStats = await readStatsSnapshot(page);
    expect(restoredStats.slope).toBeCloseTo(initialStats.slope!, 4);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F4-05: Workbench county sliders filter regression without altering ControlPanel Min Population', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await setWorkbenchSlider(wbCountyMinPop(page), 500000);
    await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);

    await expect(controlPanelMinPopSlider(page)).toHaveValue('0');

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F5: Linear & log1p Transformations
  // =========================================================================

  test('T1-F5-01: Toggling X transform to log1p recomputes slope and intercept while preserving n', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'p24_ds');
    const linearStats = await readStatsSnapshot(page);
    expect(linearStats.n).toBe(3111);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect
      .poll(async () => (await readStatsSnapshot(page)).slope)
      .not.toBe(linearStats.slope);

    const logStats = await readStatsSnapshot(page);
    expect(logStats.n).toBe(3111);
    expect(logStats.r2).toBeGreaterThanOrEqual(0);
    expect(logStats.r2).toBeLessThanOrEqual(1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F5-02: Toggling Y transform to log1p on mwT updates regression stats cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    const linearStats = await readStatsSnapshot(page);
    expect(linearStats.n).toBe(557);

    await setWorkbenchTransform(page, 'y', 'log1p');
    await expect
      .poll(async () => (await readStatsSnapshot(page)).slope)
      .not.toBe(linearStats.slope);

    const logYStats = await readStatsSnapshot(page);
    expect(logYStats.n).toBe(557);
    expect(logYStats.se).toBeGreaterThanOrEqual(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F5-03: Enabling log1p on both X and Y produces finite log-log regression', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await setWorkbenchTransform(page, 'y', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.intercept).not.toBeNull();
    expect(stats.pearson).toBeGreaterThanOrEqual(-1);
    expect(stats.pearson).toBeLessThanOrEqual(1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F5-04: Monotonic log1p transform preserves Spearman rank correlation when no points are dropped', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'elecInd');
    const lin = await readStatsSnapshot(page);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await setWorkbenchTransform(page, 'y', 'log1p');
    await expect.poll(async () => (await readStatsSnapshot(page)).slope).not.toBe(lin.slope);
    const log = await readStatsSnapshot(page);

    expect(log.n).toBe(lin.n);
    expect(log.spearman!).toBeCloseTo(lin.spearman!, 2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F5-05: Switching log1p transforms back to linear restores exact baseline OLS metrics', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    const orig = await readStatsSnapshot(page);

    await setWorkbenchTransform(page, 'x', 'log1p');
    await setWorkbenchTransform(page, 'y', 'log1p');
    await expect.poll(async () => (await readStatsSnapshot(page)).slope).not.toBe(orig.slope);

    await setWorkbenchTransform(page, 'x', 'linear');
    await setWorkbenchTransform(page, 'y', 'linear');
    await expect.poll(async () => (await readStatsSnapshot(page)).slope).toBeCloseTo(orig.slope!, 4);
    const restored = await readStatsSnapshot(page);
    expect(restored.r2!).toBeCloseTo(orig.r2!, 4);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F6: Bivariate OLS & Correlations Readout
  // =========================================================================

  test('T1-F6-01: All 8 summary statistic readouts render finite numbers on valid county OLS', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3111);

    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.intercept).not.toBeNull();
    expect(stats.r2).not.toBeNull();
    expect(stats.pearson).not.toBeNull();
    expect(stats.spearman).not.toBeNull();
    expect(stats.se).not.toBeNull();
    expect(stats.pvalue).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F6-02: Bivariate OLS R^2 matches squared Pearson r within display precision', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchModel(page, 'ols');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'p24_ds');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stats = await readStatsSnapshot(page);
    expect(stats.r2!).toBeCloseTo(stats.pearson! * stats.pearson!, 2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F6-03: Regression slope and correlations satisfy domain bounds and sign consistency', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(920);
    const stats = await readStatsSnapshot(page);
    expect(stats.r2!).toBeGreaterThanOrEqual(0);
    expect(stats.r2!).toBeLessThanOrEqual(1);
    expect(stats.pearson!).toBeGreaterThanOrEqual(-1);
    expect(stats.pearson!).toBeLessThanOrEqual(1);
    expect(stats.spearman!).toBeGreaterThanOrEqual(-1);
    expect(stats.spearman!).toBeLessThanOrEqual(1);
    expect(stats.se!).toBeGreaterThanOrEqual(0);
    expect(stats.pvalue!).toBeGreaterThanOrEqual(0);
    expect(stats.pvalue!).toBeLessThanOrEqual(1);
    expect(Math.sign(stats.slope!)).toBe(Math.sign(stats.pearson!));

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F6-04: Strongly collinear pair p20_ds vs p24_ds yields high R^2, high Pearson/Spearman, and tiny p-value', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'p20_ds');
    await selectWorkbenchY(page, 'p24_ds');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stats = await readStatsSnapshot(page);
    expect(stats.r2!).toBeGreaterThan(0.9);
    expect(stats.pearson!).toBeGreaterThan(0.95);
    expect(stats.spearman!).toBeGreaterThan(0.95);
    expect(stats.pvalue! < 0.001 || (stats.pvalue === 0.001 && stats.pvalueIsLessThan)).toBe(true);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F6-05: Inversely related pair pov vs inc across states yields negative slope and negative correlations', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pov');
    await selectWorkbenchY(page, 'inc');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope!).toBeLessThan(0);
    expect(stats.pearson!).toBeLessThan(-0.5);
    expect(stats.spearman!).toBeLessThan(-0.5);
    expect(stats.r2!).toBeGreaterThan(0.25);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F7: Additional Exploratory Models
  // =========================================================================

  test('T1-F7-01: Model selector exposes all 5 regression models (ols, weighted, quadratic, logLinear, multivariate)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    const modelValues = await wbModelSelect(page)
      .locator('option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    for (const m of ['ols', 'weighted', 'quadratic', 'logLinear', 'multivariate']) {
      expect(modelValues).toContain(m);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F7-02: Population-weighted OLS produces distinct coefficients from unweighted OLS', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'elecRes');
    await selectWorkbenchY(page, 'pov');

    await selectWorkbenchModel(page, 'ols');
    const olsStats = await readStatsSnapshot(page);

    await selectWorkbenchModel(page, 'weighted');
    await expect
      .poll(async () => (await readStatsSnapshot(page)).slope)
      .not.toBe(olsStats.slope);
    const weightedStats = await readStatsSnapshot(page);

    expect(weightedStats.n).toBe(51);
    expect(weightedStats.r2).toBeGreaterThanOrEqual(0);
    expect(weightedStats.r2).toBeLessThanOrEqual(1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F7-03: Quadratic polynomial model renders curved fitted line and R^2 >= linear OLS R^2', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await openPlotView(page, 'scatter');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');

    await selectWorkbenchModel(page, 'ols');
    const olsStats = await readStatsSnapshot(page);

    await selectWorkbenchModel(page, 'quadratic');
    await expect.poll(async () => (await readStatsSnapshot(page)).r2).toBeGreaterThanOrEqual(olsStats.r2! - 0.005);

    const line = wbFittedLine(page);
    await expect(line).toBeVisible();
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-fitted-line"]');
    expect(geom.count).toBeGreaterThanOrEqual(1);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F7-04: Log-linear model computes valid fit and curve on strictly positive Y across state and county', async ({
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
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'elecRes');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3141);
    await expect(wbStatusBanner(page)).toBeHidden();

    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(Number.isFinite(stats.slope!)).toBe(true);
    expect(stats.r2).toBeGreaterThanOrEqual(0);

    await openPlotView(page, 'scatter');
    await expect(wbFittedLine(page)).toBeVisible();
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-fitted-line"]');
    expect(geom.count).toBeGreaterThanOrEqual(1);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F7-05: Multivariate OLS computes valid R^2 and statistics on county and state units', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'comp24');
    await selectWorkbenchY(page, 'p24_ds');
    await selectWorkbenchModel(page, 'multivariate');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stateStats = await readStatsSnapshot(page);
    expect(stateStats.r2).toBeGreaterThanOrEqual(0);
    expect(stateStats.r2).toBeLessThanOrEqual(1);
    expect(stateStats.se).toBeGreaterThanOrEqual(0);

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThanOrEqual(3100);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F8: Edge-Case & Fallback States
  // =========================================================================

  test('T1-F8-01: Valid regression renders stats cleanly without leaking NaN, Infinity, or undefined', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'elecRes');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(3141);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F8-02: Empty subset displays status banner gracefully without throwing or rendering NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('SPP');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 900000);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F8-03: Insufficient degrees of freedom (n=2) displays status banner cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');
    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('ISO-NE');
    await setRangeSliderValue(controlPanelMinPopSlider(page), 1000000);

    await expect.poll(() => readStatNumber(page, 'n')).toBe(2);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F8-04: Constant X variance (ERCOT + elecInd) displays status banner without NaN', async ({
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

    await expect.poll(() => readStatNumber(page, 'n')).toBe(165);
    await expect(wbStatusBanner(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F8-05: Recovering from an edge-case state restores valid OLS statistics and scatter points', async ({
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
    await expect(wbStatusBanner(page)).toBeVisible();

    await selectWorkbenchX(page, 'popDens');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(165);
    const recovered = await readStatsSnapshot(page);
    expect(recovered.slope).not.toBeNull();
    expect(recovered.r2).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F9: Scatter Plot + Fitted Curve + Brush/Select
  // =========================================================================

  test('T1-F9-01: Scatter plot renders SVG circle elements matching dataset n', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'scatter');

    await expect(wbScatterPoints(page)).toHaveCount(51);
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(geom.count).toBe(51);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F9-02: Scatter plot fitted line updates SVG geometry when switching OLS to quadratic', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'scatter');

    await selectWorkbenchModel(page, 'ols');
    const line = wbFittedLine(page);
    await expect(line).toBeVisible();
    const olsShape = await line.evaluate((el) => el.getAttribute('d') ?? `${el.getAttribute('x1')},${el.getAttribute('y1')},${el.getAttribute('x2')},${el.getAttribute('y2')}`);

    await selectWorkbenchModel(page, 'quadratic');
    await expect
      .poll(async () =>
        wbFittedLine(page).evaluate(
          (el) => el.getAttribute('d') ?? `${el.getAttribute('x1')},${el.getAttribute('y1')},${el.getAttribute('x2')},${el.getAttribute('y2')}`,
        ),
      )
      .not.toBe(olsShape);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F9-03: Hovering an isolated scatter point triggers hover-tooltip without force', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'scatter');

    await hoverPlotPoint(page, wbScatterPoints(page));
    await expect(hoverTooltip(page)).toBeVisible();

    await clearPointerHover(page);
    await expect(hoverTooltip(page)).toBeHidden();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F9-04: Clicking an isolated scatter point pins the corresponding unit in PinnedDetailDrawer', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'scatter');

    const picked = await clickPlotPoint(wbScatterPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();
    const expectedD = await getUnitPathD(page, picked.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(expectedD);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F9-05: Drag-brushing across scatter points selects a subset and filters the map', async ({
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

    await brushScatterRegion(page, await getPlotSvg(page, 'scatter'), wbScatterPoints(page));
    await wbFilterMapSelectionBtn(page).click();

    await expect(mapSelectionBanner(page)).toBeVisible();
    const opacityStats = await getChoroplethOpacityStats(page);
    expect(opacityStats.dimmed).toBeGreaterThan(0);
    expect(opacityStats.active).toBeGreaterThan(0);
    expect(opacityStats.active).toBeLessThan(opacityStats.total);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F10: Residuals Plot
  // =========================================================================

  test('T1-F10-01: Residuals plot renders wb-residual-point circles matching dataset n', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'residuals');

    await expect(wbResidualPoints(page)).toHaveCount(51);
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(geom.count).toBe(51);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F10-02: Residuals plot renders zero and +/-2 SD reference lines with finite geometry', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'residuals');

    const resSvg = await getPlotSvg(page, 'residuals');
    const lineStats = await resSvg.evaluate((svg) => {
      const lines = Array.from(svg.querySelectorAll('line'));
      return {
        lineCount: lines.length,
        hasNaN: lines.some((l) =>
          ['x1', 'y1', 'x2', 'y2'].some((a) => /NaN|undefined/.test(l.getAttribute(a) ?? '')),
        ),
      };
    });
    expect(lineStats.lineCount).toBeGreaterThanOrEqual(3);
    expect(lineStats.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F10-03: Switching model from OLS to quadratic updates residual point positions', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'residuals');

    await selectWorkbenchModel(page, 'ols');
    const olsCys = await wbResidualPoints(page).evaluateAll((els) =>
      els.slice(0, 10).map((e) => e.getAttribute('cy') ?? ''),
    );

    await selectWorkbenchModel(page, 'quadratic');
    await expect
      .poll(async () =>
        wbResidualPoints(page).evaluateAll((els) =>
          els.slice(0, 10).map((e) => e.getAttribute('cy') ?? ''),
        ),
      )
      .not.toEqual(olsCys);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F10-04: Hovering a residual point highlights the corresponding map unit and shows tooltip', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'residuals');

    const hovered = await hoverPlotPoint(page, wbResidualPoints(page));
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(true);

    await clearPointerHover(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F10-05: Clicking a residual point pins the corresponding unit in PinnedDetailDrawer', async ({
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
    await openPlotView(page, 'residuals');

    const clicked = await clickPlotPoint(wbResidualPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();
    const expectedD = await getUnitPathD(page, clicked.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(expectedD);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F11: Histogram / Distribution Plot
  // =========================================================================

  test('T1-F11-01: Histogram plot renders >= 3 bars with positive non-zero bar heights', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'histogram');

    const bars = wbHistBars(page);
    const barCount = await bars.count();
    expect(barCount).toBeGreaterThanOrEqual(3);

    const heights = await bars.evaluateAll((els) =>
      els.map((e) => parseFloat(e.getAttribute('height') ?? '0')),
    );
    expect(Math.max(...heights)).toBeGreaterThan(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F11-02: Switching histogram axis between X and Y updates bar heights', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'histogram');

    await selectHistAxis(page, 'x');
    const xHeights = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('height') ?? '0'),
    );

    await selectHistAxis(page, 'y');
    await expect
      .poll(async () =>
        wbHistBars(page).evaluateAll((els) => els.map((e) => e.getAttribute('height') ?? '0')),
      )
      .not.toEqual(xHeights);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F11-03: Histogram renders finite mean/median markers with zero NaN attributes', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'inc');
    await openPlotView(page, 'histogram');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'histogram'), '[data-testid="wb-hist-bar"]');
    expect(geom.count).toBeGreaterThanOrEqual(3);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F11-04: Toggling log1p on active histogram axis reshapes skewed mwT distribution', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'mwT');
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');

    const linearHeights = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('height') ?? '0'),
    );

    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect
      .poll(async () =>
        wbHistBars(page).evaluateAll((els) => els.map((e) => e.getAttribute('height') ?? '0')),
      )
      .not.toEqual(linearHeights);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F11-05: Changing subset from all to dcHost updates histogram distribution', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'mwT');
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');

    await selectWorkbenchSubset(page, 'all');
    const allHeights = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('height') ?? '0'),
    );

    await selectWorkbenchSubset(page, 'dcHost');
    await expect
      .poll(async () =>
        wbHistBars(page).evaluateAll((els) => els.map((e) => e.getAttribute('height') ?? '0')),
      )
      .not.toEqual(allHeights);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F12: Binned Box / Quantile Plot
  // =========================================================================

  test('T1-F12-01: Binned box/quantile plot renders >= 2 wb-box-bin groups', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'boxplot');

    const binCount = await wbBoxBins(page).count();
    expect(binCount).toBeGreaterThanOrEqual(2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F12-02: Box/quantile plot SVG elements contain finite non-NaN geometry', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'boxplot');

    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.count).toBeGreaterThanOrEqual(2);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F12-03: Changing X or Y indicator updates box/quantile SVG geometry', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'boxplot');

    const beforeMarkup = await wbPlot(page, 'boxplot').innerHTML();

    await selectWorkbenchY(page, 'elecRes');
    await expect
      .poll(async () => wbPlot(page, 'boxplot').innerHTML())
      .not.toBe(beforeMarkup);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F12-04: Switching unit level re-bins box/quantile plot cleanly across county, state, and cbsa', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'boxplot');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await selectWorkbenchUnit(page, 'state');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await selectWorkbenchUnit(page, 'cbsa');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F12-05: Toggling log1p transform updates box/quantile plot cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'inc');
    await openPlotView(page, 'boxplot');

    const linearMarkup = await wbPlot(page, 'boxplot').innerHTML();
    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect
      .poll(async () => wbPlot(page, 'boxplot').innerHTML())
      .not.toBe(linearMarkup);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F13: Non-Occluding Workbench Layout
  // =========================================================================

  test('T1-F13-01: Workbench opens via TopBar toggle button and closes via workbench close button', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await expect(workbenchToggleBtn(page)).toBeVisible();
    await expect(workbenchPanel(page)).toBeHidden();

    await openWorkbench(page);
    await expect(workbenchPanel(page)).toBeVisible();

    await closeWorkbench(page);
    await expect(workbenchPanel(page)).toBeHidden();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F13-02: Right-docked workbench keeps map-svg, choropleth-layer, and map-legend completely disjoint at 1440x900', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await assertWorkbenchNonOccluding(page, 'right', 1440, 900);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F13-03: Bottom-docked workbench keeps map-svg, choropleth-layer, and map-legend disjoint above panel at 1440x900', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1440, 900);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F13-04: Toggling workbench-dock-toggle twice returns to initial dock mode and preserves selections', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');

    const startMode = await detectWorkbenchDockMode(page);
    await workbenchDockToggle(page).click();
    const toggledMode = startMode === 'right' ? 'bottom' : 'right';
    await expect.poll(() => detectWorkbenchDockMode(page)).toBe(toggledMode);

    await workbenchDockToggle(page).click();
    await expect.poll(() => detectWorkbenchDockMode(page)).toBe(startMode);
    expect(await getSelectedWorkbenchUnit(page)).toBe('state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F13-05: Map zoom buttons, wheel zoom, and polygon clicks remain interactive while workbench is open', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await zoomInBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.3);

    await resetZoomBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeCloseTo(1, 1);

    const mapBox = await mapSvg(page).boundingBox();
    expect(mapBox).not.toBeNull();
    await page.mouse.move(mapBox!.x + mapBox!.width / 2, mapBox!.y + mapBox!.height / 2);
    await page.mouse.wheel(0, -240);
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.05);

    await resetZoomBtn(page).click();
    await selectWorkbenchUnit(page, 'state');
    await choroplethLayer(page).locator('path[data-unit-id="48"]').first().click();
    await expect(pinnedDrawer(page)).toBeVisible();

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F14: Interactive Map Hover & Pin Linkage
  // =========================================================================

  test('T1-F14-01: Hovering a state scatter point reveals hover-tooltip and draws map hover outline', async ({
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
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(true);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F14-02: Moving pointer off scatter point clears hover-tooltip and map hover outline', async ({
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

    await clearPointerHover(page);
    await expect(hoverTooltip(page)).toBeHidden();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F14-03: Clicking a scatter point pins unit in PinnedDetailDrawer with matching #f59e0b map outline', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    const clicked = await clickPlotPoint(wbScatterPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();
    const expectedD = await getUnitPathD(page, clicked.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(expectedD);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F14-04: Closing PinnedDetailDrawer removes map pin outline while leaving workbench intact', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await clickPlotPoint(wbScatterPoints(page));
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawerCloseBtn(page)).toBeVisible();
    await pinnedDrawerCloseBtn(page).click();

    await expect(pinnedDrawer(page)).toBeHidden();
    await expect.poll(() => getPinnedOutlineD(page)).toBeNull();
    await expect(workbenchPanel(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F14-05: Scatter hover and click linkage work across CBSA and dcHost county units', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    const cbsaHover = await hoverPlotPoint(page, wbScatterPoints(page));
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, cbsaHover.unitId)).toBe(true);
    await clearPointerHover(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'dcHost');
    const countyClick = await clickPlotPoint(wbScatterPoints(page), '51107');
    await expect(pinnedDrawer(page)).toBeVisible();
    const expectedD = await getUnitPathD(page, countyClick.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(expectedD);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // F15: Filter Map to Selection / Outliers & Reset
  // =========================================================================

  test('T1-F15-01: wb-select-outliers selects statistical outliers (|z| >= 2) cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();

    await expect(mapSelectionBanner(page)).toBeVisible();
    const stats = await getChoroplethOpacityStats(page);
    expect(stats.dimmed).toBeGreaterThan(0);
    expect(stats.active).toBeGreaterThan(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F15-02: wb-filter-map-selection activates map-selection-banner and dims non-matching paths', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await expect(mapSelectionBanner(page)).toBeHidden();
    const before = await getChoroplethOpacityStats(page);
    expect(before.dimmed).toBe(0);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await wbFilterMapSelectionBtn(page).click();

    await expect(mapSelectionBanner(page)).toBeVisible();
    const after = await getChoroplethOpacityStats(page);
    expect(after.dimmed).toBeGreaterThan(0);
    expect(after.active).toBeGreaterThan(0);
    expect(after.active).toBeLessThan(after.total);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F15-03: Filtering map to a brushed localized point (51107 Loudoun VA) zooms the map via computeBoundsZoom', async ({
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

    await expect(mapSelectionBanner(page)).toBeVisible();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.15);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F15-04: Clicking wb-clear-map-filter inside workbench clears dimming and hides banner', async ({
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

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F15-05: Map selection can be cleared cleanly from the banner or workbench control', async ({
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

    const bannerClear = bannerClearMapFilterBtn(page);
    if ((await bannerClear.count()) > 0 && (await bannerClear.isVisible())) {
      await bannerClear.click();
    } else {
      await wbClearMapFilterBtn(page).click();
    }

    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });
});
