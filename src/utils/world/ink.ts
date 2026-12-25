// Sculptures are drawn in local coordinates. Y points skyward, Z towards the
// viewer, and the three palette entries are body, ornament and light.
export type P = [number, number, number];
const motions = {
  still: 0,
  petal: 1,
  jet: 2,
  cascade: 3,
  ember: 4,
  ripple: 5
};
export type Ink = {
  rand(): number;
  dot(p: P, color?: number, size?: number, motion?: keyof typeof motions): void;
  line(a: P, b: P, color?: number, size?: number): void;
  path(points: P[], color?: number, size?: number): void;
  ring(center: P, rx: number, rz: number, color?: number, size?: number): void;
  box(center: P, dims: P, color?: number, size?: number): void;
};
export type Motif = {
  title: string;
  colors: P;
  draw: (ink: Ink) => void;
};

export function drawMotif(name: string, motif: Motif) {
  let seed = 71;
  for (const char of name) seed = Math.imul(seed, 31) + char.charCodeAt(0) >>> 0;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const vertices: number[] = [], traits: number[] = [];
  const movement: number[] = [];
  function dot([x, y, z]: P, color = 0, size = 1, motion: keyof typeof motions = "still") {
    movement.push(motions[motion]);
    vertices.push(x, y, z);
    traits.push(color, size, rand());
  }
  function line(a: P, b: P, color = 0, size = 1) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const n = Math.max(1, Math.ceil(65 * Math.hypot(dx, dy, dz)));
    for (let i = 0; i < n; i++) {
      const f = i / n;
      dot([a[0] + f * dx, a[1] + f * dy, a[2] + f * dz], color, size);
    }
  }
  function path(points: P[], color = 0, size = 1) {
    for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], color, size);
  }
  function ring([x, y, z]: P, rx: number, rz: number, color = 0, size = 1) {
    const n = Math.max(8, Math.ceil(65 * Math.PI * Math.hypot(rx, rz) * Math.SQRT2));
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n;
      dot([x + Math.cos(a) * rx, y, z + Math.sin(a) * rz], color, size);
    }
  }
  function box([x, y, z]: P, [w, h, d]: P, color = 0, size = 1) {
    for (const i of [-.5, .5])
      for (const j of [-.5, .5]) {
        line([x - w / 2, y + i * h, z + j * d], [x + w / 2, y + i * h, z + j * d], color, size);
        line([x + i * w, y - h / 2, z + j * d], [x + i * w, y + h / 2, z + j * d], color, size);
        line([x + i * w, y + j * h, z - d / 2], [x + i * w, y + j * h, z + d / 2], color, size);
      }
  }
  motif.draw({dot, line, path, ring, box, rand});
  // Normalize the silhouette without stretching horizontal landscapes.
  let radius = .01, top = .01;
  for (let i = 0; i < vertices.length; i += 3) {
    radius = Math.max(radius, Math.abs(vertices[i]), Math.abs(vertices[i + 2]) * .75);
    top = Math.max(top, vertices[i + 1]);
  }
  const scale = Math.min(1.08 / radius, 1.68 / top, 1.6);
  for (let i = 0; i < vertices.length; i++) vertices[i] *= scale;
  // A broken, graduated rim and loose sparks are part of the same draw call.
  for (let i = 0; i < 580; i++) {
    const a = i * Math.PI / 290;
    if (i % 145 < 128) dot([1.07 * Math.cos(a), -.035, .76 * Math.sin(a)], 1, .78);
    if (i % 5 === 0) dot([1.12 * Math.cos(a), -.035, .80 * Math.sin(a)], 2, i % 145 === 0 ? 2.6 : .8);
  }
  for (let i = 0; i < 170; i++) dot([rand() * 2 - 1, rand(), rand() * 2 - 1], 3, .55 + rand() * .85);
  return {
    vertices: new Float32Array(vertices),
    traits: new Float32Array(traits),
    movement: new Uint8Array(movement)
  };
}
