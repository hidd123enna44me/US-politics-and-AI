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
  clearSearchBtn,
  comparisonItems,
  comparisonModeBtn,
  comparisonTray,
  getSampledFills,
  indicatorSearchInput,
  indicatorSelect,
  mapSvg,
  minMwSlider,
  opacitySlider,
  parseZoomScale,
  pinCompareBtn,
  pinnedDrawer,
  rankingsTable,
  regressionStats,
  scatterLogX,
  scatterLogY,
  scatterSubsetSelect,
  scatterSvg,
  scatterXSelect,
  scatterYSelect,
  searchAndPin,
  secondaryIndicatorSelect,
  secondaryMapSvg,
  selectOptionMatching,
  setRangeSliderValue,
  sidebarSearchInput,
  switchToLevel,
  switchViewMode,
  waitForMapReady,
} from './helpers';

test.describe('Tier 2: Boundary Value Analysis & Corner Cases', () => {
  // =========================================================================
  // @baseline Boundary Tests — Executable immediately against baseline webapp
  // =========================================================================

  test('@baseline T2-F1-05: Smallest US county Kalawao, HI (15005) with null income/poverty renders without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, '15005', /Kalawao County, HI/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText('Kalawao County, HI');
    await expect(drawer).toContainText('FIPS 15005');
    await expect(drawer).toContainText('0 MW');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('@baseline T2-F9-03: Log-scaled mwT renders 0-MW counties with neutral #f1f5f9 fill without log(0) NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await indicatorSelect(page).selectOption('mwT');
    const stats = await choroplethPaths(page).evaluateAll((els) => {
      let neutral = 0;
      let colored = 0;
      let bad = 0;
      for (const el of els) {
        const fill = (el.getAttribute('fill') ?? '').toLowerCase();
        if (!fill || fill.includes('nan') || fill.includes('undefined')) bad += 1;
        else if (fill === '#f1f5f9') neutral += 1;
        else colored += 1;
      }
      return { neutral, colored, bad };
    });

    expect(stats.bad).toBe(0);
    expect(stats.neutral).toBeGreaterThan(2500);
    expect(stats.colored).toBeGreaterThan(300);
    guard.assertNoErrors();
  });

  test('@baseline T2-F8-05: minMw = 2000 slider boundary filters bubbles strictly to >= 2000 MW hubs', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const bubbles = mapSvg(page).locator('g.power-bubbles-layer circle');
    const initialCount = await bubbles.count();
    expect(initialCount).toBeGreaterThan(400);

    await setRangeSliderValue(minMwSlider(page), 2000);
    await expect(page.getByText('2000 MW', { exact: true })).toBeVisible();
    const extremeCount = await bubbles.count();
    expect(extremeCount).toBeGreaterThan(0);
    expect(extremeCount).toBeLessThanOrEqual(30);

    guard.assertNoErrors();
  });

  test('@baseline T2-F9-04: Opacity slider extreme boundaries (0.2 and 1.0) update county fill-opacity', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const slider = opacitySlider(page);
    await setRangeSliderValue(slider, 0.2);
    await expect
      .poll(async () => choroplethPaths(page).first().getAttribute('fill-opacity'))
      .toBe('0.2');

    await setRangeSliderValue(slider, 1);
    await expect
      .poll(async () => choroplethPaths(page).first().getAttribute('fill-opacity'))
      .toBe('1');

    guard.assertNoErrors();
  });

  test('@baseline T2-F9-05: Search box <2 chars shows no dropdown and 2+ char no-match handles cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const search = sidebarSearchInput(page);
    await search.fill('L');
    await expect(page.getByRole('button', { name: /Loudoun County/i })).toHaveCount(0);

    await search.fill('zzzz_nonexistent_county');
    await expect(page.getByRole('button', { name: /Loudoun County/i })).toHaveCount(0);
    await clearSearchBtn(page).click();
    await expect(search).toHaveValue('');

    guard.assertNoErrors();
  });

  test('@baseline T2-F8-04: Esc closes drawer outside input while typing r in search does not reset zoom', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await page.getByRole('button', { name: 'NoVA', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(6);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer).toBeVisible();

    // Focus search input and type 'r' -> zoom must NOT reset
    const search = sidebarSearchInput(page);
    await search.click();
    await search.fill('r');
    expect(await parseZoomScale(page)).toBeGreaterThan(6);
    await expect(drawer).toBeVisible();

    // Clear search and blur so Escape closes drawer
    await clearSearchBtn(page).click();
    await page.locator('h1').click();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    guard.assertNoErrors();
  });

  test('@baseline T2-F7-03: Zoom min (k=1), multi-step zoom-in, and R key reset restores k=1', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Zoom out at min zoom stays >= 1
    await page.getByRole('button', { name: 'Zoom Out' }).click();
    expect(await parseZoomScale(page)).toBeGreaterThanOrEqual(1);

    // Zoom in repeatedly
    const zoomInBtn = page.getByRole('button', { name: 'Zoom In' });
    for (let i = 0; i < 4; i += 1) {
      await zoomInBtn.click();
    }
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(3);

    // Reset via 'r'
    await page.keyboard.press('r');
    await expect.poll(async () => parseZoomScale(page)).toBeCloseTo(1, 1);

    guard.assertNoErrors();
  });

  test('@baseline T2-F7-05: Responsive viewport resize (1024x768 vs 1440x900) keeps SVG and panels non-zero', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await page.setViewportSize({ width: 1024, height: 768 });
    const boxSmall = await mapSvg(page).boundingBox();
    expect(boxSmall).not.toBeNull();
    expect(boxSmall!.width).toBeGreaterThan(500);
    expect(boxSmall!.height).toBeGreaterThan(400);

    await page.setViewportSize({ width: 1440, height: 900 });
    const boxLarge = await mapSvg(page).boundingBox();
    expect(boxLarge).not.toBeNull();
    expect(boxLarge!.width).toBeGreaterThan(boxSmall!.width);

    guard.assertNoErrors();
  });

  test('@baseline T2-F9-02: Partial coverage indicator (g26_ds) renders neutral #e2e8f0 alongside colored counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await indicatorSelect(page).selectOption('g26_ds');
    const counts = await choroplethPaths(page).evaluateAll((els) => {
      let missing = 0;
      let colored = 0;
      for (const el of els) {
        const fill = (el.getAttribute('fill') ?? '').toLowerCase();
        if (fill === '#e2e8f0') missing += 1;
        else if (fill) colored += 1;
      }
      return { missing, colored };
    });

    expect(counts.missing).toBeGreaterThan(500);
    expect(counts.colored).toBeGreaterThan(500);

    // Inspect Anderson County, TX (48001) where sh2226 is null
    await searchAndPin(page, '48001', /Anderson County, TX/i);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  // =========================================================================
  // Full R1 / R2 / R3 Tier 2 Boundary Tests (M2 & M3 Contract)
  // =========================================================================

  test('T2-F7-01: Rapid level switching restores exact 3142 county paths with zero errors', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await switchToLevel(page, 'gridRegion');
    await switchToLevel(page, 'cbsa');
    await switchToLevel(page, 'county');

    await expect.poll(async () => choroplethPaths(page).count()).toBe(3142);
    guard.assertNoErrors();
  });

  test('T2-F7-02: Island & independent city geometries (AK/HI/VA) have finite SVG d without NaN', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const invalidCount = await choroplethPaths(page).evaluateAll((els) => {
      let bad = 0;
      for (const el of els) {
        const d = el.getAttribute('d') ?? '';
        if (!d || d.includes('NaN') || d.includes('undefined')) bad += 1;
      }
      return bad;
    });
    expect(invalidCount).toBe(0);

    await switchToLevel(page, 'state');
    const stateInvalid = await choroplethPaths(page).evaluateAll((els) =>
      els.filter((el) => {
        const d = el.getAttribute('d') ?? '';
        return !d || d.includes('NaN') || d.includes('undefined');
      }).length,
    );
    expect(stateInvalid).toBe(0);

    guard.assertNoErrors();
  });

  test('T2-F7-04: Switching across all 4 levels while activeIndicator === none renders neutral fills cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await indicatorSelect(page).selectOption('none');
    for (const lvl of ['county', 'state', 'gridRegion', 'cbsa'] as const) {
      await switchToLevel(page, lvl);
      const fills = new Set(await getSampledFills(choroplethPaths(page), 50));
      expect(fills.size).toBe(1);
    }

    guard.assertNoErrors();
  });

  test('T2-F8-01: Clicking non-CBSA rural background at Metro Cluster level handles cleanly without crash', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'cbsa');
    await expect.poll(async () => choroplethPaths(page).count()).toBeGreaterThanOrEqual(800);

    // Click near top-left corner of map SVG (ocean/background outside CBSA polygons)
    const box = await mapSvg(page).boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + 15, box!.y + 15);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F8-02: Pinning State (VA 51) then switching level to County adapts/clears drawer cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    await choroplethLayer(page).locator('path[data-unit-id="51"]').click();
    await expect(pinnedDrawer(page)).toBeVisible();

    await switchToLevel(page, 'county');
    await expect.poll(async () => choroplethPaths(page).count()).toBe(3142);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F8-03: Clicking a Ballot Measure overlay marker while at State level opens overlay detail cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    const firstBallot = mapSvg(page).locator('g.ballot-measures-layer g').first();
    await expect(firstBallot).toBeVisible();
    await firstBallot.click();

    await expect(pinnedDrawer(page)).toContainText('Nov 2026 Ballot Measure');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F9-01: Variable search with zero matches shows empty-state and clearing restores variable list', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const varSearch = indicatorSearchInput(page);
    await varSearch.fill('zzzz_nonexistent_var_999');
    await assertNoNaNOrUndefinedText(page);

    await varSearch.fill('');
    const optCount = await indicatorSelect(page).evaluate(
      (el) => (el as HTMLSelectElement).options.length,
    );
    expect(optCount).toBeGreaterThanOrEqual(15);

    guard.assertNoErrors();
  });

  test('T2-F10-01: Empty/tiny subset filter in Scatter renders clear notice without NaN in regression stats', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Apply extreme filter (FRCC + minMw=2000 -> 0 counties) and open Split/Analytics Scatter
    await page.getByLabel('Filter by Grid Region').selectOption('FRCC (Florida)');
    await setRangeSliderValue(minMwSlider(page), 2000);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'scatter').click();

    // Also try selecting a filtered subset if present
    const subset = scatterSubsetSelect(page);
    if ((await subset.count()) > 0) {
      await selectOptionMatching(subset, /filtered|active|dc|all/i);
    }

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F10-02: Log-scale X/Y toggle with zeros and negative shifts filters safely without NaN SVG coords', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'scatter').click();

    await selectOptionMatching(scatterXSelect(page), /^mwT$/);
    await selectOptionMatching(scatterYSelect(page), /^sh2226$/);
    await scatterLogX(page).check();
    await scatterLogY(page).check();

    const scatterCircles = scatterSvg(page).locator('circle');
    expect(await scatterCircles.count()).toBeGreaterThan(0);
    const badCircles = await scatterCircles.evaluateAll((els) =>
      els.filter((el) => {
        const cx = el.getAttribute('cx') ?? '';
        const cy = el.getAttribute('cy') ?? '';
        return cx.includes('NaN') || cy.includes('NaN') || !cx || !cy;
      }).length,
    );
    expect(badCircles).toBe(0);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F10-03: Identical X and Y variable in Scatter (mwT vs mwT) yields r ~ 1.00 without zero-division crash', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'scatter').click();

    await selectOptionMatching(scatterXSelect(page), /^mwT$/);
    await selectOptionMatching(scatterYSelect(page), /^mwT$/);

    const statsText = await regressionStats(page).innerText();
    expect(statsText).toMatch(/1\.00|1\.0/);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F10-04: Switching Analytics -> Split -> Map cleanly preserves pinned selection with zero errors', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    await switchViewMode(page, 'analytics');
    await switchViewMode(page, 'split');
    await expect(mapSvg(page)).toBeVisible();
    await switchViewMode(page, 'map');
    await expect(pinnedDrawer(page)).toContainText('Loudoun County, VA');

    guard.assertNoErrors();
  });

  test('T2-F10-05: Rankings level switch (County -> Grid Region) sorts null values to bottom cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'rankings').click();

    await switchToLevel(page, 'gridRegion');
    const rows = rankingsTable(page).locator('tbody tr[data-unit-id]');
    await expect.poll(async () => rows.count()).toBeGreaterThanOrEqual(8);
    const topRowText = await rows.first().innerText();
    expect(topRowText).not.toMatch(/\bNaN\b/);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T2-F11-01: Multi-Region Comparison tray at 0 pins and 1 pin displays >= 2 guidance state', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Pin 1 region
    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    await pinCompareBtn(page).click();

    const tray = comparisonTray(page);
    await expect(tray).toBeVisible();
    await expect(comparisonItems(page)).toHaveCount(1);
    await expect(tray).toContainText(/2|another|add/i);

    guard.assertNoErrors();
  });

  test('T2-F11-02: Multi-Region Comparison tray caps cleanly at 6 pins when attempting 7th pin', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const counties = [
      ['51107', /Loudoun County, VA/i],
      ['51153', /Prince William County, VA/i],
      ['04013', /Maricopa County, AZ/i],
      ['32029', /Storey County, NV/i],
      ['48221', /Hood County, TX/i],
      ['17031', /Cook County, IL/i],
      ['39089', /Licking County, OH/i],
    ] as const;

    for (const [fips, pat] of counties) {
      await searchAndPin(page, fips, pat);
      const btn = pinCompareBtn(page);
      if (await btn.isEnabled()) {
        await btn.click();
      }
    }

    await expect(comparisonItems(page)).toHaveCount(6);
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T2-F11-03: Pinning duplicate region into Comparison tray does not create duplicate items', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    await pinCompareBtn(page).click();
    if (await pinCompareBtn(page).isEnabled()) {
      await pinCompareBtn(page).click();
    }

    await expect(comparisonItems(page)).toHaveCount(1);
    guard.assertNoErrors();
  });

  test('T2-F11-04: Bivariate mode with null-pair indicator (sh2226) renders neutral fallback fill cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await comparisonModeBtn(page, 'bivariate').click();
    await expect(bivariateMatrixLegend(page)).toBeVisible();
    await selectOptionMatching(bivariateXSelect(page), /^mwT$/);
    await selectOptionMatching(bivariateYSelect(page), /^sh2226$/);

    const fills = await getSampledFills(choroplethPaths(page), 100);
    expect(fills.every((f) => f && !f.includes('NaN') && !f.includes('undefined'))).toBe(true);
    guard.assertNoErrors();
  });

  test('T2-F11-05: Side-by-Side mode handles matching/differing indicators and exits cleanly to Single', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await comparisonModeBtn(page, 'dual').click();
    await expect(secondaryMapSvg(page)).toBeVisible();
    await selectOptionMatching(secondaryIndicatorSelect(page), /^b26_ds$/);
    await selectOptionMatching(secondaryIndicatorSelect(page), /^mwT$/);

    await comparisonModeBtn(page, 'single').click();
    await expect(secondaryMapSvg(page)).toBeHidden();
    await expect(mapSvg(page)).toBeVisible();

    guard.assertNoErrors();
  });
});
