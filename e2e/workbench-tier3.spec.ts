import { expect, test } from '@playwright/test';
import {
  assertNoNaNOrUndefinedText,
  assertWorkbenchNonOccluding,
  attachErrorGuards,
  brushScatterRegion,
  choroplethPaths,
  clearPointerHover,
  clickPlotPoint,
  closePinnedDrawerIfOpen,
  controlPanelGridRegionSelect,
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
  pinnedDrawer,
  readStatNumber,
  readStatsSnapshot,
  selectHistAxis,
  selectWorkbenchModel,
  selectWorkbenchSubset,
  selectWorkbenchUnit,
  selectWorkbenchX,
  selectWorkbenchY,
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
} from './workbench-helpers';

test.describe('Tier 3: Pairwise Cross-Feature Combinations', () => {
  test('T3-01: state x weighted OLS x log1p(X) x scatter & residuals plots', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'p24_ds');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await selectWorkbenchModel(page, 'weighted');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    const stats = await readStatsSnapshot(page);
    expect(stats.r2).toBeGreaterThanOrEqual(0);
    expect(stats.r2).toBeLessThanOrEqual(1);

    await openPlotView(page, 'scatter');
    await expect(wbScatterPoints(page)).toHaveCount(51);
    await openPlotView(page, 'residuals');
    await expect(wbResidualPoints(page)).toHaveCount(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-02: cbsa x dcHost (293) x OLS x scatter & histogram plots', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchModel(page, 'ols');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(293);
    await openPlotView(page, 'scatter');
    await expect(wbScatterPoints(page)).toHaveCount(293);
    await openPlotView(page, 'histogram');
    expect(await wbHistBars(page).count()).toBeGreaterThanOrEqual(3);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-03: county x dcHost (557) x log1p(X) x log1p(Y) x OLS', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await setWorkbenchTransform(page, 'y', 'log1p');
    await selectWorkbenchModel(page, 'ols');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();
    expect(stats.r2).toBeGreaterThanOrEqual(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-04: county x studyFilters(PJM=468) x quadratic x scatter & residuals', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('PJM');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await selectWorkbenchModel(page, 'quadratic');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(468);
    await openPlotView(page, 'scatter');
    await expect(wbScatterPoints(page)).toHaveCount(468);
    await openPlotView(page, 'residuals');
    await expect(wbResidualPoints(page)).toHaveCount(468);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-05: county x minPop(250k) x minPopDens(500) x multivariate x boxplot', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'comp24');
    await selectWorkbenchY(page, 'p24_ds');
    await setWorkbenchSlider(wbCountyMinPop(page), 250000);
    await setWorkbenchSlider(wbCountyMinPopDens(page), 500);
    await selectWorkbenchModel(page, 'multivariate');

    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThan(50);
    await openPlotView(page, 'boxplot');
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.count).toBeGreaterThanOrEqual(2);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-06: state x logLinear x log1p(X) x residuals plot', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'elecRes');
    await setWorkbenchTransform(page, 'x', 'log1p');
    await selectWorkbenchModel(page, 'logLinear');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await openPlotView(page, 'residuals');
    await expect(wbResidualPoints(page)).toHaveCount(51);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-07: cbsa x all (920 w/ p24_ds) x quadratic x histogram X/Y toggle', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchSubset(page, 'all');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await selectWorkbenchModel(page, 'quadratic');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(920);
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');
    const xBars = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('height') ?? '0'),
    );
    await selectHistAxis(page, 'y');
    await expect
      .poll(async () =>
        wbHistBars(page).evaluateAll((els) => els.map((e) => e.getAttribute('height') ?? '0')),
      )
      .not.toEqual(xBars);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-08: county x countyOnly(nearestDcKm) x log1p(X) x p24_ds x boxplot', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchX(page, 'nearestDcKm');
    await selectWorkbenchY(page, 'p24_ds');
    await setWorkbenchTransform(page, 'x', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(3111);
    await openPlotView(page, 'boxplot');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-09: county x dcHost x bottom dock x scatter hover & click -> map pin', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await hoverPlotPoint(page, wbScatterPoints(page), '51107');
    await expect(hoverTooltip(page)).toBeVisible();
    await clearPointerHover(page);

    const clicked = await clickPlotPoint(wbScatterPoints(page), '51107');
    await expect(pinnedDrawer(page)).toBeVisible();
    const expectedD = await getUnitPathD(page, clicked.unitId);
    await expect.poll(() => getPinnedOutlineD(page)).toBe(expectedD);

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-10: state x right dock x scatter brush -> filter map -> non-occlusion check', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'right');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    await openPlotView(page, 'scatter');

    await brushScatterRegion(page, await getPlotSvg(page, 'scatter'), wbScatterPoints(page));
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    await assertWorkbenchNonOccluding(page, 'right', 1440, 900);
    await wbClearMapFilterBtn(page).click();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-11: county x studyFilters(WECC) x select outliers x filter map -> clear', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('WECC / West');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwCap');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(368);

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    const stats = await getChoroplethOpacityStats(page);
    expect(stats.dimmed).toBeGreaterThan(0);
    expect(stats.active).toBeGreaterThan(0);

    await wbClearMapFilterBtn(page).click();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-12: cbsa x dcHost x weighted OLS x histogram(Y) x log1p(Y)', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchModel(page, 'weighted');

    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'y');
    const linHeights = await wbHistBars(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('height') ?? '0'),
    );

    await setWorkbenchTransform(page, 'y', 'log1p');
    await expect
      .poll(async () =>
        wbHistBars(page).evaluateAll((els) => els.map((e) => e.getAttribute('height') ?? '0')),
      )
      .not.toEqual(linHeights);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-13: county x log1p(elecLoadChg dropping <= -1) x OLS x residuals plot', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'elecLoadChg');
    await selectWorkbenchY(page, 'elecInd');
    await setWorkbenchTransform(page, 'x', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(3031);
    await openPlotView(page, 'residuals');
    await expect(wbResidualPoints(page)).toHaveCount(3031);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-14: state x all 4 plot tabs sequentially x bottom dock at 1280x720', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');

    for (const view of ['scatter', 'residuals', 'histogram', 'boxplot'] as const) {
      await openPlotView(page, view);
      await assertWorkbenchNonOccluding(page, 'bottom', 1280, 720);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-15: ControlPanel level switch -> workbench sync -> county slider -> logLinear model', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await switchToLevel(page, 'state');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('state');

    await switchToLevel(page, 'county');
    await expect.poll(() => getSelectedWorkbenchUnit(page)).toBe('county');
    await expect(choroplethPaths(page)).toHaveCount(3142);

    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'elecRes');
    await setWorkbenchSlider(wbCountyMinPop(page), 250000);
    await selectWorkbenchModel(page, 'logLinear');

    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThan(50);
    const stats = await readStatsSnapshot(page);
    expect(stats.slope).not.toBeNull();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-16: county x sparse mwPlanShare x dcHost x quadratic x boxplot', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwPlanShare');
    await selectWorkbenchModel(page, 'quadratic');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(452);
    await openPlotView(page, 'boxplot');
    const geom = await countSvgFiniteGeometry(await getPlotSvg(page, 'boxplot'), '[data-testid="wb-box-bin"]');
    expect(geom.count).toBeGreaterThanOrEqual(2);
    expect(geom.hasNaN).toBe(false);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-17: cbsa x multivariate x residuals hover -> map outline x bottom dock', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'cbsa');
    await selectWorkbenchX(page, 'comp24');
    await selectWorkbenchY(page, 'p24_ds');
    await selectWorkbenchModel(page, 'multivariate');
    await openPlotView(page, 'residuals');

    const hovered = await hoverPlotPoint(page, wbResidualPoints(page));
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, hovered.unitId)).toBe(true);
    await clearPointerHover(page);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-18: county x margin26 (93 at -1) x log1p(X) x histogram(X) & boxplot', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchX(page, 'margin26');
    await selectWorkbenchY(page, 'turn26');
    await setWorkbenchTransform(page, 'x', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(2107);
    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'x');
    expect(await wbHistBars(page).count()).toBeGreaterThanOrEqual(3);

    await openPlotView(page, 'boxplot');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-19: state x full 5-model sweep (ols -> weighted -> quadratic -> logLinear -> multivariate)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'elecRes');

    for (const model of ['ols', 'weighted', 'quadratic', 'logLinear', 'multivariate'] as const) {
      await selectWorkbenchModel(page, model);
      await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
      const stats = await readStatsSnapshot(page);
      expect(stats.r2).toBeGreaterThanOrEqual(0);
      expect(stats.r2).toBeLessThanOrEqual(1);
      await openPlotView(page, 'scatter');
      await expect(wbScatterPoints(page)).toHaveCount(51);
      await openPlotView(page, 'residuals');
      await expect(wbResidualPoints(page)).toHaveCount(51);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T3-20: county x brush selection x filter map x toggle dock right<->bottom x clear filter', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'right');

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await openPlotView(page, 'scatter');

    await brushScatterRegion(page, await getPlotSvg(page, 'scatter'), wbScatterPoints(page));
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1440, 900);
    await expect(mapSelectionBanner(page)).toBeVisible();

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });
});
