import * as THREE from "three";
import type {
  Feature,
  GeoJsonProperties,
  MultiPolygon,
  Polygon,
} from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";
import { lonLatToGlobalUV } from "@/utils/globalTerrainUV";

export type ProvinceFeature = Feature<Polygon | MultiPolygon, GeoJsonProperties>;

export type ProvinceMeshBundle = {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  lineSegments: THREE.LineLoop[];
};

function ringToShapePoints(
  ring: number[][],
  projection: ChinaProjection,
): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  for (const coord of ring) {
    const projected = lngLatToXY(projection, coord[0], coord[1]);
    if (!projected) continue;
    points.push(new THREE.Vector2(projected[0], projected[1]));
  }
  return points;
}

function normalizeShapeWinding(shapePoints: THREE.Vector2[]): THREE.Vector2[] {
  if (!shapePoints.length) return shapePoints;
  return THREE.ShapeUtils.isClockWise(shapePoints)
    ? [...shapePoints].reverse()
    : shapePoints;
}

function applyGlobalUVToMesh(
  mesh: THREE.Mesh,
  _outerRing: number[][],
  projection: ChinaProjection,
): void {
  const geometry = mesh.geometry as THREE.ExtrudeGeometry;
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
  if (!posAttr) return;

  const positions = posAttr.array as Float32Array;
  const uvArray = new Float32Array(posAttr.count * 2);

  for (let i = 0; i < posAttr.count; i++) {
    const px = positions[i * 3] * 100;
    const py = -(positions[i * 3 + 1] * 100);

    let lon = 104;
    let lat = 35;
    try {
      const inv = projection.invert?.([px, py]);
      if (inv && isFinite(inv[0]) && isFinite(inv[1])) {
        lon = inv[0];
        lat = inv[1];
      }
    } catch {
      // keep defaults
    }

    const { u, v } = lonLatToGlobalUV(lon, lat);
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));
}

export function applyGlobalUVToBundle(
  bundle: ProvinceMeshBundle,
  feature: ProvinceFeature,
  projection: ChinaProjection,
): void {
  if (!feature.geometry) return;

  const polygonSets =
    feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;

  let meshIdx = 0;
  for (const polygonRings of polygonSets) {
    if (!polygonRings.length) continue;
    const outerRing = polygonRings[0];
    if (outerRing.length < 3) continue;

    if (meshIdx < bundle.meshes.length) {
      applyGlobalUVToMesh(bundle.meshes[meshIdx], outerRing, projection);
      meshIdx++;
    }
  }
}

export function applyGlobalUVToMeshFromFeature(
  mesh: THREE.Mesh,
  feature: ProvinceFeature,
  projection: ChinaProjection,
): void {
  if (!feature.geometry) return;

  const polygonSets =
    feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;

  for (const polygonRings of polygonSets) {
    if (!polygonRings.length) continue;
    const outerRing = polygonRings[0];
    if (outerRing.length >= 3) {
      applyGlobalUVToMesh(mesh, outerRing, projection);
      return;
    }
  }
}

export function createProvinceMeshes(
  feature: ProvinceFeature,
  projection: ChinaProjection,
  materials: {
    topMaterial: THREE.Material;
    sideMaterial: THREE.Material;
    lineMaterial: THREE.LineBasicMaterial;
    depth: number;
    bevelEnabled?: boolean;
    bevelThickness?: number;
    bevelSize?: number;
  },
): ProvinceMeshBundle {
  const group = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  const lineSegments: THREE.LineLoop[] = [];
  if (!feature.geometry) {
    return { group, meshes, lineSegments };
  }
  const provinceName =
    (feature.properties?.fullname as string) ||
    (feature.properties?.name as string) ||
    (feature.properties?.NAME as string) ||
    (feature.properties?.Name as string) ||
    "未知省份";

  const polygonSets =
    feature.geometry.type === "Polygon"
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;

  for (const polygonRings of polygonSets) {
    if (!polygonRings.length) continue;
    const outer = normalizeShapeWinding(ringToShapePoints(polygonRings[0], projection));
    if (outer.length < 3) continue;

    const shape = new THREE.Shape(outer);
    for (const holeRing of polygonRings.slice(1)) {
      const hole = ringToShapePoints(holeRing, projection);
      if (hole.length < 3) continue;
      shape.holes.push(new THREE.Path(hole));
    }

    const depth = materials.depth;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: materials.bevelEnabled ?? true,
      bevelThickness: materials.bevelThickness ?? 0.018,
      bevelSize: materials.bevelSize ?? 0.014,
      bevelSegments: 2,
      curveSegments: 4,
    });
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(geometry, [
      materials.topMaterial.clone(),
      materials.sideMaterial.clone(),
    ]);
    mesh.userData = {
      type: "province",
      name: provinceName,
      properties: feature.properties ?? {},
      depth,
    };
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    meshes.push(mesh);
    group.add(mesh);

    const rimZ = depth + 0.012;
    for (const ring of polygonRings) {
      const linePoints2d = ringToShapePoints(ring, projection);
      if (linePoints2d.length < 3) continue;
      const linePoints3d = linePoints2d.map((p) => new THREE.Vector3(p.x, p.y, rimZ));
      const lineGeometry = new THREE.BufferGeometry().setFromPoints(linePoints3d);
      const line = new THREE.LineLoop(lineGeometry, materials.lineMaterial.clone());
      line.userData = mesh.userData;
      lineSegments.push(line);
      group.add(line);
    }
  }

  group.userData = {
    type: "province-group",
    name: provinceName,
    properties: feature.properties ?? {},
  };

  return {
    group,
    meshes,
    lineSegments,
  };
}

export function createProvinceMesh(
  feature: ProvinceFeature,
  projection: ChinaProjection,
  materials: {
    topMaterial: THREE.Material;
    sideMaterial: THREE.Material;
    lineMaterial: THREE.LineBasicMaterial;
    depth: number;
    bevelEnabled?: boolean;
    bevelThickness?: number;
    bevelSize?: number;
  },
): ProvinceMeshBundle {
  return createProvinceMeshes(feature, projection, materials);
}
