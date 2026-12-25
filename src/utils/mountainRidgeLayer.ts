import * as THREE from "three";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";
import { calculateTerrainHeight } from "@/utils/terrainHeightFunction";

type RidgeDef = {
  name: string;
  points: [number, number][];
  color: string;
  opacity: number;
  radius: number;
};

const MOUNTAIN_RIDGES: RidgeDef[] = [
  {
    name: "喜马拉雅",
    points: [[76, 28], [82, 29], [88, 28.5], [94, 28], [98, 29]],
    color: "#e6cfa4",
    opacity: 0.36,
    radius: 0.013,
  },
  {
    name: "昆仑山",
    points: [[76, 36], [84, 36], [92, 35.5], [99, 35]],
    color: "#d8b880",
    opacity: 0.28,
    radius: 0.01,
  },
  {
    name: "天山",
    points: [[79, 43], [85, 43.5], [91, 43]],
    color: "#d4b57e",
    opacity: 0.26,
    radius: 0.0095,
  },
  {
    name: "横断山",
    points: [[97, 24], [99, 28], [101, 32]],
    color: "#cfa96d",
    opacity: 0.24,
    radius: 0.0095,
  },
  {
    name: "秦岭",
    points: [[103, 33], [108, 34], [113, 34]],
    color: "#c7a46c",
    opacity: 0.22,
    radius: 0.0085,
  },
  {
    name: "大兴安岭",
    points: [[120, 46], [122, 48], [123, 50], [122, 52], [121, 53]],
    color: "#98b4a0",
    opacity: 0.2,
    radius: 0.008,
  },
  {
    name: "太行山",
    points: [[112.5, 35], [113.2, 37], [114, 39], [114.5, 40.5]],
    color: "#bba674",
    opacity: 0.2,
    radius: 0.008,
  },
  {
    name: "长白山",
    points: [[127, 41], [128, 42], [129, 42.5], [130, 43], [128, 44]],
    color: "#a8beb2",
    opacity: 0.18,
    radius: 0.008,
  },
];

export type MountainRidgeLayer = {
  group: THREE.Group;
  dispose: () => void;
};

export function createMountainRidgeLayer(
  projection: ChinaProjection,
  elevationScale: number,
  baseZ: number,
): MountainRidgeLayer {
  const group = new THREE.Group();
  group.name = "mountain-ridges";
  group.renderOrder = 26;
  const meshes: THREE.Mesh[] = [];

  for (const ridge of MOUNTAIN_RIDGES) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < ridge.points.length; i += 1) {
      const [lng, lat] = ridge.points[i];
      const xy = lngLatToXY(projection, lng, lat);
      if (!xy) continue;
      const h = Math.pow(Math.max(0, Math.min(1, calculateTerrainHeight(lng, lat))), 1.18);
      pts.push(new THREE.Vector3(xy[0], xy[1], baseZ + h * elevationScale + 0.032));
    }
    if (pts.length < 2) continue;

    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
    const tubeGeom = new THREE.TubeGeometry(curve, 36, ridge.radius, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(ridge.color),
      transparent: true,
      opacity: ridge.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(tubeGeom, tubeMat);
    mesh.name = `ridge-${ridge.name}`;
    mesh.renderOrder = 26;
    group.add(mesh);
    meshes.push(mesh);
  }

  const dispose = () => {
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    group.clear();
  };

  return { group, dispose };
}
