import { geoMercator } from "d3-geo";
import type { FeatureCollection, GeoJsonProperties, Geometry } from "geojson";

export type ChinaProjection = ReturnType<typeof geoMercator>;

export function createChinaProjection(
  _featureCollection?: FeatureCollection<Geometry, GeoJsonProperties>,
  _width?: number,
  _height?: number,
): ChinaProjection {
  void _featureCollection;
  void _width;
  void _height;
  const projection = geoMercator()
    .center([104, 35])
    .scale(700)
    .translate([0, 0])
    .precision(0.1);

  return projection;
}

export function lngLatToXY(
  projection: ChinaProjection,
  lng: number,
  lat: number,
): [number, number] | null {
  const point = projection([lng, lat]);
  if (!point) return null;
  return [point[0] / 100, -point[1] / 100];
}
