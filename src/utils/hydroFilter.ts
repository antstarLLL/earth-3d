import type { Feature, FeatureCollection, Geometry, LineString, MultiLineString, Polygon, MultiPolygon } from "geojson";

export type BBox = [number, number, number, number];

export function computeBBoxFromCoordinates(coords: number[][][]): BBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  for (const ring of coords) {
    for (const point of ring) {
      const lon = point[0];
      const lat = point[1];
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    }
  }

  return [minLon, minLat, maxLon, maxLat];
}

export function computeBBoxFromFeature(feature: Feature): BBox | null {
  const geom = feature.geometry;
  if (!geom) return null;

  let allCoords: number[][][] = [];

  if (geom.type === "Polygon") {
    allCoords = (geom as Polygon).coordinates;
  } else if (geom.type === "MultiPolygon") {
    for (const poly of (geom as MultiPolygon).coordinates) {
      allCoords = allCoords.concat(poly);
    }
  }

  if (!allCoords.length) return null;
  return computeBBoxFromCoordinates(allCoords);
}

export function expandBBox(bbox: BBox, paddingDeg: number): BBox {
  return [
    bbox[0] - paddingDeg,
    bbox[1] - paddingDeg,
    bbox[2] + paddingDeg,
    bbox[3] + paddingDeg,
  ];
}

function lineStringIntersectsBBox(coords: number[][], bbox: BBox): boolean {
  for (const point of coords) {
    if (
      point[0] >= bbox[0] &&
      point[0] <= bbox[2] &&
      point[1] >= bbox[1] &&
      point[1] <= bbox[3]
    ) {
      return true;
    }
  }

  for (let i = 0; i < coords.length - 1; i++) {
    const [x1, y1] = coords[i];
    const [x2, y2] = coords[i + 1];

    if (
      (x1 < bbox[0] && x2 < bbox[0]) ||
      (x1 > bbox[2] && x2 > bbox[2]) ||
      (y1 < bbox[1] && y2 < bbox[1]) ||
      (y1 > bbox[3] && y2 > bbox[3])
    ) {
      continue;
    }
    return true;
  }

  return false;
}

function ringIntersectsBBox(ring: number[][], bbox: BBox): boolean {
  for (const point of ring) {
    if (
      point[0] >= bbox[0] &&
      point[0] <= bbox[2] &&
      point[1] >= bbox[1] &&
      point[1] <= bbox[3]
    ) {
      return true;
    }
  }
  return false;
}

export function filterHydroByBBox(
  hydroGeoJson: unknown,
  bbox: BBox,
): FeatureCollection<Geometry> {
  const fc = hydroGeoJson as FeatureCollection<Geometry>;
  if (!fc || !fc.features) {
    return { type: "FeatureCollection", features: [] };
  }

  const filtered: Feature[] = [];

  for (const feature of fc.features) {
    if (!feature.geometry) continue;

    const geom = feature.geometry;

    if (geom.type === "LineString") {
      if (lineStringIntersectsBBox((geom as LineString).coordinates, bbox)) {
        filtered.push(feature);
      }
    } else if (geom.type === "MultiLineString") {
      for (const line of (geom as MultiLineString).coordinates) {
        if (lineStringIntersectsBBox(line, bbox)) {
          filtered.push(feature);
          break;
        }
      }
    } else if (geom.type === "Polygon") {
      if (ringIntersectsBBox((geom as Polygon).coordinates[0], bbox)) {
        filtered.push(feature);
      }
    } else if (geom.type === "MultiPolygon") {
      for (const poly of (geom as MultiPolygon).coordinates) {
        if (ringIntersectsBBox(poly[0], bbox)) {
          filtered.push(feature);
          break;
        }
      }
    }
  }

  return { type: "FeatureCollection", features: filtered };
}

export function simplifyShortLines(
  fc: FeatureCollection<Geometry>,
  minVertexCount: number = 3,
): FeatureCollection<Geometry> {
  const features = fc.features.filter((f) => {
    const geom = f.geometry;
    if (!geom) return false;
    if (geom.type === "LineString") {
      return (geom as LineString).coordinates.length >= minVertexCount;
    }
    if (geom.type === "MultiLineString") {
      return (geom as MultiLineString).coordinates.some(
        (line) => line.length >= minVertexCount,
      );
    }
    return true;
  });

  return { type: "FeatureCollection", features };
}

export function getCurrentChinaBBox(): BBox {
  return [73, 18, 135, 54];
}

export function getProvinceBBox(provinceFeature: Feature): BBox {
  const bbox = computeBBoxFromFeature(provinceFeature);
  return bbox ? expandBBox(bbox, 0.5) : getCurrentChinaBBox();
}
