import {geoArea, geoCentroid, geoContains, geoDistance} from "d3-geo";

import {africa} from "./africa";
import {americas} from "./americas";
import {asia} from "./asia";
import {europe} from "./europe";

import type {Motif} from "./ink";

export const worldMotifs: Record<string, Motif> = {
  ...africa,
  ...americas,
  ...asia,
  ...europe
};

// Outlying islands can pull a country's spherical centroid far offshore.
// Locate the display on its largest polygon, preferring an interior point.
export function sculptureAnchor(geometry: GeoJSON.Geometry): [number, number] {
  const main = geometry.type === "MultiPolygon" ?
      geometry.coordinates.map(coordinates => ({type: "Polygon" as const, coordinates}))
          .sort((a, b) => geoArea(b) - geoArea(a))[0] :
      geometry;
  const centre = geoCentroid(main);
  if (main.type !== "Polygon" || geoContains(main, centre)) return centre;
  const vertices = main.coordinates[0] as [number, number][];
  const nearest = vertices.reduce((best, p) => geoDistance(p, centre) < geoDistance(best, centre) ? p : best);
  // Concave coastlines such as Japan can put the centroid in a bay.
  for (const radius of [.64, .28, .08, .015]) {
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6;
      const p: [number, number] = [nearest[0] + radius * Math.cos(a), nearest[1] + radius * Math.sin(a)];
      if (geoContains(main, p)) return p;
    }
  }
  return nearest;
}
