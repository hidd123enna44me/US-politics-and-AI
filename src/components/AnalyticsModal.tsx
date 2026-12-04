import React, { useState } from 'react';
import {
  Layers,
  LineChart,
  Table,
  TrendingUp,
  X,
} from 'lucide-react';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  ChoroplethIndicatorId,
  FilterState,
  RankingEntry,
} from '../types';

interface AnalyticsModalProps {
  data: LoadedMapData;
  analysisLevel: AnalysisLevel;
  activeIndicator: ChoroplethIndicatorId;
  filters: FilterState;
  isOpen: boolean;
  onClose: () => void;
  onSelectUnit?: (id: string) => void;
}

type AnalyticsTab = 'regression' | 'rankings' | 'groups';

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({
  data,
  isOpen,
  onClose,
  onSelectUnit,
}) => {
  const [tab, setTab] = useState<AnalyticsTab>('regression');
  const [rankingMetric, setRankingMetric] = useState<'mwT' | 'mwP' | 'mwO'>('mwT');

  if (!isOpen) return null;

  const analytics = data.analytics;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500 text-white shadow-sm">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Statistical & Empirical Analysis
              </h2>
              <p className="text-[11px] text-slate-500">
                Precomputed econometric models, group summaries & rankings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('regression')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'regression' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
              OLS Regressions
            </button>
            <button
              type="button"
              onClick={() => setTab('groups')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'groups' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              DC vs Control Groups
            </button>
            <button
              type="button"
              onClick={() => setTab('rankings')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'rankings' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              Top Rankings
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-5 overflow-y-auto thin-scroll space-y-4">
          {tab === 'regression' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-600 leading-relaxed bg-amber-50/80 border border-amber-200/80 rounded-xl p-3">
                <strong>Econometric Notes (HC3 Robust Standard Errors):</strong> Below are the precomputed cross-sectional regressions analyzing the empirical relationship between AI data center power deployment (log1p MW) and election shift/turnout.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {analytics.regressionFits.slice(0, 8).map((fit) => (
                  <div key={fit.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800">
                        {fit.yKey === 'sh2226'
                          ? '2022→2026 House Shift'
                          : fit.yKey === 'sh2426'
                            ? '2024→2026 Shift'
                            : fit.yKey === 'b26_ds'
                              ? '2026 Dem Share'
                              : fit.yKey === 'p24_ds'
                                ? '2024 Pres Dem Share'
                                : fit.yKey === 'turnChg2226'
                                  ? 'Turnout Change 22→26'
                                  : fit.yKey === 'inc'
                                    ? 'Median Household Income'
                                    : fit.yKey}
                      </span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        fit.subset === 'dcHost' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {fit.subset === 'dcHost' ? 'DC Hosts Only' : 'All US'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 bg-slate-50 p-2 rounded-lg text-center text-[10px]">
                      <div>
                        <div className="text-slate-400">Slope (β)</div>
                        <div className="font-bold text-slate-800 tabular-nums">{fit.slope.toFixed(4)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">SE (HC3)</div>
                        <div className="font-bold text-slate-800 tabular-nums">{fit.seHC3.toFixed(4)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">R²</div>
                        <div className="font-bold text-slate-800 tabular-nums">{(fit.r2 * 100).toFixed(2)}%</div>
                      </div>
                      <div>
                        <div className="text-slate-400">p-value</div>
                        <div className={`font-bold tabular-nums ${fit.pValue < 0.05 ? 'text-emerald-700' : 'text-slate-600'}`}>
                          {fit.pValue < 0.001 ? '< 0.001' : fit.pValue.toFixed(3)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-500 flex justify-between">
                      <span>Model: {fit.xKey} ({fit.xTransform}) → {fit.yKey}</span>
                      <span>N = {fit.n.toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'groups' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-600 leading-relaxed bg-blue-50/80 border border-blue-200/80 rounded-xl p-3">
                <strong>T-Test / Difference in Means:</strong> Comparing counties hosting AI data centers versus non-hosting control counties across political shifts, grid power, and demographics.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {analytics.groupSummaries.dcVsControl.map((group) => (
                  <div key={group.key} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-xs text-slate-900">{group.label}</span>
                      <span className="text-[10px] font-semibold text-slate-500">N = {group.n.toLocaleString()} counties</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded bg-amber-50/70 border border-amber-100">
                        <span className="text-slate-500 text-[10px] block">Total Grid MW</span>
                        <strong className="text-amber-950 font-bold text-xs">
                          {(group.totalMw / 1000).toFixed(1)} GW
                        </strong>
                      </div>
                      <div className="p-2 rounded bg-blue-50/70 border border-blue-100">
                        <span className="text-slate-500 text-[10px] block">22→26 Shift (Mean)</span>
                        <strong className="text-blue-950 font-bold text-xs">
                          {group.stats.sh2226?.mean !== undefined && group.stats.sh2226.mean !== null
                            ? `${(group.stats.sh2226.mean * 100).toFixed(1)} pp`
                            : 'N/A'}
                        </strong>
                      </div>
                      <div className="p-2 rounded bg-slate-50 border border-slate-100">
                        <span className="text-slate-500 text-[10px] block">Median Household Inc</span>
                        <strong className="text-slate-800 font-bold">
                          ${Math.round(group.stats.inc?.median ?? 0).toLocaleString()}
                        </strong>
                      </div>
                      <div className="p-2 rounded bg-slate-50 border border-slate-100">
                        <span className="text-slate-500 text-[10px] block">2024 Turnout</span>
                        <strong className="text-slate-800 font-bold">
                          {((group.stats.turn24?.mean ?? 0) * 100).toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'rankings' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Top Capacity Rankings:</span>
                <div className="flex gap-1 text-[11px]">
                  {(['mwT', 'mwP', 'mwO'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRankingMetric(m)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition ${
                        rankingMetric === m ? 'bg-amber-500 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {m === 'mwT' ? 'Total MW' : m === 'mwP' ? 'Planned MW' : 'Operating MW'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">County / Hub</th>
                      <th className="py-2 px-3 text-right">Population</th>
                      <th className="py-2 px-3 text-right">Metric Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics.rankings.byLevel.county[rankingMetric] || []).slice(0, 10).map((r: RankingEntry) => (
                      <tr
                        key={r.id}
                        className="hover:bg-amber-50/60 transition cursor-pointer"
                        onClick={() => {
                          if (onSelectUnit) {
                            onSelectUnit(r.id);
                            onClose();
                          }
                        }}
                      >
                        <td className="py-2 px-3 font-bold text-slate-400 tabular-nums">{r.rank}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">{r.name}</td>
                        <td className="py-2 px-3 text-right text-slate-600 tabular-nums">{r.pop.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right font-bold text-amber-700 tabular-nums">
                          {r.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} MW
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
