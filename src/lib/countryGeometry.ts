import earcut from "earcut";
import * as THREE from "three";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { latLngToVector3 } from "@/lib/geo";
import { mythIdFromIso, mythIdFromName } from "@/lib/mythCountryMap";

const DEG = Math.PI / 180;

export type SurfaceState = "default" | "hover" | "selected";

export type CountryFeatureProps = {
  name: string;
  isoA3: string;
  mythId?: string;
  nameZh?: string;
};

export type CountrySurface = {
  group: THREE.Group;
  mesh: THREE.Mesh;
  borderLine: THREE.LineSegments;
  glowLine: THREE.LineSegments;
  name: string;
  nameZh: string;
  isoA3: string;
  mythId?: string;
  baseRadius: number;
  normals: Float32Array;
  centroid: THREE.Vector3;
  state: SurfaceState;
  currentLift: number;
  targetLift: number;
};

export const DEFAULT_LIFT = 0;
export const HOVER_LIFT = 0.012;
export const SELECT_LIFT = 0.085;
const BASE_SURFACE_RADIUS = 1.006;

const STYLE = {
  default: {
    fill: 0x3d4f63,
    emissive: 0x0a1018,
    emissiveIntensity: 0.05,
    opacity: 0.14,
    border: 0x2a3545,
    glow: 0x00e5ff,
    glowVisible: false,
  },
  hover: {
    fill: 0x00a8e8,
    emissive: 0x00e5ff,
    emissiveIntensity: 0.75,
    opacity: 0.52,
    border: 0x00e5ff,
    glow: 0x00e5ff,
    glowVisible: true,
  },
  selected: {
    fill: 0xffb300,
    emissive: 0xffd54f,
    emissiveIntensity: 0.85,
    opacity: 0.94,
    border: 0xffd54f,
    glow: 0xffc107,
    glowVisible: true,
  },
} as const;

function simplifyRing(
  ring: number[][],
  minStepDeg = 0.65,
  maxPoints = 80,
): number[][] {
  if (ring.length <= 4) return ring;
  const out: number[][] = [ring[0]];
  for (let i = 1; i < ring.length; i++) {
    const [lng1, lat1] = out[out.length - 1];
    const [lng2, lat2] = ring[i];
    const d = Math.hypot(lng2 - lng1, lat2 - lat1);
    if (d >= minStepDeg) out.push(ring[i]);
  }
  if (out.length > maxPoints) {
    const step = Math.ceil(out.length / maxPoints);
    return out.filter((_, i) => i % step === 0 || i === out.length - 1);
  }
  const last = ring[ring.length - 1];
  const tail = out[out.length - 1];
  if (tail[0] !== last[0] || tail[1] !== last[1]) out.push(last);
  return out;
}

function ringCentroid(ring: number[][]): [number, number] {
  let lng = 0;
  let lat = 0;
  for (const p of ring) {
    lng += p[0];
    lat += p[1];
  }
  const n = ring.length || 1;
  return [lng / n, lat / n];
}

function ringToGeometry(
  ring: number[][],
  radius: number,
): THREE.BufferGeometry | null {
  if (ring.length < 3) return null;

  const [cLng, cLat] = ringCentroid(ring);
  const cLatRad = cLat * DEG;
  const cosLat = Math.cos(cLatRad) || 0.001;

  const flat: number[] = [];
  const vectors: THREE.Vector3[] = [];

  for (const [lng, lat] of ring) {
    const x = (lng - cLng) * cosLat * DEG * radius;
    const y = (lat - cLat) * DEG * radius;
    flat.push(x, y);
    vectors.push(latLngToVector3(lat, lng, radius));
  }

  let indices: number[];
  try {
    indices = earcut(flat, undefined, 2);
  } catch {
    return null;
  }
  if (indices.length < 3) return null;

  const positions = new Float32Array(indices.length * 3);
  for (let i = 0; i < indices.length; i++) {
    const v = vectors[indices[i]];
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function polygonToGeometries(
  polygons: number[][][][],
  radius: number,
): THREE.BufferGeometry[] {
  const geometries: THREE.BufferGeometry[] = [];
  for (const polygon of polygons) {
    const outer = simplifyRing(polygon[0] as number[][]);
    const geom = ringToGeometry(outer, radius);
    if (geom) geometries.push(geom);
  }
  return geometries;
}

function mergeGeometries(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geoms.length === 1) return geoms[0];
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  for (const g of geoms) {
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    }
    g.dispose();
  }
  merged.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(positions), 3),
  );
  merged.computeVertexNormals();
  return merged;
}

function computeCentroid3(geometry: THREE.BufferGeometry): THREE.Vector3 {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    c.x += pos.getX(i);
    c.y += pos.getY(i);
    c.z += pos.getZ(i);
  }
  return c.divideScalar(pos.count || 1).normalize();
}

function makeEdgeLines(
  geometry: THREE.BufferGeometry,
  color: number,
  opacity: number,
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(geometry, 18);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  line.raycast = () => {};
  return line;
}

export function applyLift(surface: CountrySurface, lift: number) {
  const pos = surface.mesh.geometry.getAttribute(
    "position",
  ) as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const r = surface.baseRadius + lift;
  for (let i = 0; i < surface.normals.length / 3; i++) {
    arr[i * 3] = surface.normals[i * 3] * r;
    arr[i * 3 + 1] = surface.normals[i * 3 + 1] * r;
    arr[i * 3 + 2] = surface.normals[i * 3 + 2] * r;
  }
  pos.needsUpdate = true;
  surface.mesh.geometry.computeVertexNormals();

  surface.borderLine.geometry.dispose();
  surface.borderLine.geometry = new THREE.EdgesGeometry(
    surface.mesh.geometry,
    18,
  );
  surface.glowLine.geometry.dispose();
  surface.glowLine.geometry = new THREE.EdgesGeometry(
    surface.mesh.geometry,
    10,
  );
}

export function applySurfaceState(surface: CountrySurface) {
  const style = STYLE[surface.state];
  const mat = surface.mesh.material as THREE.MeshPhongMaterial;
  mat.color.setHex(style.fill);
  mat.emissive.setHex(style.emissive);
  mat.emissiveIntensity = style.emissiveIntensity;
  mat.opacity = style.opacity;

  (surface.borderLine.material as THREE.LineBasicMaterial).color.setHex(
    style.border,
  );
  (surface.borderLine.material as THREE.LineBasicMaterial).opacity =
    surface.state === "default" ? 0.45 : 0.95;

  const glowMat = surface.glowLine.material as THREE.LineBasicMaterial;
  glowMat.color.setHex(style.glow);
  glowMat.opacity = surface.state === "selected" ? 1 : 0.85;
  surface.glowLine.visible = style.glowVisible;

  surface.targetLift =
    surface.state === "selected"
      ? SELECT_LIFT
      : surface.state === "hover"
        ? HOVER_LIFT
        : DEFAULT_LIFT;
}

export function createCountrySurface(
  geometry: THREE.BufferGeometry,
  props: CountryFeatureProps,
  initialState: SurfaceState = "default",
): CountrySurface {
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = new Float32Array(posAttr.array.length);
  for (let i = 0; i < posAttr.array.length / 3; i++) {
    const nx = posAttr.array[i * 3];
    const ny = posAttr.array[i * 3 + 1];
    const nz = posAttr.array[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[i * 3] = nx / len;
    normals[i * 3 + 1] = ny / len;
    normals[i * 3 + 2] = nz / len;
  }

  const material = new THREE.MeshPhongMaterial({
    color: STYLE.default.fill,
    transparent: true,
    opacity: STYLE.default.opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    emissive: new THREE.Color(STYLE.default.emissive),
    emissiveIntensity: STYLE.default.emissiveIntensity,
    shininess: 12,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData = {
    isoA3: props.isoA3,
    name: props.name,
    mythId: props.mythId,
    isCountry: true,
  };

  const borderLine = makeEdgeLines(geometry, STYLE.default.border, 0.45);
  const glowLine = makeEdgeLines(geometry, STYLE.hover.glow, 0.9);
  glowLine.visible = false;

  const group = new THREE.Group();
  group.add(mesh);
  group.add(borderLine);
  group.add(glowLine);

  const nameZh = props.nameZh ?? props.name;

  const surface: CountrySurface = {
    group,
    mesh,
    borderLine,
    glowLine,
    name: props.name,
    nameZh,
    isoA3: props.isoA3,
    mythId: props.mythId,
    baseRadius: BASE_SURFACE_RADIUS,
    normals,
    centroid: computeCentroid3(geometry),
    state: initialState,
    currentLift: DEFAULT_LIFT,
    targetLift: DEFAULT_LIFT,
  };

  applySurfaceState(surface);
  applyLift(surface, surface.currentLift);
  return surface;
}

function extractIso(props: Record<string, unknown>): string {
  const iso =
    (props.ISO_A3 as string) ||
    (props.iso_a3 as string) ||
    (props.ADM0_A3 as string) ||
    "";
  if (iso && iso !== "-99") return iso.toUpperCase();
  return "";
}

function extractName(props: Record<string, unknown>): string {
  return (
    (props.NAME as string) ||
    (props.NAME_EN as string) ||
    (props.name as string) ||
    (props.ADMIN as string) ||
    "Unknown"
  );
}

function featuresFromGeoJSON(
  data: GeoJSON.FeatureCollection,
  activeMythId?: string,
  nameZhByMyth?: Record<string, string>,
): CountrySurface[] {
  const surfaces: CountrySurface[] = [];
  for (const f of data.features) {
    if (!f.geometry) continue;
    const props = f.properties ?? {};
    const isoA3 = extractIso(props as Record<string, unknown>);
    const name = extractName(props as Record<string, unknown>);
    const mythId = mythIdFromIso(isoA3) ?? mythIdFromName(name);
    const geoms = geometriesFromFeature(f.geometry, BASE_SURFACE_RADIUS);
    if (!geoms.length) continue;

    const initialState: SurfaceState =
      mythId && mythId === activeMythId ? "selected" : "default";

    surfaces.push(
      createCountrySurface(
        mergeGeometries(geoms),
        {
          name,
          isoA3,
          mythId,
          nameZh: mythId ? nameZhByMyth?.[mythId] : undefined,
        },
        initialState,
      ),
    );
  }
  return surfaces;
}

function geometriesFromFeature(
  g: GeoJSON.Geometry,
  radius: number,
): THREE.BufferGeometry[] {
  if (g.type === "Polygon") {
    return polygonToGeometries([g.coordinates as number[][][]], radius);
  }
  if (g.type === "MultiPolygon") {
    const all: THREE.BufferGeometry[] = [];
    for (const poly of g.coordinates as number[][][][]) {
      all.push(...polygonToGeometries([poly], radius));
    }
    return all;
  }
  return [];
}

export async function loadCountrySurfaces(
  activeMythId?: string,
  nameZhByMyth?: Record<string, string>,
): Promise<CountrySurface[]> {
  const geoRes = await fetch("/geo/countries-110m.geojson");
  if (geoRes.ok) {
    const geojson = (await geoRes.json()) as GeoJSON.FeatureCollection;
    return featuresFromGeoJSON(geojson, activeMythId, nameZhByMyth);
  }

  const res = await fetch("/geo/countries-110m.json");
  if (!res.ok) {
    throw new Error(
      "缺少地理数据，请运行 npm run geo:download 或检查 public/geo/",
    );
  }
  const topology = (await res.json()) as Topology;
  const collection = topology.objects.countries as GeometryCollection;
  const geoFeatures = feature(topology, collection);
  return featuresFromGeoJSON(
    geoFeatures as unknown as GeoJSON.FeatureCollection,
    activeMythId,
    nameZhByMyth,
  );
}

export function updateCountryStates(
  surfaces: CountrySurface[],
  activeMythId: string | null | undefined,
  hoveredIso: string | null,
) {
  for (const s of surfaces) {
    if (activeMythId && s.mythId === activeMythId) {
      s.state = "selected";
    } else if (hoveredIso && s.isoA3 === hoveredIso) {
      s.state = "hover";
    } else {
      s.state = "default";
    }
    applySurfaceState(s);
  }
}

export function updateSurfaceLift(surface: CountrySurface, dt = 0.14) {
  surface.currentLift += (surface.targetLift - surface.currentLift) * dt;
  if (Math.abs(surface.currentLift - surface.targetLift) < 0.00015) {
    surface.currentLift = surface.targetLift;
  }
  applyLift(surface, surface.currentLift);
}
