import type { Ink, Motif, P } from './ink';

const TAU = Math.PI * 2;
const dawn: Motif['colors'] = [0xe79162, 0x62dceb, 0xffe1a6];
const jungle: Motif['colors'] = [0x6ce29a, 0xffb976, 0xffe1ae];
const lagoon: Motif['colors'] = [0x58e1cb, 0xffaa72, 0xc6fff0];
const stone: Motif['colors'] = [0xdfa786, 0x86e3ae, 0xffe7c2];
const ice: Motif['colors'] = [0x82cef8, 0x63e5cf, 0xe9f8ff];

function motif(title: string, colors: Motif['colors'], draw: Motif['draw']): Motif {
  return { title, colors, draw };
}

function triangle(ink: Ink, a: P, b: P, c: P, count: number, color = 0, size = 0.72) {
  for (let i = 0; i < count; i++) {
    let u = ink.rand();
    let v = ink.rand();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    ink.dot([
      a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
      a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v,
      a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v,
    ], color, size);
  }
}

function block(ink: Ink, center: P, dims: P, count: number, color = 0) {
  const [x, y, z] = center;
  const [w, h, d] = dims;
  ink.box(center, dims, color, 0.9);
  for (let i = 0; i < count; i++) {
    const u = ink.rand() - 0.5;
    const v = ink.rand() - 0.5;
    const side = i % 4;
    let point: P = [x + u * w, y + v * h, z + d / 2];
    if (side === 1) point = [x + w / 2, y + u * h, z + v * d];
    if (side === 2) point = [x - w / 2, y + u * h, z + v * d];
    if (side === 3) point = [x + u * w, y + h / 2, z + v * d];
    ink.dot(point, color, 0.62);
  }
}

function ellipsoid(ink: Ink, center: P, radii: P, count: number, color = 0, size = 0.72) {
  for (let i = 0; i < count; i++) {
    const v = ink.rand() * 2 - 1;
    const angle = ink.rand() * TAU;
    const r = Math.sqrt(1 - v * v);
    ink.dot([
      center[0] + radii[0] * r * Math.cos(angle),
      center[1] + radii[1] * v,
      center[2] + radii[2] * r * Math.sin(angle),
    ], color, size);
  }
}

function waves(ink: Ink, y = 0.025, color = 1) {
  for (let row = 0; row < 10; row++) {
    const z = (row - 4.5) * 0.105;
    const width = 0.98 * Math.sqrt(1 - (z / 0.59) ** 2);
    for (let i = 0; i < 120; i++) {
      const x = (ink.rand() * 2 - 1) * width;
      const ripple = Math.sin(x * 11 + row * 0.9);
      ink.dot([x, y + ripple * 0.013, z + ripple * 0.023], color, 0.62);
    }
  }
}

function ridge(ink: Ink, peaks: P[], color = 0, snow = false) {
  ink.path(peaks, color, 0.95);
  for (let i = 0; i < peaks.length - 1; i++) {
    const a = peaks[i];
    const b = peaks[i + 1];
    const foot: P = [(a[0] + b[0]) / 2, 0.035, Math.max(a[2], b[2]) + 0.44];
    triangle(ink, a, b, foot, 130, color);
    triangle(ink, [a[0], 0.04, foot[2] - 0.04], a, foot, 100, color);
    if (snow) {
      const snowyA: P = [a[0] * 0.85 + foot[0] * 0.15, a[1] * 0.85, a[2] + 0.067];
      const snowyB: P = [b[0] * 0.85 + foot[0] * 0.15, b[1] * 0.85, b[2] + 0.067];
      triangle(ink, a, b, snowyA, 110, 2);
      triangle(ink, snowyA, b, snowyB, 85, 2);
    }
  }
}

function palm(ink: Ink, x: number, y: number, z: number, height: number, lean: number) {
  let prev: P = [x, y, z];
  for (let i = 1; i <= 22; i++) {
    const t = i / 22;
    const center: P = [x + lean * t * t, y + height * t, z + 0.05 * t];
    ink.ring(center, 0.043 - t * 0.018, 0.042 - t * 0.018, 1, 0.9);
    ink.line(prev, center, 1, 0.74);
    prev = center;
  }
  for (let branch = 0; branch < 8; branch++) {
    const angle = branch * TAU / 8;
    const dx = Math.cos(angle) * height * 0.52;
    const dz = Math.sin(angle) * height * 0.34;
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const spread = 0.076 * Math.sin(t * Math.PI);
      const position: P = [
        prev[0] + dx * t,
        prev[1] + Math.sin(t * Math.PI) * height * 0.19 - t * t * height * 0.15,
        prev[2] + dz * t,
      ];
      ink.dot(position, 0, 1.05);
      ink.dot([position[0] - Math.sin(angle) * spread, position[1] - spread, position[2] + Math.cos(angle) * spread], 0, 0.77);
      ink.dot([position[0] + Math.sin(angle) * spread, position[1] - spread, position[2] - Math.cos(angle) * spread], 2, 0.69);
    }
  }
}

function liberty(ink: Ink) {
  waves(ink);
  const skyline = [0.3, 0.41, 0.28, 0.53, 0.39, 0.52, 0.73, 0.47, 0.32];
  skyline.forEach((height, i) => {
    const x = -0.87 + 0.208 * i;
    block(ink, [x, 0.04 + height / 2, -0.39], [0.14, height, 0.16], 44, 1);
    for (let y = 0.16; y < height; y += 0.08) {
      for (let col = 0; col < 3; col++) ink.dot([x + (col - 1) * 0.039, y, -0.298], 2, 0.82);
    }
  });
  ink.line([0.378, 0.73, -0.38], [0.378, 0.99, -0.38], 1);
  block(ink, [-0.16, 0.11, 0.17], [0.63, 0.20, 0.51], 175, 1);
  block(ink, [-0.16, 0.28, 0.17], [0.39, 0.23, 0.31], 190, 1);
  for (let i = 0; i < 500; i++) {
    const t = ink.rand();
    const angle = ink.rand() * TAU;
    const fold = 0.012 * Math.cos(angle * 9 + t * 3);
    const width = 0.185 - t * 0.094 + fold + 0.027 * Math.sin(t * Math.PI);
    ink.dot([-0.16 + Math.cos(angle) * width + t * 0.043, 0.39 + t * 0.63, 0.17 + Math.sin(angle) * width * 0.69], 0, 0.88);
  }
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10;
    ink.path([[-0.16 + 0.176 * Math.cos(angle), 0.43, 0.17 + 0.12 * Math.sin(angle)], [-0.15 + 0.14 * Math.cos(angle + 0.2), 0.72, 0.17 + 0.10 * Math.sin(angle + 0.2)], [-0.12 + 0.086 * Math.cos(angle), 0.99, 0.17 + 0.06 * Math.sin(angle)]], 2, 0.7);
  }
  ellipsoid(ink, [-0.111, 1.09, 0.18], [0.071, 0.097, 0.061], 190, 0);
  ink.ring([-0.111, 1.146, 0.17], 0.082, 0.065, 2);
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (i + 0.5) / 7;
    ink.line([-0.111 + 0.065 * Math.cos(angle), 1.145 + 0.04 * Math.sin(angle), 0.196], [-0.111 + 0.143 * Math.cos(angle), 1.145 + 0.145 * Math.sin(angle), 0.18], 2, 1.04);
  }
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    ink.ring([-0.192 - t * 0.205, 0.98 + t * 0.366, 0.171], 0.043 - t * 0.018, 0.035 - t * 0.015, 0, 0.9);
  }
  ink.line([-0.397, 1.33, 0.17], [-0.41, 1.47, 0.17], 2, 1.2);
  ink.ring([-0.41, 1.47, 0.17], 0.065, 0.055, 2);
  ellipsoid(ink, [-0.41, 1.529, 0.17], [0.039, 0.068, 0.028], 155, 2, 1.15);
  for (let i = 0; i < 70; i++) ink.dot([-.41, 1.53, .17], 2, .9, "ember");
  block(ink, [0.018, 0.871, 0.287], [0.12, 0.21, 0.055], 83, 0);
}

function maple(ink: Ink) {
  const outline: [number, number][] = [
    [0, 1.58], [.152, 1.285], [.27, 1.34], [.217, .986], [.445, 1.205],
    [.476, 1.056], [.722, 1.095], [.653, .863], [.759, .822], [.42, .574],
    [.461, .46], [.079, .517], [.061, .19], [-.061, .19], [-.079, .517],
    [-.461, .46], [-.42, .574], [-.759, .822], [-.653, .863], [-.722, 1.095],
    [-.476, 1.056], [-.445, 1.205], [-.217, .986], [-.27, 1.34], [-.152, 1.285],
  ];
  const point = (x: number, y: number, offset = 0): P => [x, y, 0.19 - y * 0.18 + Math.abs(x) * 0.16 + offset];
  const edge = outline.map(([x, y]) => point(x, y));
  ink.path([...edge, edge[0]], 2, 1.2);
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length];
    triangle(ink, point(0, 0.765), a, b, 88, 0, 0.85);
    triangle(ink, point(0, 0.765, -0.09), [a[0], a[1], a[2] - 0.075], [b[0], b[1], b[2] - 0.075], 42, 0);
  });
  ink.line(point(0, 0.23, 0.02), point(0, 1.5, 0.02), 2, 0.95);
  for (const side of [-1, 1]) {
    for (const [x, y] of [[0.62, 0.823], [0.57, 1.038], [0.41, 1.128], [0.21, 1.25]]) {
      ink.path([point(0, 0.54), point(side * x * 0.48, 0.6 + (y - 0.6) * 0.55, 0.03), point(side * x, y, 0.018)], 2, 0.86);
    }
  }
  ink.ring([0, 0.08, 0], 0.68, 0.28, 1);
}

function pyramid(ink: Ink, tall = false) {
  const steps = tall ? 10 : 9;
  const height = tall ? 0.112 : 0.095;
  for (let floor = 0; floor < steps; floor++) {
    const width = (tall ? 1.47 : 1.72) - floor * 0.128;
    const depth = 0.98 - floor * 0.082;
    block(ink, [0, height * (floor + 0.5), 0], [width, height, depth], 154, floor % 3 === 0 ? 2 : 0);
    const z = depth / 2 + 0.045;
    ink.line([-0.11, height * floor, z + 0.047], [-0.11, height * (floor + 1), z], 2);
    ink.line([0.11, height * floor, z + 0.047], [0.11, height * (floor + 1), z], 2);
    for (let tread = 0; tread < 5; tread++) {
      ink.line([-0.1, height * (floor + tread / 5), z + (4 - tread) * 0.011], [0.1, height * (floor + tread / 5), z + (4 - tread) * 0.011], 2, 0.67);
    }
  }
  block(ink, [0, steps * height + 0.13, 0], [0.40, 0.26, 0.30], 235);
  block(ink, [0, steps * height + 0.28, 0], [0.45, 0.048, 0.33], 72, 2);
  if (tall) block(ink, [0, steps * height + 0.374, 0], [0.17, 0.152, 0.16], 85, 2);
  ink.path([[-0.079, steps * height, 0.159], [-0.079, steps * height + 0.178, 0.159], [0.079, steps * height + 0.178, 0.159], [0.079, steps * height, 0.159]], 2);
}

function rio(ink: Ink) {
  waves(ink, 0.018);
  ridge(ink, [[-.96,.16,-.04],[-.78,.47,-.16],[-.57,.32,-.2],[-.33,.61,-.26],[-.2,.72,-.26],[0,.61,-.26],[.22,.25,-.06],[.46,.25,-.12],[.65,.59,-.16],[.74,.65,-.11],[.88,.19,-.05]], 1);
  const center = -0.2;
  block(ink, [center, 0.733, -0.18], [0.23, 0.09, 0.19], 110, 0);
  for (let slice = 0; slice < 25; slice++) {
    const t = slice / 24;
    const width = 0.116 - t * 0.053 + Math.sin(Math.PI * t) * 0.013;
    ink.ring([center, 0.775 + t * 0.45, -0.18], width, width * 0.56, 2, 0.85);
  }
  ellipsoid(ink, [center, 1.285, -0.18], [0.047, 0.062, 0.038], 130, 2);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 31; i++) {
      const t = i / 31;
      ink.ring([center + side * t * 0.438, 1.179 + Math.sin(t * Math.PI) * 0.024 - t * 0.024, -0.18 + t * 0.027], 0.027, 0.064 - t * 0.043, 2, 1);
    }
    ellipsoid(ink, [center + side * 0.466, 1.156, -0.154], [0.046, 0.02, 0.022], 65, 2);
  }
  for (let i = 0; i < 33; i++) {
    const x = 0.05 + ink.rand() * 0.83;
    const z = 0.21 + ink.rand() * 0.18;
    const h = 0.026 + ink.rand() * 0.077;
    ink.box([x, h / 2, z], [0.033, h, 0.029], 0, 0.65);
  }
}

function machuPicchu(ink: Ink) {
  ridge(ink, [[-.95,.07,-.3],[-.7,.46,-.38],[-.44,.36,-.38],[-.16,.65,-.38],[.1,.77,-.38],[.3,1.22,-.36],[.38,1.39,-.36],[.48,1.09,-.37],[.58,.72,-.38],[.78,.51,-.4],[.93,.1,-.31]], 1);
  for (let i = 0; i < 8; i++) {
    const x = -0.31 + i * 0.056;
    const y = 0.065 + i * 0.056;
    const z = 0.44 - i * 0.079;
    const span = 1.25 - i * 0.071;
    block(ink, [x, y, z], [span, 0.082, 0.145], 112, 0);
    ink.line([x - span / 2, y + 0.044, z + 0.073], [x + span / 2, y + 0.044, z + 0.073], 2);
  }
  const houses: P[] = [[-.51,.37,.124],[-.29,.43,.04],[-.03,.49,-.04],[.2,.49,-.03],[.41,.46,.04]];
  for (const [x, y, z] of houses) {
    block(ink, [x, y, z], [0.18, 0.145, 0.147], 105, 0);
    const tip: P = [x, y + 0.162, z + 0.074];
    const left: P = [x - 0.09, y + 0.07, z + 0.074];
    const right: P = [x + 0.09, y + 0.07, z + 0.074];
    ink.path([left, tip, right], 2);
    triangle(ink, left, tip, right, 48);
  }
}

function obelisk(ink: Ink) {
  const towers = [0.38, 0.61, 0.5, 0.32, 0.38, 0.55, 0.63, 0.41];
  towers.forEach((height, i) => {
    const x = (i - 3.5) * 0.23;
    block(ink, [x, height / 2, -0.36], [0.195, height, 0.22], 110, 1);
    for (let y = 0.095; y < height; y += 0.085) {
      for (let column = 0; column < 4; column++) ink.dot([x + (column - 1.5) * 0.04, y, -0.241], 2);
    }
  });
  block(ink, [0, 0.078, 0.18], [.44,.13,.37], 135);
  const base: P[] = [[-.133,.144,.307],[.133,.144,.307],[.133,.144,.073],[-.133,.144,.073]];
  const top: P[] = [[-.061,1.31,.252],[.061,1.31,.252],[.061,1.31,.128],[-.061,1.31,.128]];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    triangle(ink, base[i], base[next], top[i], 210);
    triangle(ink, base[next], top[next], top[i], 175);
    triangle(ink, top[i], top[next], [0,1.53,.19], 48, 2);
    ink.line(base[i], top[i], 2);
    ink.line(top[i], [0,1.53,.19], 2);
  }
  for (const side of [-1, 1]) {
    for (let lane = 1; lane <= 4; lane++) ink.line([side * lane * .245,.034,.56], [side * lane * .13,.034,-.34], 1);
  }
}

function moai(ink: Ink) {
  const heads: [number, number, number][] = [[-.6,-.24,.72],[-.27,-.09,.94],[.06,.04,1.18],[.43,-.045,1.01],[.73,-.16,.74]];
  heads.forEach(([x, z, h], index) => {
    const width = h * 0.24;
    const depth = h * 0.20;
    block(ink, [x,h * .19,z], [width * 1.33,h * .37,depth], 85, 0);
    const side = width * 0.5;
    const front = z + depth * 0.54;
    const shape: P[] = [[x-side,h*.36,front],[x+side,h*.36,front],[x+side*1.05,h*.92,front],[x+side*.73,h,front],[x-side*.84,h,front],[x-side,h*.84,front]];
    ink.path([...shape, shape[0]], 2);
    shape.forEach((point, i) => triangle(ink, [x,h*.678,front], point, shape[(i + 1) % shape.length], 52));
    block(ink, [x,h*.69,z], [width,h*.55,depth], 100);
    ink.line([x-side*.83,h*.79,front+.026],[x+side*.83,h*.79,front+.026],2,1.06);
    const nose = [x,h*.59,front+.089] as P;
    triangle(ink, [x,h*.79,front+.025],[x-side*.37,h*.59,front+.021],nose,55,2);
    triangle(ink, [x,h*.79,front+.025],nose,[x+side*.34,h*.59,front+.021],55,2);
    ink.line([x-side*.53,h*.52,front+.017],[x+side*.53,h*.52,front+.017],2);
    if (index === 2 || index === 3) {
      for (let y = 0; y < 11; y++) ink.ring([x,h + y * 0.01,z],width*.47,depth*.53,1);
    }
  });
  for (let i = 0; i < 360; i++) {
    const x = ink.rand() * 1.9 - 0.95;
    ink.dot([x, ink.rand() * 0.045, (ink.rand() - 0.5) * 0.8], 1, 0.66);
  }
}

function operaHouse(ink: Ink) {
  waves(ink, 0.012, 1);
  block(ink, [0, 0.09, 0.05], [1.73, 0.12, 0.67], 360, 0);
  block(ink, [-0.1, 0.17, 0.02], [1.39, 0.12, 0.52], 245, 0);
  const shells = [
    [-0.66, 0.19, -0.06, 0.43, 0.52, -0.04],
    [-0.47, 0.17, 0.05, 0.53, 0.74, -0.125],
    [-0.28, 0.19, 0.14, 0.68, 1.06, -0.25],
    [-0.11, 0.21, 0.23, 0.64, 0.79, -0.08],
    [0.35, 0.16, -0.09, 0.49, 0.76, -0.24],
    [0.46, 0.15, 0.05, 0.46, 0.58, -0.08],
    [0.57, 0.14, 0.19, 0.37, 0.43, 0.02],
  ];
  for (const [x, y, z, span, h, lean] of shells) {
    const shell = (t: number, u: number): P => {
      const cross = Math.sin(t * Math.PI);
      const spine = x + lean * t;
      const fullness = Math.pow(1 - t, 0.82);
      return [spine + span * fullness * u, y + h * t - 0.19 * cross * u, z + 0.17 * cross * Math.sin(u * Math.PI) - 0.23 * t];
    };
    for (let i = 0; i < 330; i++) {
      const t = ink.rand();
      const u = ink.rand();
      ink.dot(shell(t, u), i % 8 === 0 ? 0 : 2, 0.78);
    }
    for (let rib = 0; rib <= 4; rib++) {
      const path: P[] = [];
      for (let step = 0; step <= 14; step++) path.push(shell(step / 14, rib / 4));
      ink.path(path, 2, rib === 0 || rib === 4 ? 1.04 : 0.65);
    }
  }
}

function fern(ink: Ink) {
  const stem = (t: number): P => [-0.51 + t * 1.18 - t * t * 0.31, 0.15 + t * 1.43, 0.23 - 0.39 * t];
  ink.path(Array.from({ length: 26 }, (_, i) => stem(i / 25)), 2, 1.18);
  for (let branch = 0; branch < 15; branch++) {
    const t = 0.12 + branch * 0.056;
    const a = stem(t);
    const spread = Math.sin(t * Math.PI) * (0.65 - t * 0.17);
    for (const side of [-1, 1]) {
      const leaf = (u: number): P => [a[0] + side * spread * u, a[1] + u * spread * 0.69 + 0.05 * Math.sin(u * Math.PI), a[2] + 0.12 * Math.sin(u * Math.PI)];
      ink.path(Array.from({ length: 11 }, (_, i) => leaf(i / 10)), 2, 0.85);
      for (let i = 1; i < 11; i++) {
        const u = i / 11;
        const b = leaf(u);
        const width = (1 - u) * spread * 0.28;
        ink.line(b, [b[0] + side * width * 0.54, b[1] + width, b[2] + width * 0.32], 0, 0.94);
        ink.line(b, [b[0] + side * width, b[1] - width * 0.56, b[2] - width * 0.28], 0, 0.79);
      }
    }
  }
  ridge(ink, [[-.93,.08,-.36],[-.65,.31,-.38],[-.51,.24,-.45],[-.13,.42,-.43],[.12,.29,-.4],[.38,.5,-.39],[.59,.34,-.39],[.92,.11,-.35]], 1);
}

function volcano(ink: Ink, smoking = false, snowy = false, broad = false) {
  waves(ink, 0.026, 1);
  const peak = broad ? 1.05 : 1.26;
  for (let i = 0; i < 2200; i++) {
    const t = ink.rand();
    const a = ink.rand() * TAU;
    const roughness = 1 + Math.sin(a * 5 + t * 2) * 0.09 + Math.sin(a * 13) * 0.028;
    const r = (0.79 * Math.pow(1 - t, broad ? 0.97 : 1.29) + 0.13) * roughness;
    const y = 0.09 + peak * t + Math.sin(a * 2.5) * 0.033;
    const color = snowy && t > 0.67 + 0.05 * Math.sin(a * 9) ? 2 : smoking && t > 0.92 ? 2 : 0;
    ink.dot([Math.cos(a) * r - 0.04 * t, y, Math.sin(a) * r * .54 - .06], color, 0.83);
  }
  for (let facet = 0; facet < 12; facet++) {
    const a = facet * TAU / 12;
    const path: P[] = [];
    for (let step = 0; step <= 15; step++) {
      const t = step / 15;
      const r = 0.79 * Math.pow(1 - t, broad ? 0.97 : 1.29) + 0.13;
      path.push([Math.cos(a) * r - 0.04 * t, 0.09 + peak * t, Math.sin(a) * r * 0.54 - 0.06]);
    }
    ink.path(path, 0, 0.7);
  }
  if (smoking) {
    ink.ring([-.04, .103 + peak, -.06], 0.17, .095, 2, 1.19);
    for (let i = 0; i < 260; i++) {
      const t = ink.rand();
      const a = ink.rand() * TAU;
      const r = 0.021 + t * 0.079;
      ink.dot([-.04 + 0.41 * t * t + Math.cos(a) * r, peak + 0.15 + 0.23 * t, -.06 + Math.sin(a) * r], i % 6 === 0 ? 2 : 1, 0.8, "ember");
    }
  }
}

function waterfall(ink: Ink, broad = false) {
  const fallX = broad ? 0.23 : -0.14;
  const top = broad ? 0.94 : 1.4;
  const width = broad ? 0.55 : 0.18;
  const ledge: P[] = [[-.94,.36,-.3],[-.78,top*.72,-.28],[-.62,top*.91,-.31],[fallX-width*.55,top,-.2],[fallX+width*.55,top,-.2],[.63,top*.97,-.29],[.82,top*.77,-.32],[.91,.21,-.28]];
  const low: P = [fallX, 0.04, 0.4];
  for (let i = 0; i < ledge.length - 1; i++) {
    const a = ledge[i];
    const b = ledge[i + 1];
    const foot: P = [a[0], 0.035, a[2] + 0.35];
    triangle(ink, a, b, low, 147);
    triangle(ink, foot, a, low, 125);
    ink.line(a, b, 1);
    for (let j = 1; j < 8; j++) {
      const t = j / 8;
      const start: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      ink.line(start, [start[0] * 0.81, 0.12, start[2] + 0.32], 0, 0.65);
    }
  }
  for (let stream = 0; stream < 30; stream++) {
    const shift = ink.rand() - 0.5;
    for (let i = 0; i < 36; i++) {
      const t = i / 35;
      ink.dot([fallX + shift * width * (1 + 0.53 * t * t), top, -0.155 + 0.025 * ink.rand()], i % 7 < 2 ? 1 : 2, 0.9, "cascade");
    }
  }
  for (let i = 0; i < 370; i++) {
    const a = ink.rand() * TAU;
    const r = Math.sqrt(ink.rand());
    ink.dot([fallX + Math.cos(a) * r * 0.5, 0.074 + (1 - r) * ink.rand() * 0.24, 0.36 + Math.sin(a) * r * 0.21], 2, 0.65);
  }
  waves(ink, 0.022, 1);
}

function blueHole(ink: Ink, center: number, reef: boolean) {
  for (let i = 0; i < 3200; i++) {
    const a = ink.rand() * TAU;
    const r = Math.sqrt(ink.rand());
    const rim = 1 + 0.064 * Math.sin(a * 5) + 0.042 * Math.sin(a * 9);
    const bank = reef ? 0.76 + 0.17 * Math.cos(a * 2) : 0.52;
    const y = 0.055 + Math.max(0, 1 - Math.abs(r - bank) * 9) * 0.17;
    ink.dot([center + Math.cos(a) * r * rim * .91, y + ink.rand() * 0.025, Math.sin(a) * r * rim * .52], r > bank + 0.045 ? 0 : r > bank - 0.028 ? 2 : 1, 0.85);
  }
  for (const [x, z, r] of reef ? [[-.59,.13,.24],[.31,-.21,.24],[.62,.06,.16]] : [[-.06,.36,.19],[.56,.20,.13]]) {
    ellipsoid(ink, [x, 0.065, z], [r,.07,.073], 175, 2);
    palm(ink, x, .10, z, 0.38 + r, 0.09);
  }
}

function canoe(ink: Ink, double = false) {
  waves(ink);
  const hull = (z: number, length: number) => {
    for (let i = 0; i < 650; i++) {
      const t = ink.rand() * 2 - 1;
      const a = ink.rand() * Math.PI;
      const span = Math.sin((t + 1) * Math.PI / 2);
      ink.dot([t * length, 0.21 - 0.17 * span * Math.sin(a) + 0.076 * t * t, z + 0.14 * span * Math.cos(a)], i % 7 === 0 ? 2 : 1, 0.83);
    }
    for (const side of [-1, 1]) {
      ink.path(Array.from({ length: 25 }, (_, i): P => {
        const t = i / 12 - 1;
        return [t * length, 0.215 + 0.076 * t * t, z + side * .14 * Math.sin((t + 1) * Math.PI / 2)];
      }), 2);
    }
  };
  hull(0.07, .9);
  hull(-0.32, double ? 0.85 : 0.55);
  for (const x of [-0.41, 0.35]) ink.line([x,.24,-.32],[x,.24,.07],2);
  ink.line([-.29,.21,.034],[-.24,1.48,.034],1,1.3);
  const bow: P = [.67,.43,.052];
  const mast: P = [-.24,1.44,.038];
  const deck: P = [-.28,.43,.04];
  const belly: P = [.18,.83,.27];
  triangle(ink, mast, bow, belly, 540, 2);
  triangle(ink, mast, deck, belly, 490, 2);
  triangle(ink, deck, belly, bow, 310, 2);
  ink.path([mast, bow, deck, mast], 2, 1.06);
  ink.line([-.27,.68,.18],[.51,.65,.13],0,.84);
  ink.line([-.26,.95,.18],[.27,.91,.18],0,.84);
  ink.line([.68,.43,.05],[.87,.26,.08],1);
}

function birdOfParadise(ink: Ink) {
  const chest: P = [0.22, 0.94, 0.15];
  ellipsoid(ink, chest, [.262,.175,.17], 440, 0);
  ellipsoid(ink, [.42,1.14,.165], [.13,.116,.112], 250, 2);
  ellipsoid(ink, [.455,1.127,.238], [.069,.061,.043], 95, 1);
  const beak: P = [.703,1.141,.167];
  for (const side of [-1, 1]) triangle(ink, [.512,1.172,.165],[.522,1.119,.166+side*.055],beak,80,2);
  for (let feather = 0; feather < 20; feather++) {
    const bend = (feather - 9.5) / 9.5;
    const path: P[] = [];
    for (let step = 0; step <= 36; step++) {
      const t = step / 36;
      path.push([0.12 - t * (0.91 - Math.abs(bend) * 0.21), 0.962 + t * bend * .38 + Math.sin(t * Math.PI) * .33 - t * .44, .15 - bend * .24 * t - .17 * t]);
    }
    ink.path(path, feather % 4 === 0 ? 2 : 0, feather % 4 === 0 ? 0.94 : 0.73);
  }
  for (let filament = 0; filament < 6; filament++) {
    const path = Array.from({ length: 28 }, (_, i): P => {
      const t = i / 27;
      return [.04 - t * .76, .9 - t * .71 + Math.sin(t * Math.PI) * .27 + filament * .019 * t, .17 + .2 * t];
    });
    ink.path(path, 2, .78);
  }
  ink.line([.16,.82,.25],[.09,.37,.34],1);
  ink.line([.28,.81,.21],[.22,.37,.34],1);
  const perch: P[] = [[-.54,.09,.21],[-.22,.31,.29],[.17,.37,.32],[.54,.38,.28],[.77,.54,.22]];
  for (let i = 0; i < 10; i++) ink.path(perch.map(([x,y,z]): P => [x, y - i*.008, z - i*.005]), 1, .84);
}

function icebergs(ink: Ink, penguins = false, dark = false) {
  waves(ink, 0.024, dark ? 1 : 0);
  const slabs: [number, number, number, number, number][] = [[-.65,-.11,.31,.72,.25],[-.28,-.27,.38,1.08,.27],[.17,-.13,.34,.89,.32],[.58,-.3,.35,1.22,.26],[.81,.15,.16,.39,.16]];
  for (const [x, z, w, rawHeight, d] of slabs) {
    const h = dark && penguins ? rawHeight * 0.34 : rawHeight;
    const corners: P[] = [[x-w,h*.57,z+d],[x-w*.52,h*.83,z+d*.64],[x+w*.24,h,z+d*.51],[x+w*.82,h*.75,z-d*.52],[x+w*.64,h*.52,z+d*.77]];
    const foot: P[] = [[x-w*1.08,.052,z+d*.94],[x-w*.49,.043,z+d*1.05],[x+w*.31,.055,z+d*1.12],[x+w*1.04,.04,z+d*.74],[x+w*.81,.04,z-d*.68]];
    for (let i = 0; i < corners.length - 1; i++) {
      triangle(ink, corners[i], corners[i + 1], foot[i], 82, dark ? 0 : i % 2 === 0 ? 0 : 2);
      triangle(ink, foot[i], foot[i + 1], corners[i + 1], 61, dark ? 0 : i % 2 === 0 ? 0 : 2);
      triangle(ink, corners[i], corners[i + 1], [x, h * .72, z - d], 47, dark && penguins ? 0 : 2);
      ink.line(corners[i], corners[i + 1], 2, 0.97);
      ink.line(corners[i], foot[i], 1, 0.72);
    }
  }
  if (penguins) {
    for (const [x, z, h] of [[-.44,.42,.37],[.05,.48,.45],[.37,.38,.31]]) {
      ellipsoid(ink, [x,h*.44,z], [h*.28,h*.43,h*.19], 151, 1);
      ellipsoid(ink, [x,h*.42,z+h*.12], [h*.21,h*.33,h*.125], 112, 2);
      ellipsoid(ink, [x,h*.86,z], [h*.16,h*.19,h*.13], 91, 1);
      ink.line([x,h*.87,z+h*.11],[x+h*.15,h*.84,z+h*.31],2,0.95);
      ink.line([x-h*.15,h*.55,z],[x-h*.35,h*.32,z+.036],1);
      ink.line([x+h*.15,h*.55,z],[x+h*.35,h*.32,z+.035],1);
    }
  }
}

function stoneArches(ink: Ink, towers: boolean) {
  const count = towers ? 4 : 5;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.317;
    const height = towers ? 0.61 : 0.55;
    for (const side of [-1, 1]) {
      block(ink, [x + side * 0.145, .177, .16], [.055,.348,.125], 50);
    }
    for (let band = 0; band < 4; band++) {
      const r = .117 + band * .013;
      ink.path(Array.from({ length: 13 }, (_, step): P => {
        const a = step * Math.PI / 12;
        return [x + Math.cos(a) * r, .34 + Math.sin(a) * r * 1.32, .225 - band * .005];
      }), band === 0 ? 2 : 0, 0.89);
    }
    block(ink, [x,height-.032,.05], [.316,.072,.32], 71);
  }
  if (towers) {
    for (const x of [-.52, .03, .48]) {
      const h = x > 0 ? 0.63 : 0.39;
      block(ink, [x, .61 + h / 2, 0.034], [.205,h,.196], 134);
      block(ink, [x,.61+h,.034], [.228,.055,.21], 65, 2);
      const apex: P = [x,.61+h+.26,.034];
      const base: P[] = [[x-.11,.61+h,.14],[x+.11,.61+h,.14],[x+.11,.61+h,-.07],[x-.11,.61+h,-.07]];
      base.forEach((a, i) => {
        triangle(ink, a, base[(i + 1) % base.length], apex, 53, 2);
        ink.line(a, apex, 2);
      });
    }
  } else {
    block(ink, [0,.65,.005], [1.47,.178,.21], 270);
    for (let i = 0; i < 9; i++) block(ink, [(i - 4) * .164,.78,.06], [.081,.081,.1], 36);
  }
  ridge(ink, [[-.93,.14,-.34],[-.73,.5,-.35],[-.34,.65,-.4],[-.13,.52,-.4],[.17,.68,-.4],[.36,.53,-.36],[.67,.62,-.4],[.91,.19,-.35]], 1);
}

function fort(ink: Ink, coastal: boolean) {
  const groundY = coastal ? 0.09 : 0.42;
  if (coastal) waves(ink);
  else ridge(ink, [[-.96,.11,-.34],[-.67,.36,-.39],[-.36,.55,-.45],[0,.73,-.47],[.27,.57,-.42],[.61,.34,-.42],[.95,.14,-.37]], 1);
  const plan: P[] = [[-.82,groundY,.15],[-.5,groundY,.39],[.05,groundY,.27],[.58,groundY,.38],[.82,groundY,.02],[.46,groundY,-.24],[-.42,groundY,-.26]];
  const top = plan.map(([x,y,z]): P => [x * .94, y + (coastal ? .38 : .51), z * .92]);
  for (let i = 0; i < plan.length; i++) {
    const j = (i + 1) % plan.length;
    triangle(ink, plan[i], plan[j], top[j], 170);
    triangle(ink, plan[i], top[i], top[j], 170);
    ink.line(plan[i],top[i],2);
    ink.line(top[i],top[j],2);
    for (let course = 1; course < 5; course++) {
      const t = course / 5;
      const step = (a: P, b: P): P => [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2])];
      ink.line(step(plan[i],top[i]),step(plan[j],top[j]),0,.64);
    }
  }
  for (const i of [0, 1, 3, 4]) {
    const [x, y, z] = top[i];
    if (coastal) {
      for (let step = 0; step < 10; step++) ink.ring([x,y+.018*step,z],.066,.066,1,.83);
      ellipsoid(ink, [x,y+.176,z], [.075,.065,.075], 110, 2);
    } else {
      block(ink,[x,y+.066,z],[.145,.132,.132],95,2);
    }
  }
  block(ink,[0,groundY+.43,-.09],[.57,.31,.28],200,0);
}

function colonialStreet(ink: Ink, wooden: boolean) {
  for (let i = 0; i < 5; i++) {
    const x = -.69 + i * .344;
    const w = .294;
    const h = [0.48, 0.63, 0.56, 0.78, 0.52][i];
    const z = -.02 - Math.abs(i-2) * .065;
    const d = .34;
    block(ink, [x,h*.5,z], [w,h,d], 175, i % 3 === 1 ? 1 : 0);
    const left: P = [x-w*.54,h,z+d*.52];
    const right: P = [x+w*.54,h,z+d*.52];
    const peak: P = [x,h+(wooden ? .195 : .116),z+d*.52];
    triangle(ink,left,peak,right,75,2);
    triangle(ink,left,peak,[x-w*.54,h,z-d*.52],92,1);
    ink.path([left,peak,right],2);
    for (let floor = 0; floor < 2; floor++) {
      const y = h * (.29 + floor * .44);
      ink.line([x-w*.46,y-.11,z+d*.53],[x+w*.46,y-.11,z+d*.53],2,.85);
      for (const side of [-1, 1]) ink.box([x+side*w*.24,y,z+d*.535],[w*.19,.156,.018],2,.89);
    }
  }
  for (let row = 0; row < 9; row++) {
    for (let col = -12; col <= 12; col++) ink.dot([col * .073 + row % 2 * .035,.03,.16 + row * .045],1,.78);
  }
  palm(ink, -.82, .02, .27, .62, -.10);
}

function salvo(ink: Ink) {
  for (const x of [-.56,.57]) {
    block(ink,[x,.24,-.19],[.36,.44,.32],180,1);
    for (let floor=0; floor<4; floor++) {
      for (let column=0; column<4; column++) ink.box([x+(column-1.5)*.071,.118+floor*.082,-.026],[.036,.043,.013],2,.68);
    }
  }
  block(ink,[0,.34,.045],[.78,.63,.46],355,0);
  for (let floor=0; floor<6; floor++) {
    const y = .14 + floor * .092;
    ink.line([-.4,y,.274],[.4,y,.274],2,.72);
    for (let column=0; column<7; column++) ink.box([(column-3)*.102,y+.036,.279],[.048,.056,.011],1,.66);
  }
  const sections = [[.721,.156,.66,.41],[.87,.17,.45,.34],[1.05,.24,.29,.233],[1.252,.15,.21,.17]];
  for (const [y,h,w,d] of sections) {
    block(ink,[0,y,.08],[w,h,d],115);
    ink.ring([0,y+h*.51,.08],w*.53,d*.55,2,.85);
  }
  ellipsoid(ink,[0,1.355,.08],[.11,.104,.097],128,2);
  ink.line([0,1.45,.08],[0,1.57,.08],2,1.16);
  for (const x of [-.28,.28]) {
    block(ink,[x,.736,.115],[.137,.18,.21],82);
    ellipsoid(ink,[x,.854,.115],[.071,.059,.086],61,2);
  }
}

function copan(ink: Ink) {
  ridge(ink, [[-.91,.08,-.33],[-.66,.28,-.34],[-.36,.52,-.35],[-.1,.29,-.38],[.16,.42,-.41],[.42,.29,-.37],[.7,.43,-.38],[.93,.1,-.31]],1);
  for (let step=0; step<6; step++) {
    const w = 1.08 - step * .105;
    const d = .83 - step * .10;
    block(ink,[-.12,.06+step*.09,-.09],[w,.089,d],114,0);
    for (let row=0; row<4; row++) {
      const y = .025 + step * .09 + row * .0225;
      const z = d*.5 - .085 + (3-row)*.013;
      ink.line([-.29,y,z],[.048,y,z],2,.75);
    }
  }
  block(ink,[-.12,.66,-.09],[.43,.218,.28],190);
  for (const [x,z] of [[-.62,.39],[.37,.36],[.66,.179]]) {
    block(ink,[x,.21,z],[.13,.34,.12],92,0);
    ellipsoid(ink,[x,.351,z+.069],[.045,.061,.031],75,2);
    ink.path([[x-.04,.292,z+.071],[x-.033,.19,z+.071],[x+.038,.164,z+.071],[x+.045,.292,z+.071]],2,.85);
  }
}

function canal(ink: Ink) {
  waves(ink, .025);
  for (const side of [-1, 1]) {
    block(ink, [side * .59,.126,0], [.41,.21,1.04], 410, 0);
    block(ink, [side*.53,.29,-.38], [.3,.2,.22], 135, 1);
    for (const z of [-.4,-.14,.15,.4]) {
      ink.box([side * .39,.275,z], [.074,.12,.082], 2, 0.93);
      ink.line([side*.39,.235,z], [side*.41,.21,z + .09], 2, 0.9);
    }
  }
  for (const z of [-.29,.38]) {
    ink.path([[-.38,.18,z],[0,.18,z+.07],[.38,.18,z]],2,1.08);
    for (let i = 0; i <= 20; i++) {
      const x = i / 20 * .76 - .38;
      const at = z + .07 * (1 - Math.abs(x) / .38);
      ink.line([x,.039,at],[x,.179,at],0,0.8);
    }
  }
  block(ink, [0,.135,.01], [.33,.24,.42], 260, 1);
  block(ink, [0,.293,-.1], [.27,.108,.144], 103, 2);
  block(ink, [0,.366,-.1], [.203,.065,.132], 54, 2);
  ink.line([0,.38,-.13],[0,.57,-.13],2);
  for (let row = 0; row < 2; row++) for (let column = 0; column < 3; column++) {
    block(ink, [(column - 1) * .091,.273,.03 + row * .07], [.083,.036,.062], 27, column === 1 ? 0 : 2);
  }
}

function saltFlat(ink: Ink) {
  ridge(ink, [[-.97,.14,-.43],[-.72,.46,-.37],[-.44,.36,-.44],[-.23,.61,-.44],[-.1,.54,-.4],[.24,.86,-.42],[.36,.92,-.42],[.48,.73,-.46],[.63,.54,-.43],[.94,.21,-.37]], 1, true);
  for (let col = -5; col <= 5; col++) {
    for (let row = -2; row <= 2; row++) {
      const x = col * .169 + (row % 2) * .085;
      const z = .09 + row * .166;
      const ring = Array.from({ length: 7 }, (_, i): P => {
        const a = (i + .5) * TAU / 6;
        return [x + Math.cos(a) * .101, .035, z + Math.sin(a) * .105];
      });
      ink.path(ring, 2, 0.75);
    }
  }
  for (const [x, z, height] of [[-.45,.18,.48],[-.53,.05,.37],[.53,.28,.34]]) {
    for (let i = 0; i < 22; i++) ink.ring([x,.049 + i * height / 22,z],.018,.016,0,0.87);
    ink.path([[x-.088,height*.58,z],[x-.08,height*.31,z],[x,height*.29,z],[x+.068,height*.41,z],[x+.09,height*.69,z]],0,0.94);
  }
}

function vintageCar(ink: Ink) {
  const sideProfile: [number, number][] = [[-.88,.24],[-.8,.39],[-.42,.41],[-.28,.68],[.27,.69],[.58,.43],[.85,.42],[.9,.31],[.84,.19],[-.85,.19]];
  for (const z of [-.23,.23]) {
    const edge = sideProfile.map(([x, y]): P => [x, y, z]);
    ink.path([...edge, edge[0]], 2, 1.1);
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i];
      const b = edge[(i + 1) % edge.length];
      triangle(ink, [-.1,.365,z], a, b, Math.max(a[1], b[1]) < 0.49 ? 106 : 45, Math.max(a[1], b[1]) < 0.49 ? 0 : 1);
    }
    ink.line([-.73,.359,z],[.85,.359,z],2,.97);
    ink.path([[-.37,.43,z],[-.225,.64,z],[.24,.64,z],[.488,.43,z],[-.37,.43,z]],2);
    ink.line([.056,.64,z],[.056,.255,z],2);
    for (const x of [-.573,.59]) {
      for (let wheel = 0; wheel < 4; wheel++) {
        const ring = Array.from({ length: 25 }, (_, i): P => {
          const a = i * TAU / 24;
          const r = 0.102 + wheel * 0.015;
          return [x + r * Math.cos(a), 0.179 + r * Math.sin(a), z + Math.sign(z) * 0.026];
        });
        ink.path(ring, wheel > 1 ? 2 : 1, 0.84);
      }
      ellipsoid(ink,[x,.179,z+Math.sign(z)*.042],[.052,.052,.018],64,2);
    }
  }
  for (let step = 0; step < 13; step++) {
    const z = (step - 6) * .036;
    ink.path([[-.88,.24,z],[-.8,.39,z],[-.42,.41,z],[-.28,.68,z],[.27,.69,z],[.58,.43,z],[.85,.42,z],[.9,.31,z],[.84,.19,z]], step % 4 === 1 ? 2 : 0, 0.72);
  }
  for (const z of [-.16,.16]) ellipsoid(ink,[-.82,.34,z],[.029,.051,.063],105,2,.95);
}

export const americas: Record<string, Motif> = {
  Canada: motif('火红枫叶', [0xff624e, 0x69d4d4, 0xffc98b], maple),
  'United States of America': motif('自由女神与纽约天际线', [0x66d9ba, 0x78b5ee, 0xffd390], liberty),
  Mexico: motif('奇琴伊察金字塔', stone, (ink) => pyramid(ink)),
  Guatemala: motif('蒂卡尔神庙', [0xccab78, 0x71da94, 0xffe0ab], (ink) => pyramid(ink, true)),
  Belize: motif('大蓝洞', [0x62e2d2, 0x398cd9, 0xffde9a], (ink) => blueHole(ink, 0, false)),
  Honduras: motif('科潘玛雅遗址', stone, copan),
  'El Salvador': motif('伊萨尔科火山', [0xd98b77, 0x86c9cf, 0xffc096], (ink) => volcano(ink, true)),
  Nicaragua: motif('马萨亚火山', [0x97b79b, 0x75c7ca, 0xffac76], (ink) => volcano(ink, true, false, true)),
  'Costa Rica': motif('阿雷纳尔火山', jungle, (ink) => volcano(ink)),
  Panama: motif('巴拿马运河船闸', lagoon, canal),
  Cuba: motif('哈瓦那老爷车', [0xf29a88, 0x7fdfd1, 0xffe1ab], vintageCar),
  Haiti: motif('拉费里埃城堡', [0xba9071, 0x7dcc92, 0xffd8a6], (ink) => fort(ink, false)),
  'Dominican Rep.': motif('圣多明各古城', dawn, (ink) => colonialStreet(ink, false)),
  Bahamas: motif('巴哈马浅滩', [0x47e1d5, 0x498fdb, 0xffddb6], (ink) => blueHole(ink, 0, true)),
  Jamaica: motif('邓恩河瀑布', [0x77c99c, 0x6fd9d4, 0xe7fbef], (ink) => waterfall(ink, true)),
  'Puerto Rico': motif('圣胡安古堡', [0xf4a279, 0x67d8c6, 0xffdfad], (ink) => fort(ink, true)),
  'Trinidad and Tobago': motif('多巴哥珊瑚礁', lagoon, (ink) => blueHole(ink, -.02, true)),
  Greenland: motif('伊卢利萨特冰峡湾', ice, (ink) => icebergs(ink)),
  Colombia: motif('拉斯拉哈斯圣殿', [0xcbabd8, 0x71d8a5, 0xffdda9], (ink) => stoneArches(ink, true)),
  Venezuela: motif('安赫尔瀑布', [0xbe9b75, 0x62dfbb, 0xe7fbff], (ink) => waterfall(ink)),
  Guyana: motif('凯厄图尔瀑布', [0xa69d7e, 0x54e0bd, 0xeafdff], (ink) => waterfall(ink, true)),
  Suriname: motif('帕拉马里博古城', [0xe7ad83, 0x6ad9a7, 0xffeacc], (ink) => colonialStreet(ink, true)),
  Ecuador: motif('科托帕希雪山', [0xa884b2, 0x6ad7d2, 0xffede2], (ink) => volcano(ink, false, true)),
  Peru: motif('马丘比丘', stone, machuPicchu),
  Bolivia: motif('乌尤尼盐沼', [0x89d7ae, 0x8dc1e6, 0xf0f8ff], saltFlat),
  Brazil: motif('里约基督像', [0xffbe7f, 0x5adbc1, 0xffedcc], rio),
  Paraguay: motif('特立尼达传教区遗址', [0xd88b67, 0x66cf9b, 0xffd8a0], (ink) => stoneArches(ink, false)),
  Uruguay: motif('萨尔沃宫', [0xc2b9e5, 0x7dd1ee, 0xffdc9b], salvo),
  Argentina: motif('布宜诺斯艾利斯方尖碑', [0x8bdfff, 0x759ed8, 0xffecd4], obelisk),
  Chile: motif('复活节岛摩艾石像', [0xcbad88, 0x66d8af, 0xffdfa8], moai),
  'Falkland Is.': motif('南大西洋企鹅群', [0xb9b9a0, 0x7ad5eb, 0xffeed7], (ink) => icebergs(ink, true, true)),
  Australia: motif('悉尼歌剧院', [0xffb780, 0x5acbdf, 0xfff1cf], operaHouse),
  'New Zealand': motif('银蕨与南阿尔卑斯山', [0x97e2ce, 0x72a8d7, 0xedfff7], fern),
  'Papua New Guinea': motif('极乐鸟', [0xff9964, 0x74daa3, 0xffe698], birdOfParadise),
  Fiji: motif('斐济独木帆船', lagoon, (ink) => canoe(ink)),
  Vanuatu: motif('亚苏尔火山', [0xd77f70, 0x76c8dc, 0xffba7a], (ink) => volcano(ink, true, false, true)),
  'Solomon Is.': motif('所罗门双体帆船', [0x61dad0, 0xf69782, 0xffdf9e], (ink) => canoe(ink, true)),
  'New Caledonia': motif('新喀里多尼亚潟湖', [0x62e3c0, 0x458ee7, 0xf7e1a6], (ink) => blueHole(ink, -.03, true)),
  Antarctica: motif('南极冰山与企鹅', ice, (ink) => icebergs(ink, true)),
  'Fr. S. Antarctic Lands': motif('凯尔盖朗群岛雪峰', [0xb3c6d6, 0x60c7da, 0xf3efff], (ink) => icebergs(ink, false, true)),
};
