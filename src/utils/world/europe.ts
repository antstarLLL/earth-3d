import type { Ink, Motif, P } from './ink';

const TAU = 2 * Math.PI;
const gold: Motif['colors'] = [0xffb75d, 0xc17350, 0xffecc8];
const stone: Motif['colors'] = [0xe3cba2, 0x898fe0, 0xfff3ce];
const blue: Motif['colors'] = [0x83dbff, 0x6e92dc, 0xdffaff];
const rose: Motif['colors'] = [0xff9a8c, 0xb96db7, 0xffedac];
const green: Motif['colors'] = [0x88dbad, 0x67b7d4, 0xffedbd];

function landmark(title: string, colors: Motif['colors'], draw: Motif['draw']): Motif {
  return { title, colors, draw };
}

function facade(ink: Ink, x: number, y: number, z: number, w: number, h: number, n: number, color = 0) {
  for (let i = 0; i < n; i++) {
    ink.dot([x + (ink.rand() - 0.5) * w, y + ink.rand() * h, z], color, 0.66 + ink.rand() * 0.42);
  }
}

function arch(ink: Ink, x: number, y: number, z: number, width: number, height: number, color = 2) {
  const radius = width / 2;
  const shoulder = y + height - radius;
  const points: P[] = [[x - radius, y, z]];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (1 - i / 16);
    points.push([x + radius * Math.cos(a), shoulder + radius * Math.sin(a), z]);
  }
  points.push([x + radius, y, z]);
  ink.path(points, color, 0.95);
}

function surface(ink: Ink, x: number, y: number, z: number, profile: [number, number][], n: number, color = 0, depth = 1) {
  for (let i = 0; i < n; i++) {
    const index = Math.floor(ink.rand() * (profile.length - 1));
    const [bottom, wide] = profile[index];
    const [top, narrow] = profile[index + 1];
    const t = ink.rand();
    const angle = TAU * ink.rand();
    const radius = wide + (narrow - wide) * t;
    ink.dot([x + radius * Math.cos(angle), y + bottom + (top - bottom) * t, z + depth * radius * Math.sin(angle)], color, 0.68 + ink.rand() * 0.44);
  }
  for (const [height, radius] of profile) {
    if (radius > 0.015) ink.ring([x, y + height, z], radius, radius * depth, color, 0.74);
  }
}

function gable(ink: Ink, x: number, y: number, z: number, width: number, height: number, depth: number, roof: number, color = 0) {
  ink.box([x, y + height / 2, z], [width, height, depth], color, 0.8);
  const eave = y + height;
  const front = z + depth / 2;
  for (const face of [front, z - depth / 2]) {
    ink.path([[x - width / 2, eave, face], [x, eave + roof, face], [x + width / 2, eave, face]], 2);
  }
  ink.line([x, eave + roof, z - depth / 2], [x, eave + roof, front], 2);
  facade(ink, x, y, front, width, height, 120, color);
  for (let i = 0; i < 68; i++) {
    const t = ink.rand();
    const side = i % 2 ? 1 : -1;
    ink.dot([x + side * width * t / 2, eave + roof * (1 - t), z + (ink.rand() - 0.5) * depth], 1, 0.86);
  }
  for (let i = 1; i < 4; i++) {
    const floor = y + i * height / 4;
    for (const side of [-1, 1]) {
      const window = x + side * width / 4;
      ink.box([window, floor, front + 0.005], [width * 0.13, height * 0.105, 0.012], 2, 0.72);
    }
  }
}

function pennant(ink: Ink, x: number, y: number, z: number) {
  ink.line([x, y, z], [x, y + 0.16, z], 2);
  for (let i = 0; i < 45; i++) {
    const s = ink.rand();
    ink.dot([x + s * 0.17, y + 0.16 - ink.rand() * (1 - s) * 0.09, z + 0.015 * Math.sin(s * Math.PI)], 2);
  }
}

const eiffel = landmark('埃菲尔铁塔', gold, (ink) => {
  const levels: [number, number][] = [[0.04, 0.61], [0.18, 0.52], [0.33, 0.43], [0.48, 0.33], [0.57, 0.27], [0.7, 0.19], [0.85, 0.145], [1.0, 0.115], [1.15, 0.09], [1.3, 0.064], [1.43, 0.046]];
  for (let i = 1; i < levels.length; i++) {
    const [low, outer] = levels[i - 1];
    const [high, inner] = levels[i];
    for (const face of [-1, 1]) {
      const drawFace = (onX: boolean) => {
        const point = (x: number, y: number, z: number): P => onX ? [z, y, x] : [x, y, z];
        for (const side of [-1, 1]) {
          const spread = low < 0.56 ? 0.33 : 1;
          const lo = side * outer;
          const hi = side * inner;
          const loInset = lo - side * outer * spread;
          const hiInset = hi - side * inner * spread;
          const z0 = face * outer * 0.75;
          const z1 = face * inner * 0.75;
          ink.line(point(lo, low, z0), point(hi, high, z1), 2, 1.18);
          ink.line(point(loInset, low, z0), point(hiInset, high, z1), 0);
          ink.line(point(loInset, low, z0), point(hi, high, z1), 1, 0.88);
          ink.line(point(lo, low, z0), point(hiInset, high, z1), 0, 0.9);
        }
      };
      drawFace(false);
      drawFace(true);
    }
  }
  for (const [height, width] of [[0.54, 0.64], [0.84, 0.37], [1.42, 0.15]]) {
    ink.box([0, height, 0], [width, 0.045, width * 0.8], 2, 1.14);
    facade(ink, 0, height - 0.02, width * 0.4, width, 0.044, 135, 0);
  }
  for (const side of [-1, 1]) {
    for (const thickness of [0, 0.035, 0.07]) {
      const points: P[] = [];
      for (let i = 0; i <= 25; i++) {
        const a = Math.PI * i / 25;
        points.push([0.46 * Math.cos(a), 0.08 + (0.39 - thickness) * Math.sin(a), side * 0.29]);
      }
      ink.path(points, thickness === 0 ? 2 : 0);
    }
  }
  ink.line([0, 1.44, 0], [0, 1.6, 0], 2, 1.35);
  ink.dot([0, 1.6, 0], 2, 2.1);
});

const westminster = landmark('大本钟与威斯敏斯特宫', stone, (ink) => {
  const x = 0.38;
  const z = 0.19;
  const width = 0.34;
  const height = 1.16;
  for (const level of [0.055, 0.72, 0.86, 1.17, 1.25]) {
    ink.box([x, level, 0], [width + 0.045, 0.045, width + 0.045], 2);
  }
  ink.box([x, 0.61, 0], [width, height, width], 0, 1.24);
  facade(ink, x, 0.07, z - 0.02, width, 0.67, 500, 0);
  for (const face of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      ink.line([x + i * 0.043, 0.1, face * 0.171], [x + i * 0.043, 0.74, face * 0.171], i % 2 ? 1 : 2, 0.75);
    }
    for (const radius of [0.092, 0.118, 0.133]) {
      const dial: P[] = [];
      for (let i = 0; i <= 36; i++) {
        const a = TAU * i / 36;
        dial.push([x + radius * Math.cos(a), 1.025 + radius * Math.sin(a), face * z]);
      }
      ink.path(dial, 2, radius === 0.118 ? 1.17 : 0.75);
    }
    for (let i = 0; i < 12; i++) {
      const a = TAU * i / 12;
      ink.dot([x + 0.103 * Math.cos(a), 1.025 + 0.103 * Math.sin(a), face * z], 2, 1.8);
    }
    ink.line([x, 1.025, face * z], [x + 0.055, 1.055, face * z], 2, 1.4);
    ink.line([x, 1.025, face * z], [x - 0.015, 1.102, face * z], 2, 1.4);
  }
  for (const dx of [-0.18, 0.18]) {
    for (const dz of [-0.17, 0.17]) {
      ink.line([x + dx, 1.26, dz], [x, 1.48, 0], 2);
      ink.line([x + dx, 1.15, dz], [x + dx, 1.33, dz], 2, 1.28);
    }
  }
  surface(ink, x, 1.24, 0, [[0, 0.14], [0.12, 0.077], [0.24, 0.012]], 220, 1);
  ink.line([x, 1.46, 0], [x, 1.59, 0], 2, 1.2);
  ink.box([-0.37, 0.19, -0.03], [1.01, 0.35, 0.34], 0);
  facade(ink, -0.37, 0.02, 0.14, 1.01, 0.33, 610, 1);
  for (let i = 0; i < 9; i++) {
    const pillar = -0.84 + i * 0.118;
    arch(ink, pillar, 0.125, 0.148, 0.063, 0.176);
    ink.line([pillar, 0.31, 0.15], [pillar, 0.45 + (i % 2) * 0.04, 0.15], 2, 0.93);
  }
  ink.line([-0.88, 0.36, 0.14], [0.14, 0.36, 0.14], 2);
});

const colosseum = landmark('罗马斗兽场', gold, (ink) => {
  const radiusX = 0.89;
  const radiusZ = 0.49;
  for (const level of [0.04, 0.29, 0.55, 0.83]) ink.ring([0, level, 0], radiusX, radiusZ, 2);
  for (let tier = 0; tier < 4; tier++) {
    const y = 0.06 + tier * 0.25;
    const bays = tier === 3 ? 8 : 26;
    for (let i = 0; i < bays; i++) {
      const a = TAU * i / 26 + (tier === 3 ? 0.51 : 0);
      const p = (offset: number, h: number, inset = 0): P => [(radiusX - inset) * Math.cos(a + offset), y + h, (radiusZ - inset) * Math.sin(a + offset)];
      const doorway: P[] = [p(-0.07, 0)];
      for (let j = 0; j <= 8; j++) {
        const b = Math.PI * (1 - j / 8);
        doorway.push(p(0.07 * Math.cos(b), 0.12 + 0.07 * Math.sin(b)));
      }
      doorway.push(p(0.07, 0));
      ink.path(doorway, 2, 0.94);
      ink.line(p(0.103, -0.01), p(0.103, 0.23), 0, 1.25);
      for (let j = 0; j < 9; j++) {
        const side = j % 2 ? -1 : 1;
        ink.dot(p(side * (0.075 + ink.rand() * 0.029), ink.rand() * 0.235), 0, 0.78);
        ink.dot(p((ink.rand() - 0.5) * 0.19, 0.192 + ink.rand() * 0.047), tier === 3 ? 1 : 0, 0.84);
      }
      ink.line(p(0.08, 0.228), p(0.08, 0.228, 0.065), 1, 0.85);
      if (tier === 3) ink.line(p(-0.11, 0.235), p(0.11, 0.235), 2, 1.14);
    }
  }
  for (let i = 0; i < 5; i++) ink.ring([0, 0.07 + i * 0.038, 0], 0.49 + i * 0.05, 0.23 + i * 0.043, 1, 0.8);
});

function temple(ink: Ink, greek: boolean) {
  const width = greek ? 1.65 : 1.72;
  const depth = greek ? 0.84 : 0.38;
  const roof = greek ? 0.97 : 0.96;
  const front = depth / 2;
  const columns = greek ? 8 : 6;
  for (let i = 0; i < 4; i++) ink.box([0, 0.027 + i * 0.041, 0], [width + 0.14 - i * 0.043, 0.04, depth + 0.19 - i * 0.043], 1, 0.8);
  ink.box([0, roof - 0.065, 0], [width, 0.13, depth], 2, 1.14);
  facade(ink, 0, roof - 0.124, front, width, 0.122, 400, 0);
  for (const face of [-front, front]) {
    for (let i = 0; i < columns; i++) {
      const x = (i / (columns - 1) - 0.5) * (width - 0.2);
      surface(ink, x, 0.145, face * 0.83, [[0, 0.056], [0.05, 0.051], [roof - 0.31, 0.038], [roof - 0.275, 0.059]], 70, 0);
      for (let j = 0; j < (face > 0 ? 3 : 2); j++) {
        const a = 0.4 + j * 1.17;
        ink.line([x + 0.052 * Math.cos(a), 0.2, face * 0.83 + 0.052 * Math.sin(a)], [x + 0.041 * Math.cos(a), roof - 0.164, face * 0.83 + 0.041 * Math.sin(a)], 2, 0.72);
      }
    }
  }
  if (greek) {
    for (const face of [-front, front]) {
      ink.path([[-width / 2, roof, face], [0, roof + 0.31, face], [width / 2, roof, face]], 2, 1.22);
      for (let i = 0; i < 325; i++) {
        const x = (ink.rand() - 0.5) * width;
        const top = roof + 0.31 * (1 - Math.abs(2 * x / width));
        ink.dot([x, roof + ink.rand() * (top - roof), face], 0, 0.87);
      }
    }
    ink.line([0, roof + 0.31, -front], [0, roof + 0.31, front], 2);
  } else {
    ink.box([0, roof + 0.07, 0], [0.52, 0.14, 0.25], 0);
    for (const x of [-0.21, -0.08, 0.08, 0.21]) {
      ink.path([[x, 1.03, 0.18], [x - 0.049, 1.18, 0.12], [x - 0.065, 1.235, 0.04], [x, 1.17, -0.04], [x + 0.055, 1.05, -0.15]], 2);
      ink.line([x - 0.025, 1.14, 0.11], [x + 0.036, 1.05, 0.16], 2);
    }
    ink.line([0, 1.09, -0.08], [0, 1.43, -0.08], 2);
    const laurel: P[] = [];
    for (let i = 0; i <= 25; i++) {
      const a = TAU * i / 25;
      laurel.push([0.061 * Math.cos(a), 1.39 + 0.061 * Math.sin(a), -0.08]);
    }
    ink.path(laurel, 2, 1.25);
  }
}

const windmill = landmark('小孩堤防风车', gold, (ink) => {
  const x = -0.07;
  surface(ink, x, 0.02, 0.04, [[0, 0.32], [0.12, 0.3], [0.49, 0.23], [0.7, 0.16], [0.81, 0.145]], 1200, 0, 0.8);
  surface(ink, x, 0.82, 0.04, [[0, 0.18], [0.07, 0.16], [0.16, 0.06], [0.23, 0.015]], 340, 1, 0.88);
  for (const y of [0.13, 0.26, 0.39, 0.52, 0.65]) ink.ring([x, y, 0.04], 0.312 - y * 0.19, 0.25 - y * 0.15, 1, 0.77);
  arch(ink, x, 0.035, 0.29, 0.16, 0.25, 2);
  arch(ink, x, 0.43, 0.23, 0.11, 0.16, 2);
  const hub: P = [x, 0.84, 0.23];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.75;
    const p = (r: number, across: number): P => [hub[0] + r * Math.cos(a) - across * Math.sin(a), hub[1] + r * Math.sin(a) + across * Math.cos(a), hub[2] + 0.035 * r];
    ink.path([hub, p(0.87, 0), p(0.83, 0.14), p(0.22, 0.105), p(0.23, 0)], 2, 1.24);
    for (let k = 0; k < 13; k++) {
      const r = 0.25 + k * 0.044;
      ink.line(p(r, 0), p(r, 0.105 + k * 0.0025), 1, 0.88);
    }
    for (const across of [0.038, 0.075, 0.104]) ink.line(p(0.23, across), p(0.83, across), 0, 0.86);
  }
  ink.dot(hub, 2, 2.8);
  for (let k = 0; k < 6; k++) {
    const points: P[] = [];
    for (let i = 0; i <= 20; i++) points.push([-0.88 + i * 0.088, 0.028 + Math.sin(i * 0.74 + k) * 0.009, 0.29 + k * 0.047]);
    ink.path(points, 1, 0.68);
  }
});

function cupola(ink: Ink, x: number, y: number, z: number, radius: number, height: number, color = 1) {
  const profile: [number, number][] = [[0, radius * 0.59], [height * 0.18, radius * 0.93], [height * 0.39, radius], [height * 0.58, radius * 0.72], [height * 0.78, radius * 0.37], [height, 0.008]];
  surface(ink, x, y, z, profile, 235, color);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6;
    ink.path(profile.map(([h, r]): P => [x + r * Math.cos(a + h * 4.2), y + h, z + r * Math.sin(a + h * 4.2)]), 2, 0.85);
  }
  ink.line([x, y + height, z], [x, y + height + 0.073, z], 2, 1.05);
  ink.line([x - 0.028, y + height + 0.05, z], [x + 0.028, y + height + 0.05, z], 2, 0.97);
}

function easternCathedral(ink: Ink, russian: boolean) {
  ink.box([0, 0.14, 0], [1.41, 0.25, 0.74], 1);
  facade(ink, 0, 0.045, 0.372, 1.36, 0.21, 360);
  const towers: [number, number, number, number][] = [[0, -0.06, 0.97, 0.185], [-0.43, 0.12, 0.69, 0.135], [0.43, 0.12, 0.69, 0.135], [-0.24, 0.32, 0.54, 0.117], [0.24, 0.32, 0.54, 0.117], [-0.64, -0.09, 0.51, 0.107], [0.64, -0.09, 0.51, 0.107]];
  for (const [i, [x, z, h, r]] of towers.entries()) {
    const drum = russian ? r * 0.71 : r * 0.82;
    surface(ink, x, 0.26, z, [[0, r], [0.085, r], [h - 0.27, drum], [h - 0.23, drum]], 160, 0);
    arch(ink, x, 0.3, z + r, 0.081, Math.max(0.13, (h - 0.28) * 0.83), 2);
    cupola(ink, x, h + 0.025, z, r, (russian ? 2.35 : 1.66) * r, russian ? i % 2 : 2);
  }
  arch(ink, 0, 0.028, 0.389, 0.25, 0.28, 2);
  for (let i = 0; i < 3; i++) ink.box([0, 0.025 + i * 0.025, 0.39], [0.39 - i * 0.045, 0.03, 0.2 - i * 0.055], 2, 0.74);
}

const sagrada = landmark('圣家堂', rose, (ink) => {
  ink.box([0, 0.295, 0], [1.21, 0.55, 0.67], 0, 0.75);
  facade(ink, 0, 0.045, 0.326, 1.2, 0.48, 640, 1);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.234;
    arch(ink, x, 0.035, 0.346, i === 0 ? 0.22 : 0.163, i === 0 ? 0.56 : 0.39, 2);
    arch(ink, x, 0.046, 0.365, i === 0 ? 0.14 : 0.09, i === 0 ? 0.43 : 0.29, 0);
  }
  for (const [x, z, tall] of [[-0.56, 0.01, 0.96], [-0.34, 0.1, 1.13], [-0.14, 0.11, 1.25], [0.14, 0.11, 1.25], [0.34, 0.1, 1.13], [0.56, 0.01, 0.96], [0, -0.23, 1.32]]) {
    const r = x === 0 ? 0.13 : 0.105;
    surface(ink, x, 0.32, z, [[0, r], [0.27, r * 0.89], [tall * 0.66, r * 0.69], [tall - 0.32, r * 0.37]], 525, 0);
    for (let i = 0; i < 6; i++) {
      const y = 0.66 + i * (tall - 0.63) / 6;
      arch(ink, x, y, z + r * 0.79, r * 0.56, 0.075, 1);
    }
    surface(ink, x, tall - 0.02, z, [[0, r * 0.38], [0.075, r * 0.48], [0.14, 0.013]], 105, 2);
    ink.line([x, tall + 0.093, z], [x, tall + 0.22, z], 2);
    ink.line([x - 0.045, tall + 0.17, z], [x + 0.045, tall + 0.17, z], 2);
  }
});

function triangle(ink: Ink, a: P, b: P, c: P, n: number, color: number) {
  for (let i = 0; i < n; i++) {
    const s = Math.sqrt(ink.rand());
    const t = ink.rand();
    ink.dot([
      a[0] * (1 - s) + b[0] * s * (1 - t) + c[0] * s * t,
      a[1] * (1 - s) + b[1] * s * (1 - t) + c[1] * s * t,
      a[2] * (1 - s) + b[2] * s * (1 - t) + c[2] * s * t,
    ], color, 0.64 + ink.rand() * 0.48);
  }
}

function mountain(ink: Ink, summit: P, footing: P[], snow: boolean, n: number) {
  for (let i = 0; i < footing.length; i++) {
    const a = footing[i];
    const b = footing[(i + 1) % footing.length];
    const ridge = (p: P, t: number): P => [summit[0] + (p[0] - summit[0]) * t, summit[1] + (p[1] - summit[1]) * t, summit[2] + (p[2] - summit[2]) * t];
    triangle(ink, summit, a, b, n, i % 2);
    ink.line(summit, a, i % 2 ? 0 : 1, 0.84);
    if (snow) triangle(ink, summit, ridge(a, 0.33 + i % 3 * 0.045), ridge(b, 0.39 + i % 2 * 0.12), Math.ceil(n / 3), 2);
  }
}

function waves(ink: Ink, x: number, z: number, width: number, depth: number, rows = 9) {
  for (let k = 0; k < rows; k++) {
    const points: P[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      points.push([x + (t - 0.5) * width, 0.022 + 0.009 * Math.sin(t * 24 + k * 1.4), z + k / rows * depth + 0.015 * Math.sin(t * 20 - k)]);
    }
    ink.path(points, k % 3 ? 1 : 0, 0.72);
  }
}

function sailboat(ink: Ink, x: number, z: number, scale: number, nordic: boolean) {
  const p = (dx: number, y: number, dz: number): P => [x + dx * scale, y * scale + 0.035, z + dz * scale];
  for (let k = 0; k < 6; k++) {
    const points: P[] = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const lift = nordic ? Math.pow(Math.abs(2 * t - 1), 4) * 0.25 : 0.035 * Math.abs(2 * t - 1);
      points.push(p((t - 0.5) * 0.94, lift + 0.026 * k, (k % 2 ? 1 : -1) * 0.13 * Math.sin(t * Math.PI)));
    }
    ink.path(points, k > 3 ? 2 : 0, 0.85);
  }
  ink.line(p(0, 0.06, 0), p(0, 0.93, 0), 2, 1.05);
  if (nordic) {
    for (let i = 0; i < 6; i++) {
      const x = -0.3 + i * 0.12;
      const a = p(x, 0.83, 0);
      const b = p(x + 0.108, 0.83, 0);
      const c = p(x + 0.123, 0.31, 0.065);
      const d = p(x - 0.014, 0.31, 0.065);
      triangle(ink, a, b, c, 75, i % 2 ? 0 : 2);
      triangle(ink, a, c, d, 75, i % 2 ? 0 : 2);
      ink.path([a, d, c, b, a], i % 2 ? 0 : 2, 0.75);
    }
    for (let i = 0; i < 7; i++) {
      const anglePoints: P[] = [];
      for (let j = 0; j <= 15; j++) {
        const a = TAU * j / 15;
        anglePoints.push(p(-0.32 + i * 0.106 + 0.038 * Math.cos(a), 0.134 + 0.038 * Math.sin(a), 0.14));
      }
      ink.path(anglePoints, 1, 0.72);
    }
  } else {
    const a = p(0.018, 0.92, 0);
    const b = p(0.018, 0.22, 0);
    const c = p(0.37, 0.22, 0.055);
    const d = p(-0.03, 0.77, 0);
    const e = p(-0.028, 0.24, 0);
    const f = p(-0.37, 0.24, 0.05);
    triangle(ink, a, b, c, 460, 2);
    triangle(ink, d, e, f, 390, 0);
    ink.path([a, b, c, a], 2);
    ink.path([d, e, f, d], 0);
  }
}

const fjord = landmark('峡湾与维京长船', blue, (ink) => {
  mountain(ink, [-0.62, 1.12, -0.39], [[-0.96, 0.12, 0.05], [-0.72, 0.13, 0.14], [-0.53, 0.19, -0.05], [-0.18, 0.13, -0.34], [-0.65, 0.08, -0.54]], true, 180);
  mountain(ink, [0.62, 1.25, -0.38], [[0.16, 0.08, -0.42], [0.45, 0.14, -0.13], [0.81, 0.12, 0.02], [0.95, 0.17, -0.31], [0.78, 0.06, -0.56]], true, 170);
  sailboat(ink, 0, 0.15, 1.1, true);
  waves(ink, 0, -0.12, 1.86, 0.65);
});

const matterhorn = landmark('马特洪峰', blue, (ink) => {
  mountain(ink, [0.08, 1.52, -0.24], [[-0.46, 0.19, -0.45], [-0.95, 0.04, -0.23], [-0.78, 0.18, 0.17], [-0.25, 0.05, 0.42], [0.18, 0.08, 0.41], [0.61, 0.03, 0.36], [0.96, 0.14, -0.06], [0.65, 0.1, -0.48]], true, 540);
  const ridges: P[][] = [
    [[0.08, 1.51, -0.24], [0.24, 1.23, -0.13], [0.23, 1.01, -0.1], [0.46, 0.72, 0.03], [0.62, 0.42, 0.15], [0.91, 0.11, 0.29]],
    [[0.08, 1.51, -0.24], [-0.1, 1.26, -0.15], [-0.22, 0.91, -0.02], [-0.44, 0.7, 0.067], [-0.53, 0.4, 0.17], [-0.81, 0.14, 0.31]],
    [[0.11, 1.16, -0.076], [0.04, 0.91, 0.021], [-0.023, 0.67, 0.142], [0.084, 0.36, 0.283], [0.04, 0.08, 0.46]],
  ];
  for (const row of ridges) ink.path(row, 2, 1.18);
});

const geyser = landmark('间歇泉与玄武岩', blue, (ink) => {
  for (let j = 0; j < 22; j++) {
    const x = -0.89 + (j % 11) * 0.176;
    const z = j < 11 ? -0.37 : -0.19;
    const h = 0.16 + 0.19 * (1 + Math.sin(j * 1.7)) + 0.24 * Math.abs(x);
    surface(ink, x, 0.023, z, [[0, 0.10], [h, 0.1]], 72, j % 3 === 0 ? 0 : 1, 0.84);
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4;
      ink.line([x + 0.101 * Math.cos(a), 0.02, z + 0.086 * Math.sin(a)], [x + 0.101 * Math.cos(a), h + 0.02, z + 0.086 * Math.sin(a)], 1, 0.81);
    }
  }
  for (let i = 0; i < 1800; i++) {
    const t = .77 + .23 * ink.rand();
    const a = TAU * ink.rand();
    const spray = (0.058 + 0.33 * t * t) * Math.sqrt(ink.rand());
    ink.dot([Math.sin(t * 7) * 0.026 + Math.cos(a) * spray, 0.045 + 1.47 * t - 0.13 * Math.pow(spray / 0.4, 2), 0.13 + Math.sin(a) * spray], t > 0.83 || i % 5 === 0 ? 2 : 0, 0.66 + ink.rand() * 0.71, "jet");
  }
  for (let i = 0; i < 6; i++) ink.ring([0, 0.035, 0.15], 0.075 + i * 0.087, 0.053 + i * 0.048, i % 3 ? 0 : 2, 0.76);
});

function canal(ink: Ink, hillside = false) {
  for (let i = 0; i < 7; i++) {
    const x = -0.77 + i * 0.256;
    const h = hillside ? 0.29 + 0.033 * (i % 3) : [0.56, 0.79, 0.63, 0.91, 0.68, 0.77, 0.53][i];
    const y = hillside ? 0.12 + i * 0.084 : 0.106;
    gable(ink, x, y, -0.17 - 0.028 * Math.sin(i * 1.34), 0.234, h, 0.37, 0.17 - (i % 3) * 0.03, i % 3);
    if (hillside) {
      ink.box([x, y * 0.5, -0.17], [0.241, y, 0.37], 1, 0.74);
      continue;
    }
    if (i % 2 === 0) ink.box([x + 0.07, h + 0.22, -0.2], [0.035, 0.125, 0.05], 2, 0.79);
  }
  ink.box([0, 0.071, -0.12], [1.91, 0.06, 0.45], 2, 0.72);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 0.164;
    ink.line([x, 0.1, 0.105], [x, 0.21, 0.105], 2, 0.73);
  }
  ink.line([-0.86, 0.205, 0.105], [0.86, 0.205, 0.105], 2, 0.76);
  waves(ink, 0, 0.15, 1.86, 0.41, 7);
}

const vasa = landmark('瓦萨号帆船', gold, (ink) => {
  sailboat(ink, -0.055, 0.04, 1.5, true);
  const x = 0.38;
  const h = 1.05;
  ink.line([x, 0.16, 0.022], [x, h, 0.022], 2, 1.22);
  for (const y of [0.52, 0.72]) {
    triangle(ink, [x, y, 0.03], [x - 0.25, y + 0.19, -0.02], [x + 0.18, y + 0.12, -0.02], 260, 0);
    ink.line([x - 0.25, y + 0.19, -0.02], [x + 0.18, y + 0.12, -0.02], 2);
  }
  ink.line([-0.74, 0.31, 0.05], [x, h, 0.022], 2, 0.85);
  ink.line([0.64, 0.3, 0.03], [-0.055, 1.43, 0.04], 1, 0.78);
  pennant(ink, -0.055, 1.43, 0.04);
  waves(ink, 0, -0.22, 1.9, 0.74, 10);
});

const atomium = landmark('布鲁塞尔原子球塔', blue, (ink) => {
  const spheres: P[] = [[0, 0.14, 0], [0, 1.46, 0], [0, 0.8, 0], [-0.51, 0.37, -0.34], [0.51, 0.37, 0.34], [-0.69, 0.65, 0.28], [0.69, 0.95, -0.28], [-0.51, 1.23, 0.32], [0.51, 1.23, -0.32]];
  for (const [i, [x, y, z]] of spheres.entries()) {
    const r = i < 3 ? 0.128 : 0.116;
    surface(ink, x, y, z, [[-r, 0.004], [-r * 0.866, r * 0.5], [-r * 0.5, r * 0.866], [0, r], [r * 0.5, r * 0.866], [r * 0.866, r * 0.5], [r, 0.004]], 320, i === 1 ? 2 : 0);
    if (i === 2) continue;
    for (const side of [-1, 1]) {
      const dx = side * 0.02;
      const dz = side * 0.022;
      ink.line([x + dx, y, z + dz], [dx, 0.8, dz], 1, 1.05);
    }
  }
  for (const [a, b] of [[0, 3], [0, 4], [1, 7], [1, 8], [3, 5], [3, 6], [4, 5], [4, 6], [5, 7], [6, 8]]) {
    const [x, y, z] = spheres[a];
    const [u, v, w] = spheres[b];
    ink.line([x, y + 0.021, z], [u, v + 0.021, w], 2, 0.76);
    ink.line([x, y - 0.021, z], [u, v - 0.021, w], 1, 0.86);
  }
});

function keep(ink: Ink, x: number, y: number, z: number, width: number, depth: number, h: number, roof: number) {
  ink.box([x, y + h / 2, z], [width, h, depth], 0, 0.95);
  facade(ink, x, y, z + depth / 2, width, h, 210, 0);
  for (const level of [0.22, 0.47, 0.72, 0.97]) {
    ink.line([x - width / 2, y + h * level, z + depth / 2], [x + width / 2, y + h * level, z + depth / 2], 1, 0.71);
  }
  arch(ink, x, y + h * 0.43, z + depth * 0.51, 0.065, h * 0.23, 2);
  if (roof > 0) {
    for (const dx of [-width / 2, width / 2]) {
      for (const dz of [-depth / 2, depth / 2]) {
        const a: P = [x + dx, y + h, z + dz];
        const b: P = [x - dx, y + h, z + dz];
        const c: P = [x, y + h + roof, z];
        ink.line(a, c, 2, 0.84);
        triangle(ink, a, b, c, 110, 1);
      }
    }
  } else {
    for (let i = 0; i < 4; i++) {
      ink.box([x + (i / 3 - 0.5) * width, y + h + 0.036, z + depth / 2], [width * 0.185, 0.072, 0.067], 2, 0.79);
    }
  }
}

function castle(ink: Ink, tall: number, peaked: boolean, cliff: boolean) {
  if (cliff) mountain(ink, [-0.12, 0.43, -0.1], [[-0.9, 0.03, -0.32], [-0.75, 0.03, 0.37], [-0.08, 0.02, 0.44], [0.58, 0.05, 0.41], [0.92, 0.04, -0.29], [0.28, 0.02, -0.43]], false, 245);
  const y = cliff ? 0.2 : 0.04;
  ink.box([0, y + 0.23, 0], [1.64, 0.435, 0.62], 0);
  facade(ink, 0, y + 0.03, 0.311, 1.62, 0.39, 540, 0);
  arch(ink, 0, y + 0.022, 0.33, 0.25, 0.34, 2);
  for (let i = 0; i < 11; i++) ink.box([0.15 * (i - 5), y + 0.48, 0.32], [0.08, 0.082, 0.08], 2, 0.77);
  keep(ink, -0.58, y, 0.11, 0.34, 0.33, tall * 0.73, peaked ? 0.21 : 0);
  keep(ink, 0.59, y, 0.12, 0.31, 0.34, tall * 0.79, peaked ? 0.18 : 0);
  keep(ink, -0.19, y + 0.2, -0.16, 0.36, 0.36, tall, peaked ? 0.21 : 0);
  keep(ink, 0.23, y + 0.2, -0.12, 0.27, 0.32, tall * 0.75, peaked ? 0.16 : 0);
  pennant(ink, -0.19, Math.min(1.42, y + 0.2 + tall + (peaked ? 0.21 : 0.06)), -0.16);
}

const belem = landmark('贝伦塔', stone, (ink) => {
  waves(ink, 0, -0.04, 1.86, 0.57, 8);
  ink.box([0, 0.17, 0.05], [1.39, 0.27, 0.63], 2, 0.86);
  facade(ink, 0, 0.052, 0.367, 1.38, 0.23, 570, 0);
  for (let i = 0; i < 11; i++) ink.box([(i - 5) * 0.132, 0.33, 0.35], [0.075, 0.105, 0.071], 2, 0.79);
  keep(ink, 0.13, 0.27, -0.04, 0.59, 0.52, 0.96, 0);
  for (const x of [-0.2, 0.46]) {
    for (const z of [-0.29, 0.23]) {
      surface(ink, x, 0.97, z, [[0, 0.069], [0.24, 0.073], [0.28, 0.076], [0.37, 0.018]], 190, 2);
      ink.line([x, 1.33, z], [x, 1.41, z], 2);
    }
  }
  for (const x of [-0.025, 0.13, 0.285]) arch(ink, x, 0.77, 0.234, 0.096, 0.22, 2);
  for (const x of [-0.57, 0.56]) surface(ink, x, 0.24, 0.345, [[0, 0.09], [0.19, 0.085], [0.27, 0.011]], 260, 0);
});

function neoclassical(ink: Ink, domed: boolean) {
  ink.box([0, 0.21, -0.11], [1.83, 0.37, 0.6], 2, 0.78);
  facade(ink, 0, 0.044, 0.194, 1.82, 0.34, 650, 0);
  for (const y of [0.09, 0.22, 0.37]) ink.line([-0.92, y, 0.204], [0.92, y, 0.204], 2, 0.85);
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.135;
    arch(ink, x, 0.095, 0.211, 0.07, 0.12, 1);
    arch(ink, x, 0.242, 0.21, 0.071, 0.12, 2);
  }
  const width = domed ? 0.78 : 0.96;
  const top = domed ? 0.75 : 0.67;
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * width;
    surface(ink, x, 0.1, 0.36, [[0, 0.042], [0.07, 0.037], [top - 0.12, 0.033]], 135, 2);
    ink.line([x, 0.17, 0.39], [x, top, 0.39], 0, 0.76);
  }
  for (let i = 0; i < 4; i++) ink.box([0, 0.035 + i * 0.025, 0.36], [width + 0.28 - i * 0.05, 0.03, 0.43 - i * 0.072], 2, 0.84);
  ink.box([0, top, 0.16], [width + 0.18, 0.08, 0.48], 2);
  for (const z of [-0.08, 0.399]) {
    const a: P = [-width / 2 - 0.09, top + 0.045, z];
    const b: P = [width / 2 + 0.09, top + 0.045, z];
    const c: P = [0, top + 0.235, z];
    triangle(ink, a, b, c, 290, 0);
    ink.path([a, c, b], 2, 1.23);
  }
  if (domed) {
    surface(ink, 0, 0.86, -0.12, [[0, 0.23], [0.16, 0.21], [0.21, 0.21], [0.29, 0.16], [0.37, 0.09], [0.4, 0.013]], 600, 1);
    ink.line([0, 1.26, -0.12], [0, 1.43, -0.12], 2, 1.17);
    ink.line([-0.06, 1.37, -0.12], [0.06, 1.37, -0.12], 2);
    for (const x of [-0.62, 0.62]) surface(ink, x, 0.39, -0.08, [[0, 0.09], [0.11, 0.093], [0.19, 0.06], [0.23, 0.008]], 250, 1);
  } else {
    for (const x of [-0.68, 0.68]) {
      gable(ink, x, 0.39, -0.09, 0.33, 0.08, 0.51, 0.19, 1);
      ink.box([x + 0.055, 0.64, -0.05], [0.048, 0.15, 0.069], 2, 0.8);
    }
    pennant(ink, 0, 0.91, 0.06);
  }
}

function bridge(ink: Ink, gate: boolean) {
  waves(ink, 0, -0.1, 1.89, 0.66, 9);
  const span = gate ? 0.33 : 1.07;
  const count = gate ? 4 : 1;
  const deck = (x: number) => gate ? 0.47 : 0.69 - 0.24 * Math.abs(x);
  for (const z of [-0.21, 0.21]) {
    for (const offset of [0, 0.059]) {
      ink.path([[-0.88, deck(-0.88) + offset, z], [0, deck(0) + offset, z], [0.88, deck(0.88) + offset, z]], offset ? 0 : 2, 1.05);
    }
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * (span + 0.06);
      arch(ink, x, 0.06, z, span, gate ? 0.39 : 0.56, 2);
      facade(ink, x + span / 2, 0.08, z, 0.064, 0.4, 128);
    }
    for (let i = 0; i <= 14; i++) {
      const x = (i - 7) * 0.123;
      ink.line([x, deck(x) - 0.005, z], [x, deck(x) + 0.112, z], 2, 0.73);
      if (gate && i % 3 === 0) ink.line([x, 0.58, z], [x + 0.021, 0.651, z], 2, 1.25);
    }
  }
  if (gate) {
    keep(ink, -0.73, 0.07, 0, 0.29, 0.42, 1.01, 0.31);
    keep(ink, 0.75, 0.075, 0, 0.26, 0.4, 0.82, 0.26);
  } else {
    for (let i = 0; i < 23; i++) {
      const x = -0.73 + i * 0.066;
      facade(ink, x, deck(x) - 0.075, 0.211, 0.06, 0.062, 42, i % 2);
    }
    for (const x of [-0.75, 0.76]) gable(ink, x, 0.095, -0.18, 0.34, 0.62, 0.38, 0.23, 1);
  }
}

const parliament = landmark('匈牙利国会大厦', rose, (ink) => {
  const y = 0.032;
  ink.box([0, 0.26, -0.065], [1.81, 0.45, 0.69], 0, 0.92);
  facade(ink, 0, y, 0.283, 1.79, 0.45, 720, 0);
  for (const level of [0.13, 0.33, 0.47, 0.53]) ink.line([-0.89, level, 0.289], [0.89, level, 0.289], 2, 0.82);
  for (let i = -7; i <= 7; i++) {
    const x = 0.118 * i;
    arch(ink, x, 0.145, 0.295, 0.064, 0.16);
    arch(ink, x, 0.342, 0.295, 0.057, 0.115, 1);
    const h = 0.09 + 0.047 * ((i + 8) % 3);
    if (i % 2) surface(ink, x, 0.48, 0.287, [[0, 0.043], [h * 0.6, 0.035], [h, 0.006]], 70, 0, 0.85);
  }
  for (const x of [-0.51, -0.31, 0.31, 0.51]) {
    surface(ink, x, 0.46, 0.015, [[0, 0.07], [0.12, 0.065], [0.23, 0.035], [0.39, 0.003]], 200, 1);
    ink.line([x, 0.82, 0.016], [x, 0.9, 0.016], 2);
  }
  const dome: [number, number][] = [[0, 0.24], [0.09, 0.243], [0.19, 0.241], [0.29, 0.205], [0.42, 0.134], [0.5, 0.078], [0.55, 0.014]];
  surface(ink, 0, 0.68, 0.015, dome, 940, 1);
  for (let i = 0; i < 12; i++) {
    const t = TAU * i / 12;
    ink.path(dome.map(([h, r]): P => [r * Math.cos(t), 0.68 + h, 0.015 + r * Math.sin(t)]), 2, 0.9);
  }
  surface(ink, 0, 0.42, 0.015, [[0, 0.262], [0.24, 0.237], [0.27, 0.24]], 420, 0);
  ink.line([0, 1.23, 0.015], [0, 1.44, 0.015], 2, 1.3);
  waves(ink, 0, 0.34, 1.8, 0.21, 5);
});

const bled = landmark('布莱德湖与湖心教堂', green, (ink) => {
  waves(ink, 0, -0.21, 1.92, 0.76);
  for (let i = 0; i < 6; i++) ink.ring([0.02, 0.053 + i * 0.023, 0.04], 0.57 - i * 0.043, 0.37 - i * 0.034, 0, 0.82);
  mountain(ink, [-0.39, 0.95, -0.47], [[-0.91, 0.053, -0.21], [-0.65, 0.067, -0.17], [-0.08, 0.08, -0.21], [0.16, 0.085, -0.38], [-0.31, 0.03, -0.54]], true, 175);
  gable(ink, 0.015, 0.15, -0.025, 0.44, 0.35, 0.32, 0.17, 2);
  keep(ink, 0.27, 0.14, 0.005, 0.17, 0.18, 0.82, 0.27);
  ink.line([0.27, 1.22, 0.005], [0.27, 1.37, 0.005], 2, 1.08);
  for (let i = 0; i < 8; i++) {
    const h = 0.11 + i * 0.016;
    const z = 0.39 - i * 0.034;
    ink.line([-0.08, h, z], [0.23, h, z], 2, 0.85);
  }
  for (const [x, z, h] of [[-0.44, 0.08, 0.4], [-0.33, 0.06, 0.37], [0.43, 0.11, 0.46], [0.49, -0.08, 0.39]]) {
    surface(ink, x, 0.12, z, [[0, 0.078], [0.11, 0.13], [h - 0.12, 0.006]], 150, 0);
  }
});

function bellTower(ink: Ink, circular: boolean) {
  const y = 0.04;
  ink.box([0, 0.1, 0.03], [1.74, 0.13, 0.73], 1, 0.85);
  gable(ink, -0.285, 0.16, -0.015, 0.99, 0.48, 0.55, 0.203, 0);
  for (let i = -2; i <= 2; i++) arch(ink, -0.295 + i * 0.169, 0.19, 0.273, 0.091, 0.32, 2);
  facade(ink, -0.285, 0.17, 0.264, 0.96, 0.455, 400);
  if (circular) {
    surface(ink, 0.49, y, 0.065, [[0, 0.19], [0.07, 0.16], [0.23, 0.17], [0.84, 0.135], [1.05, 0.135]], 900, 0);
    surface(ink, 0.49, 1.08, 0.065, [[0, 0.17], [0.08, 0.153], [0.26, 0.03], [0.31, 0.011]], 360, 1);
    for (const level of [0.31, 0.62, 0.93]) arch(ink, 0.49, level, 0.226, 0.087, 0.145);
  } else {
    keep(ink, 0.49, 0.13, 0.055, 0.36, 0.34, 1.07, 0.26);
    for (const level of [0.43, 0.69, 0.91]) arch(ink, 0.49, level, 0.238, 0.114, 0.158);
  }
  ink.line([0.49, 1.4, 0.055], [0.49, 1.53, 0.055], 2);
  ink.line([0.438, 1.487, 0.055], [0.542, 1.487, 0.055], 2);
}

const stMary = landmark('克拉科夫圣玛利亚教堂', rose, (ink) => {
  gable(ink, 0, 0.06, -0.107, 1.13, 0.61, 0.53, 0.25, 1);
  keep(ink, -0.52, 0.045, 0.185, 0.29, 0.38, 1.14, 0.29);
  keep(ink, 0.52, 0.045, 0.185, 0.29, 0.38, 0.87, 0.15);
  for (const x of [-0.64, -0.4]) {
    for (const z of [0.02, 0.35]) {
      surface(ink, x, 1.1, z, [[0, 0.036], [0.075, 0.038], [0.19, 0.005]], 97, 2);
    }
  }
  for (const y of [0.16, 0.52, 0.76]) {
    for (const x of [-0.52, 0.52]) {
      arch(ink, x, y, 0.38, 0.095, 0.166, 2);
    }
  }
  arch(ink, 0, 0.06, 0.175, 0.35, 0.41, 2);
  arch(ink, 0, 0.085, 0.189, 0.23, 0.31, 0);
  ink.line([-0.52, 1.454, 0.185], [-0.52, 1.59, 0.185], 2, 1.2);
});

const ohrid = landmark('奥赫里德湖畔教堂', gold, (ink) => {
  waves(ink, 0, -0.03, 1.94, 0.55, 8);
  mountain(ink, [-0.17, 0.51, -0.31], [[-0.93, 0.04, -0.37], [-0.84, 0.07, 0.02], [-0.42, 0.07, 0.36], [0.13, 0.06, 0.32], [0.72, 0.05, 0.06], [0.44, 0.06, -0.42]], false, 260);
  gable(ink, -0.11, 0.36, -0.19, 0.78, 0.49, 0.38, 0.19, 0);
  gable(ink, -0.31, 0.36, 0.055, 0.4, 0.4, 0.25, 0.17, 1);
  gable(ink, 0.15, 0.38, 0.025, 0.31, 0.29, 0.32, 0.13, 0);
  surface(ink, -0.17, 0.85, -0.21, [[0, 0.15], [0.13, 0.149], [0.18, 0.149], [0.25, 0.103], [0.33, 0.01]], 710, 1);
  ink.line([-0.17, 1.18, -0.21], [-0.17, 1.31, -0.21], 2);
  ink.line([-0.218, 1.267, -0.21], [-0.122, 1.267, -0.21], 2);
  arch(ink, -0.31, 0.41, 0.186, 0.14, 0.23, 2);
});

const ufoBridge = landmark('斯洛伐克民族起义大桥', blue, (ink) => {
  waves(ink, 0, -0.31, 1.92, 0.87, 11);
  for (const z of [-0.19, 0.19]) {
    ink.line([-0.94, 0.35, z], [0.94, 0.35, z], 2, 1.14);
    ink.line([-0.94, 0.42, z], [0.94, 0.42, z], 2, 0.92);
    for (let i = 0; i < 9; i++) {
      const x = -0.91 + 0.143 * i;
      ink.line([x, 0.42, z], [0.41, 1.2 - i * 0.006, z * 0.58], i % 2 ? 0 : 1, 0.76);
    }
    const start: P = [0.62, 0.028, z * 1.3];
    const end: P = [0.41, 1.19, z * 0.43];
    for (let i = 0; i < 14; i++) ink.line([start[0] + i * 0.006, start[1], start[2]], [end[0] + i * 0.004, end[1], end[2]], i % 3 ? 0 : 2, 0.76);
  }
  surface(ink, 0.43, 1.13, 0, [[0, 0.07], [0.04, 0.19], [0.095, 0.32], [0.135, 0.316], [0.2, 0.23], [0.24, 0.1]], 920, 0, 0.83);
  ink.ring([0.43, 1.228, 0], 0.323, 0.27, 2, 1.16);
  ink.line([0.43, 1.37, 0], [0.43, 1.53, 0], 2);
});

export const europe: Record<string, Motif> = {
  Albania: landmark('培拉特古城', rose, (ink) => canal(ink, true)),
  Austria: landmark('美泉宫', gold, (ink) => neoclassical(ink, false)),
  Belarus: landmark('米尔城堡', rose, (ink) => castle(ink, 0.88, true, false)),
  Belgium: atomium,
  'Bosnia and Herz.': landmark('莫斯塔尔古桥', stone, (ink) => bridge(ink, false)),
  Bulgaria: landmark('亚历山大·涅夫斯基主教座堂', green, (ink) => easternCathedral(ink, false)),
  Croatia: landmark('杜布罗夫尼克城墙', gold, (ink) => { castle(ink, 0.64, false, false); waves(ink, 0, 0.33, 1.89, 0.24, 5); }),
  Czechia: landmark('布拉格查理大桥', stone, (ink) => bridge(ink, true)),
  Denmark: landmark('哥本哈根新港', rose, canal),
  Estonia: landmark('塔林老城', blue, (ink) => castle(ink, 0.92, true, false)),
  Finland: landmark('赫尔辛基大教堂', green, (ink) => neoclassical(ink, true)),
  France: eiffel,
  Germany: landmark('勃兰登堡门', gold, (ink) => temple(ink, false)),
  Greece: landmark('帕特农神庙', stone, (ink) => temple(ink, true)),
  Hungary: parliament,
  Iceland: geyser,
  Ireland: landmark('卡舍尔岩堡', green, (ink) => castle(ink, 0.81, false, true)),
  Italy: colosseum,
  Kosovo: landmark('普里兹伦古堡', gold, (ink) => castle(ink, 0.58, false, true)),
  Latvia: landmark('里加老城', rose, (ink) => bellTower(ink, false)),
  Lithuania: landmark('特拉凯岛城堡', rose, (ink) => { castle(ink, 0.81, true, false); waves(ink, 0, 0.33, 1.84, 0.23, 6); }),
  Luxembourg: landmark('维安登城堡', stone, (ink) => castle(ink, 0.73, true, true)),
  Macedonia: ohrid,
  Moldova: landmark('旧奥尔海伊修道院', gold, (ink) => bellTower(ink, true)),
  Montenegro: landmark('科托尔古城', gold, (ink) => castle(ink, 0.65, false, true)),
  Netherlands: windmill,
  Norway: fjord,
  Poland: stMary,
  Portugal: belem,
  Romania: landmark('布兰城堡', rose, (ink) => castle(ink, 0.92, true, true)),
  Russia: landmark('圣瓦西里主教座堂', rose, (ink) => easternCathedral(ink, true)),
  Serbia: landmark('圣萨瓦教堂', stone, (ink) => neoclassical(ink, true)),
  Slovakia: ufoBridge,
  Slovenia: bled,
  Spain: sagrada,
  Sweden: vasa,
  Switzerland: matterhorn,
  Ukraine: landmark('基辅圣索菲亚大教堂', gold, (ink) => easternCathedral(ink, false)),
  'United Kingdom': westminster,
};
