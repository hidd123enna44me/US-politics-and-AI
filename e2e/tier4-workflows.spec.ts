import { expect, test } from '@playwright/test';
import {
  analyticsTab,
  assertNoNaNOrUndefinedText,
  attachErrorGuards,
  bivariateMatrixLegend,
  bivariateXSelect,
  bivariateYSelect,
  choroplethLayer,
  choroplethPaths,
  comparisonItem,
  comparisonItems,
  comparisonModeBtn,
  comparisonTray,
  distributionsChart,
  drilldownCountyBtn,
  getSampledFills,
  groupSummaryTable,
  indicatorSelect,
  mapSvg,
  parseZoomScale,
  pinCompareBtn,
  pinnedDrawer,
  rankingsTable,
  regressionStats,
  scatterLogX,
  scatterSvg,
  scatterXSelect,
  scatterYSelect,
  searchAndPin,
  secondaryChoroplethPaths,
  secondaryIndicatorSelect,
  secondaryMapSvg,
  selectOptionMatching,
  switchToLevel,
  switchViewMode,
  waitForMapReady,
} from './helpers';

test.describe('Tier 4: Real-World Thesis Research Workflows', () => {
  test('T4-01: Northern VA Hyperscale Cluster (Loudoun, Prince William) vs Rural VA Control (Rappahannock)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // 1. Quick-jump NoVA
    await page.getByRole('button', { name: 'NoVA', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(6);

    // 2. Search & pin Loudoun County, VA (51107)
    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText('12,279.1 MW');
    await expect(drawer).toContainText('+9.2 pp');
    await pinCompareBtn(page).click();

    // 3. Search & pin Prince William County, VA (51153) & rural 0-MW VA control (Rappahannock 51157)
    await searchAndPin(page, 'Prince William', /Prince William County, VA/i);
    await expect(drawer).toContainText('7,904.4 MW');
    await pinCompareBtn(page).click();

    await searchAndPin(page, 'Rappahannock', /Rappahannock County, VA/i);
    await expect(drawer).toContainText('0 MW');
    await pinCompareBtn(page).click();

    // 4. Verify Comparison Tray holds all 3 VA counties side-by-side with zero NaN
    await expect(comparisonTray(page)).toBeVisible();
    await expect(comparisonItems(page)).toHaveCount(3);
    await expect(comparisonItem(page, '51107')).toBeVisible();
    await expect(comparisonItem(page, '51153')).toBeVisible();
    await expect(comparisonItem(page, '51157')).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T4-02: ISO/RTO Grid Region Comparison (PJM vs ERCOT vs SERC / Southeast)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'gridRegion');
    await expect.poll(async () => choroplethPaths(page).count()).toBeGreaterThanOrEqual(8);

    const beforeFills = await getSampledFills(choroplethPaths(page), 15);
    await selectOptionMatching(indicatorSelect(page), /^(elecInd|co2Rate|mwT)$/);
    const afterFills = await getSampledFills(choroplethPaths(page), 15);
    expect(afterFills).not.toEqual(beforeFills);

    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    for (const regionId of ['PJM', 'ERCOT', 'SERC / Southeast']) {
      const regionPath = choroplethLayer(page).locator(`path[data-unit-id="${regionId}"]`);
      await expect(regionPath).toBeVisible();
      await regionPath.click();
      await expect(pinnedDrawer(page)).toContainText(regionId);
      await pinCompareBtn(page).click();
    }

    await expect(comparisonTray(page)).toBeVisible();
    await expect(comparisonItems(page)).toHaveCount(3);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T4-03: Focal States (VA, OH) Rate & 2022->2026 Swing Exploration with Split Scatter', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    await indicatorSelect(page).selectOption('sh2226');

    // Inspect Virginia (51) -> verify Loudoun drill-down
    await choroplethLayer(page).locator('path[data-unit-id="51"]').click();
    await expect(pinnedDrawer(page)).toContainText(/Virginia/i);
    await expect(drilldownCountyBtn(page, '51107')).toBeVisible();

    // Inspect Ohio (39) -> verify Licking (39089) or Franklin (39049) drill-down
    await choroplethLayer(page).locator('path[data-unit-id="39"]').click();
    await expect(pinnedDrawer(page)).toContainText(/Ohio/i);
    await expect(
      drilldownCountyBtn(page, '39089').or(drilldownCountyBtn(page, '39049')).first(),
    ).toBeVisible();

    // Switch to Split view -> Scatter tab
    await switchViewMode(page, 'split');
    await analyticsTab(page, 'scatter').click();
    await selectOptionMatching(scatterXSelect(page), /^(mwT|elecResChg)$/);
    await selectOptionMatching(scatterYSelect(page), /^(sh2226|turnChg2226)$/);

    await expect(scatterSvg(page)).toBeVisible();
    await expect(regressionStats(page)).toContainText(/r\s*=/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T4-04: 2026 Anti-DC Ballot Measure Host Counties (Sunbury / Delaware Co., OH)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Enable Atlas AI Projects alongside default Ballot Bans and Quick-Jump Ohio
    await page.getByRole('checkbox', { name: /Atlas AI Projects/i }).check();
    await page.getByRole('button', { name: 'Ohio', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(4);

    // Search Sunbury ballot measure
    await searchAndPin(page, 'Sunbury', /Sunbury, OH/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText('78.8% YES');
    await expect(drawer).toContainText(/Passed/i);
    await expect(drawer).toContainText('Delaware County, OH');

    // Drill down to host county profile
    await drawer.getByRole('button', { name: 'Inspect Full County Profile' }).click();
    await expect(drawer).toContainText('FIPS 39041');

    // Toggle Bivariate mode (mwT x sh2226)
    await comparisonModeBtn(page, 'bivariate').click();
    await expect(bivariateMatrixLegend(page)).toBeVisible();
    await selectOptionMatching(bivariateXSelect(page), /^mwT$/);
    await selectOptionMatching(bivariateYSelect(page), /^sh2226$/);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T4-05: Dose-Response & Loudoun Sensitivity Diagnostic (Scatter, Distributions, Rankings)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');

    // 1. Scatter with Log Scale X (mwT vs sh2226)
    await analyticsTab(page, 'scatter').click();
    await selectOptionMatching(scatterXSelect(page), /^mwT$/);
    await selectOptionMatching(scatterYSelect(page), /^sh2226$/);
    await scatterLogX(page).check();
    await expect(regressionStats(page)).toContainText(/R²|R2/i);

    // 2. Distributions tab: DC Host vs Control
    await analyticsTab(page, 'distributions').click();
    await expect(distributionsChart(page)).toBeVisible();
    expect(await distributionsChart(page).locator('rect').count()).toBeGreaterThan(5);
    await expect(groupSummaryTable(page)).toContainText(/DC|Host/i);

    // 3. Rankings tab: Loudoun (51107) #1 on mwT, click row to pin
    await analyticsTab(page, 'rankings').click();
    const firstRow = rankingsTable(page).locator('tbody tr[data-unit-id="51107"]').first();
    await expect(firstRow).toBeVisible();
    await firstRow.click();
    await expect(pinnedDrawer(page)).toContainText('Loudoun');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T4-06: Multi-Level Side-by-Side Policy Exploration (mwCap vs droughtD1/renPct at Metro Cluster)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await comparisonModeBtn(page, 'dual').click();
    await expect(mapSvg(page)).toBeVisible();
    await expect(secondaryMapSvg(page)).toBeVisible();

    await indicatorSelect(page).selectOption('mwCap');
    await selectOptionMatching(secondaryIndicatorSelect(page), /^(droughtD1|renPct)$/);

    const primaryFills = await getSampledFills(choroplethPaths(page), 60);
    const secondaryFills = await getSampledFills(secondaryChoroplethPaths(page), 60);
    expect(primaryFills).not.toEqual(secondaryFills);

    // Switch Analysis Level to Metro Cluster (cbsa) and verify both maps adapt cleanly
    await switchToLevel(page, 'cbsa');
    await expect.poll(async () => choroplethPaths(page).count()).toBeGreaterThanOrEqual(800);
    await expect
      .poll(async () => secondaryChoroplethPaths(page).count())
      .toBeGreaterThanOrEqual(800);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });
});
