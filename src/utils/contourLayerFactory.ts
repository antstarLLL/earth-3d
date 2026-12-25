import * as THREE from "three";
import type { FeatureCollection, Geometry, LineString, MultiLineString } from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";

export type ContourLayerGroup = {
  group: THREE.Group;
  lines: THREE.Line[];
};

const CONTOUR_COLOR = new THREE.Color("#78dcff");

function createContourLine(
  coordinates: number[][],
  projection: ChinaProjection,
): THREE.Line | null {
  const points: THREE.Vector3[] = [];
  for (const coord of coordinates) {
    const projected = lngLatToXY(projection, coord[0], coord[1]);
    if (!projected) continue;
    points.push(new THREE.Vector3(projected[0], projected[1], 0.015));
  }

  if (points.length < 2) return null;

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: CONTOUR_COLOR,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    depthTest: true,
  });

  return new THREE.Line(geometry, material);
}

export function createContourLayer(
  contoursGeoJson: unknown | null,
  projection: ChinaProjection,
): ContourLayerGroup {
  const group = new THREE.Group();
  const lines: THREE.Line[] = [];

  if (!contoursGeoJson || typeof contoursGeoJson !== "object") {
    group.visible = false;
    return { group, lines };
  }

  const geoJson = contoursGeoJson as FeatureCollection<Geometry>;

  for (const feature of geoJson.features) {
    if (!feature.geometry) continue;

    if (feature.geometry.type === "LineString") {
      const line = createContourLine(
        (feature.geometry as LineString).coordinates,
        projection,
      );
      if (line) {
        group.add(line);
        lines.push(line);
      }
    } else if (feature.geometry.type === "MultiLineString") {
      for (const lineCoords of (feature.geometry as MultiLineString).coordinates) {
        const line = createContourLine(lineCoords, projection);
        if (line) {
          group.add(line);
          lines.push(line);
        }
      }
    }
  }

  group.visible = false;

  return { group, lines };
}

export function setContourLayerVisibility(
  contourLayer: ContourLayerGroup,
  visible: boolean,
): void {
  contourLayer.group.visible = visible;
}

export function disposeContourLayer(contourLayer: ContourLayerGroup): void {
  for (const line of contourLayer.lines) {
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
  }
  contourLayer.group.clear();
}
