import { expect, type Locator, type Page } from '@playwright/test';
import {
  type AnalysisLevel,
  assertNoNaNOrUndefinedText,
  attachErrorGuards,
  choroplethLayer,
  choroplethPaths,
  hoverTooltip,
  indicatorSelect,
  levelBtn,
  levelSwitcher,
  mapLegend,
  mapSvg,
  mapZoomGroup,
  parseZoomScale,
  pinnedDrawer,
  searchAndPin,
  selectOptionMatching,
  setRangeSliderValue,
  sidebarSearchInput,
  switchToLevel,
  waitForMapReady,
} from './helpers';

export {
  type AnalysisLevel,
  assertNoNaNOrUndefinedText,
  attachErrorGuards,
  choroplethLayer,
  choroplethPaths,
  hoverTooltip,
  indicatorSelect,
  levelBtn,
  levelSwitcher,
  mapLegend,
  mapSvg,
  mapZoomGroup,
  parseZoomScale,
  pinnedDrawer,
  searchAndPin,
  selectOptionMatching,
  setRangeSliderValue,
  sidebarSearchInput,
  switchToLevel,
  waitForMapReady,
};

export type WorkbenchUnitLevel = 'county' | 'state' | 'cbsa';
export type WorkbenchSubsetMode = 'all' | 'dcHost' | 'studyFilters';
export type TransformMode = 'linear' | 'log1p';
export type RegressionModelType = 'ols' | 'weighted' | 'quadratic' | 'logLinear' | 'multivariate';
export type PlotView = 'scatter' | 'residuals' | 'histogram' | 'boxplot';
export type DockMode = 'right' | 'bottom';
export type StatName =
  | 'n'
  | 'slope'
  | 'intercept'
  | 'r2'
  | 'pearson'
  | 'spearman'
  | 'se'
  | 'pvalue';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StatsSnapshot {
  n: number | null;
  slope: number | null;
  intercept: number | null;
  r2: number | null;
  pearson: number | null;
  spearman: number | null;
  se: number | null;
  pvalue: number | null;
  pvalueIsLessThan: boolean;
}

export interface PlotPointCandidate {
  index: number;
  unitId: string;
  cx: number;
  cy: number;
  clearance: number;
}

// ---------- Workbench Contract Locators (PROJECT.md § Interface Contracts 3) ----------

export function workbenchToggleBtn(page: Page): Locator {
  return page.getByTestId('workbench-toggle-btn').first();
}

export function workbenchPanel(page: Page): Locator {
  return page.getByTestId('regression-workbench').first();
}

export function workbenchDockToggle(page: Page): Locator {
  return workbenchPanel(page).getByTestId('workbench-dock-toggle').first();
}

export function workbenchCloseBtn(page: Page): Locator {
  return workbenchPanel(page).getByTestId('workbench-close-btn').first();
}

export function wbUnitSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-unit-select').first();
}

export function wbXSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-x-select').first();
}

export function wbYSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-y-select').first();
}

export function wbSubsetSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-subset-select').first();
}

export function wbCountyMinPop(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-county-min-pop').first();
}

export function wbCountyMinPopDens(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-county-min-pop-dens').first();
}

export function wbXTransform(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-x-transform').first();
}

export function wbYTransform(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-y-transform').first();
}

export function wbModelSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-model-select').first();
}

export function wbStatsSummary(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-stats-summary').first();
}

export function wbStat(page: Page, stat: StatName): Locator {
  return workbenchPanel(page).getByTestId(`wb-stat-${stat}`).first();
}

export function wbStatusBanner(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-status-banner').first();
}

export function wbTab(page: Page, view: PlotView): Locator {
  return workbenchPanel(page).getByTestId(`wb-tab-${view}`).first();
}

export function wbPlot(page: Page, view: PlotView): Locator {
  return workbenchPanel(page).getByTestId(`wb-plot-${view}`).first();
}

export function wbHistAxisSelect(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-hist-axis-select').first();
}

export function wbScatterPoints(page: Page): Locator {
  return wbPlot(page, 'scatter').locator('[data-testid="wb-scatter-point"]');
}

export function wbFittedLine(page: Page): Locator {
  return wbPlot(page, 'scatter').getByTestId('wb-fitted-line').first();
}

export function wbResidualPoints(page: Page): Locator {
  return wbPlot(page, 'residuals').locator('[data-testid="wb-residual-point"]');
}

export function wbHistBars(page: Page): Locator {
  return wbPlot(page, 'histogram').locator('[data-testid="wb-hist-bar"]');
}

export function wbBoxBins(page: Page): Locator {
  return wbPlot(page, 'boxplot').locator('[data-testid="wb-box-bin"]');
}

export function wbFilterMapSelectionBtn(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-filter-map-selection').first();
}

export function wbSelectOutliersBtn(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-select-outliers').first();
}

export function wbClearMapFilterBtn(page: Page): Locator {
  return workbenchPanel(page).getByTestId('wb-clear-map-filter').first();
}

export function mapSelectionBanner(page: Page): Locator {
  return page.getByTestId('map-selection-banner').first();
}

export function bannerClearMapFilterBtn(page: Page): Locator {
  return mapSelectionBanner(page).getByTestId('wb-clear-map-filter').first();
}

// ---------- Existing Baseline ControlPanel / Drawer Locators ----------

export function controlPanelGridRegionSelect(page: Page): Locator {
  return page.locator('select[aria-label="Filter by Grid Region"]').first();
}

export function controlPanelMinPopSlider(page: Page): Locator {
  return page.locator('input[aria-label="Min Population"]').first();
}

export function controlPanelMinPopDensSlider(page: Page): Locator {
  return page.locator('input[aria-label="Min Pop. Density (per sq mi)"]').first();
}

export function controlPanelCollapseBtn(page: Page): Locator {
  return page.locator('button[title="Collapse Panel"]').first();
}

export function controlPanelExpandBtn(page: Page): Locator {
  return page.locator('button[title="Expand Indicators & Layers Panel"]').first();
}

export function pinnedDrawerCloseBtn(page: Page): Locator {
  return pinnedDrawer(page).locator('button[aria-label="Close Inspector"]').first();
}

export function zoomInBtn(page: Page): Locator {
  return page.locator('button[aria-label="Zoom In"]').first();
}

export function zoomOutBtn(page: Page): Locator {
  return page.locator('button[aria-label="Zoom Out"]').first();
}

export function resetZoomBtn(page: Page): Locator {
  return page.locator('button[aria-label="Reset Zoom"]').first();
}

// ---------- Resilient Contract Adapters ----------

export async function openWorkbench(page: Page): Promise<void> {
  const panel = workbenchPanel(page);
  if (!(await panel.isVisible())) {
    const toggle = workbenchToggleBtn(page);
    await expect(toggle).toBeVisible();
    await toggle.click();
  }
  await expect(panel).toBeVisible();
}

export async function closeWorkbench(page: Page): Promise<void> {
  const panel = workbenchPanel(page);
  if (await panel.isVisible()) {
    const closeBtn = workbenchCloseBtn(page);
    await expect(closeBtn).toBeVisible();
    await closeBtn.click();
  }
  await expect(panel).toBeHidden();
}

export async function closePinnedDrawerIfOpen(page: Page): Promise<void> {
  const drawer = pinnedDrawer(page);
  if (await drawer.isVisible()) {
    const closeBtn = pinnedDrawerCloseBtn(page);
    await expect(closeBtn).toBeVisible();
    await closeBtn.click();
    await expect(drawer).toBeHidden();
  }
}

async function selectControlOption(
  container: Locator,
  primary: Locator,
  value: string,
  fallbackTestIds: string[],
  fallbackLabelPatterns: RegExp[],
): Promise<void> {
  if ((await primary.count()) > 0) {
    const tag = await primary.evaluate((el) => el.tagName);
    if (tag === 'SELECT') {
      await primary.selectOption(value);
      return;
    }
    const childSelect = primary.locator('select').first();
    if ((await childSelect.count()) > 0) {
      await childSelect.selectOption(value);
      return;
    }
  }
  for (const tid of fallbackTestIds) {
    const btn = container.getByTestId(tid).first();
    if ((await btn.count()) > 0) {
      await btn.click();
      return;
    }
  }
  for (const pat of fallbackLabelPatterns) {
    const btn = container.getByRole('button', { name: pat }).first();
    if ((await btn.count()) > 0) {
      await btn.click();
      return;
    }
  }
  throw new Error(`Could not select option "${value}" via select or fallback buttons`);
}

export async function selectWorkbenchUnit(page: Page, level: WorkbenchUnitLevel): Promise<void> {
  const labels: Record<WorkbenchUnitLevel, RegExp> = {
    county: /county|counties/i,
    state: /state/i,
    cbsa: /cbsa|metro/i,
  };
  await selectControlOption(
    workbenchPanel(page),
    wbUnitSelect(page),
    level,
    [`wb-unit-${level}`],
    [labels[level]],
  );
}

export async function getSelectedWorkbenchUnit(page: Page): Promise<string> {
  const sel = wbUnitSelect(page);
  if ((await sel.count()) > 0) {
    const tag = await sel.evaluate((el) => el.tagName);
    if (tag === 'SELECT') {
      return sel.inputValue();
    }
  }
  for (const level of ['county', 'state', 'cbsa'] as const) {
    const btn = workbenchPanel(page).getByTestId(`wb-unit-${level}`).first();
    if ((await btn.count()) > 0) {
      const pressed = await btn.getAttribute('aria-pressed');
      const checked = await btn.getAttribute('aria-checked');
      const active = await btn.getAttribute('data-active');
      if (pressed === 'true' || checked === 'true' || active === 'true') {
        return level;
      }
    }
  }
  return '';
}

export async function selectWorkbenchX(page: Page, indicatorId: string): Promise<void> {
  const sel = wbXSelect(page);
  await expect(sel).toBeVisible();
  await sel.selectOption(indicatorId);
}

export async function selectWorkbenchY(page: Page, indicatorId: string): Promise<void> {
  const sel = wbYSelect(page);
  await expect(sel).toBeVisible();
  await sel.selectOption(indicatorId);
}

export async function selectWorkbenchSubset(
  page: Page,
  subset: WorkbenchSubsetMode,
): Promise<void> {
  const labels: Record<WorkbenchSubsetMode, RegExp> = {
    all: /^all|all units/i,
    dcHost: /dc host/i,
    studyFilters: /study filter/i,
  };
  await selectControlOption(
    workbenchPanel(page),
    wbSubsetSelect(page),
    subset,
    [`wb-subset-${subset}`],
    [labels[subset]],
  );
}

export async function selectWorkbenchModel(
  page: Page,
  model: RegressionModelType,
): Promise<void> {
  const labels: Record<RegressionModelType, RegExp> = {
    ols: /^ols|bivariate/i,
    weighted: /weighted/i,
    quadratic: /quadratic|poly/i,
    logLinear: /log-?linear/i,
    multivariate: /multivariate/i,
  };
  await selectControlOption(
    workbenchPanel(page),
    wbModelSelect(page),
    model,
    [`wb-model-${model}`],
    [labels[model]],
  );
}

export async function setWorkbenchTransform(
  page: Page,
  axis: 'x' | 'y',
  mode: TransformMode,
): Promise<void> {
  const ctrl = axis === 'x' ? wbXTransform(page) : wbYTransform(page);
  await expect(ctrl).toBeVisible();
  const info = await ctrl.evaluate((el) => ({
    tag: el.tagName,
    type: (el as HTMLInputElement).type ?? '',
    checked: (el as HTMLInputElement).checked ?? false,
    dataMode: el.getAttribute('data-mode'),
    ariaPressed: el.getAttribute('aria-pressed'),
    text: el.textContent ?? '',
  }));

  if (info.tag === 'SELECT') {
    await ctrl.selectOption(mode);
    return;
  }
  if (info.tag === 'INPUT' && info.type === 'checkbox') {
    const wantChecked = mode === 'log1p';
    if (info.checked !== wantChecked) {
      await ctrl.click();
    }
    return;
  }
  const exactChildOption = ctrl.getByRole('button', { name: new RegExp(`^${mode}$`, 'i') }).first();
  if ((await exactChildOption.count()) > 0) {
    await exactChildOption.click();
    return;
  }
  const childOption = ctrl.getByRole('button', { name: new RegExp(mode, 'i') }).first();
  if ((await childOption.count()) > 0) {
    await childOption.click();
    return;
  }
  const trimmedText = info.text.trim();
  const currentMode: TransformMode | null =
    info.dataMode === 'log1p' || info.dataMode === 'linear'
      ? info.dataMode
      : info.ariaPressed === 'true'
        ? 'log1p'
        : /^log1p$/i.test(trimmedText)
          ? 'log1p'
          : /^linear$/i.test(trimmedText)
            ? 'linear'
            : /\blog1p\b/i.test(trimmedText) && !/\blinear\b/i.test(trimmedText)
              ? 'log1p'
              : /\blinear\b/i.test(trimmedText) && !/\blog1p\b/i.test(trimmedText)
                ? 'linear'
                : null;
  if (currentMode !== mode) {
    await ctrl.click();
  }
}

export async function selectHistAxis(page: Page, axis: 'x' | 'y'): Promise<void> {
  const ctrl = wbHistAxisSelect(page);
  await expect(ctrl).toBeVisible();
  const tag = await ctrl.evaluate((el) => el.tagName);
  if (tag === 'SELECT') {
    await ctrl.selectOption(axis);
    return;
  }
  const btn = ctrl.getByRole('button', { name: new RegExp(`^${axis}\\b`, 'i') }).first();
  if ((await btn.count()) > 0) {
    await btn.click();
    return;
  }
  await ctrl.click();
}

export async function setWorkbenchSlider(locator: Locator, targetValue: number): Promise<number> {
  await expect(locator).toBeVisible();
  const tag = await locator.evaluate((el) => el.tagName.toUpperCase());
  const slider = tag === 'INPUT' ? locator : locator.locator('input[type="range"]').first();
  await expect(slider).toBeVisible();
  await slider.scrollIntoViewIfNeeded();

  const snapped = await slider.evaluate((el, rawVal) => {
    const input = el as HTMLInputElement;
    const min = input.min !== '' ? Number(input.min) : 0;
    const max = input.max !== '' ? Number(input.max) : rawVal;
    const step = input.step !== '' && Number(input.step) > 0 ? Number(input.step) : 1;
    const clamped = Math.min(max, Math.max(min, rawVal));
    const steps = Math.round((clamped - min) / step);
    const val = Math.min(max, min + steps * step);
    return Number.isFinite(val) ? val : clamped;
  }, targetValue);

  await slider.fill(String(snapped));
  return snapped;
}

export async function openPlotView(page: Page, view: PlotView): Promise<Locator> {
  const tab = wbTab(page, view);
  if ((await tab.count()) > 0 && (await tab.isVisible())) {
    await tab.click();
  }
  const plot = wbPlot(page, view);
  await expect(plot).toBeVisible();
  return plot;
}

export async function getPlotSvg(page: Page, view: PlotView): Promise<Locator> {
  const plot = wbPlot(page, view);
  await expect(plot).toBeVisible();
  const tag = await plot.evaluate((el) => el.tagName.toUpperCase());
  return tag === 'SVG' ? plot : plot.locator('svg').first();
}

// ---------- Stats Parsing Helpers ----------

export function parseNumberFromStatText(raw: string): {
  value: number | null;
  isLessThan: boolean;
} {
  const text = raw.trim();
  if (!text || text === '—' || text === '-' || /^n\/a$/i.test(text)) {
    return { value: null, isLessThan: false };
  }
  const isLessThan = text.includes('<');
  const match = /-?\d[\d,]*(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text);
  if (!match) {
    return { value: null, isLessThan };
  }
  const normalized = match[0].replace(/,/g, '');
  const parsed = Number(normalized);
  return {
    value: Number.isFinite(parsed) ? parsed : null,
    isLessThan,
  };
}

export async function readStatNumber(page: Page, stat: StatName): Promise<number | null> {
  const loc = wbStat(page, stat);
  await expect(loc).toBeVisible();
  const txt = await loc.innerText();
  return parseNumberFromStatText(txt).value;
}

export async function readStatsSnapshot(page: Page): Promise<StatsSnapshot> {
  const names: StatName[] = [
    'n',
    'slope',
    'intercept',
    'r2',
    'pearson',
    'spearman',
    'se',
    'pvalue',
  ];
  const results = await Promise.all(
    names.map(async (name) => {
      const loc = wbStat(page, name);
      if ((await loc.count()) === 0) return { value: null, isLessThan: false };
      return parseNumberFromStatText(await loc.innerText());
    }),
  );

  return {
    n: results[0].value,
    slope: results[1].value,
    intercept: results[2].value,
    r2: results[3].value,
    pearson: results[4].value,
    spearman: results[5].value,
    se: results[6].value,
    pvalue: results[7].value,
    pvalueIsLessThan: results[7].isLessThan,
  };
}

// ---------- SVG Plot Point & Brush Helpers ----------

export async function pickIsolatedPlotPoint(
  pointsLocator: Locator,
  preferUnitId?: string,
): Promise<PlotPointCandidate> {
  const count = await pointsLocator.count();
  expect(count, 'Expected at least 1 plot point').toBeGreaterThan(0);

  const chosen = await pointsLocator.evaluateAll((els, preferred) => {
    const items = els.map((el, index) => {
      const rect = el.getBoundingClientRect();
      const cxAttr = el.getAttribute('cx');
      const cyAttr = el.getAttribute('cy');
      return {
        index,
        unitId: el.getAttribute('data-unit-id') ?? '',
        cx: cxAttr !== null ? Number(cxAttr) : rect.x + rect.width / 2,
        cy: cyAttr !== null ? Number(cyAttr) : rect.y + rect.height / 2,
        screenX: rect.x + rect.width / 2,
        screenY: rect.y + rect.height / 2,
        w: rect.width,
        h: rect.height,
      };
    });

    const scored = items
      .filter((item) => item.unitId !== '' && item.w > 0 && item.h > 0)
      .map((item) => {
        let minLaterDist = Infinity;
        for (let j = item.index + 1; j < items.length; j += 1) {
          const other = items[j];
          const d = Math.hypot(other.screenX - item.screenX, other.screenY - item.screenY);
          if (d < minLaterDist) minLaterDist = d;
        }
        return {
          index: item.index,
          unitId: item.unitId,
          cx: item.cx,
          cy: item.cy,
          clearance: minLaterDist,
        };
      });

    if (preferred) {
      const exact = scored.find((s) => s.unitId === preferred);
      if (exact) return exact;
    }

    scored.sort((a, b) => b.clearance - a.clearance || b.cx - a.cx);
    return scored[0] ?? null;
  }, preferUnitId ?? null);

  expect(chosen, 'Could not find an interactable plot point with data-unit-id').not.toBeNull();
  return chosen!;
}

export async function hoverPlotPoint(
  page: Page,
  pointsLocator: Locator,
  preferUnitId?: string,
): Promise<PlotPointCandidate> {
  const target = await pickIsolatedPlotPoint(pointsLocator, preferUnitId);
  const dot = pointsLocator.nth(target.index);
  await dot.scrollIntoViewIfNeeded();
  const box = await dot.boundingBox();
  expect(box, `Plot point ${target.unitId} has no bounding box`).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  return target;
}

export async function clearPointerHover(page: Page): Promise<void> {
  await page.mouse.move(4, 4);
}

export async function clickPlotPoint(
  pointsLocator: Locator,
  preferUnitId?: string,
): Promise<PlotPointCandidate> {
  const target = await pickIsolatedPlotPoint(pointsLocator, preferUnitId);
  const dot = pointsLocator.nth(target.index);
  await dot.scrollIntoViewIfNeeded();
  await dot.click();
  return target;
}

export async function brushAroundPlotPoint(
  page: Page,
  svgLocator: Locator,
  unitId: string,
): Promise<void> {
  await svgLocator.scrollIntoViewIfNeeded();
  const svgBox = await svgLocator.boundingBox();
  expect(svgBox, 'Scatter SVG missing bounding box').not.toBeNull();

  const circles = svgLocator.locator('circle[data-testid="wb-scatter-point"]');
  const drag = await circles.evaluateAll((els, targetUnitId) => {
    const pts = els
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          unitId: el.getAttribute('data-unit-id') ?? '',
          cx: r.x + r.width / 2,
          cy: r.y + r.height / 2,
          radius: Math.max(r.width, r.height) / 2,
          w: r.width,
          h: r.height,
        };
      })
      .filter((p) => p.w > 0 && p.h > 0);
    if (pts.length === 0) return null;

    const target = pts.find((p) => p.unitId === targetUnitId);
    if (!target) return null;

    let allMinX = Infinity;
    let allMaxX = -Infinity;
    let allMinY = Infinity;
    let allMaxY = -Infinity;
    for (const p of pts) {
      if (p.cx < allMinX) allMinX = p.cx;
      if (p.cx > allMaxX) allMaxX = p.cx;
      if (p.cy < allMinY) allMinY = p.cy;
      if (p.cy > allMaxY) allMaxY = p.cy;
    }

    const midX = (allMinX + allMaxX) / 2;
    const midY = (allMinY + allMaxY) / 2;
    const dxSign = target.cx >= midX ? -1 : 1;
    const dySign = target.cy <= midY ? 1 : -1;

    const hitsAnyCircle = (x: number, y: number): boolean =>
      pts.some((p) => Math.hypot(x - p.cx, y - p.cy) <= p.radius + 2);

    const offsets: Array<[number, number]> = [
      [26, 26],
      [22, 26],
      [26, 22],
      [30, 24],
      [24, 30],
      [18, 24],
      [24, 18],
      [16, 16],
      [34, 26],
      [26, 34],
    ];

    let startX = Math.min(allMaxX, Math.max(allMinX, target.cx + dxSign * 26));
    let startY = Math.min(allMaxY, Math.max(allMinY, target.cy + dySign * 26));

    for (const [ox, oy] of offsets) {
      const cxCand = Math.min(allMaxX, Math.max(allMinX, target.cx + dxSign * ox));
      const cyCand = Math.min(allMaxY, Math.max(allMinY, target.cy + dySign * oy));
      if (!hitsAnyCircle(cxCand, cyCand)) {
        startX = cxCand;
        startY = cyCand;
        break;
      }
    }

    const endX = target.cx - dxSign * 1.5;
    const endY = target.cy - dySign * 1.5;

    return {
      startX,
      startY,
      targetX: target.cx,
      targetY: target.cy,
      endX,
      endY,
    };
  }, unitId);

  expect(drag, `Expected target scatter point ${unitId} inside plot`).not.toBeNull();

  await page.mouse.move(drag!.startX, drag!.startY);
  await page.mouse.down();
  await page.mouse.move(drag!.targetX, drag!.targetY, { steps: 8 });
  await page.mouse.move(drag!.endX, drag!.endY, { steps: 3 });
  await page.mouse.up();
}

export async function brushScatterRegion(
  page: Page,
  svgLocator: Locator,
  pointsLocator: Locator,
): Promise<number> {
  await svgLocator.scrollIntoViewIfNeeded();
  const svgBox = await svgLocator.boundingBox();
  expect(svgBox, 'Scatter SVG missing bounding box').not.toBeNull();

  const region = await pointsLocator.evaluateAll((els) => {
    const pts = els
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          cx: r.x + r.width / 2,
          cy: r.y + r.height / 2,
          radius: Math.max(r.width, r.height) / 2,
          w: r.width,
          h: r.height,
        };
      })
      .filter((p) => p.w > 0 && p.h > 0);
    if (pts.length === 0) return null;

    let allMinX = Infinity;
    let allMaxX = -Infinity;
    let allMinY = Infinity;
    let allMaxY = -Infinity;
    for (const p of pts) {
      if (p.cx < allMinX) allMinX = p.cx;
      if (p.cx > allMaxX) allMaxX = p.cx;
      if (p.cy < allMinY) allMinY = p.cy;
      if (p.cy > allMaxY) allMaxY = p.cy;
    }

    // Sort by X descending and take up to top 25% of points (at least 2 if available)
    const sorted = [...pts].sort((a, b) => b.cx - a.cx);
    const takeCount = Math.min(sorted.length, Math.max(2, Math.ceil(sorted.length * 0.25)));
    const subset = sorted.slice(0, takeCount);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of subset) {
      if (p.cx < minX) minX = p.cx;
      if (p.cy < minY) minY = p.cy;
      if (p.cx > maxX) maxX = p.cx;
      if (p.cy > maxY) maxY = p.cy;
    }

    const slackX = maxX - minX < 1 ? 2 : 0;
    const slackY = maxY - minY < 1 ? 2 : 0;
    const minAllowedX = allMinX - slackX;
    const maxAllowedX = allMaxX + slackX;
    const minAllowedY = allMinY - slackY;
    const maxAllowedY = allMaxY + slackY;

    const pad = 8;
    const x1 = Math.max(minAllowedX, minX - pad);
    const y1 = Math.max(minAllowedY, minY - pad);
    const x2 = Math.min(maxAllowedX, maxX + pad);
    const y2 = Math.min(maxAllowedY, maxY + pad);

    const hitsAnyCircle = (x: number, y: number): boolean =>
      pts.some((p) => Math.hypot(x - p.cx, y - p.cy) <= p.radius + 2);

    // Prefer starting from an inward corner (x1, y2) -> (x2, y1) or (x1, y1) -> (x2, y2),
    // nudging start off any overlapping circle while keeping the subset enclosed.
    const midY = (allMinY + allMaxY) / 2;
    const startLeft = x1;
    const endRight = x2;
    const preferBottomStart = Math.abs(y1 - allMinY) < Math.abs(y2 - allMaxY) || y1 <= midY;
    const cornerPairs: Array<[number, number, number, number]> = preferBottomStart
      ? [
          [startLeft, y2, endRight, y1],
          [startLeft, y1, endRight, y2],
        ]
      : [
          [startLeft, y1, endRight, y2],
          [startLeft, y2, endRight, y1],
        ];

    let chosenStartX = cornerPairs[0][0];
    let chosenStartY = cornerPairs[0][1];
    let chosenEndX = cornerPairs[0][2];
    let chosenEndY = cornerPairs[0][3];

    let foundClear = false;
    for (const [sx0, sy0, ex, ey] of cornerPairs) {
      const syDir = sy0 >= ey ? 1 : -1;
      for (const dx of [0, -2, -4, -6]) {
        for (const dy of [0, 2 * syDir, 4 * syDir, 6 * syDir]) {
          const sx = Math.min(maxAllowedX, Math.max(minAllowedX, sx0 + dx));
          const sy = Math.min(maxAllowedY, Math.max(minAllowedY, sy0 + dy));
          if (!hitsAnyCircle(sx, sy)) {
            chosenStartX = sx;
            chosenStartY = sy;
            chosenEndX = ex;
            chosenEndY = ey;
            foundClear = true;
            break;
          }
        }
        if (foundClear) break;
      }
      if (foundClear) break;
    }

    return {
      startX: chosenStartX,
      startY: chosenStartY,
      endX: chosenEndX,
      endY: chosenEndY,
      count: subset.length,
    };
  });

  expect(region, 'Expected scatter points for brush selection').not.toBeNull();

  await page.mouse.move(region!.startX, region!.startY);
  await page.mouse.down();
  await page.mouse.move(region!.endX, region!.endY, { steps: 10 });
  await page.mouse.up();

  return region!.count;
}

export async function brushEmptyScatterCorner(page: Page, svgLocator: Locator): Promise<void> {
  await svgLocator.scrollIntoViewIfNeeded();
  const box = await svgLocator.boundingBox();
  expect(box).not.toBeNull();
  const x1 = box!.x + 4;
  const y1 = box!.y + 4;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x1 + 8, y1 + 8, { steps: 4 });
  await page.mouse.up();
}

// ---------- Geometry & Non-Occlusion Invariants ----------

export function overlapDims(a: Box, b: Box): { w: number; h: number } {
  const w = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return { w, h };
}

export function isDisjoint(a: Box, b: Box, tolPx = 2): boolean {
  const { w, h } = overlapDims(a, b);
  return w <= tolPx || h <= tolPx;
}

export function isInsideViewport(box: Box, vw: number, vh: number, tolPx = 2): boolean {
  return (
    box.x >= -tolPx &&
    box.y >= -tolPx &&
    box.x + box.width <= vw + tolPx &&
    box.y + box.height <= vh + tolPx
  );
}

export async function detectWorkbenchDockMode(page: Page): Promise<DockMode> {
  const mapBox = await mapSvg(page).boundingBox();
  const wbBox = await workbenchPanel(page).boundingBox();
  expect(mapBox).not.toBeNull();
  expect(wbBox).not.toBeNull();
  // If workbench is strictly below map center, it is bottom-docked; else right-docked
  if (wbBox!.y >= mapBox!.y + mapBox!.height - 10) {
    return 'bottom';
  }
  return 'right';
}

export async function ensureWorkbenchDockMode(page: Page, desired: DockMode): Promise<void> {
  const current = await detectWorkbenchDockMode(page);
  if (current !== desired) {
    const toggle = workbenchDockToggle(page);
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect.poll(() => detectWorkbenchDockMode(page)).toBe(desired);
  }
}

export async function assertWorkbenchNonOccluding(
  page: Page,
  dockMode: DockMode,
  vw: number,
  vh: number,
  options?: { sidebarCollapsed?: boolean },
): Promise<void> {
  await closePinnedDrawerIfOpen(page);

  const mapBox = await mapSvg(page).boundingBox();
  const choroplethBox = await choroplethLayer(page).boundingBox();
  const legendBox = await mapLegend(page).boundingBox();
  const wbBox = await workbenchPanel(page).boundingBox();

  expect(mapBox, 'map-svg missing bounding box').not.toBeNull();
  expect(choroplethBox, 'choropleth-layer missing bounding box').not.toBeNull();
  expect(legendBox, 'map-legend missing bounding box').not.toBeNull();
  expect(wbBox, 'regression-workbench missing bounding box').not.toBeNull();

  expect(
    isDisjoint(mapBox!, wbBox!),
    `map-svg ${JSON.stringify(mapBox)} overlaps workbench ${JSON.stringify(wbBox)}`,
  ).toBe(true);
  expect(
    isDisjoint(choroplethBox!, wbBox!),
    `choropleth-layer ${JSON.stringify(choroplethBox)} overlaps workbench ${JSON.stringify(wbBox)}`,
  ).toBe(true);
  expect(
    isDisjoint(legendBox!, wbBox!),
    `map-legend ${JSON.stringify(legendBox)} overlaps workbench ${JSON.stringify(wbBox)}`,
  ).toBe(true);

  expect(
    isInsideViewport(wbBox!, vw, vh),
    `workbench ${JSON.stringify(wbBox)} exceeds viewport ${vw}x${vh}`,
  ).toBe(true);
  expect(
    isInsideViewport(legendBox!, vw, vh),
    `legend ${JSON.stringify(legendBox)} exceeds viewport ${vw}x${vh}`,
  ).toBe(true);

  if (dockMode === 'right') {
    const minMapW = vw >= 1400 ? 420 : options?.sidebarCollapsed ? 360 : 300;
    expect(mapBox!.width).toBeGreaterThanOrEqual(minMapW);
    expect(mapBox!.height).toBeGreaterThanOrEqual(300);
    expect(choroplethBox!.width).toBeGreaterThanOrEqual(220);
    expect(choroplethBox!.height).toBeGreaterThanOrEqual(140);
    expect(mapBox!.x + mapBox!.width).toBeLessThanOrEqual(wbBox!.x + 2);
    expect(legendBox!.x + legendBox!.width).toBeLessThanOrEqual(wbBox!.x + 2);
    expect(wbBox!.width).toBeGreaterThanOrEqual(300);
    expect(wbBox!.height).toBeGreaterThanOrEqual(360);
  } else {
    expect(mapBox!.width).toBeGreaterThanOrEqual(vw >= 1400 ? 600 : 360);
    expect(mapBox!.height).toBeGreaterThanOrEqual(vw >= 1400 ? 300 : 240);
    expect(choroplethBox!.width).toBeGreaterThanOrEqual(vw >= 1400 ? 400 : 240);
    expect(choroplethBox!.height).toBeGreaterThanOrEqual(140);
    expect(mapBox!.y + mapBox!.height).toBeLessThanOrEqual(wbBox!.y + 2);
    expect(legendBox!.y + legendBox!.height).toBeLessThanOrEqual(wbBox!.y + 2);
    expect(wbBox!.width).toBeGreaterThanOrEqual(500);
    expect(wbBox!.height).toBeGreaterThanOrEqual(200);
  }
}

// ---------- Map Linkage DOM Verification Helpers ----------

export async function getChoroplethOpacityStats(page: Page): Promise<{
  total: number;
  dimmed: number;
  active: number;
}> {
  return choroplethLayer(page)
    .locator('path[data-unit-id]')
    .evaluateAll((els) => {
      let dimmed = 0;
      let active = 0;
      for (const el of els) {
        const op = parseFloat(el.getAttribute('fill-opacity') ?? '1');
        if (op <= 0.2) dimmed += 1;
        if (op >= 0.5) active += 1;
      }
      return { total: els.length, dimmed, active };
    });
}

export async function getUnitPathD(page: Page, unitId: string): Promise<string> {
  const pathLoc = choroplethLayer(page).locator(`path[data-unit-id="${unitId}"]`).first();
  await expect(pathLoc).toHaveCount(1);
  const d = await pathLoc.getAttribute('d');
  expect(d).toBeTruthy();
  return d!;
}

export async function hasNonChoroplethHoverOutlineForUnit(
  page: Page,
  unitId: string,
): Promise<boolean> {
  const expectedD = await choroplethLayer(page)
    .locator(`path[data-unit-id="${unitId}"]`)
    .first()
    .getAttribute('d');
  if (!expectedD) return false;
  return mapZoomGroup(page).evaluate((g, dTarget) => {
    const paths = Array.from(g.querySelectorAll('path[fill="none"]'));
    return paths.some(
      (p) => !p.closest('[data-testid="choropleth-layer"]') && p.getAttribute('d') === dTarget,
    );
  }, expectedD);
}

export async function getPinnedOutlineD(page: Page): Promise<string | null> {
  const pinPath = mapSvg(page).locator('path[fill="none"][stroke="#f59e0b"]').first();
  if ((await pinPath.count()) === 0) return null;
  return pinPath.getAttribute('d');
}

export async function countSvgFiniteGeometry(svgLocator: Locator, itemSelector: string): Promise<{
  count: number;
  hasNaN: boolean;
}> {
  return svgLocator.evaluate((svg, sel) => {
    const els = Array.from(svg.querySelectorAll(sel));
    const allShapes = Array.from(svg.querySelectorAll('path, circle, rect, line, polyline'));
    let hasNaN = false;
    for (const el of allShapes) {
      for (const attr of ['d', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2']) {
        const val = el.getAttribute(attr);
        if (val && /NaN|Infinity|undefined/.test(val)) {
          hasNaN = true;
        }
      }
    }
    return { count: els.length, hasNaN };
  }, itemSelector);
}
