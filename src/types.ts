export interface CandidateSummary {
  n: string;
  p: 'D' | 'R' | 'O' | string;
  v: number;
}

export interface ElectionRace {
  d: number;
  r: number;
  t: number;
  ds: number | null;
  cands?: CandidateSummary[];
  dists?: number;
  reportingCounties?: number;
}

export interface BestElectionRace extends ElectionRace {
  o: 'U.S. House' | 'U.S. Senate' | 'Governor' | string;
}

export type AnalysisLevel = 'county' | 'state' | 'gridRegion' | 'cbsa';
export type ExtendedAggregationLevel = AnalysisLevel | 'ruccTier' | 'censusDivision';
export type UrbanClass = 'Large Metro' | 'Small-Mid Metro' | 'Nonmetro';
export type CbsaType = 'Metro' | 'Micro';

export interface GeoUnitBase {
  // Location, Population & Area
  c: [number, number] | null;
  pop: number | null;
  vap: number | null;
  areaSqMi: number | null;
  popDens: number | null;

  // Demographics & Socioeconomics
  popG: number | null;
  mig: number | null;
  intlMig: number | null;
  natChg: number | null;
  gqPct: number | null;
  medAge: number | null;
  pct65: number | null;
  inc: number | null;
  pov: number | null;
  childPov: number | null;
  cbsaType?: CbsaType | null;

  // Data Center Power & Facilities
  mwT: number;
  mwO: number;
  mwC: number;
  mwP: number;
  mwCap: number;
  mwDens: number | null;
  mwPlanShare: number | null;
  mwOpShare: number | null;
  pipeRatio: number | null;
  bldg: number;
  campN: number;
  im3Pts: number;
  sqft: number;
  ops: number;
  atlasN: number;
  atlasOp: number;
  atlasCon: number;
  atlasPlan: number;
  atlasCanc: number;

  // Elections & Derived Electoral Metrics
  h26: ElectionRace | null;
  s26: ElectionRace | null;
  g26: ElectionRace | null;
  b26: BestElectionRace | null;
  h22: ElectionRace | null;
  p24: ElectionRace | null;
  p20: ElectionRace | null;
  sh2226: number | null;
  sh2426: number | null;
  sh2024: number | null;
  turn20: number | null;
  turn22: number | null;
  turn24: number | null;
  turn26: number | null;
  turnChg2024: number | null;
  turnChg2226: number | null;
  margin24: number | null;
  margin26: number | null;
  comp24: number | null;
  splitHS26: number | null;
  splitHG26: number | null;
  splitH22P20: number | null;

  // Public Grid, Electricity & Environment
  elecRes: number | null;
  elecInd: number | null;
  elecResChg: number | null;
  elecLoadChg: number | null;
  co2Rate: number | null;
  renPct: number | null;
  droughtD1: number | null;

  // AI Usage & Adoption
  aiUserPct?: number | null;
  claudeIdx?: number | null;
  claudeWorkPct?: number | null;
  btosAiBizPct?: number | null;
  btosGenAiPct?: number | null;

  // Additional Socioeconomic, Education & Age Controls
  pctBach?: number | null;
  pctSomeColl?: number | null;
  pct18_24?: number | null;
  pct25_44?: number | null;
  pctBroadband?: number | null;
  unemp23?: number | null;
}

export interface CountyRecord extends GeoUnitBase {
  f: string;
  n: string;
  s: string;
  sn: string;
  reg: string | null;
  regM: string;
  baCode: string | null;
  baName: string | null;
  nerc: string | null;
  utilName: string | null;
  rucc: number;
  urbanClass: UrbanClass;
  cbsaCode: string | null;
  cbsaTitle: string | null;
  cbsaType: CbsaType | null;
  censusDiv: string;
  nearestDcKm: number;
  dcWithin10km: number;
  unc26?: boolean;
}

export interface TopCountyRef {
  f: string;
  n: string;
  s: string;
  mwT: number;
  bldg: number;
  atlasN: number;
}

export interface AggregatedUnitRecord extends GeoUnitBase {
  id: string;
  level: Exclude<ExtendedAggregationLevel, 'county'>;
  name: string;
  code: string;
  countyCount: number;
  powerCountyCount: number;
  dcCountyCount: number;
  countyFips: string[];
  topCounties: TopCountyRef[];
  reportingCounts: Record<string, number>;
  ballotN: number;
}

export interface AggregationsData {
  states: Record<string, AggregatedUnitRecord>;
  gridRegions: Record<string, AggregatedUnitRecord>;
  cbsas: Record<string, AggregatedUnitRecord>;
  ruccTiers: Record<string, AggregatedUnitRecord>;
  censusDivisions: Record<string, AggregatedUnitRecord>;
}

export interface CorrelationMatrix {
  label: string;
  nTotal: number;
  indicators: string[];
  pearson: (number | null)[][];
  spearman: (number | null)[][];
  pValuesPearson: (number | null)[][];
  pValuesSpearman: (number | null)[][];
  nMatrix: number[][];
}

export interface GroupMetricStat {
  mean: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  std: number | null;
  n: number;
}

export interface GroupSummaryEntry {
  key: string;
  label: string;
  n: number;
  totalPop: number;
  totalMw: number;
  stats: Record<string, GroupMetricStat>;
}

export interface RegressionFit {
  id: string;
  xKey: string;
  yKey: string;
  xTransform: 'linear' | 'log1p';
  subset: 'all' | 'dcHost';
  slope: number;
  intercept: number;
  seHC3: number;
  r: number;
  r2: number;
  pValue: number;
  n: number;
}

export interface DistributionHistogram {
  bins: number[];
  countsAll: number[];
  countsDc: number[];
  countsControl: number[];
}

export interface RankingEntry {
  id: string;
  name: string;
  sublabel: string;
  value: number;
  mwT: number;
  pop: number;
  reportingCount: number | null;
  rank: number;
}

export interface AnalyticsData {
  correlations: {
    all: CorrelationMatrix;
    dcHost: CorrelationMatrix;
    focal: CorrelationMatrix;
  };
  groupSummaries: {
    dcVsControl: GroupSummaryEntry[];
    urbanVsRural: GroupSummaryEntry[];
    capacityTiers: GroupSummaryEntry[];
  };
  regressionFits: RegressionFit[];
  distributions: Record<string, DistributionHistogram>;
  rankings: {
    byLevel: Record<AnalysisLevel, Record<string, RankingEntry[]>>;
  };
}

export type AtlasStatusGroup =
  | 'Operational'
  | 'Under Construction'
  | 'Permitted'
  | 'Announced'
  | 'Cancelled';

export interface AtlasProject {
  id: string;
  name: string;
  status: string;
  statusGroup: AtlasStatusGroup;
  statusDate: string | null;
  owner: string | null;
  operator: string | null;
  users: string | null;
  devType: string | null;
  opModel: string | null;
  lon: number;
  lat: number;
  fips: string | null;
  county: string | null;
  state: string | null;
  regM: string;
  url: string | null;
  px?: [number, number] | null;
}

export interface Im3Facility {
  id: string;
  name: string;
  operator: string;
  sqft: number | null;
  lon: number;
  lat: number;
  fips: string | null;
  county: string | null;
  state: string | null;
  regM: string;
  px?: [number, number] | null;
}

export interface BallotMeasure {
  id: string;
  municipality: string;
  county: string;
  state: string;
  fips: string;
  title: string;
  type: string;
  powerCapMw: number | null;
  target: string;
  yesVotes: number;
  noVotes: number;
  yesPct: number;
  result: string;
  concerns: string;
  distKm: number | null;
  lon: number;
  lat: number;
  px?: [number, number] | null;
}

export interface ExternalSourceStatus {
  url: string;
  cachedFile: string;
  status: string;
}

export interface MetadataSummary {
  generatedAt: string;
  countyCount: number;
  stateCount: number;
  cbsaCount: number;
  powerCounties: number;
  totalMw: number;
  operatingMw: number;
  constructionMw: number;
  plannedMw: number;
  atlasProjectCount: number;
  im3CampusCount: number;
  im3BuildingCount: number;
  im3PointCount: number;
  ballotMeasureCount: number;
  coverage: Record<string, number>;
  gridRegions: string[];
  topOperators: string[];
  externalSources: Record<string, ExternalSourceStatus>;
}

export type ChoroplethIndicatorId =
  | 'b26_ds'
  | 'h26_ds'
  | 's26_ds'
  | 'g26_ds'
  | 'margin26'
  | 'splitHS26'
  | 'splitHG26'
  | 'sh2226'
  | 'sh2426'
  | 'sh2024'
  | 'splitH22P20'
  | 'p24_ds'
  | 'p20_ds'
  | 'h22_ds'
  | 'margin24'
  | 'comp24'
  | 'turn26'
  | 'turn24'
  | 'turn22'
  | 'turn20'
  | 'turnChg2226'
  | 'turnChg2024'
  | 'mwT'
  | 'mwO'
  | 'mwC'
  | 'mwP'
  | 'mwCap'
  | 'mwDens'
  | 'mwPlanShare'
  | 'mwOpShare'
  | 'pipeRatio'
  | 'sqft'
  | 'bldg'
  | 'ops'
  | 'atlasN'
  | 'nearestDcKm'
  | 'dcWithin10km'
  | 'aiUserPct'
  | 'claudeIdx'
  | 'claudeWorkPct'
  | 'btosAiBizPct'
  | 'btosGenAiPct'
  | 'elecRes'
  | 'elecInd'
  | 'elecResChg'
  | 'elecLoadChg'
  | 'co2Rate'
  | 'renPct'
  | 'droughtD1'
  | 'inc'
  | 'pov'
  | 'childPov'
  | 'popG'
  | 'mig'
  | 'intlMig'
  | 'natChg'
  | 'popDens'
  | 'medAge'
  | 'pct65'
  | 'gqPct'
  | 'pctBach'
  | 'pctSomeColl'
  | 'pct18_24'
  | 'pct25_44'
  | 'pctBroadband'
  | 'unemp23'
  | 'rucc'
  | 'pop'
  | 'none';

export type PowerMetricId = 'mwT' | 'mwO' | 'mwC' | 'mwP';

export interface OverlayVisibility {
  powerBubbles: boolean;
  ballotMeasures: boolean;
  atlasProjects: boolean;
  im3Campuses: boolean;
  im3Buildings: boolean;
  im3Points?: boolean;
  hubLabels: boolean;
}

export interface FilterState {
  gridRegion: string;
  minMw: number;
  minPop: number;
  minPopDens: number;
  operator: string;
  atlasStatuses: Record<AtlasStatusGroup, boolean>;
  choroplethOpacity: number;
}

export type HoverTarget =
  | { kind: 'county'; county: CountyRecord; x: number; y: number; excludedByFilter?: boolean }
  | { kind: 'region'; unit: AggregatedUnitRecord; x: number; y: number; excludedByFilter?: boolean }
  | { kind: 'powerBubble'; county: CountyRecord; metric: PowerMetricId; x: number; y: number }
  | { kind: 'atlasProject'; project: AtlasProject; county?: CountyRecord; x: number; y: number }
  | { kind: 'im3Campus'; facility: Im3Facility; county?: CountyRecord; x: number; y: number }
  | { kind: 'im3Building'; facility: Im3Facility; county?: CountyRecord; x: number; y: number }
  | { kind: 'im3Point'; facility: Im3Facility; county?: CountyRecord; x: number; y: number }
  | { kind: 'ballotMeasure'; measure: BallotMeasure; county?: CountyRecord; x: number; y: number };

export type PinnedTarget =
  | { kind: 'county'; county: CountyRecord }
  | { kind: 'region'; unit: AggregatedUnitRecord }
  | { kind: 'atlasProject'; project: AtlasProject; county?: CountyRecord }
  | { kind: 'im3Campus'; facility: Im3Facility; county?: CountyRecord }
  | { kind: 'im3Building'; facility: Im3Facility; county?: CountyRecord }
  | { kind: 'im3Point'; facility: Im3Facility; county?: CountyRecord }
  | { kind: 'ballotMeasure'; measure: BallotMeasure; county?: CountyRecord };


