import { expect, test } from '@playwright/test';
import {
  assertNoNaNOrUndefinedText,
  assertWorkbenchNonOccluding,
  attachErrorGuards,
  brushAroundPlotPoint,
  choroplethLayer,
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
  getUnitPathD,
  hasNonChoroplethHoverOutlineForUnit,
  hoverPlotPoint,
  hoverTooltip,
  mapSelectionBanner,
  mapSvg,
  openPlotView,
  openWorkbench,
  parseZoomScale,
  pinnedDrawer,
  readStatNumber,
  readStatsSnapshot,
  resetZoomBtn,
  searchAndPin,
  selectHistAxis,
  selectWorkbenchModel,
  selectWorkbenchSubset,
  selectWorkbenchUnit,
  selectWorkbenchX,
  selectWorkbenchY,
  setWorkbenchSlider,
  setWorkbenchTransform,
  waitForMapReady,
  wbBoxBins,
  wbClearMapFilterBtn,
  wbCountyMinPop,
  wbFilterMapSelectionBtn,
  wbFittedLine,
  wbHistBars,
  wbResidualPoints,
  wbScatterPoints,
  wbSelectOutliersBtn,
  wbStatusBanner,
  zoomInBtn,
} from './workbench-helpers';

test.describe('Tier 4: End-to-End Exploratory Research Workflows', () => {
  test('T4-01: Northern Virginia mega-hub investigation (Loudoun 51107 & Prince William 51153)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await assertWorkbenchNonOccluding(page, 'right', 1440, 900);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);

    const olsStats = await readStatsSnapshot(page);
    expect(olsStats.r2).toBeGreaterThanOrEqual(0);

    // Dock bottom before pinning so drawer & workbench remain clear across multi-step inspection
    await ensureWorkbenchDockMode(page, 'bottom');
    await openPlotView(page, 'scatter');

    await hoverPlotPoint(page, wbScatterPoints(page), '51107');
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, '51107')).toBe(true);
    await clearPointerHover(page);

    await clickPlotPoint(wbScatterPoints(page), '51107');
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawer(page)).toContainText(/Loudoun/i);
    const loudounD = await getUnitPathD(page, '51107');
    await expect.poll(() => getPinnedOutlineD(page)).toBe(loudounD);
    await closePinnedDrawerIfOpen(page);

    // Inspect neighboring Prince William County (51153) via search and verify residuals view
    await searchAndPin(page, 'Prince William', /Prince William County, VA/i);
    await expect(pinnedDrawer(page)).toContainText('FIPS 51153');
    await closePinnedDrawerIfOpen(page);

    await openPlotView(page, 'residuals');
    await expect(wbResidualPoints(page)).toHaveCount(557);

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    const opacityStats = await getChoroplethOpacityStats(page);
    expect(opacityStats.dimmed).toBeGreaterThan(2500);
    expect(opacityStats.active).toBeGreaterThan(0);

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-02: Storey County, NV (32029) greenfield mwCap per-capita outlier discovery', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'popDens');
    await selectWorkbenchY(page, 'mwCap');
    await setWorkbenchTransform(page, 'x', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);
    await openPlotView(page, 'scatter');

    await hoverPlotPoint(page, wbScatterPoints(page), '32029');
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, '32029')).toBe(true);
    await clearPointerHover(page);

    await clickPlotPoint(wbScatterPoints(page), '32029');
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawer(page)).toContainText(/Storey/i);
    await expect(pinnedDrawer(page)).toContainText('FIPS 32029');
    await closePinnedDrawerIfOpen(page);

    await openPlotView(page, 'boxplot');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();

    const storeyOpacity = await choroplethLayer(page)
      .locator('path[data-unit-id="32029"]')
      .first()
      .getAttribute('fill-opacity');
    expect(parseFloat(storeyOpacity ?? '0')).toBeGreaterThanOrEqual(0.5);

    await wbClearMapFilterBtn(page).click();
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-03: Silicon Valley legacy hub (Santa Clara 06085, mwT=0) & CAISO constant-rate diagnostic', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    // Step 1: Discover single-state CAISO constant electricity rate edge case
    await selectWorkbenchSubset(page, 'studyFilters');
    await controlPanelGridRegionSelect(page).selectOption('CAISO');
    await selectWorkbenchX(page, 'elecInd');
    await selectWorkbenchY(page, 'bldg');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(57);
    await expect(wbStatusBanner(page)).toBeVisible();

    // Step 2: Switch to inc vs bldg on dcHost (557) and verify legacy mwT=0 host Santa Clara (06085)
    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'bldg');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(557);

    await openPlotView(page, 'scatter');
    await clickPlotPoint(wbScatterPoints(page), '06085');
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawer(page)).toContainText(/Santa Clara/i);
    await expect(pinnedDrawer(page)).toContainText('FIPS 06085');

    await closePinnedDrawerIfOpen(page);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-04: Sunbelt metro growth (Maricopa 04013) & large-county model comparison', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Quick-jump to Phoenix (Maricopa AZ) and pin Maricopa
    await page.getByRole('button', { name: 'Phoenix', exact: true }).click();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(2);
    await searchAndPin(page, 'Maricopa', /Maricopa County, AZ/i);
    await expect(pinnedDrawer(page)).toContainText('FIPS 04013');
    await closePinnedDrawerIfOpen(page);

    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1440, 900);

    await selectWorkbenchX(page, 'popG');
    await selectWorkbenchY(page, 'mwT');
    const appliedPop = await setWorkbenchSlider(wbCountyMinPop(page), 500000);
    if (appliedPop === 500000) {
      await expect.poll(() => readStatNumber(page, 'n')).toBe(146);
    } else {
      await expect.poll(() => readStatNumber(page, 'n')).toBeLessThan(3142);
    }

    await selectWorkbenchModel(page, 'ols');
    const olsStats = await readStatsSnapshot(page);
    await selectWorkbenchModel(page, 'weighted');
    const weightedStats = await readStatsSnapshot(page);
    expect(weightedStats.slope).not.toBeNull();
    expect(weightedStats.slope).not.toBe(olsStats.slope);

    await selectWorkbenchModel(page, 'quadratic');
    await openPlotView(page, 'residuals');
    if (appliedPop === 500000) {
      await expect(wbResidualPoints(page)).toHaveCount(146);
    } else {
      const expectedN = await readStatNumber(page, 'n');
      expect(expectedN).not.toBeNull();
      await expect(wbResidualPoints(page)).toHaveCount(expectedN!);
    }

    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'y');
    expect(await wbHistBars(page).count()).toBeGreaterThanOrEqual(3);

    await setWorkbenchSlider(wbCountyMinPop(page), 0);
    await resetZoomBtn(page).click();
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-05: State-level power concentration comparison (Texas 48 vs Virginia 51)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'state');
    await expect(choroplethPaths(page)).toHaveCount(51);

    await selectWorkbenchX(page, 'pop');
    await selectWorkbenchY(page, 'mwT');
    await selectWorkbenchModel(page, 'ols');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await openPlotView(page, 'scatter');
    await hoverPlotPoint(page, wbScatterPoints(page), '48');
    await expect(hoverTooltip(page)).toBeVisible();
    await expect.poll(() => hasNonChoroplethHoverOutlineForUnit(page, '48')).toBe(true);
    await clearPointerHover(page);

    await clickPlotPoint(wbScatterPoints(page), '51');
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawer(page)).toContainText(/Virginia/i);
    const vaD = await getUnitPathD(page, '51');
    await expect.poll(() => getPinnedOutlineD(page)).toBe(vaD);
    await closePinnedDrawerIfOpen(page);

    // Compare weighted & quadratic models on mwT (n=51) and filter TX/VA/CA outliers on map
    await selectWorkbenchModel(page, 'weighted');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await selectWorkbenchModel(page, 'quadratic');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);

    await wbSelectOutliersBtn(page).click();
    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();
    await wbClearMapFilterBtn(page).click();

    // logLinear strictly requires all Y > 0: mwT has 4 zero-MW states -> status banner without NaN
    await selectWorkbenchModel(page, 'logLinear');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await expect(wbStatusBanner(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    // Switch Y to strictly positive elecInd so logLinear computes a valid fit (n=51)
    await selectWorkbenchY(page, 'elecInd');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(51);
    await expect(wbStatusBanner(page)).toBeHidden();
    const logStats = await readStatsSnapshot(page);
    expect(logStats.slope).not.toBeNull();
    expect(Number.isFinite(logStats.slope!)).toBe(true);
    expect(logStats.r2).toBeGreaterThanOrEqual(0);
    await openPlotView(page, 'scatter');
    await expect(wbFittedLine(page)).toBeVisible();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-06: Washington-Arlington-Alexandria Metro Cluster (CBSA 47900) exploratory workflow', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);
    await ensureWorkbenchDockMode(page, 'bottom');

    await selectWorkbenchUnit(page, 'cbsa');
    await expect(choroplethPaths(page)).toHaveCount(924);

    await selectWorkbenchSubset(page, 'dcHost');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'mwT');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(293);

    await selectWorkbenchModel(page, 'multivariate');
    const multiStats = await readStatsSnapshot(page);
    expect(multiStats.r2).toBeGreaterThanOrEqual(0);

    await openPlotView(page, 'scatter');
    await clickPlotPoint(wbScatterPoints(page), '47900');
    await expect(pinnedDrawer(page)).toBeVisible();
    await expect(pinnedDrawer(page)).toContainText(/Washington/i);
    const cbsaD = await getUnitPathD(page, '47900');
    await expect.poll(() => getPinnedOutlineD(page)).toBe(cbsaD);
    await closePinnedDrawerIfOpen(page);

    for (const view of ['residuals', 'histogram', 'boxplot'] as const) {
      await openPlotView(page, view);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-07: Electoral shift vs data center proximity (nearestDcKm -> sh2226) with countyOnly recovery', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'county');
    await selectWorkbenchSubset(page, 'all');
    await selectWorkbenchX(page, 'nearestDcKm');
    await selectWorkbenchY(page, 'sh2226');
    await setWorkbenchTransform(page, 'x', 'log1p');

    await expect.poll(() => readStatNumber(page, 'n')).toBe(1802);

    await openPlotView(page, 'boxplot');
    expect(await wbBoxBins(page).count()).toBeGreaterThanOrEqual(2);

    await openPlotView(page, 'histogram');
    await selectHistAxis(page, 'y');
    expect(await wbHistBars(page).count()).toBeGreaterThanOrEqual(3);

    // Temporarily switch to state (nearestDcKm is countyOnly -> graceful empty) then recover
    await selectWorkbenchUnit(page, 'state');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(0);
    await expect(wbStatusBanner(page)).toBeVisible();

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(1802);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-08: Localized scatter brush -> filter map -> zoom in -> direct map interaction -> clear & reset', async ({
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

    // Brush around Loudoun County (51107) in the isolated top-right corner
    await brushAroundPlotPoint(page, await getPlotSvg(page, 'scatter'), '51107');

    await wbFilterMapSelectionBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeVisible();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.15);

    const dimmedStats = await getChoroplethOpacityStats(page);
    expect(dimmedStats.dimmed).toBeGreaterThan(3000);
    expect(dimmedStats.active).toBeGreaterThanOrEqual(1);

    await wbClearMapFilterBtn(page).click();
    await expect(mapSelectionBanner(page)).toBeHidden();
    await expect.poll(async () => (await getChoroplethOpacityStats(page)).dimmed).toBe(0);

    await resetZoomBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeCloseTo(1, 1);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-09: Multi-dock & multi-viewport analyst session (1440x900 -> 1280x720 -> 1024x768) with live map zoom', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await ensureWorkbenchDockMode(page, 'right');
    await assertWorkbenchNonOccluding(page, 'right', 1440, 900);

    // Live zoom & wheel pan on map while workbench is open
    await zoomInBtn(page).click();
    await expect.poll(() => parseZoomScale(page)).toBeGreaterThan(1.3);
    const mapBox = await mapSvg(page).boundingBox();
    expect(mapBox).not.toBeNull();
    await page.mouse.move(mapBox!.x + mapBox!.width / 2, mapBox!.y + mapBox!.height / 2);
    await page.mouse.wheel(0, -180);
    await resetZoomBtn(page).click();

    await ensureWorkbenchDockMode(page, 'bottom');
    await assertWorkbenchNonOccluding(page, 'bottom', 1440, 900);

    await page.setViewportSize({ width: 1280, height: 720 });
    await assertWorkbenchNonOccluding(page, 'bottom', 1280, 720);

    await page.setViewportSize({ width: 1024, height: 768 });
    await assertWorkbenchNonOccluding(page, 'bottom', 1024, 768);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'inc');
    await selectWorkbenchY(page, 'p24_ds');
    for (const view of ['scatter', 'residuals', 'histogram', 'boxplot'] as const) {
      await openPlotView(page, view);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T4-10: 2026 Midterms turnout & margin boundary exploration (turnChg2226 vs margin26)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);
    await openWorkbench(page);

    await selectWorkbenchUnit(page, 'state');
    await selectWorkbenchX(page, 'turnChg2226');
    await selectWorkbenchY(page, 'margin26');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(32);

    // log1p on X (turnChg2226 min -0.4373 at state, -0.9708 at county) keeps all 32 points
    await setWorkbenchTransform(page, 'x', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(32);

    // Switch X to turn26 (where Nebraska is non-null -> n=35), then enable log1p on Y (Nebraska margin26=-1 drops -> 34)
    await selectWorkbenchX(page, 'turn26');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(35);

    await setWorkbenchTransform(page, 'y', 'log1p');
    await expect.poll(() => readStatNumber(page, 'n')).toBe(34);

    await openPlotView(page, 'scatter');
    const scatterGeom = await countSvgFiniteGeometry(await getPlotSvg(page, 'scatter'), '[data-testid="wb-scatter-point"]');
    expect(scatterGeom.count).toBe(34);
    expect(scatterGeom.hasNaN).toBe(false);

    await openPlotView(page, 'residuals');
    const resGeom = await countSvgFiniteGeometry(await getPlotSvg(page, 'residuals'), '[data-testid="wb-residual-point"]');
    expect(resGeom.count).toBe(34);
    expect(resGeom.hasNaN).toBe(false);

    await selectWorkbenchUnit(page, 'county');
    await expect.poll(() => readStatNumber(page, 'n')).toBeGreaterThan(1500);

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });
});
