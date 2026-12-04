import { useCallback, useEffect, useState } from 'react';
import { AnalyticsModal } from './components/AnalyticsModal';
import { ControlPanel } from './components/ControlPanel';
import { HoverTooltip } from './components/HoverTooltip';
import { InteractiveMap, type ZoomCommand } from './components/InteractiveMap';
import { PinnedDetailDrawer } from './components/PinnedDetailDrawer';
import {
  RegressionWorkbench,
  type WorkbenchSelectionFilter,
} from './components/RegressionWorkbench';
import { TopBarAndLegend } from './components/TopBarAndLegend';
import type { QuickJumpPreset } from './config/indicators';
import { useMapData } from './hooks/useMapData';
import { computeBoundsZoom, getFeatureById } from './utils/aggregation';
import type { WorkbenchUnitLevel } from './utils/statistics';
import type {
  AnalysisLevel,
  ChoroplethIndicatorId,
  FilterState,
  HoverTarget,
  OverlayVisibility,
  PinnedTarget,
  PowerMetricId,
} from './types';

export function App() {
  const { data, loading, error } = useMapData();

  const [analysisLevel, setAnalysisLevel] = useState<AnalysisLevel>('county');
  const [activeIndicator, setActiveIndicator] = useState<ChoroplethIndicatorId>('b26_ds');
  const [powerMetric, setPowerMetric] = useState<PowerMetricId>('mwT');
  const [overlays, setOverlays] = useState<OverlayVisibility>({
    powerBubbles: true,
    ballotMeasures: true,
    atlasProjects: false,
    im3Campuses: false,
    im3Buildings: false,
    im3Points: false,
    hubLabels: true,
  });

  const [filters, setFilters] = useState<FilterState>({
    gridRegion: 'ALL',
    minMw: 0,
    minPop: 0,
    minPopDens: 0,
    operator: 'ALL',
    atlasStatuses: {
      Operational: true,
      'Under Construction': true,
      Permitted: true,
      Announced: true,
      Cancelled: true,
    },
    choroplethOpacity: 0.9,
  });

  const [hoverTarget, setHoverTarget] = useState<HoverTarget | null>(null);
  const [externalHover, setExternalHover] = useState<{ level: AnalysisLevel; id: string } | null>(
    null,
  );
  const [pinnedTarget, setPinnedTarget] = useState<PinnedTarget | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState<boolean>(false);
  const [workbenchOpen, setWorkbenchOpen] = useState<boolean>(false);
  const [workbenchDock, setWorkbenchDock] = useState<'right' | 'bottom'>('right');
  const [selectionFilter, setSelectionFilter] = useState<WorkbenchSelectionFilter | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [zoomK, setZoomK] = useState<number>(1);
  const [zoomCommand, setZoomCommand] = useState<ZoomCommand | null>(null);
  const [zoomStepCommand, setZoomStepCommand] = useState<{ delta: number; seq: number } | null>(
    null,
  );

  // Keyboard shortcuts: Esc closes pinned drawer, R resets zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.key === 'Escape') {
        setPinnedTarget(null);
      } else if (e.key === 'r' || e.key === 'R') {
        setZoomStepCommand((prev) => ({ delta: 0, seq: (prev?.seq ?? 0) + 1 }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleOverlay = useCallback((key: keyof OverlayVisibility) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleChangeLevel = useCallback((nextLevel: AnalysisLevel) => {
    setAnalysisLevel(nextLevel);
    setHoverTarget(null);
    setPinnedTarget((prev) =>
      prev?.kind === 'region' && prev.unit.level !== nextLevel ? null : prev,
    );
  }, []);

  const handleDrillDownCounty = useCallback(
    (fips: string) => {
      if (!data) return;
      const county = data.countiesByFips[fips];
      if (!county) return;
      setAnalysisLevel('county');
      setHoverTarget(null);
      setPinnedTarget({ kind: 'county', county });
      const feat = data.featureByFips[fips];
      if (feat) {
        setZoomCommand((prev) => ({
          x: feat.cx,
          y: feat.cy,
          k: 6.5,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    },
    [data],
  );

  const handleQuickJump = useCallback((preset: QuickJumpPreset) => {
    setZoomCommand((prev) => ({
      x: preset.x,
      y: preset.y,
      k: preset.k,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    setZoomStepCommand((prev) => ({ delta, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleSyncWorkbenchLevel = useCallback((level: WorkbenchUnitLevel) => {
    setAnalysisLevel(level);
    setHoverTarget(null);
    setExternalHover(null);
  }, []);

  const handleWorkbenchHover = useCallback(
    (
      hover: { level: AnalysisLevel; id: string } | null,
      tooltipTarget: HoverTarget | null,
    ) => {
      setExternalHover(hover);
      setHoverTarget(tooltipTarget);
    },
    [],
  );

  const handleApplyMapSelection = useCallback(
    (filter: WorkbenchSelectionFilter | null) => {
      setSelectionFilter(filter);
      if (!filter || !data || filter.ids.size === 0) return;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const id of filter.ids) {
        const feat = getFeatureById(data, filter.level, id);
        if (!feat) continue;
        const [[x0, y0], [x1, y1]] = feat.bounds;
        if (x0 < minX) minX = x0;
        if (y0 < minY) minY = y0;
        if (x1 > maxX) maxX = x1;
        if (y1 > maxY) maxY = y1;
      }

      if (Number.isFinite(minX) && Number.isFinite(maxX)) {
        const { x, y, k } = computeBoundsZoom(
          [
            [minX, minY],
            [maxX, maxY],
          ],
          975,
          610,
          7,
        );
        setZoomCommand((prev) => ({ x, y, k, seq: (prev?.seq ?? 0) + 1 }));
      }
    },
    [data],
  );

  const handleSearchSelect = useCallback(
    (target: PinnedTarget, px: [number, number] | null, zoomKTarget: number) => {
      if (
        target.kind === 'region' &&
        (target.unit.level === 'state' ||
          target.unit.level === 'gridRegion' ||
          target.unit.level === 'cbsa')
      ) {
        setAnalysisLevel(target.unit.level);
      }
      setPinnedTarget(target);
      if (target.kind === 'atlasProject') {
        setOverlays((prev) => (prev.atlasProjects ? prev : { ...prev, atlasProjects: true }));
      } else if (target.kind === 'ballotMeasure') {
        setOverlays((prev) => (prev.ballotMeasures ? prev : { ...prev, ballotMeasures: true }));
      } else if (target.kind === 'im3Point') {
        setOverlays((prev) => (prev.im3Points ? prev : { ...prev, im3Points: true }));
      }
      if (px) {
        setZoomCommand((prev) => ({
          x: px[0],
          y: px[1],
          k: zoomKTarget,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    },
    [],
  );

  if (loading) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-[#e9eff5] text-slate-700 gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-semibold">Loading 3,142 U.S. counties & AI infrastructure layers...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-rose-50 text-rose-900 p-6">
        <div className="max-w-md rounded-2xl bg-white shadow-lg border border-rose-200 p-6 text-center space-y-2">
          <h1 className="text-base font-bold">Failed to load map datasets</h1>
          <p className="text-xs text-slate-600">{error ?? 'Missing data files.'}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#e9eff5]">
      <div
        className={`w-full h-full pt-12 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'pl-0' : 'lg:pl-[338px]'
        } ${
          workbenchOpen && workbenchDock === 'right'
            ? 'sm:pr-[460px] xl:pr-[500px]'
            : workbenchOpen && workbenchDock === 'bottom'
              ? 'pb-[46vh]'
              : ''
        }`}
      >
        <InteractiveMap
          data={data}
          analysisLevel={analysisLevel}
          activeIndicator={activeIndicator}
          powerMetric={powerMetric}
          overlays={overlays}
          filters={filters}
          pinnedTarget={pinnedTarget}
          externalHover={externalHover}
          selectionFilter={selectionFilter}
          zoomCommand={zoomCommand}
          zoomStepCommand={zoomStepCommand}
          onHover={setHoverTarget}
          onSelect={setPinnedTarget}
          onZoomChange={setZoomK}
        />
      </div>

      <TopBarAndLegend
        data={data}
        analysisLevel={analysisLevel}
        activeIndicator={activeIndicator}
        powerMetric={powerMetric}
        overlays={overlays}
        filters={filters}
        zoomK={zoomK}
        isDrawerOpen={Boolean(pinnedTarget)}
        onQuickJump={handleQuickJump}
        onZoomStep={handleZoomStep}
        onHoverScatter={setHoverTarget}
        onOpenAnalytics={() => setAnalyticsOpen(true)}
        onToggleWorkbench={() => setWorkbenchOpen((o) => !o)}
        workbenchOpen={workbenchOpen}
        workbenchDock={workbenchDock}
        selectionFilterLabel={selectionFilter?.label ?? null}
        onClearSelectionFilter={() => setSelectionFilter(null)}
      />

      <ControlPanel
        data={data}
        analysisLevel={analysisLevel}
        onChangeAnalysisLevel={handleChangeLevel}
        activeIndicator={activeIndicator}
        onChangeIndicator={setActiveIndicator}
        powerMetric={powerMetric}
        onChangePowerMetric={setPowerMetric}
        overlays={overlays}
        onToggleOverlay={handleToggleOverlay}
        filters={filters}
        onChangeFilters={setFilters}
        onSearchSelect={handleSearchSelect}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <PinnedDetailDrawer
        target={pinnedTarget}
        data={data}
        onClose={() => setPinnedTarget(null)}
        onDrillDownCounty={handleDrillDownCounty}
      />

      <HoverTooltip target={hoverTarget} activeIndicator={activeIndicator} />

      <AnalyticsModal
        data={data}
        analysisLevel={analysisLevel}
        activeIndicator={activeIndicator}
        filters={filters}
        isOpen={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        onSelectUnit={handleDrillDownCounty}
      />

      <RegressionWorkbench
        data={data}
        isOpen={workbenchOpen}
        dock={workbenchDock}
        analysisLevel={analysisLevel}
        studyFilters={filters}
        activeSelectionFilter={selectionFilter}
        onClose={() => setWorkbenchOpen(false)}
        onToggleDock={() => setWorkbenchDock((d) => (d === 'right' ? 'bottom' : 'right'))}
        onSyncAnalysisLevel={handleSyncWorkbenchLevel}
        onHoverUnit={handleWorkbenchHover}
        onPinUnit={setPinnedTarget}
        onApplyMapSelection={handleApplyMapSelection}
      />
    </main>
  );
}

export default App;


