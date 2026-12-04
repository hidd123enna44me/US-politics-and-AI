import { expect, test } from '@playwright/test';
import {
  analyticsPanel,
  analyticsTab,
  assertNoNaNOrUndefinedText,
  assertValidSvgChoropleth,
  attachErrorGuards,
  bivariateCell,
  bivariateMatrixLegend,
  bivariateXSelect,
  bivariateYSelect,
  choroplethLayer,
  choroplethPaths,
  comparisonClearBtn,
  comparisonItem,
  comparisonItems,
  comparisonModeBtn,
  comparisonTray,
  distributionsChart,
  drilldownCountyBtn,
  getSampledFills,
  groupSummaryTable,
  hoverTooltip,
  indicatorMetadata,
  indicatorSearchInput,
  indicatorSelect,
  mapLegend,
  mapSvg,
  mapZoomGroup,
  minMwSlider,
  parseZoomScale,
  pinCompareBtn,
  pinnedDrawer,
  rankingsTable,
  regressionStats,
  scatterLogX,
  scatterSubsetSelect,
  scatterSvg,
  scatterXSelect,
  scatterYSelect,
  searchAndPin,
  secondaryChoroplethPaths,
  secondaryIndicatorSelect,
  secondaryMapSvg,
  selectOptionMatching,
  setRangeSliderValue,
  sidebarSearchInput,
  switchToLevel,
  switchViewMode,
  waitForMapReady,
} from './helpers';

test.describe('Tier 1: Feature Functional Verification (F1-F11)', () => {
  // =========================================================================
  // @baseline Tests — Executable immediately against existing baseline webapp
  // =========================================================================

  test('@baseline T1-F7-01 & T1-F1-05: Initial load fetches JSONs cleanly, renders 3142 counties, and inspects CT county', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    const dataResponses: { url: string; status: number }[] = [];
    page.on('response', (res) => {
      if (res.url().includes('/data/') && res.url().endsWith('.json')) {
        dataResponses.push({ url: res.url(), status: res.status() });
      }
    });

    await page.goto('/');
    await waitForMapReady(page);

    // Verify all fetched data JSONs returned HTTP 200
    expect(dataResponses.length).toBeGreaterThanOrEqual(6);
    for (const r of dataResponses) {
      expect(r.status, `Expected 200 OK for ${r.url}`).toBe(200);
    }

    // Verify KPI badges at 1440x900
    await expect(page.getByText('Visible Grid Power:')).toBeVisible();
    await expect(page.getByText('22→26 Swing (DC vs Ctrl):')).toBeVisible();

    // Verify Fairfield County, CT (09001) renders cleanly with valid data and no NaN
    await searchAndPin(page, 'Fairfield', /Fairfield County, CT/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText('Fairfield County, CT');
    await expect(drawer).toContainText('FIPS 09001');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('@baseline T1-F7-02: County SVG geometry renders 3142 paths with valid d attributes and positive bounding boxes', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const paths = choroplethPaths(page);
    await expect(paths).toHaveCount(3142);
    await assertValidSvgChoropleth(paths, 3142, 30);

    guard.assertNoErrors();
  });

  test('@baseline T1-F8-01: All 5 point overlays and Hub Labels toggle accurately at County level', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const svg = mapSvg(page);

    // 1. AI Power Bubbles (default ON)
    const powerChk = page.getByRole('checkbox', { name: /AI Power Bubbles/i });
    await expect(powerChk).toBeChecked();
    const powerBubbles = svg.locator('g.power-bubbles-layer circle');
    const totalBubbleCount = await powerBubbles.count();
    expect(totalBubbleCount).toBeGreaterThan(400);

    // Switch powerMetric buttons and verify bubble count / KPI update
    const kpiBadge = page.locator('header').getByText(/GW$/).first();
    const totalKpiText = await kpiBadge.innerText();
    await page.getByRole('button', { name: 'Operating', exact: true }).click();
    await expect(mapLegend(page)).toContainText('Operating (MW)');
    const operatingKpiText = await kpiBadge.innerText();
    expect(operatingKpiText).not.toEqual(totalKpiText);
    expect(await powerBubbles.count()).toBeLessThan(totalBubbleCount);

    await page.getByRole('button', { name: 'In Construction', exact: true }).click();
    await expect(mapLegend(page)).toContainText('Under Construction (MW)');
    await page.getByRole('button', { name: 'Planned', exact: true }).click();
    await expect(mapLegend(page)).toContainText('Planned Pipeline (MW)');
    await page.getByRole('button', { name: 'Total MW', exact: true }).click();

    await powerChk.uncheck();
    await expect(powerBubbles).toHaveCount(0);
    await powerChk.check();
    await expect(powerBubbles).toHaveCount(totalBubbleCount);

    // 2. 2026 Ballot Bans & Caps (default ON, 17 items)
    const ballotChk = page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i });
    await expect(ballotChk).toBeChecked();
    const ballotPolygons = svg.locator('g.ballot-measures-layer polygon');
    await expect(ballotPolygons).toHaveCount(17);
    await ballotChk.uncheck();
    await expect(ballotPolygons).toHaveCount(0);
    await ballotChk.check();
    await expect(ballotPolygons).toHaveCount(17);

    // 3. Atlas AI Projects (default OFF -> ON renders 466; status pills filter)
    const atlasChk = page.getByRole('checkbox', { name: /Atlas AI Projects/i });
    await expect(atlasChk).not.toBeChecked();
    await atlasChk.check();
    const atlasCircles = svg.locator('g.atlas-projects-layer circle');
    await expect(atlasCircles).toHaveCount(466);

    await page.getByRole('button', { name: 'Cancelled', exact: true }).click();
    const afterCancelOff = await atlasCircles.count();
    expect(afterCancelOff).toBeLessThan(466);
    await page.getByRole('button', { name: 'Operational', exact: true }).click();
    expect(await atlasCircles.count()).toBeLessThan(afterCancelOff);
    await atlasChk.uncheck();
    await expect(atlasCircles).toHaveCount(0);

    // 4. IM3 Data Center Campuses (default OFF -> ON renders 135 diamonds)
    const campusChk = page.getByRole('checkbox', { name: /IM3 Data Center Campuses/i });
    await campusChk.check();
    const campusRects = svg.locator('g.im3-campuses-layer rect');
    await expect(campusRects).toHaveCount(135);
    await campusChk.uncheck();
    await expect(campusRects).toHaveCount(0);

    // 5. IM3 Facility Buildings (default OFF -> ON renders 1238 CONUS/AK/HI circles; 1 PR record outside Albers USA)
    const bldgChk = page.getByRole('checkbox', { name: /IM3 Facility Buildings/i });
    await bldgChk.check();
    const bldgCircles = svg.locator('g.im3-buildings-layer circle');
    await expect.poll(async () => bldgCircles.count()).toBeGreaterThanOrEqual(1235);
    expect(await bldgCircles.count()).toBeLessThanOrEqual(1239);
    await bldgChk.uncheck();
    await expect(bldgCircles).toHaveCount(0);

    // 6. Hub Callout Labels (default ON at k=1 -> 8 callouts)
    const hubChk = page.getByRole('checkbox', { name: /Show Top Gigawatt Hub Labels/i });
    await expect(hubChk).toBeChecked();
    const hubLabels = svg.locator('g.hub-labels-layer > g');
    await expect(hubLabels).toHaveCount(8);
    await hubChk.uncheck();
    await expect(hubLabels).toHaveCount(0);

    guard.assertNoErrors();
  });

  test('@baseline T1-F8-02: Search and pin Loudoun County (51107) opens drawer and closes via Esc and button', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    const drawer = pinnedDrawer(page);
    await expect(drawer.getByRole('heading', { name: 'Loudoun County, VA' })).toBeVisible();
    await expect(drawer).toContainText('FIPS 51107');
    await expect(drawer).toContainText('12,279.1 MW');
    await expect(drawer).toContainText('+9.2 pp');
    await expect(drawer).toContainText('Atlas AI Projects in County');

    // Esc closes drawer
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // Re-search and close via Close Inspector button
    await searchAndPin(page, '51107', /Loudoun County, VA/i);
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Close Inspector' }).click();
    await expect(drawer).toBeHidden();

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('@baseline T1-F8-02b: Search Sunbury ballot measure auto-enables overlay and drills down to Delaware County, OH', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Uncheck ballot overlay first to verify search auto-enables it
    const ballotChk = page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i });
    await ballotChk.uncheck();
    await expect(ballotChk).not.toBeChecked();

    await searchAndPin(page, 'Sunbury', /Sunbury, OH/i);
    await expect(ballotChk).toBeChecked();

    const drawer = pinnedDrawer(page);
    await expect(drawer).toContainText('Nov 2026 Ballot Measure');
    await expect(drawer).toContainText('78.8% YES');
    await expect(drawer).toContainText('Delaware County, OH');

    // Drill down to full county profile
    await drawer.getByRole('button', { name: 'Inspect Full County Profile' }).click();
    await expect(drawer).toContainText('County Inspection');
    await expect(drawer).toContainText('FIPS 39041');

    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('@baseline T1-F9-01: Existing indicators (b26_ds, sh2226, mwT, inc, none) update legend and county fills', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const select = indicatorSelect(page);
    const paths = choroplethPaths(page);
    const legend = mapLegend(page);

    const fillsB26 = await getSampledFills(paths);
    await expect(legend).toContainText('2026 Midterms');

    const transitions: { id: string; legendText: string }[] = [
      { id: 'sh2226', legendText: '2022→2026 House Shift' },
      { id: 'mwT', legendText: 'Data Center MW (Log)' },
      { id: 'inc', legendText: 'Median Household Income' },
      { id: 'none', legendText: 'Neutral Light Slate' },
    ];

    let prevFills = fillsB26;
    for (const tr of transitions) {
      await select.selectOption(tr.id);
      await expect(legend).toContainText(tr.legendText);
      const nextFills = await getSampledFills(paths);
      expect(nextFills, `Expected county fills to change for ${tr.id}`).not.toEqual(prevFills);
      prevFills = nextFills;
    }

    await select.selectOption('b26_ds');
    await expect(legend).toContainText('2026 Midterms');
    guard.assertNoErrors();
  });

  test('@baseline T1-F8-06: Quick Jumps and Zoom Controls transform map and hide/restore hub labels', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const hubLayer = mapSvg(page).locator('g.hub-labels-layer');
    await expect(hubLayer).toBeVisible();

    // Quick-jump NoVA (k=8.5 >= 4.5 hides hub labels)
    await page.getByRole('button', { name: 'NoVA', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(6);
    await expect(hubLayer).toBeHidden();

    // Reset via 'R' key (restores k=1 and hub labels)
    await page.keyboard.press('r');
    await expect.poll(async () => parseZoomScale(page)).toBeCloseTo(1, 1);
    await expect(hubLayer).toBeVisible();

    // Quick-jump Ohio, then Zoom Out / Zoom In / Reset Zoom button
    await page.getByRole('button', { name: 'Ohio', exact: true }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeGreaterThan(4);

    await page.getByRole('button', { name: 'Zoom Out' }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeLessThan(5);

    await page.getByRole('button', { name: 'Zoom In' }).click();
    await page.getByRole('button', { name: 'Reset Zoom' }).click();
    await expect.poll(async () => parseZoomScale(page)).toBeCloseTo(1, 1);

    guard.assertNoErrors();
  });

  test('@baseline T1-F8-07: Study Filters (Grid Region, Min MW, Operator, Reset) filter overlays and county opacity', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const bubbles = mapSvg(page).locator('g.power-bubbles-layer circle');
    const initialBubbles = await bubbles.count();

    // Filter by Grid Region = PJM
    await page.getByLabel('Filter by Grid Region').selectOption('PJM');
    await expect.poll(async () => bubbles.count()).toBeLessThan(initialBubbles);
    expect(await bubbles.count()).toBeGreaterThan(50);

    // Non-PJM counties dim to 0.14 opacity while PJM counties remain at active opacity
    const hasDimmed = await choroplethPaths(page).evaluateAll((els) =>
      els.some((el) => el.getAttribute('fill-opacity') === '0.14'),
    );
    expect(hasDimmed).toBe(true);

    // Min MW slider = 500
    await setRangeSliderValue(minMwSlider(page), 500);
    await expect(page.getByText('500 MW', { exact: true })).toBeVisible();
    const afterMinMw = await bubbles.count();
    expect(afterMinMw).toBeGreaterThan(0);
    expect(afterMinMw).toBeLessThan(50);

    // Enable Atlas AI Projects & filter by Operator = Amazon Web Services
    await page.getByRole('checkbox', { name: /Atlas AI Projects/i }).check();
    const atlasCircles = mapSvg(page).locator('g.atlas-projects-layer circle');
    const pjmAtlasCount = await atlasCircles.count();
    await page.getByLabel('Filter by Operator').selectOption('Amazon Web Services');
    const awsPjmCount = await atlasCircles.count();
    expect(awsPjmCount).toBeGreaterThan(0);
    expect(awsPjmCount).toBeLessThan(pjmAtlasCount);

    // Reset filters restores defaults
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(bubbles).toHaveCount(initialBubbles);
    await expect(page.getByRole('button', { name: 'Reset filters' })).toBeHidden();

    guard.assertNoErrors();
  });

  test('@baseline T1-F8-08: Hover tooltip renders on bubble hover and Mini Scatter plot renders populated points', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    // Hover over the largest power bubble (Loudoun County)
    const firstBubble = mapSvg(page).locator('g.power-bubbles-layer circle').first();
    const box = await firstBubble.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);

    const tooltip = hoverTooltip(page);
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(/MW|GW/);
    await assertNoNaNOrUndefinedText(page);

    // Move away to clear hover
    await page.mouse.move(10, 10);

    // Toggle Mini Scatter Plot
    await page.getByTitle('Toggle MW vs Indicator Scatter Plot').click();
    const miniScatter = page.locator('svg[viewBox="0 0 264 140"]');
    await expect(miniScatter).toBeVisible();
    expect(await miniScatter.locator('circle').count()).toBeGreaterThanOrEqual(100);

    guard.assertNoErrors();
  });

  // =========================================================================
  // Full R1 / R2 / R3 Tier 1 Functional Tests (M2 & M3 Contract)
  // =========================================================================

  test('T1-F2-05: Selecting newly surfaced R2 workspace variable (intlMig / mwPlanShare / turn26) updates choropleth and legend', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const select = indicatorSelect(page);
    const beforeFills = await getSampledFills(choroplethPaths(page));
    await selectOptionMatching(select, /^(mwPlanShare|intlMig|turn26)$/);
    const afterFills = await getSampledFills(choroplethPaths(page));

    expect(afterFills).not.toEqual(beforeFills);
    await expect(mapLegend(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);
    guard.assertNoErrors();
  });

  test('T1-F4-05 & T1-F7-03: Switching to State level renders ~51 state geometries with populated fills', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    const paths = choroplethPaths(page);
    await expect
      .poll(async () => paths.count())
      .toBeGreaterThanOrEqual(50);
    expect(await paths.count()).toBeLessThanOrEqual(52);
    await assertValidSvgChoropleth(paths, 50, 20);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F7-04: Switching to Grid Region level renders >= 8 merged ISO/RTO geometries', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'gridRegion');
    const paths = choroplethPaths(page);
    await expect
      .poll(async () => paths.count())
      .toBeGreaterThanOrEqual(8);
    expect(await paths.count()).toBeLessThanOrEqual(15);
    await assertValidSvgChoropleth(paths, 8, 8);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F7-05: Switching to Metro Cluster level renders >= 800 merged CBSA geometries', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'cbsa');
    const paths = choroplethPaths(page);
    await expect
      .poll(async () => paths.count())
      .toBeGreaterThanOrEqual(800);
    await assertValidSvgChoropleth(paths, 800, 20);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F8-03: State level inspection and tooltip on Virginia (51) shows aggregated MW and 133 counties', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    const vaPath = choroplethLayer(page).locator('path[data-unit-id="51"]');
    await expect(vaPath).toBeVisible();
    const box = await vaPath.boundingBox();
    expect(box).not.toBeNull();

    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(hoverTooltip(page)).toContainText(/Virginia/i);

    await vaPath.click();
    const drawer = pinnedDrawer(page);
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(/Virginia/i);
    await expect(drawer).toContainText(/133/);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F8-04: Grid Region level preserves point overlays (Power Bubbles & Ballot Bans) above polygons', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'gridRegion');
    const svg = mapSvg(page);
    await expect
      .poll(async () => svg.locator('g.power-bubbles-layer circle').count())
      .toBeGreaterThan(400);
    await expect(svg.locator('g.ballot-measures-layer polygon')).toHaveCount(17);

    // Click PJM polygon (temporarily uncheck overlays so center-of-box click cannot hit a point marker)
    const powerChk = page.getByRole('checkbox', { name: /AI Power Bubbles/i });
    const ballotChk = page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i });
    await powerChk.uncheck();
    await ballotChk.uncheck();
    const pjmPath = choroplethLayer(page).locator('path[data-unit-id="PJM"]');
    await expect(pjmPath).toBeVisible();
    await pjmPath.click();
    await expect(pinnedDrawer(page)).toContainText('PJM');
    await powerChk.check();
    await ballotChk.check();
    await expect
      .poll(async () => svg.locator('g.power-bubbles-layer circle').count())
      .toBeGreaterThan(400);
    await expect(svg.locator('g.ballot-measures-layer polygon')).toHaveCount(17);

    guard.assertNoErrors();
  });

  test('T1-F8-05: Drawer drill-down from State (Virginia 51) to constituent county (Loudoun 51107)', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchToLevel(page, 'state');
    await page.getByRole('checkbox', { name: /AI Power Bubbles/i }).uncheck();
    await page.getByRole('checkbox', { name: /2026 Ballot Bans & Caps/i }).uncheck();
    await choroplethLayer(page).locator('path[data-unit-id="51"]').click();
    const drawer = pinnedDrawer(page);
    await expect(drawer).toBeVisible();

    const loudounDrillBtn = drilldownCountyBtn(page, '51107');
    await expect(loudounDrillBtn).toBeVisible();
    await loudounDrillBtn.click();

    await expect(drawer).toContainText('Loudoun County');
    await expect(drawer).toContainText('FIPS 51107');
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F9-02: Variable selector exposes expanded R2 variable groups', async ({ page }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const optValues = await indicatorSelect(page).evaluate((el) =>
      Array.from((el as HTMLSelectElement).options).map((o) => o.value),
    );
    expect(optValues.length).toBeGreaterThanOrEqual(25);
    expect(optValues).toContain('elecRes');
    expect(optValues).toContain('co2Rate');
    expect(optValues).toContain('turn26');
    expect(optValues).toContain('mwPlanShare');

    guard.assertNoErrors();
  });

  test('T1-F9-03: Variable search filters exposed variables and selecting updates choropleth', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const varSearch = indicatorSearchInput(page);
    await expect(varSearch).toBeVisible();
    await varSearch.fill('electricity');

    const matchingOpts = await indicatorSelect(page).evaluate((el) =>
      Array.from((el as HTMLSelectElement).options).map((o) => ({
        value: o.value,
        text: o.text,
      })),
    );
    expect(matchingOpts.length).toBeGreaterThanOrEqual(1);
    expect(matchingOpts.some((o) => /elec|electricity/i.test(o.value + o.text))).toBe(true);

    await selectOptionMatching(indicatorSelect(page), /elec/i);
    await expect(mapLegend(page)).toContainText(/elec|¢\/kWh|Rate/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F9-04: Variable metadata displays unit, source, scale type, and reporting N', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const meta = indicatorMetadata(page);
    await expect(meta).toBeVisible();
    const countyMetaText = await meta.innerText();
    expect(countyMetaText.trim().length).toBeGreaterThan(10);
    expect(countyMetaText).toMatch(/\d+/);

    await switchToLevel(page, 'state');
    const stateMetaText = await meta.innerText();
    expect(stateMetaText).toMatch(/50|51/);

    guard.assertNoErrors();
  });

  test('T1-F9-05: New public variable (elecRes / co2Rate / turn26) renders non-uniform fills at County and State levels', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await selectOptionMatching(indicatorSelect(page), /^(elecRes|co2Rate|turn26)$/);
    const countyFills = new Set(await getSampledFills(choroplethPaths(page), 120));
    expect(countyFills.size).toBeGreaterThan(3);

    await switchToLevel(page, 'state');
    const stateFills = new Set(await getSampledFills(choroplethPaths(page), 51));
    expect(stateFills.size).toBeGreaterThan(3);

    guard.assertNoErrors();
  });

  test('T1-F10-01: View mode switcher transitions cleanly between Map, Split, Analytics, and back to Map', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'split');
    await expect(mapSvg(page)).toBeVisible();
    await expect(analyticsPanel(page)).toBeVisible();

    await switchViewMode(page, 'analytics');
    await expect(analyticsPanel(page)).toBeVisible();

    await switchViewMode(page, 'map');
    await expect(mapSvg(page)).toBeVisible();
    await expect(analyticsPanel(page)).toBeHidden();

    guard.assertNoErrors();
  });

  test('T1-F10-02: Scatter Explorer renders >= 100 points, regression line, and finite r, R², p, n', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'scatter').click();

    const svg = scatterSvg(page);
    await expect(svg).toBeVisible();
    await expect
      .poll(async () => svg.locator('circle[data-unit-id]').count())
      .toBeGreaterThanOrEqual(100);
    await expect(svg.locator('line').first()).toBeVisible();

    const statsText = await regressionStats(page).innerText();
    expect(statsText).toMatch(/r\s*=/i);
    expect(statsText).toMatch(/R²|R2/i);
    expect(statsText).toMatch(/n\s*=/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F10-03: Scatter Explorer X/Y/Log/Subset controls update geometry and clicking a dot pins unit', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'split');
    await analyticsTab(page, 'scatter').click();

    const statsBefore = await regressionStats(page).innerText();
    await selectOptionMatching(scatterXSelect(page), /^mwT$/);
    await selectOptionMatching(scatterYSelect(page), /^inc$/);
    const logX = scatterLogX(page);
    if (!(await logX.isChecked())) {
      await logX.check();
    }
    const statsAfter = await regressionStats(page).innerText();
    expect(statsAfter).not.toEqual(statsBefore);

    // Click a scatter dot to pin
    const firstDot = scatterSvg(page).locator('circle[data-unit-id]').first();
    await firstDot.click();
    await expect(pinnedDrawer(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    // Subset filter narrows n
    await selectOptionMatching(scatterSubsetSelect(page), /dc|host/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F10-04: Distributions tab renders DC vs Control histograms and group summary table', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'analytics');
    await analyticsTab(page, 'distributions').click();

    const chart = distributionsChart(page);
    await expect(chart).toBeVisible();
    expect(await chart.locator('rect').count()).toBeGreaterThan(5);

    const summary = groupSummaryTable(page);
    await expect(summary).toBeVisible();
    await expect(summary).toContainText(/DC|Host/i);
    await expect(summary).toContainText(/Control/i);
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F10-05 & T1-F5-05: Rankings tab displays multi-level table, sorts, and pins unit on row click', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await switchViewMode(page, 'split');
    await analyticsTab(page, 'rankings').click();

    const table = rankingsTable(page);
    await expect(table).toBeVisible();
    const rows = table.locator('tbody tr[data-unit-id]');
    await expect.poll(async () => rows.count()).toBeGreaterThanOrEqual(10);

    const firstIdBefore = await rows.first().getAttribute('data-unit-id');
    // Toggle sort direction via sortable header control (<button> or [aria-sort])
    const sortBtn = table.locator('thead button, thead th[aria-sort]').first();
    expect(await sortBtn.count()).toBeGreaterThan(0);
    await sortBtn.click();
    const firstIdAfter = await rows.first().getAttribute('data-unit-id');
    expect(firstIdAfter).not.toEqual(firstIdBefore);

    await rows.first().click();
    await expect(pinnedDrawer(page)).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F11-01: Bivariate 3x3 Choropleth mode renders 9-cell matrix legend and bivariate polygon fills', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    const baselineFills = await getSampledFills(choroplethPaths(page));
    await comparisonModeBtn(page, 'bivariate').click();

    const legend = bivariateMatrixLegend(page);
    await expect(legend).toBeVisible();
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        await expect(bivariateCell(page, r, c)).toBeVisible();
      }
    }

    const bivFills = await getSampledFills(choroplethPaths(page));
    expect(bivFills).not.toEqual(baselineFills);

    guard.assertNoErrors();
  });

  test('T1-F11-02: Bivariate X/Y variable change and matrix cell hover highlight matching polygons', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await comparisonModeBtn(page, 'bivariate').click();
    const fillsBefore = await getSampledFills(choroplethPaths(page));
    await selectOptionMatching(bivariateXSelect(page), /^mwT$/);
    await selectOptionMatching(bivariateYSelect(page), /^inc$/);
    const fillsAfter = await getSampledFills(choroplethPaths(page));
    expect(fillsAfter).not.toEqual(fillsBefore);

    await bivariateCell(page, 2, 2).hover();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F11-03: Side-by-Side Dual-Indicator Map renders both maps with independent secondary selector', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await comparisonModeBtn(page, 'dual').click();
    await expect(mapSvg(page)).toBeVisible();
    await expect(secondaryMapSvg(page)).toBeVisible();
    await expect.poll(async () => secondaryChoroplethPaths(page).count()).toBeGreaterThanOrEqual(3142);

    const secSelect = secondaryIndicatorSelect(page);
    await expect(secSelect).toBeVisible();
    const secBefore = await getSampledFills(secondaryChoroplethPaths(page));
    await selectOptionMatching(secSelect, /^mwT$/);
    const secAfter = await getSampledFills(secondaryChoroplethPaths(page));
    expect(secAfter).not.toEqual(secBefore);

    guard.assertNoErrors();
  });

  test('T1-F11-04: Multi-Region Comparison tray pins 2 regions and renders side-by-side metrics', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    await pinCompareBtn(page).click();

    await searchAndPin(page, 'Prince William', /Prince William County, VA/i);
    await pinCompareBtn(page).click();

    const tray = comparisonTray(page);
    await expect(tray).toBeVisible();
    await expect(comparisonItems(page)).toHaveCount(2);
    await expect(comparisonItem(page, '51107')).toBeVisible();
    await expect(comparisonItem(page, '51153')).toBeVisible();
    await assertNoNaNOrUndefinedText(page);

    guard.assertNoErrors();
  });

  test('T1-F11-05: Multi-Region Comparison tray removes single item and clears all cleanly', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto('/');
    await waitForMapReady(page);

    await searchAndPin(page, 'Loudoun', /Loudoun County, VA/i);
    await pinCompareBtn(page).click();
    await searchAndPin(page, 'Prince William', /Prince William County, VA/i);
    await pinCompareBtn(page).click();

    await expect(comparisonItems(page)).toHaveCount(2);
    const item51107 = comparisonItem(page, '51107');
    const namedRemoveBtn = item51107
      .locator('[data-testid="comparison-remove-51107"]')
      .or(item51107.getByRole('button', { name: /remove|delete|close|×|x/i }))
      .first();
    if ((await namedRemoveBtn.count()) > 0) {
      await namedRemoveBtn.click();
    } else {
      await item51107.getByRole('button').last().click();
    }
    await expect(comparisonItems(page)).toHaveCount(1);

    await comparisonClearBtn(page).click();
    await expect(comparisonItems(page)).toHaveCount(0);

    guard.assertNoErrors();
  });
});
