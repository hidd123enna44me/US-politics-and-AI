import { expect, type Locator, type Page } from '@playwright/test';

export type AnalysisLevel = 'county' | 'state' | 'gridRegion' | 'cbsa';
export type ViewMode = 'map' | 'split' | 'analytics';
export type AnalyticsTab = 'scatter' | 'distributions' | 'rankings';
export type ComparisonMode = 'single' | 'bivariate' | 'dual';

export interface ErrorGuard {
  consoleErrors: string[];
  pageErrors: string[];
  failedResponses: string[];
  failedRequests: string[];
  assertNoErrors: () => void;
}

/**
 * Attaches strict console.error, pageerror, HTTP >= 400, and requestfailed listeners.
 * MUST be called before page.goto('/').
 */
export function attachErrorGuards(page: Page): ErrorGuard {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const locUrl = msg.location()?.url ?? '';
      // Chrome auto-requests /favicon.ico when index.html has no icon link;
      // escalate missing favicon to M2 while still failing on all app/data errors.
      if (locUrl.endsWith('/favicon.ico') && msg.text().includes('404')) {
        return;
      }
      consoleErrors.push(locUrl ? `${msg.text()} (${locUrl})` : msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? 'requestfailed'})`);
  });

  return {
    consoleErrors,
    pageErrors,
    failedResponses,
    failedRequests,
    assertNoErrors: () => {
      expect(consoleErrors, `Unexpected console.error: ${consoleErrors.join('; ')}`).toEqual([]);
      expect(pageErrors, `Unexpected pageerror: ${pageErrors.join('; ')}`).toEqual([]);
      expect(failedResponses, `HTTP >= 400 responses: ${failedResponses.join('; ')}`).toEqual([]);
      expect(failedRequests, `Failed network requests: ${failedRequests.join('; ')}`).toEqual([]);
    },
  };
}

// ---------- Resilient Dual-Compatible Locators ----------

export function mapSvg(page: Page): Locator {
  return page.locator('svg[data-testid="map-svg"], svg[viewBox="0 0 975 610"]').first();
}

export function secondaryMapSvg(page: Page): Locator {
  return page
    .locator('svg[data-testid="map-svg-secondary"], svg[aria-label="Secondary Comparison Map"]')
    .first();
}

export function choroplethLayer(page: Page): Locator {
  return mapSvg(page).locator('g[data-testid="choropleth-layer"], g.counties-layer').first();
}

export function choroplethPaths(page: Page): Locator {
  return choroplethLayer(page).locator('path');
}

export function secondaryChoroplethPaths(page: Page): Locator {
  return secondaryMapSvg(page)
    .locator('g[data-testid="choropleth-layer"], g.counties-layer')
    .first()
    .locator('path');
}

export function mapZoomGroup(page: Page): Locator {
  return mapSvg(page).locator('g').first();
}

export function indicatorSelect(page: Page): Locator {
  return page
    .locator(
      'select[data-testid="indicator-select"], select[aria-label="Base Indicator"], select[aria-label="Base County Indicator"]',
    )
    .first();
}

export function indicatorSearchInput(page: Page): Locator {
  return page
    .locator('[data-testid="indicator-search-input"], input[aria-label="Search variables"]')
    .first();
}

export function indicatorMetadata(page: Page): Locator {
  return page.locator('[data-testid="indicator-metadata"]').first();
}

export function opacitySlider(page: Page): Locator {
  return page
    .locator('input[aria-label="Map Opacity"]')
    .or(page.locator('aside input[type="range"]').nth(0))
    .first();
}

export function minMwSlider(page: Page): Locator {
  return page
    .locator('input[aria-label="Min Power Bubble Threshold"]')
    .or(page.locator('aside input[type="range"]').nth(1))
    .first();
}

export function sidebarSearchInput(page: Page): Locator {
  return page
    .locator('[data-testid="sidebar-search-input"], input[placeholder*="Search county"]')
    .first();
}

export function clearSearchBtn(page: Page): Locator {
  return page
    .locator('button[aria-label="Clear search"]')
    .or(sidebarSearchInput(page).locator('..').locator('button'))
    .first();
}

export function pinnedDrawer(page: Page): Locator {
  return page
    .locator(
      'aside[data-testid="pinned-detail-drawer"], aside[aria-label="Pinned Region Inspector"], aside:has(button[aria-label="Close Inspector"])',
    )
    .first();
}

export function hoverTooltip(page: Page): Locator {
  return page
    .locator('[data-testid="hover-tooltip"], [role="tooltip"], div.fixed.z-50.pointer-events-none')
    .first();
}

export function mapLegend(page: Page): Locator {
  return page
    .locator('[data-testid="map-legend"]')
    .or(
      page.locator('div.pointer-events-auto:has(button[title="Toggle MW vs Indicator Scatter Plot"])'),
    )
    .first();
}

// ---------- R1 Level Switcher & Drill-down ----------

const LEVEL_LABELS: Record<AnalysisLevel, string> = {
  county: 'County',
  state: 'State',
  gridRegion: 'Grid Region',
  cbsa: 'Metro Cluster',
};

export function levelSwitcher(page: Page): Locator {
  return page
    .locator('[data-testid="level-switcher"], [role="radiogroup"][aria-label="Analysis Level"]')
    .first();
}

export function levelBtn(page: Page, level: AnalysisLevel): Locator {
  return page
    .locator(`[data-testid="level-btn-${level}"]`)
    .or(levelSwitcher(page).getByRole('radio', { name: LEVEL_LABELS[level], exact: true }))
    .first();
}

export function drilldownCountyBtn(page: Page, fips: string): Locator {
  return pinnedDrawer(page).locator(`[data-testid="drilldown-county-${fips}"]`).first();
}

// ---------- R3 View Mode Switcher & Analytics ----------

const VIEW_MODE_LABELS: Record<ViewMode, string> = {
  map: 'Map',
  split: 'Split',
  analytics: 'Analytics',
};

const ANALYTICS_TAB_LABELS: Record<AnalyticsTab, string> = {
  scatter: 'Scatter',
  distributions: 'Distributions',
  rankings: 'Rankings',
};

export function viewModeSwitcher(page: Page): Locator {
  return page
    .locator('[data-testid="view-mode-switcher"], [aria-label="View Mode"]')
    .first();
}

export function viewModeTab(page: Page, mode: ViewMode): Locator {
  return page
    .locator(`[data-testid="view-mode-${mode}"]`)
    .or(viewModeSwitcher(page).getByRole('tab', { name: VIEW_MODE_LABELS[mode], exact: true }))
    .first();
}

export function analyticsPanel(page: Page): Locator {
  return page
    .locator(
      '[data-testid="analytics-panel"], [role="region"][aria-label="Statistical Analytics Explorer"]',
    )
    .first();
}

export function analyticsTab(page: Page, tab: AnalyticsTab): Locator {
  return page
    .locator(`[data-testid="tab-${tab}"]`)
    .or(analyticsPanel(page).getByRole('tab', { name: ANALYTICS_TAB_LABELS[tab], exact: true }))
    .first();
}

export function scatterXSelect(page: Page): Locator {
  return page
    .locator('[data-testid="scatter-x-select"], select[aria-label="Scatter X Variable"]')
    .first();
}

export function scatterYSelect(page: Page): Locator {
  return page
    .locator('[data-testid="scatter-y-select"], select[aria-label="Scatter Y Variable"]')
    .first();
}

export function scatterLogX(page: Page): Locator {
  return page
    .locator('[data-testid="scatter-log-x"], input[aria-label="Log Scale X"]')
    .first();
}

export function scatterLogY(page: Page): Locator {
  return page
    .locator('[data-testid="scatter-log-y"], input[aria-label="Log Scale Y"]')
    .first();
}

export function scatterSubsetSelect(page: Page): Locator {
  return page
    .locator('[data-testid="scatter-subset-select"], select[aria-label="Subset Filter"]')
    .first();
}

export function scatterSvg(page: Page): Locator {
  return page.locator('svg[data-testid="scatter-svg"]').first();
}

export function regressionStats(page: Page): Locator {
  return page.locator('[data-testid="regression-stats"]').first();
}

export function distributionsChart(page: Page): Locator {
  return page
    .locator('[data-testid="distributions-chart"], [aria-label="Distributions Explorer"]')
    .first();
}

export function groupSummaryTable(page: Page): Locator {
  return page.locator('[data-testid="group-summary-table"]').first();
}

export function rankingsTable(page: Page): Locator {
  return page
    .locator('[data-testid="rankings-table"], table[aria-label="Multi-Level Rankings"]')
    .first();
}

// ---------- R3 Comparison Views ----------

const COMPARISON_MODE_LABELS: Record<ComparisonMode, string> = {
  single: 'Single',
  bivariate: 'Bivariate',
  dual: 'Side-by-Side',
};

export function comparisonModeSwitcher(page: Page): Locator {
  return page
    .locator('[data-testid="comparison-mode-switcher"], [aria-label="Comparison Mode"]')
    .first();
}

export function comparisonModeBtn(page: Page, mode: ComparisonMode): Locator {
  return page
    .locator(`[data-testid="cmp-mode-${mode}"]`)
    .or(
      comparisonModeSwitcher(page).getByRole('button', {
        name: COMPARISON_MODE_LABELS[mode],
        exact: true,
      }),
    )
    .first();
}

export function bivariateXSelect(page: Page): Locator {
  return page
    .locator('[data-testid="bivariate-x-select"], select[aria-label="Bivariate X Variable"]')
    .first();
}

export function bivariateYSelect(page: Page): Locator {
  return page
    .locator('[data-testid="bivariate-y-select"], select[aria-label="Bivariate Y Variable"]')
    .first();
}

export function bivariateMatrixLegend(page: Page): Locator {
  return page.locator('[data-testid="bivariate-matrix-legend"]').first();
}

export function bivariateCell(page: Page, row: number, col: number): Locator {
  return page.locator(`[data-testid="bivariate-cell-${row}-${col}"]`).first();
}

export function secondaryIndicatorSelect(page: Page): Locator {
  return page
    .locator(
      '[data-testid="secondary-indicator-select"], select[aria-label="Secondary Map Indicator"]',
    )
    .first();
}

export function comparisonTray(page: Page): Locator {
  return page
    .locator(
      '[data-testid="comparison-tray"], [role="region"][aria-label="Multi-Region Comparison Tray"]',
    )
    .first();
}

export function pinCompareBtn(page: Page): Locator {
  return page.locator('[data-testid="pin-compare-btn"]').first();
}

export function comparisonClearBtn(page: Page): Locator {
  return page.locator('[data-testid="comparison-clear-btn"]').first();
}

export function comparisonItems(page: Page): Locator {
  return comparisonTray(page).locator('[data-testid^="comparison-item-"]');
}

export function comparisonItem(page: Page, id: string): Locator {
  return comparisonTray(page).locator(`[data-testid="comparison-item-${id}"]`).first();
}

// ---------- High-Level Assertions & Actions ----------

export async function waitForMapReady(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Power, Pixels & the Polls' })).toBeVisible();
  const svg = mapSvg(page);
  await expect(svg).toBeVisible();
  const paths = choroplethPaths(page);
  await expect
    .poll(async () => paths.count(), { message: 'Expected >= 3142 county SVG paths' })
    .toBeGreaterThanOrEqual(3142);

  const firstD = await paths.first().getAttribute('d');
  expect(firstD).toBeTruthy();
  expect(firstD).not.toContain('NaN');
}

export async function assertNoNaNOrUndefinedText(page: Page): Promise<void> {
  const bodyText = await page.locator('body').innerText();
  expect(bodyText, 'Body text must not leak NaN').not.toMatch(/\bNaN\b/);
  expect(bodyText, 'Body text must not leak Infinity').not.toMatch(/\bInfinity\b/);
  expect(bodyText, 'Body text must not leak undefined').not.toMatch(/\bundefined\b/);
}

export async function assertValidSvgChoropleth(
  paths: Locator,
  minCount: number,
  sampleCount = 15,
): Promise<void> {
  const count = await paths.count();
  expect(count).toBeGreaterThanOrEqual(minCount);

  const step = Math.max(1, Math.floor(count / sampleCount));
  for (let i = 0; i < count && i < step * sampleCount; i += step) {
    const p = paths.nth(i);
    const d = await p.getAttribute('d');
    const fill = await p.getAttribute('fill');
    expect(d, `Path #${i} missing d attribute`).toBeTruthy();
    expect(d, `Path #${i} contains NaN`).not.toContain('NaN');
    expect(fill, `Path #${i} missing fill`).toBeTruthy();
  }

  const box = await paths.first().boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(0);
  expect(box!.height).toBeGreaterThan(0);
}

export async function getSampledFills(paths: Locator, sampleCount = 80): Promise<string[]> {
  return paths.evaluateAll((els, limit) => {
    const step = Math.max(1, Math.floor(els.length / limit));
    const fills: string[] = [];
    for (let i = 0; i < els.length && fills.length < limit; i += step) {
      fills.push(els[i].getAttribute('fill') ?? '');
    }
    return fills;
  }, sampleCount);
}

export async function searchAndPin(
  page: Page,
  query: string,
  resultPattern: RegExp,
): Promise<void> {
  const search = sidebarSearchInput(page);
  await search.fill(query);
  const resultBtn = page.getByRole('button', { name: resultPattern }).first();
  await expect(resultBtn).toBeVisible();
  await resultBtn.click();
  await expect(pinnedDrawer(page)).toBeVisible();
}

export async function setRangeSliderValue(locator: Locator, value: number): Promise<void> {
  await locator.fill(String(value));
}

export async function parseZoomScale(page: Page): Promise<number> {
  const transform = (await mapZoomGroup(page).getAttribute('transform')) ?? '';
  const match = /scale\(([\d.eE+-]+)\)/.exec(transform);
  return match ? parseFloat(match[1]) : 1;
}

export async function selectOptionMatching(select: Locator, pattern: RegExp): Promise<string> {
  const value = await select.evaluate((el, patSource) => {
    const re = new RegExp(patSource, 'i');
    const selectEl = el as HTMLSelectElement;
    for (const opt of Array.from(selectEl.options)) {
      if (re.test(opt.value) || re.test(opt.text)) {
        return opt.value;
      }
    }
    return null;
  }, pattern.source);
  expect(value, `No <option> matched ${pattern.source}`).not.toBeNull();
  await select.selectOption(value!);
  return value!;
}

export async function switchToLevel(page: Page, level: AnalysisLevel): Promise<void> {
  const btn = levelBtn(page, level);
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(btn).toHaveAttribute('aria-checked', 'true');
}

export async function switchViewMode(page: Page, mode: ViewMode): Promise<void> {
  const tab = viewModeTab(page, mode);
  await expect(tab).toBeVisible();
  await tab.click();
}
