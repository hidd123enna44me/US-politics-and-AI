import React from 'react';
import { ATLAS_STATUS_COLORS, INDICATOR_BY_ID, POWER_METRIC_LABELS } from '../config/indicators';
import type { ChoroplethIndicatorId, HoverTarget } from '../types';

interface HoverTooltipProps {
  target: HoverTarget | null;
  activeIndicator: ChoroplethIndicatorId;
}

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
  return `${(v * 100).toFixed(1)}%`;
}

function fmtShift(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
  const pp = v * 100;
  return `${pp >= 0 ? '+' : ''}${pp.toFixed(1)} pp`;
}

function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
  return Math.round(v).toLocaleString('en-US');
}

function fmtMw(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v) || v === 0) return '0 MW';
  if (v >= 1000)
    return `${(v / 1000).toFixed(2)} GW (${v.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW)`;
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`;
}

const ElectionMiniBar: React.FC<{
  demShare: number | null | undefined;
  label: string;
  sub?: string;
}> = ({ demShare, label, sub }) => {
  if (demShare === null || demShare === undefined || !Number.isFinite(demShare)) {
    return (
      <div className="text-[11px] text-slate-400 italic py-0.5">{label}: No report</div>
    );
  }
  const dPct = Math.max(0, Math.min(100, demShare * 100));
  const rPct = 100 - dPct;
  const winnerD = dPct >= 50;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold tabular-nums">
          <span className={winnerD ? 'text-blue-700' : 'text-slate-500'}>{dPct.toFixed(1)}% D</span>
          <span className="text-slate-300 mx-1">/</span>
          <span className={!winnerD ? 'text-red-700' : 'text-slate-500'}>{rPct.toFixed(1)}% R</span>
        </span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden bg-red-500/85 flex">
        <div
          className="h-full bg-blue-600 transition-all duration-150"
          style={{ width: `${dPct}%` }}
        />
      </div>
      {sub && <div className="text-[10px] text-slate-500 truncate">{sub}</div>}
    </div>
  );
};

function regionLevelBadge(level: string, cbsaType?: 'Metro' | 'Micro' | null): string {
  switch (level) {
    case 'state':
      return 'State';
    case 'gridRegion':
      return 'Grid Region (ISO/RTO)';
    case 'cbsa':
      return cbsaType === 'Micro' ? 'Micro Cluster (CBSA)' : 'Metro Cluster (CBSA)';
    case 'ruccTier':
      return 'Urban / Rural Tier';
    case 'censusDivision':
      return 'Census Division';
    default:
      return 'Region';
  }
}

export const HoverTooltip: React.FC<HoverTooltipProps> = ({ target, activeIndicator }) => {
  if (!target) return null;

  const cardWidth = 310;
  const approxHeight = 285;
  const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 800;

  const left =
    target.x + 18 + cardWidth > winW - 12
      ? Math.max(12, target.x - cardWidth - 16)
      : target.x + 18;
  const top =
    target.y + 18 + approxHeight > winH - 12
      ? Math.max(12, target.y - approxHeight - 12)
      : target.y + 18;

  const indConfig = INDICATOR_BY_ID[activeIndicator];

  return (
    <div
      role="tooltip"
      data-testid="hover-tooltip"
      className="fixed z-50 pointer-events-none w-[310px] rounded-xl bg-white/95 backdrop-blur-md shadow-xl border border-slate-200/90 p-3 text-slate-800 transition-opacity duration-75"
      style={{ left, top }}
    >
      {target.kind === 'county' &&
        (() => {
          const c = target.county;
          const indVal = indConfig.getValue(c);
          const race = c.b26 ?? c.p24;
          const raceLabel = c.b26 ? `2026 ${c.b26.o}` : '2024 Presidential';
          const candStr = c.b26?.cands
            ? c.b26.cands.map((x) => `${x.n} (${x.p}): ${fmtNum(x.v)}`).join(' · ')
            : c.b26?.dists
              ? `${c.b26.dists} House districts aggregated`
              : undefined;

          const mwTot = c.mwT || 0;
          const opW = mwTot > 0 ? (c.mwO / mwTot) * 100 : 0;
          const conW = mwTot > 0 ? (c.mwC / mwTot) * 100 : 0;
          const planW = mwTot > 0 ? (c.mwP / mwTot) * 100 : 0;

          return (
            <div className="space-y-2">
              {target.excludedByFilter && (
                <div className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9.5px] font-medium text-amber-800 text-center">
                  Excluded by active Population / Density filter
                </div>
              )}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5">
                <div>
                  <div className="text-sm font-bold text-slate-900 leading-tight">
                    {c.n}, {c.s}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    FIPS {c.f} {c.reg ? `· Grid: ${c.reg} (${c.regM})` : `· ${c.regM}`}
                  </div>
                </div>
                {activeIndicator !== 'none' && (
                  <div className="shrink-0 text-right bg-slate-100 rounded-md px-2 py-1">
                    <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold">
                      {indConfig.shortLabel}
                    </div>
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      {indConfig.formatValue(indVal)}
                    </div>
                  </div>
                )}
              </div>

              <ElectionMiniBar demShare={race?.ds} label={raceLabel} sub={candStr} />

              <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-md px-2 py-1">
                <span className="text-slate-600">
                  22→26 House:{' '}
                  <strong
                    className={
                      c.sh2226 === null
                        ? 'text-slate-400'
                        : c.sh2226 >= 0
                          ? 'text-blue-700'
                          : 'text-red-700'
                    }
                  >
                    {fmtShift(c.sh2226)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  24→26:{' '}
                  <strong
                    className={
                      c.sh2426 === null
                        ? 'text-slate-400'
                        : c.sh2426 >= 0
                          ? 'text-blue-700'
                          : 'text-red-700'
                    }
                  >
                    {fmtShift(c.sh2426)}
                  </strong>
                </span>
              </div>

              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-amber-800">AI Data Center Power</span>
                  <span className="font-bold text-slate-900 tabular-nums">{fmtMw(c.mwT)}</span>
                </div>
                {mwTot > 0 ? (
                  <>
                    <div className="h-1.5 w-full rounded-full overflow-hidden bg-slate-100 flex">
                      <div className="bg-emerald-500" style={{ width: `${opW}%` }} />
                      <div className="bg-orange-500" style={{ width: `${conW}%` }} />
                      <div className="bg-sky-500" style={{ width: `${planW}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
                      <span>Op: {c.mwO.toFixed(0)} MW</span>
                      <span>Build: {c.mwC.toFixed(0)} MW</span>
                      <span>Plan: {c.mwP.toFixed(0)} MW</span>
                    </div>
                  </>
                ) : (
                  <div className="text-[10px] text-slate-400">
                    {c.bldg > 0 || c.atlasN > 0
                      ? `${c.bldg} IM3 buildings · ${c.atlasN} Atlas projects (MW undisclosed)`
                      : 'No reported data center capacity'}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-100 text-[10px] text-slate-600">
                <div>
                  <div className="text-slate-400">Pop</div>
                  <div className="font-semibold tabular-nums">{fmtNum(c.pop)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Income</div>
                  <div className="font-semibold tabular-nums">
                    {c.inc !== null && Number.isFinite(c.inc)
                      ? `$${Math.round(c.inc / 1000)}k`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Facilities</div>
                  <div className="font-semibold tabular-nums">
                    {c.bldg} bldg · {c.atlasN} proj
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {target.kind === 'region' &&
        (() => {
          const u = target.unit;
          const indVal = indConfig.getValue(u);
          const race = u.b26 ?? u.p24;
          const raceLabel = u.b26 ? `2026 ${u.b26.o}` : '2024 Presidential';
          const raceSub =
            race?.reportingCounties === 0 && race.t > 0
              ? `Statewide total (${fmtNum(race.t)} votes)`
              : race?.reportingCounties !== undefined
                ? `${race.reportingCounties} / ${u.countyCount} counties · ${fmtNum(race.t)} votes`
                : undefined;

          const mwTot = u.mwT || 0;
          const opW = mwTot > 0 ? (u.mwO / mwTot) * 100 : 0;
          const conW = mwTot > 0 ? (u.mwC / mwTot) * 100 : 0;
          const planW = mwTot > 0 ? (u.mwP / mwTot) * 100 : 0;
          const topHub = u.topCounties[0];

          return (
            <div className="space-y-2">
              {target.excludedByFilter && (
                <div className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9.5px] font-medium text-amber-800 text-center">
                  Excluded by active Population / Density filter
                </div>
              )}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5">
                <div className="min-w-0">
                  <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 mb-0.5">
                    {regionLevelBadge(u.level, u.cbsaType)}
                  </span>
                  <div className="text-sm font-bold text-slate-900 leading-tight truncate">
                    {u.name}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {u.countyCount.toLocaleString('en-US')} counties · {u.powerCountyCount} w/ power (
                    {u.dcCountyCount} w/ DC)
                  </div>
                </div>
                {activeIndicator !== 'none' && (
                  <div className="shrink-0 text-right bg-slate-100 rounded-md px-2 py-1">
                    <div className="text-[9px] uppercase tracking-wider text-slate-500 font-semibold max-w-[100px] truncate">
                      {indConfig.shortLabel}
                    </div>
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      {indConfig.formatValue(indVal)}
                    </div>
                  </div>
                )}
              </div>

              <ElectionMiniBar demShare={race?.ds} label={raceLabel} sub={raceSub} />

              <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-md px-2 py-1">
                <span className="text-slate-600">
                  22→26 House:{' '}
                  <strong
                    className={
                      u.sh2226 === null
                        ? 'text-slate-400'
                        : u.sh2226 >= 0
                          ? 'text-blue-700'
                          : 'text-red-700'
                    }
                  >
                    {fmtShift(u.sh2226)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  24→26:{' '}
                  <strong
                    className={
                      u.sh2426 === null
                        ? 'text-slate-400'
                        : u.sh2426 >= 0
                          ? 'text-blue-700'
                          : 'text-red-700'
                    }
                  >
                    {fmtShift(u.sh2426)}
                  </strong>
                </span>
              </div>

              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-amber-800">Aggregated AI Power</span>
                  <span className="font-bold text-slate-900 tabular-nums">{fmtMw(u.mwT)}</span>
                </div>
                {mwTot > 0 ? (
                  <>
                    <div className="h-1.5 w-full rounded-full overflow-hidden bg-slate-100 flex">
                      <div className="bg-emerald-500" style={{ width: `${opW}%` }} />
                      <div className="bg-orange-500" style={{ width: `${conW}%` }} />
                      <div className="bg-sky-500" style={{ width: `${planW}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
                      <span>Op: {fmtNum(u.mwO)} MW</span>
                      <span>Build: {fmtNum(u.mwC)} MW</span>
                      <span>Plan: {fmtNum(u.mwP)} MW</span>
                    </div>
                  </>
                ) : (
                  <div className="text-[10px] text-slate-400">
                    {u.bldg > 0 || u.atlasN > 0
                      ? `${u.bldg} IM3 buildings · ${u.atlasN} Atlas projects`
                      : 'No reported data center capacity'}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-100 text-[10px] text-slate-600">
                <div>
                  <div className="text-slate-400">Pop</div>
                  <div className="font-semibold tabular-nums">{fmtNum(u.pop)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Income</div>
                  <div className="font-semibold tabular-nums">
                    {u.inc !== null && Number.isFinite(u.inc)
                      ? `$${Math.round(u.inc / 1000)}k`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Facilities</div>
                  <div className="font-semibold tabular-nums">
                    {u.bldg} bldg · {u.atlasN} proj
                  </div>
                </div>
              </div>

              {topHub && mwTot > 0 && (
                <div className="text-[10px] text-amber-800 bg-amber-50/80 rounded px-2 py-1 truncate">
                  Top Hub: <strong>{topHub.n}, {topHub.s}</strong> ({fmtMw(topHub.mwT)})
                </div>
              )}
            </div>
          );
        })()}

      {target.kind === 'powerBubble' &&
        (() => {
          const c = target.county;
          const metricVal = c[target.metric];
          return (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2 border-b border-amber-100 pb-1.5">
                <div>
                  <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 mb-1">
                    Grid Power Hub
                  </span>
                  <div className="text-sm font-bold text-slate-900">
                    {c.n}, {c.s}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Grid Zone: {c.reg || c.regM} · {c.bldg} IM3 bldgs · {c.atlasN} Atlas projects
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[9px] text-amber-700 font-semibold">
                    {POWER_METRIC_LABELS[target.metric]}
                  </div>
                  <div className="text-sm font-extrabold text-amber-600 tabular-nums">
                    {Number.isFinite(metricVal) && metricVal >= 1000
                      ? `${(metricVal / 1000).toFixed(2)} GW`
                      : `${(Number.isFinite(metricVal) ? metricVal : 0).toFixed(1)} MW`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center bg-amber-50/70 rounded-lg p-1.5 text-[10px]">
                <div>
                  <div className="text-emerald-700 font-semibold">Operating</div>
                  <div className="font-bold text-slate-900 tabular-nums">{c.mwO.toFixed(0)} MW</div>
                </div>
                <div>
                  <div className="text-orange-700 font-semibold">Building</div>
                  <div className="font-bold text-slate-900 tabular-nums">{c.mwC.toFixed(0)} MW</div>
                </div>
                <div>
                  <div className="text-sky-700 font-semibold">Planned</div>
                  <div className="font-bold text-slate-900 tabular-nums">{c.mwP.toFixed(0)} MW</div>
                </div>
              </div>

              <ElectionMiniBar
                demShare={c.b26?.ds ?? c.p24?.ds}
                label={c.b26 ? `2026 ${c.b26.o}` : '2024 Presidential'}
                sub={
                  c.sh2226 !== null
                    ? `2022→2026 House shift: ${fmtShift(c.sh2226)} · Intensity: ${fmtNum(c.mwCap)} MW/100k`
                    : `Power intensity: ${fmtNum(c.mwCap)} MW per 100k residents`
                }
              />

              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-100 text-[10px] text-slate-600">
                <div>
                  <div className="text-slate-400">Pop</div>
                  <div className="font-semibold tabular-nums">{fmtNum(c.pop)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Income</div>
                  <div className="font-semibold tabular-nums">
                    {c.inc !== null && Number.isFinite(c.inc)
                      ? `$${Math.round(c.inc / 1000)}k`
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Total Power</div>
                  <div className="font-semibold tabular-nums">
                    {c.mwT.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {target.kind === 'atlasProject' &&
        (() => {
          const p = target.project;
          const c = target.county;
          const color = ATLAS_STATUS_COLORS[p.statusGroup];
          return (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: color }}
                    >
                      {p.statusGroup}
                    </span>
                    {p.statusDate && (
                      <span className="text-[10px] text-slate-400">as of {p.statusDate}</span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                    {p.name}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                <div>
                  <span className="text-slate-400">Operator: </span>
                  <span className="font-semibold text-slate-800">
                    {p.operator || 'Undisclosed'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Owner: </span>
                  <span className="font-semibold text-slate-800 truncate">{p.owner || '—'}</span>
                </div>
                {p.users && (
                  <div className="col-span-2 truncate">
                    <span className="text-slate-400">Tenants / Users: </span>
                    <span className="font-semibold text-slate-800">{p.users}</span>
                  </div>
                )}
                <div className="col-span-2">
                  <span className="text-slate-400">Location: </span>
                  <span className="font-medium text-slate-700">
                    {p.county ? `${p.county}, ${p.state}` : p.state || 'US'}
                  </span>
                </div>
              </div>

              {c && (
                <div className="bg-slate-50 rounded-md px-2 py-1.5 text-[10px] flex items-center justify-between border border-slate-100">
                  <span>
                    County {c.b26 ? `2026 ${c.b26.o}` : '2024 Pres'}:{' '}
                    <strong
                      className={
                        (c.b26?.ds ?? c.p24?.ds ?? 0.5) >= 0.5 ? 'text-blue-700' : 'text-red-700'
                      }
                    >
                      {fmtPct(c.b26?.ds ?? c.p24?.ds)} D
                    </strong>
                  </span>
                  <span className="font-semibold text-amber-700">{fmtMw(c.mwT)}</span>
                </div>
              )}
            </div>
          );
        })()}

      {(target.kind === 'im3Campus' ||
        target.kind === 'im3Building' ||
        target.kind === 'im3Point') &&
        (() => {
          const f = target.facility;
          const c = target.county;
          const isCampus = target.kind === 'im3Campus';
          const isPoint = target.kind === 'im3Point';
          return (
            <div className="space-y-2">
              <div className="border-b border-slate-100 pb-1.5">
                <span
                  className={`inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mb-1 ${
                    isCampus
                      ? 'bg-purple-100 text-purple-800'
                      : isPoint
                        ? 'bg-cyan-100 text-cyan-800'
                        : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {isCampus
                    ? 'IM3 Data Center Campus'
                    : isPoint
                      ? 'IM3 Point Facility'
                      : 'IM3 Data Center Building'}
                </span>
                <div className="text-xs font-bold text-slate-900 leading-snug">{f.name}</div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div>
                  <div className="text-[10px] text-slate-400">Operator</div>
                  <div className="font-semibold text-slate-800">{f.operator}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Footprint</div>
                  <div className="font-semibold text-slate-800 tabular-nums">
                    {f.sqft ? `${fmtNum(f.sqft)} sq ft` : 'Undisclosed'}
                  </div>
                </div>
                <div className="col-span-2 text-slate-600">
                  {f.county}, {f.state}{' '}
                  {c?.regM && c.regM !== 'Other / None' ? `· ${c.regM}` : ''}
                </div>
              </div>

              {c && (
                <div className="bg-slate-50 rounded-md px-2 py-1.5 text-[10px] flex items-center justify-between border border-slate-100">
                  <span>
                    Host County ({c.b26 ? '2026' : '2024'}):{' '}
                    <strong
                      className={
                        (c.b26?.ds ?? c.p24?.ds ?? 0.5) >= 0.5 ? 'text-blue-700' : 'text-red-700'
                      }
                    >
                      {fmtPct(c.b26?.ds ?? c.p24?.ds)} D
                    </strong>
                  </span>
                  <span className="font-semibold text-amber-700">{fmtMw(c.mwT)}</span>
                </div>
              )}
            </div>
          );
        })()}

      {target.kind === 'ballotMeasure' &&
        (() => {
          const m = target.measure;
          const yesPct = Number.isFinite(m.yesPct) ? m.yesPct * 100 : 0;
          return (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2 border-b border-rose-100 pb-1.5">
                <div>
                  <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 mb-1">
                    Nov 2026 Local Ballot Measure
                  </span>
                  <div className="text-sm font-bold text-slate-900">
                    {m.municipality}, {m.state}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">{m.title}</div>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                  {m.result.toUpperCase()}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold text-rose-700">
                    Anti-DC Restriction: {yesPct.toFixed(1)}% YES
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {fmtNum(m.yesVotes)} – {fmtNum(m.noVotes)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200">
                  <div className="h-full bg-rose-600" style={{ width: `${yesPct}%` }} />
                </div>
              </div>

              <div className="text-[11px] space-y-0.5">
                <div>
                  <span className="text-slate-400">Type / Cap: </span>
                  <span className="font-semibold text-slate-800">
                    {m.type} {m.powerCapMw ? `(${m.powerCapMw} MW cap)` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Target: </span>
                  <span className="font-semibold text-slate-800">{m.target}</span>
                </div>
                <div className="text-[10px] text-slate-500 pt-0.5 leading-snug">
                  <strong>Key Concerns:</strong> {m.concerns}
                  {m.distKm ? ` · ~${m.distKm} km from proposed site` : ''}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
