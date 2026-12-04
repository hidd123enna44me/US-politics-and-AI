import { expect, test } from '@playwright/test';
import {
  analyticsTab,
  assertNoNaNOrUndefinedText,
  attachErrorGuards,
  bivariateCell,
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
  getSampledFills,
  groupSummaryTable,
  indicatorMetadata,
  indicatorSelect,
  mapSvg,
  parseZoomScale,
  pinCompareBtn,
  pinnedDrawer,
  rankingsTable,
  regressionStats,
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

test.describe('Tier 3: Pairwise Combinatorial Cross-Feature Tests', () => {
  test('T3-01 (F1+F4+F8): CT 2024 Pres summed votes carry into State level (CT 09) with p24_ds', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    await indicatorSelect(page).selectOption('p24_ds');

    const ctPath = choroplethLayer(page).locator('path[data-unit-id="09"]');
    await expect(ctPath).toBeVisible();
    await ctPath.click();

    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText(/Connecticut/i);
    await expect(drawer).toContainText('992,053');
    await expect(drawer).toContainText('736,918');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-02 (F2+F8+F9): Grid Region level + newly surfaced R2 var (mwPlanShare / turnChg2226)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'gridRegion');
    const fillsBefore = await getSampledFills(choroplethPaths(page), 15);
    await selectOptionMatching(indicatorSelect(page), /^(mwPlanShare|turnChg2226)$/);
    const fillsAfter = await getSampledFills(choroplethPaths(page), 15);

    expect(fillsAfter).not.toEqual(fillsBefore);
    await expect(indicatorMetadata(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-03 (F3+F8+F9): State level + public EIA/eGRID var (elecRes / co2Rate) preserves AI Power Bubbles overlay', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await selectOptionMatching(indicatorSelect(page), /^(elecRes|co2Rate)$/);

    const stateFills = new Set(await getSampledFills(choroplethPaths(page), 51));
    expect(stateFills.size).toBeGreaterThan(3);

    await expect
      .poll(async () => mapSvg(page).locator('g.power-bubbles-layer circle').count())
      .toBeGreaterThan(400);

    guard.assertNoErrors();
  });

  test('T3-04 (F4+F7+F8): Metro Cluster (CBSA) level + 2026 Ballot Bans overlay + Search Sunbury', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'cbsa');
    await expect.poll(async () => choroplethPaths(page).count()).toBeGreaterThanOrEqual(800);
    await expect(mapSvg(page).locator('g.ballot-measures-layer polygon')).toHaveCount(17);

    await searchAndPin(page, 'Sunbury', /Sunbury, OH/i);
    await expect(pinnedDrawer(page)).toContainText('78.8% YES');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-05 (F5+F9+F10): Split view + County level + public var (elecInd / renPct) in Scatter X vs sh2226 Y', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'split');
    await analyticsTab(page, 'scatter').click();

    await selectOptionMatching(scatterXSelect(page), /^(elecInd|renPct)$/);
    await selectOptionMatching(scatterYSelect(page), /^sh2226$/);

    await expect
      .poll(async () => scatterSvg(page).locator('circle[data-unit-id]').count())
      .toBeGreaterThan(100);
    await expect(regressionStats(page)).toContainText(/R²|R2/i);

    await scatterSvg(page).locator('circle[data-unit-id]').first().click();
    await expect(pinnedDrawer(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-06 (F8+F10): Rankings at Grid Region level -> click PJM row -> switch to Map synchronizes drawer', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'rankings').click();
    await switchToLevel(page, 'gridRegion');

    const pjmRow = rankingsTable(page).locator('tbody tr[data-unit-id="PJM"]').first();
    await expect(pjmRow).toBeVisible();
    await pjmRow.click();

    await switchViewMode(page, 'map');
    await expect(pinnedDrawer(page)).toContainText('PJM');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-07 (F8+F9+F11): Bivariate 3x3 mode at State level (mwT x elecResChg) + hover cell (2,2)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await comparisonModeBtn(page, 'bivariate').click();
    await expect(bivariateMatrixLegend(page)).toBeVisible();

    await selectOptionMatching(bivariateXSelect(page), /^mwT$/);
    await selectOptionMatching(bivariateYSelect(page), /^(elecResChg|elecRes)$/);

    await bivariateCell(page, 2, 2).hover();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-08 (F8+F9+F11): Side-by-Side dual map (sh2226 vs mwT) + Quick-Jump NoVA updates both maps', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await indicatorSelect(page).selectOption('sh2226');
    await comparisonModeBtn(page, 'dual').click();
    await expect(secondaryMapSvg(page)).toBeVisible();
    await selectOptionMatching(secondaryIndicatorSelect(page), /^mwT$/);

    const primaryFills = await getSampledFills(choroplethPaths(page), 60);
    const secondaryFills = await getSampledFills(secondaryChoroplethPaths(page), 60);
    expect(primaryFills).not.toEqual(secondaryFills);

    await page.getByRole('button', { name: 'NoVA', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(6);

    guard.assertNoErrors();
  });

  test('T3-09 (F2+F8+F11): Multi-Region Comparison tray across Grid Regions (PJM, ERCOT, SERC / Southeast)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'gridRegion');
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
    await expect(comparisonItem(page, 'PJM')).toBeVisible();
    await expect(comparisonItem(page, 'ERCOT')).toBeVisible();
    await expect(comparisonItem(page, 'SERC / Southeast')).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-10 (F2+F3+F10): Distributions tab compares DC Host vs Control with populated histograms and stats', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'distributions').click();

    await expect(distributionsChart(page)).toBeVisible();
    expect(await distributionsChart(page).locator('rect').count()).toBeGreaterThan(5);
    const table = groupSummaryTable(page);
    await expect(table).toBeVisible();
    await expect(table).toContainText(/DC|Host/i);
    await expect(table).toContainText(/Control/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-11 (F8+F9+F10+Study Filters): Grid Region PJM + Atlas overlay + Split view + Scatter syncs cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await page.getByLabel('Filter by Grid Region').selectOption('PJM');
    await page.getByRole('checkbox', { name: /Atlas AI Projects/i }).check();
    const pjmAtlasCount = await mapSvg(page).locator('g.atlas-projects-layer circle').count();
    expect(pjmAtlasCount).toBeGreaterThan(0);
    expect(pjmAtlasCount).toBeLessThan(466);

    await switchViewMode(page, 'split');
    await analyticsTab(page, 'scatter').click();
    await expect(mapSvg(page)).toBeVisible();
    await expect(scatterSvg(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T3-12 (F1+F6+F7): Browser fetches all 8 JSON datasets with HTTP 200 and zero NaN/Infinity tokens', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    const jsonPayloads: { url: string; status: number; body: string }[] = [];

    page.on('response', async (res) => {
      const url = res.url();
      if (url.includes('/data/') && url.endsWith('.json')) {
        try {
          const body = await res.text();
          jsonPayloads.push({ url, status: res.status(), body });
        } catch {
          jsonPayloads.push({ url, status: res.status(), body: '' });
        }
      }
    });

    await page.goto('/');
    await waitForMapReady(page);

    const expectedFiles = [
      'counties.json',
      'aggregations.json',
      'analytics.json',
      'atlas_projects.json',
      'im3_campuses.json',
      'im3_buildings.json',
      'ballot_measures_2026.json',
      'metadata.json',
    ];

    for (const fname of expectedFiles) {
      const found = jsonPayloads.find((p) => p.url.endsWith(`/${fname}`));
      expect(found, `Expected browser to fetch /data/${fname}`).toBeDefined();
      expect(found!.status).toBe(200);
      expect(found!.body.length).toBeGreaterThan(2);
      expect(found!.body).not.toMatch(/:\s*(NaN|-?Infinity)\b/);
    }

    guard.assertNoErrors();
  });
});
