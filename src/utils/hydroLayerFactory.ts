import * as THREE from "three";
import type {
  FeatureCollection,
  Geometry,
  MultiPolygon,
  Polygon,
  LineString,
  MultiLineString,
} from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";
import { calculateTerrainHeight } from "@/utils/terrainHeightFunction";

export type HydroLayerGroup = {
  group: THREE.Group;
  rivers: THREE.Line[];
  lakes: THREE.Mesh[];
};

const RIVER_COLOR = new THREE.Color("#68d4e8");
const LAKE_FILL_COLOR = new THREE.Color("#369ec2");

function sampleSurfaceZ(
  lng: number,
  lat: number,
  baseZ: number,
  elevationScale: number,
  exaggeration: number,
  extraOffset: number,
): number {
  const h = Math.pow(Math.max(0, Math.min(1, calculateTerrainHeight(lng, lat))), 1.18);
  return baseZ + h * elevationScale * exaggeration + extraOffset;
}

function projectCoordsWithElevation(
  coords: number[][],
  projection: ChinaProjection,
  baseZ: number,
  elevationScale: number,
  exaggeration: number,
  extraOffset: number,
): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < coords.length; i += 1) {
    const [lng, lat] = coords[i];
    const projected = lngLatToXY(projection, lng, lat);
    if (!projected) continue;
    const z = sampleSurfaceZ(lng, lat, baseZ, elevationScale, exaggeration, extraOffset);
    points.push(new THREE.Vector3(projected[0], projected[1], z));
  }
  return points;
}

function createRiverLine(
  coordinates: number[][],
  projection: ChinaProjection,
  baseZ: number,
  elevationScale: number,
  exaggeration: number,
): THREE.Line | null {
  const points = projectCoordsWithElevation(
    coordinates,
    projection,
    baseZ,
    elevationScale,
    exaggeration,
    0.022,
  );
  if (points.length < 2) return null;

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: RIVER_COLOR,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    depthTest: true,
  });

  const line = new THREE.Line(geometry, material);
  line.renderOrder = 22;
  return line;
}

function createLakeMesh(
  coordinates: number[][][],
  projection: ChinaProjection,
  baseZ: number,
  elevationScale: number,
  exaggeration: number,
): THREE.Mesh | null {
  const outerRing = coordinates[0];
  if (!outerRing || outerRing.length < 3) return null;

  const points = projectCoordsWithElevation(
    outerRing,
    projection,
    baseZ,
    elevationScale,
    exaggeration,
    0.018,
  );
  if (points.length < 3) return null;

  let avgZ = 0;
  for (const p of points) avgZ += p.z;
  avgZ /= points.length;

  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.y)));
  for (let i = 1; i < coordinates.length; i += 1) {
    const holePoints = projectCoordsWithElevation(
      coordinates[i],
      projection,
      baseZ,
      elevationScale,
      exaggeration,
      0.018,
    );
    if (holePoints.length < 3) continue;
    shape.holes.push(new THREE.Path(holePoints.map((p) => new THREE.Vector2(p.x, p.y))));
  }

  const geometry = new THREE.ShapeGeometry(shape);
  geometry.translate(0, 0, avgZ);
  const material = new THREE.MeshBasicMaterial({
    color: LAKE_FILL_COLOR,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 21;
  return mesh;
}

export function createHydroLayer(
  riversGeoJson: unknown | null,
  lakesGeoJson: unknown | null,
  projection: ChinaProjection,
  options?: { baseZ?: number; elevationScale?: number; exaggeration?: number },
): HydroLayerGroup {
  const baseZ = options?.baseZ ?? 0.16;
  const elevationScale = options?.elevationScale ?? 0.26;
  const exaggeration = options?.exaggeration ?? 2;

  const group = new THREE.Group();
  group.renderOrder = 21;
  const rivers: THREE.Line[] = [];
  const lakes: THREE.Mesh[] = [];

  if (riversGeoJson && typeof riversGeoJson === "object") {
    const geoJson = riversGeoJson as FeatureCollection<Geometry>;
    for (const feature of geoJson.features) {
      if (!feature.geometry) continue;
      if (feature.geometry.type === "LineString") {
        const line = createRiverLine(
          (feature.geometry as LineString).coordinates,
          projection,
          baseZ,
          elevationScale,
          exaggeration,
        );
        if (line) {
          group.add(line);
          rivers.push(line);
        }
      } else if (feature.geometry.type === "MultiLineString") {
        for (const lineCoords of (feature.geometry as MultiLineString).coordinates) {
          const line = createRiverLine(
            lineCoords,
            projection,
            baseZ,
            elevationScale,
            exaggeration,
          );
          if (line) {
            group.add(line);
            rivers.push(line);
          }
        }
      }
    }
  }

  if (lakesGeoJson && typeof lakesGeoJson === "object") {
    const geoJson = lakesGeoJson as FeatureCollection<Geometry>;
    for (const feature of geoJson.features) {
      if (!feature.geometry) continue;
      if (feature.geometry.type === "Polygon") {
        const mesh = createLakeMesh(
          (feature.geometry as Polygon).coordinates,
          projection,
          baseZ,
          elevationScale,
          exaggeration,
        );
        if (mesh) {
          group.add(mesh);
          lakes.push(mesh);
        }
      } else if (feature.geometry.type === "MultiPolygon") {
        for (const polygonCoords of (feature.geometry as MultiPolygon).coordinates) {
          const mesh = createLakeMesh(
            polygonCoords,
            projection,
            baseZ,
            elevationScale,
            exaggeration,
          );
          if (mesh) {
            group.add(mesh);
            lakes.push(mesh);
          }
        }
      }
    }
  }

  group.visible = false;
  return { group, rivers, lakes };
}

export function setHydroLayerVisibility(
  hydroLayer: HydroLayerGroup,
  visible: boolean,
): void {
  hydroLayer.group.visible = visible;
}

export function disposeHydroLayer(hydroLayer: HydroLayerGroup): void {
  for (const river of hydroLayer.rivers) {
    river.geometry.dispose();
    (river.material as THREE.Material).dispose();
  }
  for (const lake of hydroLayer.lakes) {
    lake.geometry.dispose();
    (lake.material as THREE.Material).dispose();
  }
  hydroLayer.group.clear();
}
