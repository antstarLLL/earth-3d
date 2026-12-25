import { projection, type FlightRoute } from "./flightRoutes";
import * as THREE from "three";

// A periodic volume of value noise. Bake the octaves once so that the view
// rays, light rays and the entrance veil all sample the same moving vapor.
export function makeVaporNoise() {
  const size = 64;
  const data = new Uint8Array(size ** 3 * 2);
  let seed = 913;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let cells = 4; cells <= 32; cells *= 2) {
    const lattice = Float32Array.from({ length: cells ** 3 }, random);
    const index = (i: number) => Math.floor(i * cells / size) % cells;
    const next = (i: number) => (index(i) + 1) % cells;
    const blend = (i: number) => THREE.MathUtils.smoothstep(i * cells / size % 1, 0, 1);
    const { lerp } = THREE.MathUtils;
    const weight = 136 * 4 / cells;
    let i = 0;
    for (let z = 0; z < size; z++) {
      const a = index(z) * cells * cells, b = next(z) * cells * cells;
      const fz = blend(z);
      for (let y = 0; y < size; y++) {
        const c = index(y) * cells, d = next(y) * cells;
        const fy = blend(y);
        const row = (x: number) => lerp(
          lerp(lattice[a+c+x], lattice[a+d+x], fy),
          lerp(lattice[b+c+x], lattice[b+d+x], fy), fz,
        );
        for (let x = 0; x < size; x++) {
          data[i] += Math.round(weight * lerp(row(index(x)), row(next(x)), blend(x)));
          i += 2;
        }
      }
    }
  }
  // Inverted Worley distance in G gives the lobes their rounded edges.
  // Splat one feature point per cell and wrap at all three boundaries.
  const cell = 8;
  const wrap = (x: number) => (x + size) % size;
  for (let z = 0; z < size; z += cell) {
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const cx = x + random()*cell, cy = y + random()*cell, cz = z + random()*cell;
        for (let k = Math.ceil(cz-cell); k <= cz+cell; k++) {
          for (let j = Math.ceil(cy-cell); j <= cy+cell; j++) {
            const d = (k-cz)**2 + (j-cy)**2;
            if (d >= cell*cell) continue;
            const offset = (wrap(k)*size + wrap(j))*size;
            for (let i = Math.ceil(cx-cell); i <= cx+cell; i++) {
              const index = 2*(offset + wrap(i)) + 1;
              const value = 1 - Math.sqrt(d + (i-cx)**2)/cell;
              data[index] = Math.max(data[index], 255*value);
            }
          }
        }
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = THREE.RGFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

// Cloud banks along the Yangtze, interspersed with clear stretches over
// landmarks. Each tuple gives longitude, latitude, two horizontal radii,
// centre above local relief, and vertical radius in flight coordinates.
const yangtze = [
  [92.5, 33.58, 1.15, 1.45, .35, .34],
  [92.9, 34.42, 1.40, 1.00, .50, .48],
  [93.2, 32.65, 1.35, .83, .30, .37],
  [95.4, 35.0, 2.50, .82, .42, .35],
  [96.85, 32.86, 1.20, 1.04, .28, .25],
  [97.5, 32.12, 1.33, .79, .39, .39],
  [98.8, 33.2, 1.10, 1.04, .55, .51],
  [97.5, 30.1, .80, 1.54, .35, .35],
  [99.7, 28.42, 1.70, 1.18, .38, .38],
  [100.68, 28.14, .88, 1.45, .50, .49],
  [101.9, 25.63, 1.92, .68, .29, .25],
  [103.4, 27.55, 1.42, .98, .29, .27],
  [102.75, 28.63, 1.18, 1.04, .44, .44],
  [105.8, 28.1, 1.35, .73, .28, .28],
  [107.45, 30.15, 1.22, 1.35, .37, .38],
  [107.1, 31.18, 1.38, .83, .48, .43],
  [108.32, 29.34, 1.06, .89, .39, .40],
  [111.9, 32.56, 2.28, .84, .49, .44],
  [112.7, 29.6, 1.06, 1.10, .33, .29],
  [112.9, 28.8, 1.66, .78, .45, .44],
  [115.5, 31.96, 1.39, .80, .37, .34],
  [116.3, 29.82, 1.10, 1.24, .36, .36],
  [117.35, 29.24, 1.26, 1.35, .53, .49],
  [119.4, 33.23, 1.60, .89, .36, .33],
  [120.15, 31.82, .79, 1.09, .25, .24],
];

// RG stores cloud centre and thickness over the same area as the DEM.
// Ground lighting reads this field too, so a gap also lets the sun through.
export function makeWeatherMap(height: (x: number, y: number) => number, route: FlightRoute) {
  const { north, point } = projection(route);
  const banks = route.id === "yangtze" ? yangtze : route.coords.slice(1).map(([x,y], i) => {
    if (route.id === "silk") return [x, y + Math.sin(i*2)*.8, 1.4, .76, .46, .14];
    if (route.id === "wall") return [x, y + Math.cos(i)*.64, 1.06, .91, .35, .27];
    return [x, y + .46*Math.sin(i*3.7), .74, .63, .23, .16];
  });
  const width = 864, rows = 288;
  const data = new Uint8Array(width * rows * 2);
  for (const [lng, lat, rx, ry, elevation, thickness] of banks) {
    const [x, y] = point(lng, lat);
    const centre = height(x, y) + elevation;
    for (let j = 0; j < rows; j++) {
      const dy = ((.5 - (j + .5) / rows) * 12 * north - y) / ry;
      if (Math.abs(dy) >= 1) continue;
      for (let i = 0; i < width; i++) {
        const dx = (((i + .5) / width - .5) * 36 - x) / rx;
        const r = 1 - dx * dx - dy * dy;
        if (r <= 0) continue;
        const k = 2 * (i + j * width);
        const depth = Math.pow(r, .62) * thickness;
        // Blend overlapping anvils without a seam in their altitude.
        const fraction = THREE.MathUtils.smoothstep(depth - data[k+1] / 255, -.15, .15);
        data[k] = Math.round(THREE.MathUtils.lerp(data[k] || centre * 255, centre * 255, fraction));
        data[k+1] = Math.max(data[k+1], Math.round(depth * 255));
      }
    }
  }
  const texture = new THREE.DataTexture(data, width, rows, THREE.RGFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
