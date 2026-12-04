import { useEffect, useState } from 'react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';
import type {
  GeometryCollection,
  MultiPolygon,
  Objects,
  Polygon,
  Topology,
} from 'topojson-specification';
import type { FeatureCollection, GeoJsonProperties, Geometry } from 'geojson';
import usAtlasTopo from 'us-atlas/counties-albers-10m.json';
import type {
  AggregationsData,
  AnalyticsData,
  AtlasProject,
  BallotMeasure,
  CountyRecord,
  Im3Facility,
  MetadataSummary,
} from '../types';

export interface GeoUnitGeom {
  id: string;
  d: string;
  cx: number;
  cy: number;
  bounds: [[number, number], [number, number]];
}

export type CountyFeatureGeom = GeoUnitGeom;

export interface LoadedMapData {
  countiesByFips: Record<string, CountyRecord>;
  countyList: CountyRecord[];
  countyFeatures: GeoUnitGeom[];
  featureByFips: Record<string, GeoUnitGeom>;
  stateFeatures: GeoUnitGeom[];
  stateFeatureById: Record<string, GeoUnitGeom>;
  gridRegionFeatures: GeoUnitGeom[];
  gridRegionFeatureById: Record<string, GeoUnitGeom>;
  gridRegionMeshD: string;
  cbsaFeatures: GeoUnitGeom[];
  cbsaFeatureById: Record<string, GeoUnitGeom>;
  nonCbsaOutlineD: string;
  statesMeshD: string;
  nationOutlineD: string;
  aggregations: AggregationsData;
  analytics: AnalyticsData;
  atlasProjects: AtlasProject[];
  im3Campuses: Im3Facility[];
  im3Buildings: Im3Facility[];
  im3Points: Im3Facility[];
  ballotMeasures: BallotMeasure[];
  metadata: MetadataSummary;
}

interface UsAtlasObjects extends Objects<GeoJsonProperties> {
  counties: GeometryCollection<{ name?: string }>;
  states: GeometryCollection<{ name?: string }>;
  nation: GeometryCollection;
}

function padFips5(rawId: string | number | undefined): string {
  return String(rawId ?? '').padStart(5, '0');
}

function padFips2(rawId: string | number | undefined): string {
  return String(rawId ?? '').padStart(2, '0');
}

function sanitizeBounds(
  raw: [[number, number], [number, number]],
): [[number, number], [number, number]] {
  const [[x0, y0], [x1, y1]] = raw;
  return [
    [Number.isFinite(x0) ? x0 : 0, Number.isFinite(y0) ? y0 : 0],
    [Number.isFinite(x1) ? x1 : 975, Number.isFinite(y1) ? y1 : 610],
  ];
}

export function useMapData() {
  const [data, setData] = useState<LoadedMapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const [
          countiesRes,
          aggregationsRes,
          analyticsRes,
          atlasRes,
          campusesRes,
          buildingsRes,
          pointsRes,
          ballotRes,
          metaRes,
        ] = await Promise.all([
          fetch('data/counties.json'),
          fetch('data/aggregations.json'),
          fetch('data/analytics.json'),
          fetch('data/atlas_projects.json'),
          fetch('data/im3_campuses.json'),
          fetch('data/im3_buildings.json'),
          fetch('data/im3_points.json'),
          fetch('data/ballot_measures_2026.json'),
          fetch('data/metadata.json'),
        ]);

        if (
          !countiesRes.ok ||
          !aggregationsRes.ok ||
          !analyticsRes.ok ||
          !atlasRes.ok ||
          !campusesRes.ok ||
          !buildingsRes.ok ||
          !pointsRes.ok ||
          !ballotRes.ok ||
          !metaRes.ok
        ) {
          throw new Error('Failed to load one or more map data files from /data/.');
        }

        const [
          countiesByFips,
          aggregations,
          analytics,
          rawAtlas,
          rawCampuses,
          rawBuildings,
          rawPoints,
          rawBallot,
          metadata,
        ]: [
          Record<string, CountyRecord>,
          AggregationsData,
          AnalyticsData,
          AtlasProject[],
          Im3Facility[],
          Im3Facility[],
          Im3Facility[],
          BallotMeasure[],
          MetadataSummary,
        ] = await Promise.all([
          countiesRes.json(),
          aggregationsRes.json(),
          analyticsRes.json(),
          atlasRes.json(),
          campusesRes.json(),
          buildingsRes.json(),
          pointsRes.json(),
          ballotRes.json(),
          metaRes.json(),
        ]);

        if (cancelled) return;

        // Pre-compute SVG path strings from pre-projected us-atlas Albers 975x610 TopoJSON
        const topo = usAtlasTopo as unknown as Topology<UsAtlasObjects>;
        const pathGen = geoPath();

        const countiesGeo = feature(
          topo,
          topo.objects.counties,
        ) as unknown as FeatureCollection<Geometry, { name?: string }>;
        const statesGeo = feature(
          topo,
          topo.objects.states,
        ) as unknown as FeatureCollection<Geometry, { name?: string }>;
        const statesMeshGeo = mesh(topo, topo.objects.states, (a, b) => a !== b);
        const nationGeo = feature(topo, topo.objects.nation);

        // Index raw TopoJSON county polygons by 5-digit FIPS for multi-level merging
        const countyGeomByFips = new Map<string, Polygon | MultiPolygon>();
        for (const geom of topo.objects.counties.geometries) {
          if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
            const fips = padFips5(geom.id);
            countyGeomByFips.set(fips, geom);
          }
        }

        // 1. County features (3,142)
        const countyFeatures: GeoUnitGeom[] = [];
        const featureByFips: Record<string, GeoUnitGeom> = {};
        for (const feat of countiesGeo.features) {
          const fips = padFips5(feat.id);
          const d = pathGen(feat);
          if (!d) continue;
          const [cx, cy] = pathGen.centroid(feat);
          const item: GeoUnitGeom = {
            id: fips,
            d,
            cx: Number.isFinite(cx) ? cx : 0,
            cy: Number.isFinite(cy) ? cy : 0,
            bounds: sanitizeBounds(pathGen.bounds(feat)),
          };
          countyFeatures.push(item);
          featureByFips[fips] = item;
        }

        // 2. State features (51)
        const stateFeatures: GeoUnitGeom[] = [];
        const stateFeatureById: Record<string, GeoUnitGeom> = {};
        for (const feat of statesGeo.features) {
          const stFips = padFips2(feat.id);
          if (!aggregations.states[stFips]) continue;
          const d = pathGen(feat);
          if (!d) continue;
          const [cx, cy] = pathGen.centroid(feat);
          const item: GeoUnitGeom = {
            id: stFips,
            d,
            cx: Number.isFinite(cx) ? cx : 0,
            cy: Number.isFinite(cy) ? cy : 0,
            bounds: sanitizeBounds(pathGen.bounds(feat)),
          };
          stateFeatures.push(item);
          stateFeatureById[stFips] = item;
        }

        // 3. Grid Region features (11, merged from constituent counties)
        const gridRegionFeatures: GeoUnitGeom[] = [];
        const gridRegionFeatureById: Record<string, GeoUnitGeom> = {};
        for (const [regId, unit] of Object.entries(aggregations.gridRegions)) {
          const geoms: Array<Polygon | MultiPolygon> = [];
          for (const fips of unit.countyFips) {
            const g = countyGeomByFips.get(fips);
            if (g) geoms.push(g);
          }
          if (geoms.length === 0) continue;
          const merged = merge(topo, geoms);
          const d = pathGen(merged);
          if (!d) continue;
          const [cx, cy] = pathGen.centroid(merged);
          const item: GeoUnitGeom = {
            id: regId,
            d,
            cx: Number.isFinite(cx) ? cx : 0,
            cy: Number.isFinite(cy) ? cy : 0,
            bounds: sanitizeBounds(pathGen.bounds(merged)),
          };
          gridRegionFeatures.push(item);
          gridRegionFeatureById[regId] = item;
        }

        const gridRegionMeshD =
          pathGen(
            mesh(topo, topo.objects.counties, (a, b) => {
              if (a === b) return false;
              const regA = countiesByFips[padFips5(a.id)]?.regM;
              const regB = countiesByFips[padFips5(b.id)]?.regM;
              return regA !== regB;
            }),
          ) ?? '';

        // 4. CBSA Metro/Micro Cluster features (924) + non-CBSA rural backdrop
        const cbsaFeatures: GeoUnitGeom[] = [];
        const cbsaFeatureById: Record<string, GeoUnitGeom> = {};
        const cbsaFipsSet = new Set<string>();
        for (const [cbsaId, unit] of Object.entries(aggregations.cbsas)) {
          const geoms: Array<Polygon | MultiPolygon> = [];
          for (const fips of unit.countyFips) {
            cbsaFipsSet.add(fips);
            const g = countyGeomByFips.get(fips);
            if (g) geoms.push(g);
          }
          if (geoms.length === 0) continue;
          const merged = merge(topo, geoms);
          const d = pathGen(merged);
          if (!d) continue;
          const [cx, cy] = pathGen.centroid(merged);
          const item: GeoUnitGeom = {
            id: cbsaId,
            d,
            cx: Number.isFinite(cx) ? cx : 0,
            cy: Number.isFinite(cy) ? cy : 0,
            bounds: sanitizeBounds(pathGen.bounds(merged)),
          };
          cbsaFeatures.push(item);
          cbsaFeatureById[cbsaId] = item;
        }

        const nonCbsaGeoms: Array<Polygon | MultiPolygon> = [];
        for (const [fips, geom] of countyGeomByFips.entries()) {
          if (!cbsaFipsSet.has(fips)) {
            nonCbsaGeoms.push(geom);
          }
        }
        const nonCbsaOutlineD =
          nonCbsaGeoms.length > 0 ? (pathGen(merge(topo, nonCbsaGeoms)) ?? '') : '';

        const statesMeshD = pathGen(statesMeshGeo) ?? '';
        const nationOutlineD = pathGen(nationGeo) ?? '';

        // Project lon/lat points into exact 975x610 us-atlas Albers coordinates
        const projection = geoAlbersUsa().scale(1300).translate([487.5, 305]);

        const projectPoint = (lon: number, lat: number): [number, number] | null => {
          const pt = projection([lon, lat]);
          return pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1]) ? pt : null;
        };

        const atlasProjects = rawAtlas.map((p) => ({
          ...p,
          px: projectPoint(p.lon, p.lat),
        }));
        const im3Campuses = rawCampuses.map((c) => ({
          ...c,
          px: projectPoint(c.lon, c.lat),
        }));
        const im3Buildings = rawBuildings.map((b) => ({
          ...b,
          px: projectPoint(b.lon, b.lat),
        }));
        const im3Points = rawPoints.map((pt) => ({
          ...pt,
          px: projectPoint(pt.lon, pt.lat),
        }));
        const ballotMeasures = rawBallot.map((m) => ({
          ...m,
          px: projectPoint(m.lon, m.lat),
        }));

        setData({
          countiesByFips,
          countyList: Object.values(countiesByFips),
          countyFeatures,
          featureByFips,
          stateFeatures,
          stateFeatureById,
          gridRegionFeatures,
          gridRegionFeatureById,
          gridRegionMeshD,
          cbsaFeatures,
          cbsaFeatureById,
          nonCbsaOutlineD,
          statesMeshD,
          nationOutlineD,
          aggregations,
          analytics,
          atlasProjects,
          im3Campuses,
          im3Buildings,
          im3Points,
          ballotMeasures,
          metadata,
        });
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unknown loading error');
          setLoading(false);
        }
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error };
}
