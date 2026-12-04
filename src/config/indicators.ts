import {
  interpolateBrBG,
  interpolatePRGn,
  interpolatePuBuGn,
  interpolateRdBu,
  interpolateViridis,
  interpolateYlGnBu,
  interpolateYlOrRd,
} from 'd3-scale-chromatic';
import type { LoadedMapData } from '../hooks/useMapData';
import type {
  AnalysisLevel,
  AtlasStatusGroup,
  ChoroplethIndicatorId,
  GeoUnitBase,
  PowerMetricId,
} from '../types';
import { getUnitsForLevel, isCountyRecord } from '../utils/aggregation';

export type IndicatorGroup =
  | '2026 Midterms'
  | 'Electoral Shifts'
  | 'Historical Baselines'
  | 'Turnout & Participation'
  | 'Data Center Infrastructure'
  | 'AI Adoption & Usage'
  | 'Grid, Energy & Environment'
  | 'Demographics & Economy'
  | 'Neutral';

export const INDICATOR_GROUPS: IndicatorGroup[] = [
  '2026 Midterms',
  'Electoral Shifts',
  'Historical Baselines',
  'Turnout & Participation',
  'Data Center Infrastructure',
  'AI Adoption & Usage',
  'Grid, Energy & Environment',
  'Demographics & Economy',
  'Neutral',
];

export type IndicatorScaleType = 'diverging' | 'sequential' | 'log' | 'neutral';

export interface IndicatorConfig {
  id: ChoroplethIndicatorId;
  label: string;
  shortLabel: string;
  group: IndicatorGroup;
  description: string;
  unit: string;
  scaleType: IndicatorScaleType;
  precision: number;
  source: string;
  coverageKey: string;
  domain: [number, number];
  levelDomains?: Partial<Record<AnalysisLevel, [number, number]>>;
  legendTicks: { value: number; label: string }[];
  levelLegendTicks?: Partial<Record<AnalysisLevel, { value: number; label: string }[]>>;
  missingLabel: string;
  higherIsBetter?: boolean;
  countyOnly?: boolean;
  logMultiplier?: number;
  getValue: (u: GeoUnitBase) => number | null;
  getColor: (val: number | null, domainOverride?: [number, number]) => string;
  formatValue: (val: number | null) => string;
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function isBadNum(val: number | null | undefined): val is null | undefined {
  return val === null || val === undefined || !Number.isFinite(val);
}

// Diverging Republican Red (0) -> Neutral -> Democratic Blue (1)
function politicalColor(
  val: number | null,
  domain: [number, number] = [0.2, 0.8],
): string {
  if (isBadNum(val)) return '#e2e8f0';
  const [min, max] = domain;
  const span = max - min || 1;
  const t = clamp01((val - min) / span);
  return interpolateRdBu(t);
}

// Diverging centered or symmetric shift color (default RdBu; PRGn/BrBG for non-partisan metrics)
function shiftColor(
  val: number | null,
  domain: [number, number] = [-0.12, 0.12],
  interp: (t: number) => string = interpolateRdBu,
): string {
  if (isBadNum(val)) return '#e2e8f0';
  const [min, max] = domain;
  const span = max - min || 1;
  const t = clamp01((val - min) / span);
  return interp(t);
}

function sequentialColor(
  val: number | null,
  domain: [number, number],
  interp: (t: number) => string,
  logScale = false,
  logMul = 1,
  invert = false,
): string {
  if (isBadNum(val)) return '#e2e8f0';
  const [min, max] = domain;
  if (logScale) {
    if (val <= 0) return '#f1f5f9';
    const denom = Math.log10(Math.max(1e-6, max * logMul + 1));
    const rawT = clamp01(Math.log10(val * logMul + 1) / denom);
    return interp(invert ? 1 - rawT : rawT);
  }
  const span = max - min || 1;
  const rawT = clamp01((val - min) / span);
  return interp(invert ? 1 - rawT : rawT);
}

function fmtPctRatio(val: number | null, suffix = '', decimals = 1): string {
  if (isBadNum(val)) return 'N/A';
  return `${(val * 100).toFixed(decimals)}%${suffix}`;
}

function fmtSignedPp(val: number | null, decimals = 1): string {
  if (isBadNum(val)) return 'N/A';
  const pp = val * 100;
  return `${pp >= 0 ? '+' : ''}${pp.toFixed(decimals)} pp`;
}

function fmtSignedPct(val: number | null, decimals = 1): string {
  if (isBadNum(val)) return 'N/A';
  return `${val >= 0 ? '+' : ''}${val.toFixed(decimals)}%`;
}

function fmtSignedRatioPct(val: number | null, decimals = 1): string {
  if (isBadNum(val)) return 'N/A';
  const pct = val * 100;
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(decimals)}%`;
}

export const INDICATORS: IndicatorConfig[] = [
  // ===================== 1. 2026 Midterms =====================
  {
    id: 'b26_ds',
    label: '2026 Midterms (All: House/Sen/Gov)',
    shortLabel: '2026 Midterms (All Available)',
    group: '2026 Midterms',
    description:
      'Provisional Nov 2026 Democratic two-party share using House where available, falling back to Senate or Governor.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 County Canvass Snapshots',
    coverageKey: 'b26',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.35, label: '65% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.65, label: '65% D' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'No Nov 2026 canvass yet',
    getValue: (u) => u.b26?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'h26_ds',
    label: '2026 U.S. House Two-Party Share',
    shortLabel: '2026 U.S. House',
    group: '2026 Midterms',
    description: 'Aggregated Democratic two-party share in Nov 2026 U.S. House races.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 House Canvass',
    coverageKey: 'h26',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'Not yet reported in snapshot',
    getValue: (u) => u.h26?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 's26_ds',
    label: '2026 U.S. Senate Two-Party Share',
    shortLabel: '2026 U.S. Senate',
    group: '2026 Midterms',
    description: 'Democratic two-party share in 2026 U.S. Senate regular & special elections.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 Senate Canvass',
    coverageKey: 's26',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'No 2026 Senate race or pending canvass',
    getValue: (u) => u.s26?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'g26_ds',
    label: '2026 Governor Two-Party Share',
    shortLabel: '2026 Governor',
    group: '2026 Midterms',
    description: 'Democratic two-party share in 2026 Gubernatorial contests (e.g., OH, AZ, PA, GA, TX).',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 Governor Canvass',
    coverageKey: 'g26',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'No 2026 Governor race or pending canvass',
    getValue: (u) => u.g26?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'margin26',
    label: '2026 Midterm Margin (D − R pp)',
    shortLabel: '2026 Margin (D−R)',
    group: '2026 Midterms',
    description: 'Two-party Democratic minus Republican margin in 2026 best available midterm contest.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 Canvass',
    coverageKey: 'margin26',
    domain: [-0.6, 0.6],
    legendTicks: [
      { value: -0.6, label: 'R+60' },
      { value: 0, label: 'Even' },
      { value: 0.6, label: 'D+60' },
    ],
    missingLabel: 'No 2026 return',
    getValue: (u) => u.margin26 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.6, 0.6], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'splitHS26',
    label: '2026 Ticket Split: House − Senate',
    shortLabel: '2026 House−Senate Split',
    group: '2026 Midterms',
    description: 'Difference between 2026 U.S. House and U.S. Senate Democratic two-party share.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 House & Senate Canvass',
    coverageKey: 'splitHS26',
    domain: [-0.1, 0.1],
    legendTicks: [
      { value: -0.1, label: '-10pp' },
      { value: 0, label: '0pp' },
      { value: 0.1, label: '+10pp' },
    ],
    missingLabel: 'Requires both House & Senate 2026',
    getValue: (u) => u.splitHS26 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.1, 0.1], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'splitHG26',
    label: '2026 Ticket Split: House − Governor',
    shortLabel: '2026 House−Gov Split',
    group: '2026 Midterms',
    description: 'Difference between 2026 U.S. House and Governor Democratic two-party share.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map Nov 2026 House & Gov Canvass',
    coverageKey: 'splitHG26',
    domain: [-0.1, 0.1],
    legendTicks: [
      { value: -0.1, label: '-10pp' },
      { value: 0, label: '0pp' },
      { value: 0.1, label: '+10pp' },
    ],
    missingLabel: 'Requires both House & Governor 2026',
    getValue: (u) => u.splitHG26 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.1, 0.1], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },

  // ===================== 2. Electoral Shifts =====================
  {
    id: 'sh2226',
    label: '2022 → 2026 U.S. House Shift (Dem pp)',
    shortLabel: '2022→2026 House Shift',
    group: 'Electoral Shifts',
    description:
      'Change in Democratic two-party House share between 2022 and 2026 (excludes uncontested races).',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'ExJtac/v-map 2022 & 2026 House Returns',
    coverageKey: 'sh2226',
    domain: [-0.12, 0.12],
    legendTicks: [
      { value: -0.12, label: '-12pp (R+)' },
      { value: 0, label: '0pp' },
      { value: 0.12, label: '+12pp (D+)' },
    ],
    missingLabel: 'Uncontested or missing 2022/2026 pair',
    getValue: (u) => u.sh2226 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.12, 0.12], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'sh2426',
    label: '2024 Pres → 2026 Midterm Shift (Dem pp)',
    shortLabel: '2024→2026 Swing',
    group: 'Electoral Shifts',
    description: 'Change from 2024 Presidential baseline to 2026 Best Available Midterm share.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: '2024 Pres & ExJtac/v-map 2026 Canvass',
    coverageKey: 'sh2426',
    domain: [-0.12, 0.12],
    legendTicks: [
      { value: -0.12, label: '-12pp (R+)' },
      { value: 0, label: '0pp' },
      { value: 0.12, label: '+12pp (D+)' },
    ],
    missingLabel: 'Pending 2026 return',
    getValue: (u) => u.sh2426 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.12, 0.12], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'sh2024',
    label: '2020 → 2024 Presidential Shift (Dem pp)',
    shortLabel: '2020→2024 Pres Shift',
    group: 'Electoral Shifts',
    description: 'Nationwide shift between the 2020 and 2024 Presidential elections.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'County Presidential Returns (2020, 2024)',
    coverageKey: 'sh2024',
    domain: [-0.1, 0.1],
    legendTicks: [
      { value: -0.1, label: '-10pp (R+)' },
      { value: 0, label: '0pp' },
      { value: 0.1, label: '+10pp (D+)' },
    ],
    missingLabel: 'Alaska reported statewide/by district',
    getValue: (u) => u.sh2024 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.1, 0.1], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'splitH22P20',
    label: '2022 House − 2020 Pres Split (pp)',
    shortLabel: '2022 House−2020 Pres',
    group: 'Electoral Shifts',
    description: 'Difference between 2022 U.S. House and 2020 Presidential Democratic two-party share.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'MEDSL 2020 Pres & 2022 House Returns',
    coverageKey: 'splitH22P20',
    domain: [-0.1, 0.1],
    legendTicks: [
      { value: -0.1, label: '-10pp' },
      { value: 0, label: '0pp' },
      { value: 0.1, label: '+10pp' },
    ],
    missingLabel: 'Requires both 2020 Pres & 2022 House',
    getValue: (u) => u.splitH22P20 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.1, 0.1], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },

  // ===================== 3. Historical Baselines =====================
  {
    id: 'p24_ds',
    label: '2024 Presidential Two-Party Share (Full US)',
    shortLabel: '2024 Presidential',
    group: 'Historical Baselines',
    description: 'Complete nationwide baseline two-party Democratic share in November 2024.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'County Presidential Returns 2024',
    coverageKey: 'p24',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'District-level state (AK) / apportioned CT',
    getValue: (u) => u.p24?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'p20_ds',
    label: '2020 Presidential Two-Party Share',
    shortLabel: '2020 Presidential',
    group: 'Historical Baselines',
    description: 'Baseline two-party Democratic share in the November 2020 Presidential election.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'MEDSL / County Presidential Returns 2020',
    coverageKey: 'p20',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'District-level state (AK)',
    getValue: (u) => u.p20?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'h22_ds',
    label: '2022 U.S. House Two-Party Share',
    shortLabel: '2022 U.S. House',
    group: 'Historical Baselines',
    description: 'Baseline Democratic two-party share in the 2022 midterm U.S. House elections.',
    unit: '% D',
    scaleType: 'diverging',
    precision: 1,
    source: 'MEDSL / ExJtac/v-map 2022 House',
    coverageKey: 'h22',
    domain: [0.2, 0.8],
    legendTicks: [
      { value: 0.2, label: '80% R' },
      { value: 0.5, label: '50/50' },
      { value: 0.8, label: '80% D' },
    ],
    missingLabel: 'No data',
    getValue: (u) => u.h22?.ds ?? null,
    getColor: (v, d) => politicalColor(v, d ?? [0.2, 0.8]),
    formatValue: (v) => fmtPctRatio(v, ' D', 1),
  },
  {
    id: 'margin24',
    label: '2024 Presidential Margin (D − R pp)',
    shortLabel: '2024 Pres Margin (D−R)',
    group: 'Historical Baselines',
    description: 'Democratic minus Republican two-party margin in the 2024 Presidential election.',
    unit: 'pp',
    scaleType: 'diverging',
    precision: 1,
    source: 'County Presidential Returns 2024',
    coverageKey: 'margin24',
    domain: [-0.6, 0.6],
    legendTicks: [
      { value: -0.6, label: 'R+60' },
      { value: 0, label: 'Even' },
      { value: 0.6, label: 'D+60' },
    ],
    missingLabel: 'District-level state (AK)',
    getValue: (u) => u.margin24 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.6, 0.6], interpolateRdBu),
    formatValue: (v) => fmtSignedPp(v, 1),
  },
  {
    id: 'comp24',
    label: '2024 Electoral Competitiveness (1 − |Margin|)',
    shortLabel: '2024 Competitiveness',
    group: 'Historical Baselines',
    description: 'Closeness of the 2024 Presidential contest (100% = exact 50/50 tie, lower = landslide).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'Derived from 2024 Presidential Returns',
    coverageKey: 'comp24',
    domain: [0.2, 1.0],
    legendTicks: [
      { value: 0.2, label: '20% (Safe)' },
      { value: 0.6, label: '60%' },
      { value: 1.0, label: '100% (Toss-up)' },
    ],
    missingLabel: 'No 2024 Pres county return',
    higherIsBetter: true,
    getValue: (u) => u.comp24 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.2, 1.0], interpolateYlOrRd, false),
    formatValue: (v) => fmtPctRatio(v, '', 1),
  },

  // ===================== 4. Turnout & Participation =====================
  {
    id: 'turn26',
    label: '2026 Midterm Turnout (Votes / 18+ VAP)',
    shortLabel: '2026 Midterm Turnout',
    group: 'Turnout & Participation',
    description: 'Total 2026 best-available ballots cast divided by Census 18+ Voting Age Population.',
    unit: '% VAP',
    scaleType: 'sequential',
    precision: 1,
    source: 'ExJtac/v-map 2026 & Census CC-EST2023 VAP',
    coverageKey: 'turn26',
    domain: [0.25, 0.7],
    legendTicks: [
      { value: 0.25, label: '25%' },
      { value: 0.48, label: '48%' },
      { value: 0.7, label: '70%+' },
    ],
    missingLabel: 'No 2026 return',
    higherIsBetter: true,
    getValue: (u) => u.turn26 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.25, 0.7], interpolateYlGnBu, false),
    formatValue: (v) => fmtPctRatio(v, ' VAP', 1),
  },
  {
    id: 'turn24',
    label: '2024 Presidential Turnout (Votes / 18+ VAP)',
    shortLabel: '2024 Pres Turnout',
    group: 'Turnout & Participation',
    description: 'Total 2024 Presidential ballots cast divided by Census 18+ Voting Age Population.',
    unit: '% VAP',
    scaleType: 'sequential',
    precision: 1,
    source: '2024 Pres Returns & Census CC-EST2023 VAP',
    coverageKey: 'turn24',
    domain: [0.35, 0.85],
    legendTicks: [
      { value: 0.35, label: '35%' },
      { value: 0.6, label: '60%' },
      { value: 0.85, label: '85%+' },
    ],
    missingLabel: 'No 2024 Pres county return',
    higherIsBetter: true,
    getValue: (u) => u.turn24 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.35, 0.85], interpolateYlGnBu, false),
    formatValue: (v) => fmtPctRatio(v, ' VAP', 1),
  },
  {
    id: 'turn22',
    label: '2022 Midterm Turnout (House Votes / 18+ VAP)',
    shortLabel: '2022 Midterm Turnout',
    group: 'Turnout & Participation',
    description: 'Total 2022 U.S. House ballots cast divided by Census 18+ Voting Age Population.',
    unit: '% VAP',
    scaleType: 'sequential',
    precision: 1,
    source: 'MEDSL 2022 House & Census CC-EST2023 VAP',
    coverageKey: 'turn22',
    domain: [0.25, 0.7],
    legendTicks: [
      { value: 0.25, label: '25%' },
      { value: 0.48, label: '48%' },
      { value: 0.7, label: '70%+' },
    ],
    missingLabel: 'No 2022 House return',
    higherIsBetter: true,
    getValue: (u) => u.turn22 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.25, 0.7], interpolateYlGnBu, false),
    formatValue: (v) => fmtPctRatio(v, ' VAP', 1),
  },
  {
    id: 'turn20',
    label: '2020 Presidential Turnout (Votes / 18+ VAP)',
    shortLabel: '2020 Pres Turnout',
    group: 'Turnout & Participation',
    description: 'Total 2020 Presidential ballots cast divided by Census 18+ Voting Age Population.',
    unit: '% VAP',
    scaleType: 'sequential',
    precision: 1,
    source: 'MEDSL 2020 Pres & Census CC-EST2023 VAP',
    coverageKey: 'turn20',
    domain: [0.35, 0.85],
    legendTicks: [
      { value: 0.35, label: '35%' },
      { value: 0.6, label: '60%' },
      { value: 0.85, label: '85%+' },
    ],
    missingLabel: 'No 2020 Pres county return',
    higherIsBetter: true,
    getValue: (u) => u.turn20 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.35, 0.85], interpolateYlGnBu, false),
    formatValue: (v) => fmtPctRatio(v, ' VAP', 1),
  },
  {
    id: 'turnChg2226',
    label: '2022 → 2026 House Vote Volume Change (%)',
    shortLabel: '2022→2026 Vote Volume Chg',
    group: 'Turnout & Participation',
    description: 'Relative percentage change in total U.S. House ballots cast from 2022 to 2026.',
    unit: '%',
    scaleType: 'diverging',
    precision: 1,
    source: 'MEDSL 2022 & ExJtac/v-map 2026 House',
    coverageKey: 'turnChg2226',
    domain: [-0.25, 0.25],
    legendTicks: [
      { value: -0.25, label: '-25%' },
      { value: 0, label: '0%' },
      { value: 0.25, label: '+25%' },
    ],
    missingLabel: 'Requires matched 2022 & 2026 House totals',
    getValue: (u) => u.turnChg2226 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.25, 0.25], interpolatePRGn),
    formatValue: (v) => fmtSignedRatioPct(v, 1),
  },
  {
    id: 'turnChg2024',
    label: '2020 → 2024 Pres Vote Volume Change (%)',
    shortLabel: '2020→2024 Vote Volume Chg',
    group: 'Turnout & Participation',
    description: 'Relative percentage change in total Presidential ballots cast from 2020 to 2024.',
    unit: '%',
    scaleType: 'diverging',
    precision: 1,
    source: '2020 & 2024 Presidential Returns',
    coverageKey: 'turnChg2024',
    domain: [-0.15, 0.15],
    legendTicks: [
      { value: -0.15, label: '-15%' },
      { value: 0, label: '0%' },
      { value: 0.15, label: '+15%' },
    ],
    missingLabel: 'Requires matched 2020 & 2024 Pres totals',
    getValue: (u) => u.turnChg2024 ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-0.15, 0.15], interpolatePRGn),
    formatValue: (v) => fmtSignedRatioPct(v, 1),
  },

  // ===================== 5. Data Center Infrastructure =====================
  {
    id: 'mwT',
    label: 'AI Data Center Capacity (Total MW, Log)',
    shortLabel: 'Data Center MW (Log)',
    group: 'Data Center Infrastructure',
    description: 'Log-scaled total operating, in-construction, and planned MW capacity.',
    unit: 'MW',
    scaleType: 'log',
    precision: 1,
    source: 'Johns Hopkins ICARUS / NREL Speed2Power',
    coverageKey: 'countyCount',
    domain: [0, 12500],
    levelDomains: {
      state: [0, 45000],
      gridRegion: [0, 75000],
      cbsa: [0, 32000],
    },
    legendTicks: [
      { value: 0, label: '0 MW' },
      { value: 100, label: '100 MW' },
      { value: 1000, label: '1 GW' },
      { value: 12000, label: '12 GW' },
    ],
    levelLegendTicks: {
      state: [
        { value: 0, label: '0 MW' },
        { value: 1000, label: '1 GW' },
        { value: 10000, label: '10 GW' },
        { value: 45000, label: '45 GW' },
      ],
      gridRegion: [
        { value: 0, label: '0 MW' },
        { value: 1000, label: '1 GW' },
        { value: 15000, label: '15 GW' },
        { value: 75000, label: '75 GW' },
      ],
      cbsa: [
        { value: 0, label: '0 MW' },
        { value: 500, label: '500 MW' },
        { value: 5000, label: '5 GW' },
        { value: 32000, label: '32 GW' },
      ],
    },
    missingLabel: '0 MW reported',
    getValue: (u) => u.mwT,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 12500], interpolateYlOrRd, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 MW'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`,
  },
  {
    id: 'mwO',
    label: 'Operating Data Center Capacity (MW, Log)',
    shortLabel: 'Operating Capacity (MW)',
    group: 'Data Center Infrastructure',
    description: 'Log-scaled currently operating data center power capacity in MW.',
    unit: 'MW',
    scaleType: 'log',
    precision: 1,
    source: 'Johns Hopkins ICARUS / NREL Speed2Power',
    coverageKey: 'countyCount',
    domain: [0, 6000],
    levelDomains: {
      state: [0, 10000],
      gridRegion: [0, 15000],
      cbsa: [0, 10000],
    },
    legendTicks: [
      { value: 0, label: '0 MW' },
      { value: 100, label: '100 MW' },
      { value: 1000, label: '1 GW' },
      { value: 6000, label: '6 GW' },
    ],
    levelLegendTicks: {
      state: [
        { value: 0, label: '0 MW' },
        { value: 500, label: '500 MW' },
        { value: 3000, label: '3 GW' },
        { value: 10000, label: '10 GW' },
      ],
      gridRegion: [
        { value: 0, label: '0 MW' },
        { value: 500, label: '500 MW' },
        { value: 5000, label: '5 GW' },
        { value: 15000, label: '15 GW' },
      ],
      cbsa: [
        { value: 0, label: '0 MW' },
        { value: 500, label: '500 MW' },
        { value: 3000, label: '3 GW' },
        { value: 10000, label: '10 GW' },
      ],
    },
    missingLabel: '0 MW operating',
    getValue: (u) => u.mwO,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 6000], interpolateYlGnBu, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 MW'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`,
  },
  {
    id: 'mwC',
    label: 'Under Construction Capacity (MW, Log)',
    shortLabel: 'Under Construction (MW)',
    group: 'Data Center Infrastructure',
    description: 'Log-scaled data center capacity actively under construction in MW.',
    unit: 'MW',
    scaleType: 'log',
    precision: 1,
    source: 'Johns Hopkins ICARUS / NREL Speed2Power',
    coverageKey: 'countyCount',
    domain: [0, 2000],
    levelDomains: {
      state: [0, 4000],
      gridRegion: [0, 8000],
      cbsa: [0, 3000],
    },
    legendTicks: [
      { value: 0, label: '0 MW' },
      { value: 50, label: '50 MW' },
      { value: 500, label: '500 MW' },
      { value: 2000, label: '2 GW' },
    ],
    levelLegendTicks: {
      state: [
        { value: 0, label: '0 MW' },
        { value: 200, label: '200 MW' },
        { value: 1000, label: '1 GW' },
        { value: 4000, label: '4 GW' },
      ],
      gridRegion: [
        { value: 0, label: '0 MW' },
        { value: 500, label: '500 MW' },
        { value: 2500, label: '2.5 GW' },
        { value: 8000, label: '8 GW' },
      ],
      cbsa: [
        { value: 0, label: '0 MW' },
        { value: 150, label: '150 MW' },
        { value: 1000, label: '1 GW' },
        { value: 3000, label: '3 GW' },
      ],
    },
    missingLabel: '0 MW in construction',
    getValue: (u) => u.mwC,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 2000], interpolateYlOrRd, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 MW'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`,
  },
  {
    id: 'mwP',
    label: 'Planned Pipeline Capacity (MW, Log)',
    shortLabel: 'Planned Pipeline (MW)',
    group: 'Data Center Infrastructure',
    description: 'Log-scaled announced and permitted planned data center power pipeline in MW.',
    unit: 'MW',
    scaleType: 'log',
    precision: 1,
    source: 'Johns Hopkins ICARUS / NREL Speed2Power',
    coverageKey: 'countyCount',
    domain: [0, 8000],
    levelDomains: {
      state: [0, 30000],
      gridRegion: [0, 55000],
      cbsa: [0, 25000],
    },
    legendTicks: [
      { value: 0, label: '0 MW' },
      { value: 100, label: '100 MW' },
      { value: 1000, label: '1 GW' },
      { value: 8000, label: '8 GW' },
    ],
    levelLegendTicks: {
      state: [
        { value: 0, label: '0 MW' },
        { value: 1000, label: '1 GW' },
        { value: 8000, label: '8 GW' },
        { value: 30000, label: '30 GW' },
      ],
      gridRegion: [
        { value: 0, label: '0 MW' },
        { value: 2000, label: '2 GW' },
        { value: 15000, label: '15 GW' },
        { value: 55000, label: '55 GW' },
      ],
      cbsa: [
        { value: 0, label: '0 MW' },
        { value: 1000, label: '1 GW' },
        { value: 6000, label: '6 GW' },
        { value: 25000, label: '25 GW' },
      ],
    },
    missingLabel: '0 MW planned',
    getValue: (u) => u.mwP,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 8000], interpolatePuBuGn, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 MW'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} MW`,
  },
  {
    id: 'mwCap',
    label: 'Data Center Power Intensity (MW / 100k Pop)',
    shortLabel: 'MW per 100k Residents',
    group: 'Data Center Infrastructure',
    description: 'Megawatt capacity normalized per 100,000 residents (highlights rural grid shocks).',
    unit: 'MW/100k',
    scaleType: 'log',
    precision: 0,
    source: 'ICARUS MW + U.S. Census Population',
    coverageKey: 'countyCount',
    domain: [0, 10000],
    legendTicks: [
      { value: 0, label: '0' },
      { value: 100, label: '100' },
      { value: 1000, label: '1k' },
      { value: 10000, label: '10k+' },
    ],
    missingLabel: '0 MW/100k',
    getValue: (u) => u.mwCap,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 10000], interpolateViridis, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 MW/100k'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 0 })} MW/100k`,
  },
  {
    id: 'mwDens',
    label: 'Data Center Spatial Power Density (MW / sq mi)',
    shortLabel: 'Power Density (MW/sq mi)',
    group: 'Data Center Infrastructure',
    description: 'Total MW capacity per square mile of land area (Census Gazetteer 2024).',
    unit: 'MW/sq mi',
    scaleType: 'log',
    precision: 2,
    source: 'ICARUS MW + Census Gazetteer 2024',
    coverageKey: 'countyCount',
    domain: [0, 25],
    logMultiplier: 100,
    legendTicks: [
      { value: 0, label: '0' },
      { value: 0.1, label: '0.1' },
      { value: 1, label: '1.0' },
      { value: 25, label: '25+' },
    ],
    missingLabel: '0 MW/sq mi',
    getValue: (u) => u.mwDens ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 25], interpolateYlOrRd, true, 100),
    formatValue: (v) =>
      isBadNum(v) || v === 0 ? '0 MW/sq mi' : `${v.toFixed(2)} MW/sq mi`,
  },
  {
    id: 'mwPlanShare',
    label: 'Planned & Building Share of Total MW',
    shortLabel: 'Planned Share of MW',
    group: 'Data Center Infrastructure',
    description: 'Fraction of total reported data center MW that is under construction or planned ((mwC + mwP) / mwT).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'Derived from ICARUS MW Status',
    coverageKey: 'mwPlanShare',
    domain: [0, 1],
    legendTicks: [
      { value: 0, label: '0% (All Op)' },
      { value: 0.5, label: '50%' },
      { value: 1, label: '100% (Pipeline)' },
    ],
    missingLabel: 'No reported MW capacity',
    getValue: (u) => u.mwPlanShare ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 1], interpolatePuBuGn, false),
    formatValue: (v) => fmtPctRatio(v, '', 1),
  },
  {
    id: 'mwOpShare',
    label: 'Operating Share of Total MW',
    shortLabel: 'Operating Share of MW',
    group: 'Data Center Infrastructure',
    description: 'Fraction of total reported data center MW already operational (mwO / mwT).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'Derived from ICARUS MW Status',
    coverageKey: 'mwOpShare',
    domain: [0, 1],
    legendTicks: [
      { value: 0, label: '0%' },
      { value: 0.5, label: '50%' },
      { value: 1, label: '100%' },
    ],
    missingLabel: 'No reported MW capacity',
    getValue: (u) => u.mwOpShare ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 1], interpolateYlGnBu, false),
    formatValue: (v) => fmtPctRatio(v, '', 1),
  },
  {
    id: 'pipeRatio',
    label: 'Pipeline-to-Operating Shock Ratio (Log)',
    shortLabel: 'Pipeline-to-Operating Ratio',
    group: 'Data Center Infrastructure',
    description: 'Ratio of planned + building MW to max(operating MW, 1) — highlights greenfield expansion hubs.',
    unit: 'x',
    scaleType: 'log',
    precision: 1,
    source: 'Derived from ICARUS MW Status',
    coverageKey: 'pipeRatio',
    domain: [0, 1000],
    legendTicks: [
      { value: 0, label: '0x' },
      { value: 10, label: '10x' },
      { value: 100, label: '100x' },
      { value: 1000, label: '1,000x+' },
    ],
    missingLabel: 'No reported MW capacity',
    getValue: (u) => u.pipeRatio ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 1000], interpolateYlOrRd, true),
    formatValue: (v) =>
      isBadNum(v) ? 'N/A' : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })}x`,
  },
  {
    id: 'sqft',
    label: 'IM3 Facility Footprint (Sq Ft, Log)',
    shortLabel: 'IM3 Facility Footprint',
    group: 'Data Center Infrastructure',
    description: 'Total reported IM3 building square footage (log-scaled).',
    unit: 'sq ft',
    scaleType: 'log',
    precision: 0,
    source: 'PNNL IM3 Open-Source Data Center Atlas',
    coverageKey: 'countyCount',
    domain: [0, 30000000],
    levelDomains: {
      state: [0, 45000000],
      gridRegion: [0, 75000000],
    },
    legendTicks: [
      { value: 0, label: '0' },
      { value: 100000, label: '100k' },
      { value: 5000000, label: '5M' },
      { value: 30000000, label: '30M+' },
    ],
    missingLabel: '0 sq ft reported',
    getValue: (u) => u.sqft,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 30000000], interpolateViridis, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0
        ? '0 sq ft'
        : `${Math.round(v).toLocaleString('en-US')} sq ft`,
  },
  {
    id: 'bldg',
    label: 'IM3 Facility Building Count (Log)',
    shortLabel: 'IM3 Facility Buildings',
    group: 'Data Center Infrastructure',
    description: 'Count of mapped IM3 data center buildings (log-scaled).',
    unit: 'bldgs',
    scaleType: 'log',
    precision: 0,
    source: 'PNNL IM3 Open-Source Data Center Atlas',
    coverageKey: 'countyCount',
    domain: [0, 200],
    levelDomains: {
      state: [0, 300],
      gridRegion: [0, 500],
      cbsa: [0, 250],
    },
    legendTicks: [
      { value: 0, label: '0' },
      { value: 5, label: '5' },
      { value: 30, label: '30' },
      { value: 200, label: '200+' },
    ],
    missingLabel: '0 IM3 buildings',
    getValue: (u) => u.bldg,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 200], interpolateYlGnBu, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0 ? '0 bldgs' : `${Math.round(v).toLocaleString('en-US')} bldgs`,
  },
  {
    id: 'ops',
    label: 'Distinct Data Center Operators (Log)',
    shortLabel: 'Distinct DC Operators',
    group: 'Data Center Infrastructure',
    description: 'Number of distinct hyperscale/colocation operators active in the area.',
    unit: 'operators',
    scaleType: 'log',
    precision: 0,
    source: 'IM3 & Data Center Atlas',
    coverageKey: 'countyCount',
    domain: [0, 25],
    levelDomains: {
      state: [0, 50],
      gridRegion: [0, 70],
      cbsa: [0, 40],
    },
    legendTicks: [
      { value: 0, label: '0' },
      { value: 3, label: '3' },
      { value: 10, label: '10' },
      { value: 25, label: '25+' },
    ],
    missingLabel: '0 operators',
    getValue: (u) => u.ops,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 25], interpolatePuBuGn, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0 ? '0' : `${Math.round(v).toLocaleString('en-US')} ops`,
  },
  {
    id: 'atlasN',
    label: 'Atlas AI Projects Count (2026, Log)',
    shortLabel: 'Atlas AI Projects',
    group: 'Data Center Infrastructure',
    description: 'Number of tracked 2026 AI data center developments from Data Center Atlas.',
    unit: 'projects',
    scaleType: 'log',
    precision: 0,
    source: 'Data Center Atlas (2026)',
    coverageKey: 'countyCount',
    domain: [0, 25],
    levelDomains: {
      state: [0, 90],
      gridRegion: [0, 130],
      cbsa: [0, 45],
    },
    legendTicks: [
      { value: 0, label: '0' },
      { value: 3, label: '3' },
      { value: 10, label: '10' },
      { value: 25, label: '25+' },
    ],
    missingLabel: '0 Atlas projects',
    getValue: (u) => u.atlasN,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 25], interpolateYlOrRd, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0 ? '0' : `${Math.round(v).toLocaleString('en-US')} proj`,
  },
  {
    id: 'nearestDcKm',
    label: 'Distance to Nearest Data Center (km)',
    shortLabel: 'Nearest DC Distance',
    group: 'Data Center Infrastructure',
    description: 'Haversine distance in km from county centroid to the nearest DC facility (darker = closer).',
    unit: 'km',
    scaleType: 'sequential',
    precision: 1,
    source: 'Computed from ICARUS / IM3 / Atlas',
    coverageKey: 'nearestDcKm',
    domain: [0, 300],
    legendTicks: [
      { value: 0, label: '0 km (At site)' },
      { value: 150, label: '150 km' },
      { value: 300, label: '300+ km' },
    ],
    missingLabel: 'County-level metric only',
    higherIsBetter: false,
    countyOnly: true,
    getValue: (u) => (isCountyRecord(u) ? (u.nearestDcKm ?? null) : null),
    getColor: (v, d) => sequentialColor(v, d ?? [0, 300], interpolateYlOrRd, false, 1, true),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)} km`),
  },
  {
    id: 'dcWithin10km',
    label: 'Data Center Facilities Within 10 km (Log)',
    shortLabel: 'Facilities Within 10 km',
    group: 'Data Center Infrastructure',
    description: 'Count of mapped DC campuses/projects within 10 km of county centroid.',
    unit: 'facilities',
    scaleType: 'log',
    precision: 0,
    source: 'Computed from IM3 / Atlas Coordinates',
    coverageKey: 'countyCount',
    domain: [0, 60],
    legendTicks: [
      { value: 0, label: '0' },
      { value: 5, label: '5' },
      { value: 20, label: '20' },
      { value: 60, label: '60+' },
    ],
    missingLabel: 'County-level metric only',
    countyOnly: true,
    getValue: (u) => (isCountyRecord(u) ? (u.dcWithin10km ?? null) : null),
    getColor: (v, d) => sequentialColor(v, d ?? [0, 60], interpolateViridis, true),
    formatValue: (v) =>
      isBadNum(v) || v === 0 ? '0' : `${Math.round(v).toLocaleString('en-US')}`,
  },

  // ===================== 5b. AI Adoption & Usage =====================
  {
    id: 'aiUserPct',
    label: 'AI User Share (% of Working-Age Pop, Microsoft 2026 Q1)',
    shortLabel: 'AI User Share (MS)',
    group: 'AI Adoption & Usage',
    description: 'Share of working-age population actively using generative AI (Microsoft Bayesian spatial county estimate, 2026 Q1).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'Microsoft AI Diffusion Report (2026 Q1, County)',
    coverageKey: 'aiUserPct',
    domain: [10, 40],
    legendTicks: [
      { value: 10, label: '10%' },
      { value: 25, label: '25%' },
      { value: 40, label: '40%+' },
    ],
    missingLabel: 'No Microsoft AI estimate',
    getValue: (u) => u.aiUserPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [10, 40], interpolateViridis, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'claudeIdx',
    label: 'Claude AI Usage Per-Capita Index (Anthropic Jun 2026)',
    shortLabel: 'Claude Usage Index',
    group: 'AI Adoption & Usage',
    description: 'Anthropic Economic Index (June 2026): state share of Claude AI usage relative to working-age population share (1.0 = U.S. parity).',
    unit: 'Index',
    scaleType: 'sequential',
    precision: 2,
    source: 'Anthropic Economic Index (Jun 2026, State)',
    coverageKey: 'claudeIdx',
    domain: [0.3, 1.8],
    legendTicks: [
      { value: 0.3, label: '0.3x' },
      { value: 1.0, label: '1.0x' },
      { value: 1.8, label: '1.8x+' },
    ],
    missingLabel: 'No Anthropic AEI estimate',
    getValue: (u) => u.claudeIdx ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0.3, 1.8], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)}x`),
  },
  {
    id: 'claudeWorkPct',
    label: 'Claude Work-Related Use Share (%, Anthropic Jun 2026)',
    shortLabel: 'Claude Work Share',
    group: 'AI Adoption & Usage',
    description: 'Percentage of Claude conversations classified as work-related (vs. personal or coursework) by state.',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'Anthropic Economic Index (Jun 2026, State)',
    coverageKey: 'claudeWorkPct',
    domain: [36, 47],
    legendTicks: [
      { value: 36, label: '36%' },
      { value: 41, label: '41%' },
      { value: 47, label: '47%' },
    ],
    missingLabel: 'No Anthropic work-share data',
    getValue: (u) => u.claudeWorkPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [36, 47], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'btosAiBizPct',
    label: 'Business AI Adoption Rate (%, Census BTOS 2026)',
    shortLabel: 'Business AI Use (Census)',
    group: 'AI Adoption & Usage',
    description: 'Share of employer businesses reporting AI use in business functions in the last two weeks (U.S. Census BTOS, late 2026).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census Bureau BTOS (Late 2026, State)',
    coverageKey: 'btosAiBizPct',
    domain: [16, 36],
    legendTicks: [
      { value: 16, label: '16%' },
      { value: 26, label: '26%' },
      { value: 36, label: '36%+' },
    ],
    missingLabel: 'No Census BTOS estimate',
    getValue: (u) => u.btosAiBizPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [16, 36], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'btosGenAiPct',
    label: 'Employee GenAI Use at Work (%, Census BTOS 2026)',
    shortLabel: 'GenAI at Work (Census)',
    group: 'AI Adoption & Usage',
    description: 'Share of employer businesses reporting employees used Generative AI to assist with work tasks (U.S. Census BTOS, late 2026).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census Bureau BTOS (Late 2026, State)',
    coverageKey: 'btosGenAiPct',
    domain: [18, 36],
    legendTicks: [
      { value: 18, label: '18%' },
      { value: 27, label: '27%' },
      { value: 36, label: '36%+' },
    ],
    missingLabel: 'No Census BTOS GenAI estimate',
    getValue: (u) => u.btosGenAiPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [18, 36], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },

  // ===================== 6. Grid, Energy & Environment =====================
  {
    id: 'elecRes',
    label: 'Residential Electricity Rate (¢/kWh, EIA-861M)',
    shortLabel: 'Residential Electricity Rate',
    group: 'Grid, Energy & Environment',
    description: '2025 state residential electricity retail price in cents per kWh (pop-weighted across regions).',
    unit: '¢/kWh',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. EIA Form 861M (2025)',
    coverageKey: 'elecRes',
    domain: [11, 32],
    legendTicks: [
      { value: 11, label: '11¢' },
      { value: 21, label: '21¢' },
      { value: 32, label: '32¢+' },
    ],
    missingLabel: 'No EIA-861M estimate',
    higherIsBetter: false,
    getValue: (u) => u.elecRes ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [11, 32], interpolateYlOrRd, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)} ¢/kWh`),
  },
  {
    id: 'elecInd',
    label: 'Industrial Electricity Rate (¢/kWh, EIA-861M)',
    shortLabel: 'Industrial Electricity Rate',
    group: 'Grid, Energy & Environment',
    description: '2025 industrial electricity retail price in cents per kWh (key data center siting cost).',
    unit: '¢/kWh',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. EIA Form 861M (2025)',
    coverageKey: 'elecInd',
    domain: [5, 22],
    legendTicks: [
      { value: 5, label: '5¢' },
      { value: 13, label: '13¢' },
      { value: 22, label: '22¢+' },
    ],
    missingLabel: 'No EIA-861M estimate',
    higherIsBetter: false,
    getValue: (u) => u.elecInd ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [5, 22], interpolateYlOrRd, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)} ¢/kWh`),
  },
  {
    id: 'elecResChg',
    label: 'Residential Electricity Rate Growth (2021–2025 %)',
    shortLabel: 'Res. Electricity Growth (21–25)',
    group: 'Grid, Energy & Environment',
    description: 'Percentage change in residential electricity retail price between 2021 and 2025.',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. EIA Form 861M (2021 vs 2025)',
    coverageKey: 'elecResChg',
    domain: [5, 45],
    legendTicks: [
      { value: 5, label: '+5%' },
      { value: 25, label: '+25%' },
      { value: 45, label: '+45%+' },
    ],
    missingLabel: 'No EIA-861M comparison',
    higherIsBetter: false,
    getValue: (u) => u.elecResChg ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [5, 45], interpolateYlOrRd, false),
    formatValue: (v) => fmtSignedPct(v, 1),
  },
  {
    id: 'elecLoadChg',
    label: 'C&I Electricity Load Growth (2021–2025 %)',
    shortLabel: 'C&I Electricity Load Growth',
    group: 'Grid, Energy & Environment',
    description: 'Commercial & industrial electricity sales growth from 2021 to 2025 (captures AI/industrial demand).',
    unit: '%',
    scaleType: 'diverging',
    precision: 1,
    source: 'U.S. EIA Form 861M (2021 vs 2025)',
    coverageKey: 'elecLoadChg',
    domain: [-15, 35],
    legendTicks: [
      { value: -15, label: '-15%' },
      { value: 10, label: '+10%' },
      { value: 35, label: '+35%+' },
    ],
    missingLabel: 'No EIA-861M estimate',
    getValue: (u) => u.elecLoadChg ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-15, 35], interpolateBrBG),
    formatValue: (v) => fmtSignedPct(v, 1),
  },
  {
    id: 'co2Rate',
    label: 'Grid CO₂ Emissions Intensity (lb/MWh)',
    shortLabel: 'Grid CO₂ Intensity',
    group: 'Grid, Energy & Environment',
    description: 'Total electricity generation CO₂ output emission rate in pounds per MWh (EPA eGRID 2023).',
    unit: 'lb/MWh',
    scaleType: 'sequential',
    precision: 0,
    source: 'U.S. EPA eGRID 2023 rev2',
    coverageKey: 'co2Rate',
    domain: [100, 1800],
    legendTicks: [
      { value: 100, label: '100' },
      { value: 950, label: '950' },
      { value: 1800, label: '1,800+' },
    ],
    missingLabel: 'No eGRID estimate',
    higherIsBetter: false,
    getValue: (u) => u.co2Rate ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [100, 1800], interpolateYlOrRd, false),
    formatValue: (v) =>
      isBadNum(v) ? 'N/A' : `${Math.round(v).toLocaleString('en-US')} lb/MWh`,
  },
  {
    id: 'renPct',
    label: 'Clean & Renewable Generation Share (%)',
    shortLabel: 'Clean Generation Share',
    group: 'Grid, Energy & Environment',
    description: 'Share of electricity generation from renewables and nuclear zero-carbon sources (EPA eGRID 2023).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. EPA eGRID 2023 rev2',
    coverageKey: 'renPct',
    domain: [5, 85],
    legendTicks: [
      { value: 5, label: '5%' },
      { value: 45, label: '45%' },
      { value: 85, label: '85%+' },
    ],
    missingLabel: 'No eGRID estimate',
    higherIsBetter: true,
    getValue: (u) => u.renPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [5, 85], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'droughtD1',
    label: 'Drought Exposure (D1–D4 Mean % Area, 2024–25)',
    shortLabel: 'Drought Exposure (D1–D4)',
    group: 'Grid, Energy & Environment',
    description: 'Mean percentage of land area in Moderate-to-Exceptional Drought (D1–D4) over 2024–2025.',
    unit: '% area',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Drought Monitor (2024–2025)',
    coverageKey: 'droughtD1',
    domain: [0, 75],
    legendTicks: [
      { value: 0, label: '0%' },
      { value: 35, label: '35%' },
      { value: 75, label: '75%+' },
    ],
    missingLabel: 'No USDM estimate',
    higherIsBetter: false,
    getValue: (u) => u.droughtD1 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 75], interpolateYlOrRd, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },

  // ===================== 7. Demographics & Economy =====================
  {
    id: 'inc',
    label: 'Median Household Income (2022 SAIPE)',
    shortLabel: 'Median Household Income',
    group: 'Demographics & Economy',
    description: 'Median household income in USD from U.S. Census SAIPE (population-weighted for regions).',
    unit: 'USD',
    scaleType: 'sequential',
    precision: 0,
    source: 'U.S. Census Bureau SAIPE 2022',
    coverageKey: 'countyCount',
    domain: [35000, 130000],
    legendTicks: [
      { value: 35000, label: '$35k' },
      { value: 75000, label: '$75k' },
      { value: 130000, label: '$130k+' },
    ],
    missingLabel: 'No SAIPE estimate',
    higherIsBetter: true,
    getValue: (u) => u.inc ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [35000, 130000], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `$${Math.round(v).toLocaleString('en-US')}`),
  },
  {
    id: 'pov',
    label: 'Poverty Rate (2022 SAIPE %)',
    shortLabel: 'Poverty Rate %',
    group: 'Demographics & Economy',
    description: 'Percent of residents below the federal poverty threshold.',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census Bureau SAIPE 2022',
    coverageKey: 'countyCount',
    domain: [4, 28],
    legendTicks: [
      { value: 4, label: '4%' },
      { value: 14, label: '14%' },
      { value: 28, label: '28%+' },
    ],
    missingLabel: 'No SAIPE estimate',
    higherIsBetter: false,
    getValue: (u) => u.pov ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [4, 28], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'childPov',
    label: 'Child Poverty Rate (Ages 0–17, SAIPE %)',
    shortLabel: 'Child Poverty Rate %',
    group: 'Demographics & Economy',
    description: 'Percent of residents under age 18 living below the federal poverty threshold.',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census Bureau SAIPE 2022',
    coverageKey: 'childPov',
    domain: [5, 40],
    legendTicks: [
      { value: 5, label: '5%' },
      { value: 22, label: '22%' },
      { value: 40, label: '40%+' },
    ],
    missingLabel: 'No SAIPE estimate',
    higherIsBetter: false,
    getValue: (u) => u.childPov ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [5, 40], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'popG',
    label: 'Population Growth Rate (2020–2022 %)',
    shortLabel: 'Population Growth %',
    group: 'Demographics & Economy',
    description: 'Percent population change between 2020 and 2022.',
    unit: '%',
    scaleType: 'diverging',
    precision: 1,
    source: 'U.S. Census CO-EST2023',
    coverageKey: 'countyCount',
    domain: [-8, 8],
    legendTicks: [
      { value: -8, label: '-8%' },
      { value: 0, label: '0%' },
      { value: 8, label: '+8%+' },
    ],
    missingLabel: 'No estimate',
    getValue: (u) => u.popG ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-8, 8], interpolateBrBG),
    formatValue: (v) => fmtSignedPct(v, 1),
  },
  {
    id: 'mig',
    label: 'Net Domestic Migration Rate (per 1k)',
    shortLabel: 'Domestic Migration Rate',
    group: 'Demographics & Economy',
    description: 'Annual net domestic in-migration minus out-migration per 1,000 residents.',
    unit: 'per 1k',
    scaleType: 'diverging',
    precision: 1,
    source: 'U.S. Census CO-EST2023',
    coverageKey: 'countyCount',
    domain: [-25, 25],
    legendTicks: [
      { value: -25, label: '-25' },
      { value: 0, label: '0' },
      { value: 25, label: '+25' },
    ],
    missingLabel: 'No estimate',
    getValue: (u) => u.mig ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-25, 25], interpolatePRGn),
    formatValue: (v) =>
      isBadNum(v) ? 'N/A' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} / 1k`,
  },
  {
    id: 'intlMig',
    label: 'Net International Migration Rate (per 1k)',
    shortLabel: 'Intl Migration Rate',
    group: 'Demographics & Economy',
    description: 'Net international migration per 1,000 residents (Census CO-EST2023).',
    unit: 'per 1k',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. Census CO-EST2023',
    coverageKey: 'intlMig',
    domain: [0, 6],
    legendTicks: [
      { value: 0, label: '0' },
      { value: 3, label: '3' },
      { value: 6, label: '6+' },
    ],
    missingLabel: 'No estimate',
    getValue: (u) => u.intlMig ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 6], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)} / 1k`),
  },
  {
    id: 'natChg',
    label: 'Natural Population Change Rate (per 1k)',
    shortLabel: 'Natural Pop Change Rate',
    group: 'Demographics & Economy',
    description: 'Births minus deaths per 1,000 residents (Census CO-EST2023).',
    unit: 'per 1k',
    scaleType: 'diverging',
    precision: 1,
    source: 'U.S. Census CO-EST2023',
    coverageKey: 'natChg',
    domain: [-10, 10],
    legendTicks: [
      { value: -10, label: '-10' },
      { value: 0, label: '0' },
      { value: 10, label: '+10' },
    ],
    missingLabel: 'No estimate',
    getValue: (u) => u.natChg ?? null,
    getColor: (v, d) => shiftColor(v, d ?? [-10, 10], interpolatePRGn),
    formatValue: (v) =>
      isBadNum(v) ? 'N/A' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} / 1k`,
  },
  {
    id: 'popDens',
    label: 'Population Density (Residents / sq mi, Log)',
    shortLabel: 'Population Density',
    group: 'Demographics & Economy',
    description: 'Residents per square mile of land area (log-scaled).',
    unit: 'ppl/sq mi',
    scaleType: 'log',
    precision: 1,
    source: 'U.S. Census Pop & Gazetteer 2024',
    coverageKey: 'popDens',
    domain: [0, 5000],
    legendTicks: [
      { value: 0, label: '0' },
      { value: 50, label: '50' },
      { value: 500, label: '500' },
      { value: 5000, label: '5k+' },
    ],
    missingLabel: 'No density estimate',
    getValue: (u) => u.popDens ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 5000], interpolateViridis, true),
    formatValue: (v) =>
      isBadNum(v)
        ? 'N/A'
        : `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} / sq mi`,
  },
  {
    id: 'medAge',
    label: 'Median Age (Years)',
    shortLabel: 'Median Age',
    group: 'Demographics & Economy',
    description: 'Median resident age in years from Census CC-EST2023 age-sex estimates.',
    unit: 'yrs',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census CC-EST2023',
    coverageKey: 'medAge',
    domain: [30, 55],
    legendTicks: [
      { value: 30, label: '30 yrs' },
      { value: 42, label: '42 yrs' },
      { value: 55, label: '55+ yrs' },
    ],
    missingLabel: 'No age estimate',
    getValue: (u) => u.medAge ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [30, 55], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)} yrs`),
  },
  {
    id: 'pct65',
    label: 'Share of Population Age 65+ (%)',
    shortLabel: 'Share Age 65+',
    group: 'Demographics & Economy',
    description: 'Percentage of total population aged 65 years and older.',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'U.S. Census CC-EST2023',
    coverageKey: 'pct65',
    domain: [10, 35],
    legendTicks: [
      { value: 10, label: '10%' },
      { value: 22, label: '22%' },
      { value: 35, label: '35%+' },
    ],
    missingLabel: 'No age estimate',
    getValue: (u) => u.pct65 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [10, 35], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'gqPct',
    label: 'Group Quarters Population Share (%)',
    shortLabel: 'Group Quarters Pop %',
    group: 'Demographics & Economy',
    description: 'Share of residents living in institutional or college/military group quarters.',
    unit: '%',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. Census 2020 PL94 / CC-EST2023',
    coverageKey: 'gqPct',
    domain: [0, 15],
    legendTicks: [
      { value: 0, label: '0%' },
      { value: 7, label: '7%' },
      { value: 15, label: '15%+' },
    ],
    missingLabel: 'No group quarters estimate',
    getValue: (u) => u.gqPct ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 15], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)}%`),
  },
  {
    id: 'pctBach',
    label: "Bachelor's Degree or Higher (% Adults 25+, ACS 2019–23)",
    shortLabel: "Bachelor's Degree+ %",
    group: 'Demographics & Economy',
    description: 'Percentage of adults aged 25+ holding a bachelor’s, graduate, or professional degree (USDA ERS / ACS 2019–23).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'USDA ERS / Census ACS 2019–23',
    coverageKey: 'pctBach',
    domain: [10, 50],
    legendTicks: [
      { value: 10, label: '10%' },
      { value: 30, label: '30%' },
      { value: 50, label: '50%+' },
    ],
    missingLabel: 'No education estimate',
    getValue: (u) => u.pctBach ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [10, 50], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'pctSomeColl',
    label: "Some College or Associate's (% Adults 25+, ACS 2019–23)",
    shortLabel: "Some College / Assoc %",
    group: 'Demographics & Economy',
    description: 'Percentage of adults aged 25+ with some college or an associate degree (USDA ERS / ACS 2019–23).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'USDA ERS / Census ACS 2019–23',
    coverageKey: 'pctSomeColl',
    domain: [20, 42],
    legendTicks: [
      { value: 20, label: '20%' },
      { value: 31, label: '31%' },
      { value: 42, label: '42%+' },
    ],
    missingLabel: 'No education estimate',
    getValue: (u) => u.pctSomeColl ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [20, 42], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'pct18_24',
    label: 'Young Adult / College-Age Share (Age 18–24, %)',
    shortLabel: 'Share Age 18–24',
    group: 'Demographics & Economy',
    description: 'Share of total population aged 18–24 (strong proxy for university & college-town concentration; Census CC-EST2023).',
    unit: '%',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. Census CC-EST2023',
    coverageKey: 'pct18_24',
    domain: [5, 18],
    legendTicks: [
      { value: 5, label: '5%' },
      { value: 11, label: '11%' },
      { value: 18, label: '18%+' },
    ],
    missingLabel: 'No age cohort estimate',
    getValue: (u) => u.pct18_24 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [5, 18], interpolateViridis, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)}%`),
  },
  {
    id: 'pct25_44',
    label: 'Prime Working-Age Share (Age 25–44, %)',
    shortLabel: 'Share Age 25–44',
    group: 'Demographics & Economy',
    description: 'Share of total population aged 25–44 (young working professionals; Census CC-EST2023).',
    unit: '%',
    scaleType: 'sequential',
    precision: 2,
    source: 'U.S. Census CC-EST2023',
    coverageKey: 'pct25_44',
    domain: [18, 32],
    legendTicks: [
      { value: 18, label: '18%' },
      { value: 25, label: '25%' },
      { value: 32, label: '32%+' },
    ],
    missingLabel: 'No age cohort estimate',
    getValue: (u) => u.pct25_44 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [18, 32], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(2)}%`),
  },
  {
    id: 'pctBroadband',
    label: 'Household Broadband Access (%, CHR 2025)',
    shortLabel: 'Broadband Access %',
    group: 'Demographics & Economy',
    description: 'Percentage of households with a broadband internet subscription (County Health Rankings 2025 / ACS).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'County Health Rankings 2025',
    coverageKey: 'pctBroadband',
    domain: [70, 95],
    legendTicks: [
      { value: 70, label: '70%' },
      { value: 82, label: '82%' },
      { value: 95, label: '95%+' },
    ],
    missingLabel: 'No broadband estimate',
    getValue: (u) => u.pctBroadband ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [70, 95], interpolatePuBuGn, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'unemp23',
    label: 'Unemployment Rate (%, 2023)',
    shortLabel: 'Unemployment Rate',
    group: 'Demographics & Economy',
    description: 'Annual average unemployment rate in 2023 (USDA ERS / BLS LAUS).',
    unit: '%',
    scaleType: 'sequential',
    precision: 1,
    source: 'USDA ERS / BLS LAUS 2023',
    coverageKey: 'unemp23',
    domain: [1.5, 7],
    legendTicks: [
      { value: 1.5, label: '1.5%' },
      { value: 4.2, label: '4.2%' },
      { value: 7, label: '7%+' },
    ],
    missingLabel: 'No unemployment estimate',
    higherIsBetter: false,
    getValue: (u) => u.unemp23 ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [1.5, 7], interpolateYlOrRd, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `${v.toFixed(1)}%`),
  },
  {
    id: 'rucc',
    label: 'USDA Rural-Urban Continuum Code (1–9)',
    shortLabel: 'USDA Rural-Urban Code',
    group: 'Demographics & Economy',
    description: 'USDA Economic Research Service 2023 code (1 = Large Metro core, 9 = Completely Rural).',
    unit: 'RUCC 1–9',
    scaleType: 'sequential',
    precision: 0,
    source: 'USDA ERS RUCC 2023',
    coverageKey: 'rucc',
    domain: [1, 9],
    legendTicks: [
      { value: 1, label: '1 (Metro)' },
      { value: 5, label: '5' },
      { value: 9, label: '9 (Rural)' },
    ],
    missingLabel: 'County-level metric only',
    countyOnly: true,
    getValue: (u) => (isCountyRecord(u) ? (u.rucc ?? null) : null),
    getColor: (v, d) => sequentialColor(v, d ?? [1, 9], interpolateYlGnBu, false),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : `RUCC ${Math.round(v)}`),
  },
  {
    id: 'pop',
    label: 'Total Population (Log)',
    shortLabel: 'Total Population',
    group: 'Demographics & Economy',
    description: 'Total resident population (log-scaled across counties, states, grid regions, or CBSAs).',
    unit: 'residents',
    scaleType: 'log',
    precision: 0,
    source: 'U.S. Census CO-EST2023',
    coverageKey: 'countyCount',
    domain: [0, 2000000],
    levelDomains: {
      state: [0, 40000000],
      gridRegion: [0, 100000000],
      cbsa: [0, 20000000],
    },
    legendTicks: [
      { value: 0, label: '0' },
      { value: 25000, label: '25k' },
      { value: 250000, label: '250k' },
      { value: 2000000, label: '2M+' },
    ],
    levelLegendTicks: {
      state: [
        { value: 0, label: '0' },
        { value: 1000000, label: '1M' },
        { value: 10000000, label: '10M' },
        { value: 40000000, label: '40M' },
      ],
      gridRegion: [
        { value: 0, label: '0' },
        { value: 5000000, label: '5M' },
        { value: 30000000, label: '30M' },
        { value: 100000000, label: '100M' },
      ],
      cbsa: [
        { value: 0, label: '0' },
        { value: 100000, label: '100k' },
        { value: 2000000, label: '2M' },
        { value: 20000000, label: '20M' },
      ],
    },
    missingLabel: 'No population estimate',
    getValue: (u) => u.pop ?? null,
    getColor: (v, d) => sequentialColor(v, d ?? [0, 2000000], interpolateYlGnBu, true),
    formatValue: (v) => (isBadNum(v) ? 'N/A' : Math.round(v).toLocaleString('en-US')),
  },

  // ===================== 8. Neutral =====================
  {
    id: 'none',
    label: 'Clean Neutral Base (Focus on Overlays)',
    shortLabel: 'Neutral Light Slate',
    group: 'Neutral',
    description: 'Minimal monochrome backdrop to highlight overlaid power & facility layers.',
    unit: '—',
    scaleType: 'neutral',
    precision: 0,
    source: 'U.S. Census Geography (us-atlas)',
    coverageKey: 'countyCount',
    domain: [0, 1],
    legendTicks: [],
    missingLabel: 'All U.S. units',
    getValue: () => null,
    getColor: () => '#f1f5f9',
    formatValue: () => '—',
  },
];

export const INDICATOR_BY_ID: Record<ChoroplethIndicatorId, IndicatorConfig> = INDICATORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChoroplethIndicatorId, IndicatorConfig>,
);

export function getIndicatorDomain(
  ind: IndicatorConfig,
  level: AnalysisLevel,
): [number, number] {
  return ind.levelDomains?.[level] ?? ind.domain;
}

export function getIndicatorTicks(
  ind: IndicatorConfig,
  level: AnalysisLevel,
): { value: number; label: string }[] {
  return ind.levelLegendTicks?.[level] ?? ind.legendTicks;
}

export function getIndicatorCoverage(
  ind: IndicatorConfig,
  level: AnalysisLevel,
  data: LoadedMapData,
): { reporting: number; total: number } {
  if (level === 'county') {
    const total = data.metadata.countyCount;
    if (ind.id === 'none') return { reporting: total, total };
    if (ind.coverageKey === 'countyCount') {
      return {
        reporting: data.countyList.filter((c) => ind.getValue(c) !== null).length,
        total,
      };
    }
    if (ind.coverageKey in data.metadata.coverage) {
      return { reporting: data.metadata.coverage[ind.coverageKey], total };
    }
    return {
      reporting: data.countyList.filter((c) => ind.getValue(c) !== null).length,
      total,
    };
  }
  const units = getUnitsForLevel(data, level);
  const total = units.length;
  const reporting =
    ind.id === 'none' ? total : units.filter((u) => ind.getValue(u) !== null).length;
  return { reporting, total };
}

export const POWER_METRIC_LABELS: Record<PowerMetricId, string> = {
  mwT: 'Total Capacity (MW)',
  mwO: 'Operating (MW)',
  mwC: 'Under Construction (MW)',
  mwP: 'Planned Pipeline (MW)',
};

export const ATLAS_STATUS_COLORS: Record<AtlasStatusGroup, string> = {
  Operational: '#10b981', // emerald-500
  'Under Construction': '#f97316', // orange-500
  Permitted: '#eab308', // yellow-500
  Announced: '#0ea5e9', // sky-500
  Cancelled: '#f43f5e', // rose-500
};

export interface QuickJumpPreset {
  id: string;
  label: string;
  // Target point in Albers 975x610 space and zoom scale k
  x: number;
  y: number;
  k: number;
}

export const QUICK_JUMPS: QuickJumpPreset[] = [
  { id: 'us', label: 'Full US', x: 487.5, y: 305, k: 1 },
  { id: 'nova', label: 'NoVA', x: 816, y: 268, k: 8.5 },
  { id: 'ohio', label: 'Ohio', x: 726, y: 242, k: 5.5 },
  { id: 'phoenix', label: 'Phoenix', x: 222, y: 356, k: 5.5 },
  { id: 'dallas', label: 'Dallas/TX', x: 472, y: 405, k: 4.5 },
  { id: 'atlanta', label: 'Atlanta', x: 716, y: 365, k: 5.5 },
  { id: 'nc', label: 'NC Hub', x: 785, y: 326, k: 5.5 },
];

export interface HubCallout {
  fips: string;
  label: string;
  dx: number;
  dy: number;
}

export const TOP_HUB_CALLOUTS: HubCallout[] = [
  { fips: '51107', label: 'Loudoun, VA · 12.3 GW', dx: 22, dy: 4 },
  { fips: '04013', label: 'Maricopa, AZ · 9.4 GW', dx: -14, dy: 18 },
  { fips: '32029', label: 'Storey, NV · 6.0 GW', dx: 14, dy: -16 },
  { fips: '48221', label: 'Hood, TX · 5.3 GW', dx: -18, dy: 16 },
  { fips: '17031', label: 'Cook, IL · 3.5 GW', dx: 14, dy: -18 },
  { fips: '39089', label: 'Licking, OH · 2.6 GW', dx: -16, dy: -22 },
  { fips: '13121', label: 'Fulton, GA · 2.2 GW', dx: 16, dy: 14 },
  { fips: '06085', label: 'Santa Clara, CA · 1.5 GW', dx: 14, dy: 16 },
];
