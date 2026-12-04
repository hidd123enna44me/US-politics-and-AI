import React, { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  Building2,
  ExternalLink,
  Globe2,
  MapPin,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import { ATLAS_STATUS_COLORS } from '../config/indicators';
import type { LoadedMapData } from '../hooks/useMapData';
import type { AggregatedUnitRecord, CountyRecord, ElectionRace, PinnedTarget } from '../types';

interface PinnedDetailDrawerProps {
  target: PinnedTarget | null;
  data: LoadedMapData;
  onClose: () => void;
  onDrillDownCounty: (fips: string) => void;
}

function fmtPct(v: number | null | undefined, decimals = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${(v * 100).toFixed(decimals)}%`;
}

function fmtShift(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const pp = v * 100;
  return `${pp >= 0 ? '+' : ''}${pp.toFixed(1)} pp`;
}

function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return Math.round(v).toLocaleString('en-US');
}

function fmtDec(v: number | null | undefined, decimals = 1, suffix = ''): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(decimals)}${suffix}`;
}

function fmtMw(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '0 MW';
  if (v >= 1000) return `${(v / 1000).toFixed(2)} GW`;
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`;
}

function getRaceNote(race: ElectionRace | null, totalCounties?: number): string | undefined {
  if (!race) return undefined;
  if (race.reportingCounties !== undefined && totalCounties !== undefined) {
    if (race.reportingCounties === 0 && race.t > 0) return 'Statewide';
    return `${race.reportingCounties}/${totalCounties} counties`;
  }
  if (race.dists) return `${race.dists} dists`;
  return undefined;
}

const RaceRow: React.FC<{ label: string; race: ElectionRace | null; note?: string }> = ({
  label,
  race,
  note,
}) => {
  if (!race || race.ds === null || !Number.isFinite(race.ds)) {
    return (
      <div className="flex items-center justify-between py-1.5 text-[11px] text-slate-400">
        <span>{label}</span>
        <span>Not reported</span>
      </div>
    );
  }
  const dPct = Math.max(0, Math.min(100, race.ds * 100));
  const rPct = 100 - dPct;
  return (
    <div className="py-1.5 space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-700">
          {label}
          {note ? <span className="text-slate-400 font-normal ml-1">({note})</span> : null}
        </span>
        <span className="tabular-nums font-bold">
          <span className={dPct >= 50 ? 'text-blue-700' : 'text-slate-600'}>
            {dPct.toFixed(1)}% D
          </span>
          <span className="text-slate-300 mx-1">/</span>
          <span className={rPct > 50 ? 'text-red-700' : 'text-slate-600'}>
            {rPct.toFixed(1)}% R
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full overflow-hidden bg-red-500/80 flex">
        <div className="h-full bg-blue-600" style={{ width: `${dPct}%` }} />
      </div>
      <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
        <span>
          D: {fmtNum(race.d)} · R: {fmtNum(race.r)}
        </span>
        <span>Total: {fmtNum(race.t)}</span>
      </div>
      {race.cands && race.cands.length > 0 && (
        <div className="text-[10px] text-slate-500 truncate">
          {race.cands.map((c) => `${c.n} (${c.p})`).join(' vs ')}
        </div>
      )}
    </div>
  );
};

function regionEyebrow(u: AggregatedUnitRecord): string {
  switch (u.level) {
    case 'state':
      return 'State Inspection';
    case 'gridRegion':
      return 'Grid Region Inspection';
    case 'cbsa':
      return u.cbsaType === 'Micro'
        ? 'Micro Cluster Inspection'
        : 'Metro Cluster Inspection';
    case 'ruccTier':
      return 'Urban / Rural Tier Inspection';
    case 'censusDivision':
      return 'Census Division Inspection';
  }
}

export const PinnedDetailDrawer: React.FC<PinnedDetailDrawerProps> = ({
  target,
  data,
  onClose,
  onDrillDownCounty,
}) => {
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [target]);

  if (!target) return null;

  const county: CountyRecord | undefined =
    target.kind === 'county'
      ? target.county
      : target.kind === 'region'
        ? undefined
        : target.county;

  const region: AggregatedUnitRecord | undefined =
    target.kind === 'region' ? target.unit : undefined;

  const countyProjects = county
    ? data.atlasProjects.filter((p) => p.fips === county.f)
    : [];
  const countyBallots = county
    ? data.ballotMeasures.filter((m) => m.fips === county.f)
    : [];

  return (
    <aside
      aria-label="Pinned Region Inspector"
      data-testid="pinned-detail-drawer"
      className="fixed top-16 right-3 bottom-3 z-30 w-[348px] max-w-[calc(100vw-24px)] flex flex-col rounded-2xl bg-white/95 backdrop-blur-md shadow-2xl border border-slate-200/90 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50/80">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
            {target.kind === 'county'
              ? 'County Inspection'
              : target.kind === 'region'
                ? regionEyebrow(target.unit)
                : target.kind === 'atlasProject'
                  ? 'Atlas AI Project'
                  : target.kind === 'ballotMeasure'
                    ? 'Nov 2026 Ballot Measure'
                    : target.kind === 'im3Campus'
                      ? 'IM3 Data Center Campus'
                      : target.kind === 'im3Point'
                        ? 'IM3 Point Facility'
                        : 'IM3 Facility Building'}
          </div>
          <h2 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
            {target.kind === 'county'
              ? `${target.county.n}, ${target.county.s}`
              : target.kind === 'region'
                ? target.unit.name
                : target.kind === 'atlasProject'
                  ? target.project.name
                  : target.kind === 'ballotMeasure'
                    ? `${target.measure.municipality}, ${target.measure.state}`
                    : target.facility.name}
          </h2>
          {county && (
            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">
                {county.n}, {county.s} · FIPS {county.f} · {county.regM}
              </span>
            </div>
          )}
          {region && (
            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
              <Globe2 className="w-3 h-3 text-slate-400 shrink-0" />
              <span>
                {region.countyCount.toLocaleString('en-US')} counties · {region.powerCountyCount} w/
                power ({region.dcCountyCount} w/ DC)
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer shrink-0"
          title="Close Inspector (Esc)"
          aria-label="Close Inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto thin-scroll p-4 space-y-4 text-xs">
        {/* Specific Selected Overlay Item Card */}
        {target.kind === 'atlasProject' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                style={{ backgroundColor: ATLAS_STATUS_COLORS[target.project.statusGroup] }}
              >
                {target.project.status}
              </span>
              {target.project.statusDate && (
                <span className="text-[10px] text-slate-500">
                  Updated {target.project.statusDate}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <div className="text-[10px] text-slate-400">Operator</div>
                <div className="font-semibold text-slate-800">
                  {target.project.operator || 'Undisclosed'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Owner</div>
                <div className="font-semibold text-slate-800">
                  {target.project.owner || 'Undisclosed'}
                </div>
              </div>
              {target.project.users && (
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-400">Tenants / Users</div>
                  <div className="font-semibold text-slate-800">{target.project.users}</div>
                </div>
              )}
              {target.project.devType && (
                <div>
                  <div className="text-[10px] text-slate-400">Dev Type</div>
                  <div className="font-medium text-slate-700">{target.project.devType}</div>
                </div>
              )}
              {target.project.opModel && (
                <div>
                  <div className="text-[10px] text-slate-400">Model</div>
                  <div className="font-medium text-slate-700">{target.project.opModel}</div>
                </div>
              )}
            </div>
            {target.project.url && (
              <a
                href={target.project.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline pt-1"
              >
                <span>Source Evidence</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {target.kind === 'ballotMeasure' && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-rose-900">{target.measure.title}</span>
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                {target.measure.result}
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-rose-800">
                  {fmtPct(target.measure.yesPct)} YES (Anti-DC Restriction)
                </span>
                <span className="tabular-nums text-slate-600">
                  {fmtNum(target.measure.yesVotes)} – {fmtNum(target.measure.noVotes)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200">
                <div
                  className="h-full bg-rose-600"
                  style={{ width: `${Math.max(0, Math.min(100, target.measure.yesPct * 100))}%` }}
                />
              </div>
            </div>
            <div className="text-[11px] space-y-1 text-slate-700">
              <div>
                <strong>Measure Type:</strong> {target.measure.type}
                {target.measure.powerCapMw ? ` (${target.measure.powerCapMw} MW cap)` : ''}
              </div>
              <div>
                <strong>Target Project:</strong> {target.measure.target}
              </div>
              <div>
                <strong>Concerns:</strong> {target.measure.concerns}
              </div>
              {target.measure.distKm && (
                <div>
                  <strong>Distance to Proposed Site:</strong> ~{target.measure.distKm} km
                </div>
              )}
            </div>
          </div>
        )}

        {(target.kind === 'im3Campus' ||
          target.kind === 'im3Building' ||
          target.kind === 'im3Point') && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-1.5 text-[11px]">
            <div>
              <strong>Operator:</strong> {target.facility.operator}
            </div>
            <div>
              <strong>Footprint:</strong>{' '}
              {target.facility.sqft ? `${fmtNum(target.facility.sqft)} sq ft` : 'Undisclosed'}
            </div>
            <div>
              <strong>Coordinates:</strong> {target.facility.lat.toFixed(4)},{' '}
              {target.facility.lon.toFixed(4)}
            </div>
          </div>
        )}

        {/* Aggregated Region Profile */}
        {region && (
          <>
            {/* Top Constituent Counties (Drill-Down) */}
            {region.topCounties.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-100">
                  <span>Top Constituent Counties</span>
                  <span className="text-[9px] font-normal normal-case text-slate-400">
                    Click to drill down
                  </span>
                </div>
                <div className="space-y-1">
                  {region.topCounties.map((tc, idx) => (
                    <button
                      key={tc.f}
                      type="button"
                      data-testid={`drilldown-county-${tc.f}`}
                      onClick={() => onDrillDownCounty(tc.f)}
                      className="w-full text-left rounded-lg border border-slate-200/80 bg-slate-50/70 hover:bg-amber-50/80 hover:border-amber-300 px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer transition group"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span>
                            {tc.n}, {tc.s}
                          </span>
                          <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-amber-600 shrink-0" />
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          FIPS {tc.f} · {tc.bldg} IM3 bldg · {tc.atlasN} Atlas proj
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-bold text-amber-800 tabular-nums text-[11px]">
                        {fmtMw(tc.mwT)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Aggregated Election Returns & Swings */}
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-100">
                <Vote className="w-3.5 h-3.5 text-blue-600" />
                <span>Aggregated Election Returns</span>
              </div>
              <div className="divide-y divide-slate-100">
                <RaceRow
                  label="2026 U.S. House"
                  race={region.h26}
                  note={getRaceNote(region.h26, region.countyCount)}
                />
                <RaceRow
                  label="2026 U.S. Senate"
                  race={region.s26}
                  note={getRaceNote(region.s26, region.countyCount)}
                />
                <RaceRow
                  label="2026 Governor"
                  race={region.g26}
                  note={getRaceNote(region.g26, region.countyCount)}
                />
                <RaceRow
                  label="2024 Presidential"
                  race={region.p24}
                  note={getRaceNote(region.p24, region.countyCount)}
                />
                <RaceRow
                  label="2022 U.S. House"
                  race={region.h22}
                  note={getRaceNote(region.h22, region.countyCount)}
                />
                <RaceRow
                  label="2020 Presidential"
                  race={region.p20}
                  note={getRaceNote(region.p20, region.countyCount)}
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-2 text-center">
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">22→26 House</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(region.sh2226)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">24→26 Mid</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(region.sh2426)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">20→24 Pres</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(region.sh2024)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">2026 Turnout</span>
                  <strong className="tabular-nums text-slate-800">{fmtPct(region.turn26)}</strong>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">24 Pres Turnout</span>
                  <strong className="tabular-nums text-slate-800">{fmtPct(region.turn24)}</strong>
                </div>
              </div>
            </div>

            {/* Aggregated AI Power & Facilities */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>AI Power & Facilities</span>
                </div>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  {region.code}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-amber-50/50 rounded-xl p-2.5 border border-amber-100">
                <div>
                  <div className="text-[10px] text-slate-500">Total Capacity</div>
                  <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {fmtMw(region.mwT)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">MW / 100k Pop</div>
                  <div className="text-sm font-bold text-amber-800 tabular-nums">
                    {fmtNum(region.mwCap)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-700">Operating</div>
                  <div className="font-bold tabular-nums">{fmtMw(region.mwO)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-orange-700">In Construction</div>
                  <div className="font-bold tabular-nums">{fmtMw(region.mwC)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-sky-700">Planned Pipeline</div>
                  <div className="font-bold tabular-nums">{fmtMw(region.mwP)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">IM3 / Atlas / Ballots</div>
                  <div className="font-bold tabular-nums">
                    {fmtNum(region.bldg)} bldg · {fmtNum(region.atlasN)} proj ·{' '}
                    {fmtNum(region.ballotN)} ban
                  </div>
                </div>
              </div>
            </div>

            {/* Socioeconomic, Grid & Environmental Profile */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Socioeconomic, Grid & Environment</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Population</div>
                  <div className="font-bold tabular-nums">{fmtNum(region.pop)}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Median Income</div>
                  <div className="font-bold tabular-nums">
                    {region.inc !== null && Number.isFinite(region.inc)
                      ? `$${fmtNum(region.inc)}`
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Res. / Ind. Elec Rate</div>
                  <div className="font-bold tabular-nums">
                    {fmtDec(region.elecRes, 1, '¢')} / {fmtDec(region.elecInd, 1, '¢')}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Grid CO₂ / Clean %</div>
                  <div className="font-bold tabular-nums">
                    {fmtNum(region.co2Rate)} lb · {fmtDec(region.renPct, 0, '%')}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Elec Rate Growth (21–25)</div>
                  <div className="font-bold tabular-nums">{fmtDec(region.elecResChg, 1, '%')}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Drought Exposure (D1–D4)</div>
                  <div className="font-bold tabular-nums">{fmtDec(region.droughtD1, 1, '%')}</div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* County Context Sections */}
        {county && (
          <>
            {/* Multi-cycle Elections Table */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-100">
                <Vote className="w-3.5 h-3.5 text-blue-600" />
                <span>Election Returns & Swings</span>
              </div>
              <div className="divide-y divide-slate-100">
                <RaceRow
                  label="2026 U.S. House"
                  race={county.h26}
                  note={county.h26?.dists ? `${county.h26.dists} dists` : 'Provisional'}
                />
                <RaceRow label="2026 U.S. Senate" race={county.s26} />
                <RaceRow label="2026 Governor" race={county.g26} />
                <RaceRow label="2024 Presidential" race={county.p24} />
                <RaceRow label="2022 U.S. House" race={county.h22} />
                <RaceRow label="2020 Presidential" race={county.p20} />
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-2 text-center">
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">22→26 House</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(county.sh2226)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">24→26 Mid</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(county.sh2426)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
                  <div className="text-[9px] text-slate-400 uppercase">20→24 Pres</div>
                  <div className="text-[11px] font-bold tabular-nums text-slate-800">
                    {fmtShift(county.sh2024)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">2026 Turnout</span>
                  <strong className="tabular-nums text-slate-800">{fmtPct(county.turn26)}</strong>
                </div>
                <div className="bg-slate-50 rounded-lg p-1.5 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">24 Pres Turnout</span>
                  <strong className="tabular-nums text-slate-800">{fmtPct(county.turn24)}</strong>
                </div>
              </div>
            </div>

            {/* Power Capacity & Infrastructure */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>AI Power & Facilities</span>
                </div>
                {county.reg && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                    {county.reg}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-amber-50/50 rounded-xl p-2.5 border border-amber-100">
                <div>
                  <div className="text-[10px] text-slate-500">Total Capacity</div>
                  <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {county.mwT.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">MW / 100k Pop</div>
                  <div className="text-sm font-bold text-amber-800 tabular-nums">
                    {fmtNum(county.mwCap)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-700">Operating</div>
                  <div className="font-bold tabular-nums">{county.mwO.toFixed(1)} MW</div>
                </div>
                <div>
                  <div className="text-[10px] text-orange-700">In Construction</div>
                  <div className="font-bold tabular-nums">{county.mwC.toFixed(1)} MW</div>
                </div>
                <div>
                  <div className="text-[10px] text-sky-700">Planned Pipeline</div>
                  <div className="font-bold tabular-nums">{county.mwP.toFixed(1)} MW</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">IM3 Buildings</div>
                  <div className="font-bold tabular-nums">
                    {county.bldg} ({county.ops} ops)
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Nearest DC</div>
                  <div className="font-bold tabular-nums">{fmtDec(county.nearestDcKm, 1, ' km')}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Campuses / Pts</div>
                  <div className="font-bold tabular-nums">
                    {county.campN} camp · {county.im3Pts} pt
                  </div>
                </div>
              </div>
            </div>

            {/* Demographics, Grid & Environment */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>County Demographics (Census)</span>
                </div>
                <span className="text-[9px] font-semibold normal-case text-slate-400">
                  {county.urbanClass} (RUCC {county.rucc})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Population</div>
                  <div className="font-bold tabular-nums">{fmtNum(county.pop)}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Median Income</div>
                  <div className="font-bold tabular-nums">
                    {county.inc !== null && Number.isFinite(county.inc)
                      ? `$${fmtNum(county.inc)}`
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Pop Growth (20–22)</div>
                  <div className="font-bold tabular-nums">
                    {county.popG !== null && Number.isFinite(county.popG)
                      ? `${county.popG >= 0 ? '+' : ''}${county.popG}%`
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Poverty Rate</div>
                  <div className="font-bold tabular-nums">
                    {county.pov !== null && Number.isFinite(county.pov)
                      ? `${county.pov}%`
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">Res. / Ind. Elec</div>
                  <div className="font-bold tabular-nums">
                    {fmtDec(county.elecRes, 1, '¢')} / {fmtDec(county.elecInd, 1, '¢')}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[10px] text-slate-400">CO₂ / Clean / Drought</div>
                  <div className="font-bold tabular-nums">
                    {fmtNum(county.co2Rate)} · {fmtDec(county.renPct, 0, '%')} ·{' '}
                    {fmtDec(county.droughtD1, 0, '%')}
                  </div>
                </div>
              </div>
            </div>

            {/* Host County Ballot Measures */}
            {countyBallots.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  Local 2026 Ballot Measures ({countyBallots.length})
                </div>
                {countyBallots.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg bg-rose-50 border border-rose-100 p-2 text-[11px]"
                  >
                    <div className="font-bold text-rose-900">
                      {m.municipality}: {m.title}
                    </div>
                    <div className="text-rose-700">
                      {fmtPct(m.yesPct)} YES ({m.result}) · {m.target}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Host County Atlas AI Projects */}
            {countyProjects.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Atlas AI Projects in County ({countyProjects.length})
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto thin-scroll">
                  {countyProjects.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg border border-slate-100 bg-slate-50 px-2 py-1.5 text-[11px] flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {p.operator || p.owner || 'Undisclosed'}
                        </div>
                      </div>
                      <span
                        className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: ATLAS_STATUS_COLORS[p.statusGroup] }}
                      >
                        {p.statusGroup}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {target.kind !== 'county' && (
              <button
                type="button"
                onClick={() => onDrillDownCounty(county.f)}
                className="w-full py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer transition"
              >
                Inspect Full County Profile
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
