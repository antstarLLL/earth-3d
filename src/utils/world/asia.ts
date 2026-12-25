import type { Ink, Motif, P } from './ink';

type Profile = [y: number, rx: number, rz: number];
type Tint = number | ((y: number, angle: number) => number);
const tau = Math.PI * 2;

function profile(
  ink: Ink,
  x: number,
  z: number,
  levels: Profile[],
  count: number,
  tint: Tint = 0,
  square = false,
) {
  for (let level = 1; level < levels.length; level++) {
    const [ay, ax, az] = levels[level - 1];
    const [by, bx, bz] = levels[level];
    const samples = Math.round(count / (levels.length - 1));
    for (let i = 0; i < samples; i++) {
      const t = ink.rand();
      const angle = tau * ink.rand();
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const norm = square ? Math.max(Math.abs(cosine), Math.abs(sine)) : 1;
      const y = ay + (by - ay) * t;
      ink.dot(
        [x + cosine * (ax + (bx - ax) * t) / norm, y, z + sine * (az + (bz - az) * t) / norm],
        typeof tint === 'number' ? tint : tint(y, angle),
        .68 + ink.rand() * .57,
      );
    }
  }
}

function wall(ink: Ink, x: number, y: number, z: number, w: number, h: number, d: number, count: number, color = 0) {
  profile(ink, x, z, [[y, w / 2, d / 2], [y + h, w / 2, d / 2]], count, color, true);
  ink.box([x, y + h / 2, z], [w, h, d], color);
}

function peak(ink: Ink, x: number, y: number, z: number, w: number, h: number, d: number, snow: number, count: number, summit = .03, shape = 1.75, ice = 2) {
  for (let i = 0; i < count; i++) {
    const t = ink.rand() ** 1.35;
    const a = ink.rand() * tau;
    const ridge = .92 + .1 * Math.cos(7 * a) + .08 * Math.sin(11 * a + t * 8);
    const r = (summit + (1 - summit) * (1 - t) ** shape) * ridge;
    const high = t > snow + .045 * Math.sin(a * 9) + .03 * Math.sin(a * 17);
    const height = y + h * t + (ink.rand() - .5) * .026;
    ink.dot([x + w * r * Math.cos(a), height, z + d * r * Math.sin(a)], high ? ice : Number(ink.rand() > .86), .72 + ink.rand() * .58);
  }
}

function lake(ink: Ink, x: number, y: number, z: number, w: number, d: number, color = 1) {
  for (let i = 0; i < 370; i++) {
    const t = Math.sqrt(ink.rand());
    const a = ink.rand() * tau;
    ink.dot([x + w * t * Math.cos(a), y + .008 * ink.rand(), z + d * t * Math.sin(a)], color, .65);
  }
  for (const ratio of [.48, .69, .91]) {
    const points: P[] = [];
    for (let j = 0; j <= 30; j++) {
      const a = (j / 30) * 1.57 + ratio * 2.1;
      points.push([x + w * ratio * Math.cos(a), y + .012, z + d * ratio * Math.sin(a)]);
    }
    ink.path(points, 2, .68);
  }
}

function eaves(ink: Ink, x: number, y: number, z: number, w: number, d: number, h: number, count: number, color = 0) {
  const roof = (a: number, b: number): P => [
    x + a * w,
    y + h * (1 - Math.abs(b) ** .52) + .075 * Math.abs(a) ** 8,
    z + b * d,
  ];
  for (let i = 0; i < count; i++) {
    const a = ink.rand() * 2 - 1;
    const b = ink.rand() * 2 - 1;
    const p = roof(a * (1 - .35 * (1 - Math.abs(b))), b);
    ink.dot(p, i % 8 ? color : 2, .78);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 9; row++) {
      const a = (row / 4 - 1) * .97;
      ink.path(Array.from({ length: 10 }, (_, j) => {
        const b = j / 9;
        return roof(a * (.65 + .35 * b), b * side);
      }), color, .67);
    }
    ink.path(Array.from({ length: 21 }, (_, j) => roof(j / 10 - 1, side)), 2, 1.06);
  }
  ink.line(roof(-.7, 0), roof(.7, 0), 2, 1.05);
}

function arch(ink: Ink, x: number, y: number, z: number, half: number, stem: number, raise: number, color = 2) {
  const points: P[] = [[x - half, y, z]];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22 * Math.PI;
    points.push([x - half * Math.cos(t), y + stem + raise * Math.sin(t), z]);
  }
  points.push([x + half, y, z]);
  ink.path(points, color);
}

function sprig(ink: Ink, x: number, y: number, z: number, h: number) {
  ink.line([x, y, z], [x + h * .09, y + h, z], 1, 1.12);
  for (let i = 0; i < 80; i++) {
    const t = ink.rand();
    const a = ink.rand() * tau;
    const r = .29 * h * (1 - t) * Math.sqrt(ink.rand());
    ink.dot([x + h * .09 * t + r * Math.cos(a), y + h * (.24 + .76 * t), z + r * Math.sin(a)], 1, .82);
  }
}

function palm(ink: Ink, x: number, y: number, z: number, h: number, lean = .12) {
  const tip: P = [x + lean, y + h, z];
  ink.path([[x, y, z], [x + lean * .27, y + h * .4, z], [x + lean * .67, y + h * .77, z], tip], 2);
  for (let frond = 0; frond < 8; frond++) {
    const a = frond / 8 * tau;
    for (let i = 0; i < 35; i++) {
      const t = ink.rand();
      const s = (ink.rand() - .5) * Math.sin(t * Math.PI) * h * .25;
      const r = h * .44 * t;
      ink.dot([
        tip[0] + r * Math.cos(a) - s * Math.sin(a),
        tip[1] + h * (.3 * Math.sin(t * Math.PI) - .23 * t),
        z + r * Math.sin(a) + s * Math.cos(a),
      ], i % 6 ? 1 : 2);
    }
  }
}

function petals(ink: Ink, center: P, count: number, w: number) {
  for (let i = 0; i < count; i++) {
    const a = tau * ink.rand();
    const t = 2 * ink.rand() - 1;
    const r = w * Math.cbrt(ink.rand()) * Math.sqrt(1 - t * t);
    ink.dot([center[0] + r * Math.cos(a), center[1] + t * w * .57, center[2] + r * Math.sin(a)], i % 6 ? 1 : 2, .7 + ink.rand() * .5);
  }
}

function japan(ink: Ink) {
  peak(ink, .03, .09, -.13, .89, 1.25, .46, .71, 2900, .11, 2);
  ink.ring([.03, 1.34, -.13], .095, .046, 2, 1.1);
  lake(ink, .06, .055, .23, .83, .32);
  const x = -.29;
  const z = .39;
  for (const post of [-.19, .19]) {
    wall(ink, x + post, .08, z, .055, .54, .055, 140, 1);
  }
  wall(ink, x, .42, z, .56, .032, .058, 100, 1);
  for (let layer = 0; layer < 4; layer++) {
    ink.path([
      [x - .36, .646 + layer * .013, z],
      [x - .25, .594 + layer * .013, z],
      [x + .25, .594 + layer * .013, z],
      [x + .36, .646 + layer * .013, z],
    ], 1, 1.08);
  }
  ink.line([x, .455, z], [x, .594, z], 2, 1.12);
  ink.path([[.54, .06, .35], [.52, .34, .37], [.62, .59, .32], [.71, .76, .27]], 0, 1.1);
  for (const [branchX, branchY, branchZ] of [[.55, .73, .33], [.78, .66, .29], [.67, .82, .27]]) {
    ink.line([.56, .43, .37], [branchX, branchY, branchZ], 0);
    petals(ink, [branchX, branchY, branchZ], 195, .135);
    for (let i = 0; i < 45; i++) {
      ink.dot([branchX, branchY + ink.rand() * .13, branchZ], 1, 1.05 + ink.rand(), "petal");
    }
  }
}

function palace(ink: Ink) {
  wall(ink, 0, .035, .04, 1.58, .10, .83, 260, 2);
  wall(ink, 0, .135, .02, 1.27, .32, .58, 550, 1);
  for (let post = -4; post <= 4; post++) {
    const x = post * .146;
    ink.line([x, .13, .323], [x, .48, .323], 2, 1.15);
    if (post < 4) {
      const center = x + .076;
      ink.box([center, .32, .325], [.085, .19, .007], 0);
      ink.box([center, .32, .327], [.044, .19, .007], 1);
    }
  }
  eaves(ink, 0, .465, .015, .82, .41, .27, 800);
  wall(ink, 0, .58, .005, .92, .20, .39, 450, 1);
  eaves(ink, 0, .79, 0, .59, .30, .25, 640);
  for (const x of [-.62, -.44, .44, .62]) {
    ink.line([x, .14, .52], [x, .22, .52], 2);
  }
  for (let step = 0; step < 5; step++) {
    ink.line([-.2, .036 + step * .022, .54 - step * .032], [.2, .036 + step * .022, .54 - step * .032], 2);
  }
}

function juche(ink: Ink) {
  wall(ink, 0, .04, .02, 1.2, .10, .65, 310);
  wall(ink, 0, .14, .02, .62, .12, .48, 300);
  profile(ink, 0, .01, [[.26, .18, .17], [1.21, .115, .105]], 1150, 0, true);
  for (let row = 0; row < 24; row++) {
    const y = .275 + row * .038;
    const width = .18 - row * .0026;
    ink.line([-width, y, width * .92 + .02], [width, y, width * .92 + .02], 2, .62);
  }
  profile(ink, 0, .01, [[1.18, .13, .11], [1.23, .14, .12], [1.29, .105, .095]], 270, 2, true);
  for (let i = 0; i < 760; i++) {
    const t = ink.rand();
    const a = ink.rand() * tau;
    const r = Math.sin(Math.PI * t) ** .68 * (.106 + .028 * Math.sin(a * 4 + 9 * t));
    ink.dot([.06 * t * t + r * Math.cos(a), 1.275 + .31 * t, .01 + r * Math.sin(a)], i % 6 ? 1 : 2, 1.1);
  }
  lake(ink, 0, .025, .17, .9, .38);
}

function taipei(ink: Ink) {
  wall(ink, 0, .035, .02, .58, .085, .52, 340, 2);
  wall(ink, 0, .12, .02, .37, .27, .35, 460);
  for (let tier = 0; tier < 8; tier++) {
    const y = .39 + tier * .114;
    const width = .14 - tier * .0035;
    const z = .018;
    profile(ink, 0, z, [[y, width, width], [y + .104, width * 1.22, width * 1.11]], 240, 0, true);
    ink.box([0, y + .103, z], [width * 2.44, .012, width * 2.22], 2, .77);
    for (let column = -3; column <= 3; column++) {
      ink.line([width * column / 4, y + .012, z + width * 1.025], [width * column / 3.5, y + .095, z + width * 1.11], 1, .65);
    }
  }
  wall(ink, 0, 1.3, .02, .122, .092, .122, 165, 1);
  profile(ink, 0, .02, [[1.392, .056, .056], [1.52, .007, .007]], 190, 2);
  ink.line([0, 1.49, .02], [0, 1.59, .02], 2);
  for (const [x, h, z] of [[-.47, .18, -.11], [.43, .14, .15], [-.62, .11, .16], [.66, .085, -.13]]) {
    wall(ink, x, .035, z, .17, h, .21, 150, 1);
  }
}

function ger(ink: Ink, x: number, z: number, scale: number, count: number) {
  const radius = .4 * scale;
  const depth = .31 * scale;
  const y = .06;
  profile(ink, x, z, [
    [y, radius, depth], [y + .29 * scale, radius, depth],
    [y + .41 * scale, radius * .73, depth * .73], [y + .57 * scale, radius * .16, depth * .16],
  ], count);
  for (const band of [.08, .23, .29]) ink.ring([x, y + band * scale, z], radius, depth, 2, .75);
  ink.ring([x, y + .57 * scale, z], radius * .16, depth * .16, 2);
  for (let rib = 0; rib < 24; rib++) {
    const a = rib / 24 * tau;
    ink.path([
      [x + radius * Math.cos(a), y + .29 * scale, z + depth * Math.sin(a)],
      [x + .73 * radius * Math.cos(a), y + .41 * scale, z + .73 * depth * Math.sin(a)],
      [x + .16 * radius * Math.cos(a), y + .57 * scale, z + .16 * depth * Math.sin(a)],
    ], 2, .62);
  }
  ink.box([x, y + .12 * scale, z + depth + .006], [.16 * scale, .24 * scale, .017], 2, 1.12);
}

function grassland(ink: Ink) {
  peak(ink, .21, .04, -.28, .80, .52, .27, 2, 640, .11, .95);
  ger(ink, -.22, .22, 1.13, 1050);
  ger(ink, .52, -.11, .79, 650);
  ger(ink, -.61, -.22, .7, 565);
  for (let i = 0; i < 500; i++) {
    const a = ink.rand() * tau;
    const r = Math.sqrt(.49 + ink.rand() * .51);
    ink.dot([.92 * r * Math.cos(a), .055 + .055 * ink.rand(), .55 * r * Math.sin(a)], 1, .8);
  }
}

function minaret(ink: Ink, x: number, z: number, y: number, h: number, r: number, color: number, count: number) {
  profile(ink, x, z, [
    [y, r, r], [y + h * .72, r * .68, r * .68],
    [y + h * .75, r, r], [y + h * .79, r, r],
    [y + h * .79, r * .58, r * .58], [y + h * .89, r * .58, r * .58], [y + h, .005, .005],
  ], count, color);
  for (const [v, w] of [[.09, .97], [.43, .82], [.75, 1], [.79, 1]]) {
    ink.ring([x, y + v * h, z], r * w, r * w, 2, .82);
  }
  for (const side of [-1, 1]) {
    ink.line([x + side * r, y, z], [x + side * r * .68, y + h * .72, z], color, .72);
  }
}

function taj(ink: Ink) {
  wall(ink, 0, .025, .015, 1.62, .115, .86, 320, 1);
  wall(ink, 0, .14, -.03, 1.02, .43, .65, 680);
  for (const x of [-.32, 0, .32]) {
    const middle = x === 0;
    arch(ink, x, .17, .303, middle ? .146 : .088, middle ? .245 : .17, middle ? .12 : .08, 2);
    arch(ink, x, .179, .31, middle ? .105 : .058, middle ? .214 : .144, middle ? .09 : .057, 1);
  }
  profile(ink, 0, -.03, [[.56, .234, .20], [.65, .234, .20], [.76, .286, .243], [.89, .254, .215], [1.015, .145, .127], [1.135, .025, .025]], 1160);
  ink.ring([0, .65, -.03], .234, .20, 2);
  ink.line([0, 1.11, -.03], [0, 1.26, -.03], 2, 1.2);
  for (const x of [-.39, .39]) {
    profile(ink, x, -.02, [[.56, .10, .091], [.63, .10, .091], [.70, .123, .111], [.79, .033, .03], [.83, .008, .008]], 330);
    ink.ring([x, .63, -.02], .10, .091, 2);
  }
  for (const x of [-.71, .71]) {
    minaret(ink, x * .86, -.325, .135, .86, .047, 0, 220);
    minaret(ink, x, .34, .135, .86, .052, 0, 275);
  }
}

function faisal(ink: Ink) {
  wall(ink, 0, .045, .02, 1.58, .13, .85, 310, 1);
  wall(ink, 0, .17, .015, 1.02, .24, .55, 380);
  profile(ink, 0, .015, [[.41, .58, .34], [.56, .56, .29], [.99, .015, .018]], 1420, (y, a) => Math.cos(a * 4) > .65 || y > .93 ? 2 : 0, true);
  for (const x of [-.56, .56]) {
    ink.line([x, .56, .306], [0, .99, .015], 2);
    ink.line([x, .56, -.275], [0, .99, .015], 2);
  }
  for (let i = -6; i <= 6; i++) {
    ink.line([i * .073, .185, .30], [i * .073, .395, .30], 2, .68);
  }
  for (const x of [-.69, .69]) {
    minaret(ink, x * .87, -.35, .17, 1.21, .041, 0, 290);
    minaret(ink, x, .37, .17, 1.21, .046, 0, 350);
  }
}

function himalaya(ink: Ink) {
  peak(ink, -.46, .08, -.20, .53, .88, .3, .62, 1350, .03, .88);
  peak(ink, .04, .08, -.26, .77, 1.36, .43, .55, 2350, 0, .87);
  peak(ink, .47, .08, -.12, .47, .77, .28, .63, 970, .02, .83);
  wall(ink, -.08, .06, .29, .37, .17, .31, 310, 1);
  eaves(ink, -.08, .21, .29, .24, .18, .14, 330, 1);
  wall(ink, -.08, .30, .29, .23, .09, .18, 180, 2);
  eaves(ink, -.08, .38, .29, .16, .12, .12, 245, 1);
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = -.72 + 1.43 * t;
    const y = .28 + .19 * (2 * t - 1) ** 2;
    ink.line([x, y, .47], [x, y - .047, .47], 2, .74);
    if (i < 13) {
      const next = (i + 1) / 13;
      ink.line([x, y, .47], [-.72 + 1.43 * next, .28 + .19 * (2 * next - 1) ** 2, .47], 1, .62);
    }
  }
}

function tigerNest(ink: Ink) {
  profile(ink, .08, -.18, [
    [.045, .81, .36], [.36, .66, .34], [.65, .64, .34], [1.01, .53, .27], [1.23, .45, .19], [1.35, .33, .13],
  ], 2050, (y, a) => Math.sin(a * 12 + y * 15) > .72 ? 2 : 0);
  for (const [x, y, w, h, z] of [[-.44, .40, .43, .206, .25], [-.09, .64, .38, .19, .23], [.235, .48, .40, .19, .246], [.43, .79, .32, .14, .14]]) {
    wall(ink, x, y, z, w, h, .28, 380, 2);
    eaves(ink, x, y + h, z, w * .61, .18, .15, 270, 1);
    for (let column = -1; column <= 1; column++) {
      const pane = x + column * w * .24;
      ink.box([pane, y + h * .56, z + .145], [w * .12, h * .43, .009], 0, .8);
    }
  }
  for (const [x, z, h] of [[-.66, .07, .22], [.63, .016, .3], [.72, .1, .2]]) sprig(ink, x, .07, z, h);
}

function bayterek(ink: Ink) {
  wall(ink, 0, .03, .015, .87, .105, .65, 320, 1);
  profile(ink, 0, .015, [[.135, .115, .093], [.94, .097, .08]], 490);
  for (let member = 0; member < 19; member++) {
    const angle = member / 19 * tau;
    const points: P[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const a = angle + .85 * t;
      const r = .09 + .30 * t ** 2;
      points.push([r * Math.cos(a), .13 + 1.06 * t, .015 + .84 * r * Math.sin(a)]);
    }
    ink.path(points, member % 4 ? 0 : 2, .83);
  }
  for (let i = 0; i < 1200; i++) {
    const a = ink.rand() * tau;
    const t = ink.rand() * 2 - 1;
    const r = .284 * Math.sqrt(1 - t * t);
    const color = Math.sin(a * 13) > .84 || Math.sin(t * 34) > .85 ? 2 : 1;
    ink.dot([r * Math.cos(a), 1.162 + t * .284, .015 + r * .90 * Math.sin(a)], color, .86 + ink.rand() * .4);
  }
  for (const y of [.19, .28, .47, .67, .91]) {
    const r = .09 + .30 * ((y - .13) / 1.06) ** 2;
    ink.ring([0, y, .015], r, .84 * r, 0, .68);
  }
}

function registan(ink: Ink) {
  wall(ink, 0, .034, .025, 1.74, .09, .84, 280, 1);
  for (const [x, z, width, h] of [[-.57, .07, .45, .72], [.57, .07, .45, .67], [0, -.17, .56, .92]]) {
    wall(ink, x, .12, z, width, h, .28, 470, 1);
    const front = z + .148;
    for (const inset of [.028, .067]) {
      ink.box([x, .12 + h / 2, front + .003], [width - inset * 2, h - inset * 2, .008], 0, .76);
    }
    arch(ink, x, .135, front + .013, width * .28, h * .51, h * .22);
    arch(ink, x, .143, front + .02, width * .22, h * .49, h * .17, 0);
    for (const side of [-1, 1]) {
      minaret(ink, x + side * width * .47, z, .12, h * 1.13, .043, 0, 160);
    }
    profile(ink, x, z - .06, [[.12 + h, .13, .124], [.23 + h, .12, .118], [.28 + h, .008, .008]], 270);
  }
}

function prang(ink: Ink, x: number, y: number, z: number, h: number, w: number, count: number) {
  const levels: Profile[] = [[y, w, .89 * w], [y + h * .22, w, .89 * w]];
  for (let tier = 1; tier <= 6; tier++) {
    const height = y + h * (.22 + .12 * tier);
    const radius = w * (1 - tier / 7) ** .77;
    levels.push([height - h * .021, radius, radius * .89], [height, radius * 1.19, radius * 1.06]);
    ink.box([x, height, z], [radius * 2.38, .016, radius * 2.12], 2, .7);
  }
  levels.push([y + h, .008, .008]);
  profile(ink, x, z, levels, count, (height, a) => Math.sin(a * 11 + height * 79) > .79 ? 1 : 0, true);
  ink.line([x, y + h * .95, z], [x, y + h * 1.05, z], 2);
  arch(ink, x, y + .025, z + w * .91, w * .28, h * .096, h * .06, 1);
}

function angkor(ink: Ink) {
  lake(ink, 0, .03, .17, .94, .41);
  wall(ink, 0, .05, .01, 1.57, .11, .73, 340, 2);
  wall(ink, 0, .16, -.03, 1.38, .18, .6, 590);
  for (let opening = -5; opening <= 5; opening++) {
    const x = opening * .116;
    arch(ink, x, .179, .276, .029, .08, .035, 1);
  }
  prang(ink, 0, .33, -.12, .99, .18, 755);
  for (const side of [-1, 1]) {
    prang(ink, side * .52, .28, .12, .59, .114, 400);
    prang(ink, side * .30, .31, -.205, .67, .127, 400);
  }
  for (let step = 0; step < 6; step++) {
    ink.line([-.14, .053 + step * .025, .51 - step * .038], [.14, .053 + step * .025, .51 - step * .038], 2);
  }
}

function watArun(ink: Ink) {
  wall(ink, 0, .046, .03, 1.45, .12, .8, 260, 1);
  wall(ink, 0, .166, -.015, .9, .15, .58, 330, 2);
  prang(ink, 0, .31, -.035, 1.18, .23, 1580);
  for (const x of [-.48, .48]) {
    for (const z of [-.23, .24]) prang(ink, x, .165, z, .63 + .12 * Math.abs(z - .24), .111, 410);
  }
  for (let i = 0; i < 10; i++) {
    const q = i / 10;
    ink.line([-.11, .16 + q * .36, .44 - .28 * q], [.11, .16 + q * .36, .44 - .28 * q], i % 3 ? 0 : 1);
  }
}

function stupa(ink: Ink, x: number, y: number, z: number, w: number, h: number, count: number, gold = 0) {
  const stops: [number, number][] = [
    [0, .96], [.065, 1], [.11, .84], [.155, .87], [.205, .73], [.25, .72], [.33, .62],
    [.44, .565], [.515, .44], [.57, .30], [.62, .205], [.7, .15], [.77, .1], [.82, .13],
    [.865, .08], [.97, .035], [1, .005],
  ];
  profile(ink, x, z, stops.map(([u, r]) => [y + h * u, w * r, w * r * .76]), count, (height, angle) =>
    Math.sin((height - y) / h * 78) * Math.sin(angle * 13) > .78 ? 2 : gold);
  for (const index of [1, 3, 6, 9, 11, 13]) {
    const [u, r] = stops[index];
    ink.ring([x, y + h * u, z], w * r, w * r * .76, 2, .73);
  }
  ink.line([x, y + h * .83, z], [x, y + h * 1.025, z], 2);
}

function shwedagon(ink: Ink) {
  wall(ink, 0, .04, 0, 1.53, .10, .82, 340, 1);
  stupa(ink, 0, .15, -.08, .58, 1.35, 2070);
  for (const x of [-.61, -.34, .34, .61]) {
    stupa(ink, x, .15, Math.abs(x) > .5 ? .06 : .24, .132, Math.abs(x) > .5 ? .58 : .47, 410);
  }
  for (const x of [-.69, .69]) sprig(ink, x, .04, -.27, .34);
}

function thatLuang(ink: Ink) {
  wall(ink, 0, .035, 0, 1.58, .095, .87, 350, 2);
  wall(ink, 0, .13, -.04, 1.24, .16, .66, 510, 1);
  wall(ink, 0, .29, -.04, 1.0, .19, .57, 510);
  for (const x of [-.50, -.34, -.18, 0, .18, .34, .50]) {
    stupa(ink, x, .33, .29, .053, .28, 125);
  }
  for (const x of [-.47, .47]) {
    stupa(ink, x, .32, -.21, .096, .44, 190);
  }
  profile(ink, 0, -.05, [
    [.48, .31, .24], [.56, .315, .25], [.62, .18, .145], [.72, .23, .185], [.89, .20, .155],
    [1.03, .1, .08], [1.14, .065, .053], [1.39, .008, .008],
  ], 1180, (y, a) => Math.abs(Math.cos(a * 2)) > .94 || y > 1.15 ? 2 : 0, true);
  ink.line([0, 1.30, -.05], [0, 1.52, -.05], 2);
}

function karst(ink: Ink, x: number, z: number, w: number, h: number, count: number) {
  for (let i = 0; i < count; i++) {
    const t = ink.rand();
    const a = ink.rand() * tau;
    const taper = (1 - .11 * t + .06 * Math.sin(13 * t)) * ((1 - t) ** .23);
    const r = w * taper * (.89 + .12 * Math.sin(a * 8 + t * 7) + .09 * Math.sin(a * 13));
    ink.dot([x + r * Math.cos(a) + t * w * .12, .05 + t * h, z + .82 * r * Math.sin(a)], i % 9 === 0 ? 1 : 0, .82);
  }
}

function haLong(ink: Ink) {
  lake(ink, 0, .035, .04, .93, .54);
  for (const [x, z, w, h, density] of [[-.62, -.025, .24, .91, 830], [-.35, -.245, .24, 1.26, 940], [.18, -.32, .24, .81, 690], [.562, -.11, .27, 1.03, 900], [.74, .26, .17, .5, 470]]) {
    karst(ink, x, z, w, h, density);
  }
  profile(ink, -.05, .375, [[.065, .22, .042], [.125, .32, .079], [.153, .336, .083]], 420, 2);
  ink.ring([-.05, .155, .375], .33, .083, 2, .95);
  for (const [x, h, w] of [[-.23, .53, .19], [-.042, .65, .21], [.15, .43, .155]]) {
    ink.line([x, .14, .38], [x, h, .37], 2);
    for (let i = 0; i < 240; i++) {
      const t = ink.rand();
      const s = ink.rand();
      ink.dot([x + w * (s - .5) * (.51 + .49 * (1 - t)), .19 + (h - .2) * t, .39 + .044 * Math.sin(s * Math.PI)], 2, .76);
    }
    for (let slat = 0; slat < 4; slat++) {
      const t = (slat + 1) / 5;
      const y = .19 + (h - .2) * t;
      const half = w * (.51 + .49 * (1 - t)) / 2;
      ink.line([x - half, y, .402], [x + half, y, .402], 2, .67);
    }
  }
}

function bell(ink: Ink, x: number, y: number, z: number, w: number, h: number, count: number) {
  profile(ink, x, z, [[y, w, w], [y + h * .38, w * .91, w * .91], [y + h * .78, w * .47, w * .47], [y + h * .97, w * .17, w * .17]], count);
  ink.ring([x, y, z], w, w, 2, .68);
  ink.line([x, y + h * .82, z], [x, y + h * 1.16, z], 2, .78);
  for (let row = 0; row < 3; row++) {
    for (let hole = 0; hole < 9; hole++) {
      const a = tau * (hole / 9 + row / 18);
      const r = w * (.96 - row * .21);
      ink.dot([x + r * Math.cos(a), y + h * (.19 + row * .25), z + r * Math.sin(a)], 2, 1.16);
    }
  }
}

function borobudur(ink: Ink) {
  for (let tier = 0; tier < 5; tier++) {
    const y = .045 + tier * .122;
    const width = 1.75 - tier * .234;
    const depth = 1.02 - tier * .127;
    wall(ink, 0, y, 0, width, .105, depth, 235, tier % 2 ? 2 : 0);
    for (let panel = -4; panel <= 4; panel++) {
      const x = panel * width * .104;
      const left = x - width * .033;
      const right = x + width * .033;
      const z = depth * .5 + .009;
      ink.path([[left, y + .017, z], [left, y + .077, z], [right, y + .077, z], [right, y + .017, z], [left, y + .017, z]], 1, .63);
    }
  }
  for (const [r, y, n] of [[.43, .64, 10], [.285, .77, 8]]) {
    ink.ring([0, y, 0], r * 1.25, r * .81, 2);
    for (let i = 0; i < n; i++) {
      const a = i / n * tau;
      bell(ink, Math.cos(a) * r, y, .62 * r * Math.sin(a), .073, .173, 70);
    }
  }
  bell(ink, 0, .83, -.025, .17, .35, 420);
  for (let step = 0; step < 14; step++) {
    ink.line([-.128, .07 + step * .04, .55 - step * .028], [.128, .07 + step * .04, .55 - step * .028], 2, .8);
  }
}

function petronas(ink: Ink) {
  wall(ink, 0, .036, 0, 1.40, .103, .69, 350, 1);
  for (const x of [-.305, .305]) {
    const levels: Profile[] = [[.14, .174, .149], [.77, .165, .141], [.83, .156, .139], [.94, .146, .131], [1.01, .128, .118], [1.13, .105, .099], [1.23, .084, .077], [1.30, .057, .054]];
    profile(ink, x, 0, levels, 1440, (y, a) => Math.cos(a * 8 + y * .6) > .3 ? 2 : 0);
    for (let story = 0; story < 23; story++) {
      const y = .16 + story * .05;
      const radius = .17 - Math.max(0, y - .77) * .21;
      ink.ring([x, y, 0], radius, radius * .86, story % 4 ? 0 : 2, .7);
    }
    profile(ink, x, 0, [[1.28, .053, .053], [1.378, .025, .025], [1.47, .009, .009]], 170, 2);
    ink.line([x, 1.42, 0], [x, 1.575, 0], 2);
  }
  wall(ink, 0, .656, .015, .33, .073, .103, 270, 2);
  ink.line([0, .66, .082], [-.173, .502, .073], 1, .89);
  ink.line([0, .66, .082], [.173, .502, .073], 1, .89);
}

function omar(ink: Ink) {
  lake(ink, 0, .035, .11, .93, .47);
  wall(ink, -.045, .058, .025, 1.36, .09, .62, 225, 2);
  wall(ink, -.11, .148, -.02, .88, .36, .51, 610, 0);
  for (const x of [-.41, -.21, -.01, .19]) {
    arch(ink, x, .16, .242, .063, .197, .082, 1);
  }
  profile(ink, -.11, -.02, [[.50, .256, .214], [.57, .27, .241], [.69, .24, .213], [.80, .143, .134], [.886, .037, .033], [.938, .009, .009]], 1040, 1);
  for (const x of [-.53, .32]) {
    profile(ink, x, .03, [[.44, .09, .09], [.51, .095, .095], [.61, .008, .008]], 170, 1);
  }
  minaret(ink, .53, -.02, .147, 1.13, .081, 0, 465);
  minaret(ink, -.69, -.11, .147, .76, .052, 2, 240);
  ink.line([-.11, .88, -.02], [-.11, 1.055, -.02], 2);
  for (const x of [-.68, .72]) palm(ink, x, .07, .3, .37, x < 0 ? .05 : -.05);
}

function mayon(ink: Ink) {
  peak(ink, .02, .11, -.12, .89, 1.28, .45, 1.1, 2770, .015, 1.45);
  for (let i = 0; i < 420; i++) {
    const t = ink.rand();
    const a = ink.rand() * tau;
    const r = .1 + t * .09;
    ink.dot([.03 + .16 * t + r * Math.cos(a), 1.37 + t * .20, -.13 + r * .53 * Math.sin(a)], 2, .68);
  }
  lake(ink, .025, .039, .19, .83, .31);
  palm(ink, -.71, .053, .27, .48, .063);
  palm(ink, -.61, .053, .44, .32, -.08);
  palm(ink, .63, .053, .26, .42, -.075);
  wall(ink, .3, .045, .37, .24, .13, .15, 190, 2);
  eaves(ink, .3, .17, .37, .15, .11, .075, 115, 2);
}

function sigiriya(ink: Ink) {
  for (let i = 0; i < 2750; i++) {
    const a = ink.rand() * tau;
    const t = ink.rand();
    const r = (.78 - .42 * t) * (.92 + .1 * Math.sin(a * 7 + t * 5) + .08 * Math.sin(a * 11));
    const flat = .91 + .09 * Math.cos(2 * a);
    const x = -.05 + Math.cos(a) * r;
    const y = .08 + 1.02 * t;
    const z = -.09 + .62 * r * Math.sin(a);
    ink.dot([x, y * flat, z], t < .22 && i % 6 ? 1 : i % 14 ? 0 : 2, .83);
  }
  for (let i = 0; i < 330; i++) {
    const a = ink.rand() * tau;
    const r = .335 * Math.sqrt(ink.rand());
    ink.dot([-.05 + r * Math.cos(a), 1.03 + .073 * Math.cos(2 * a) + .02 * ink.rand(), -.09 + r * .61 * Math.sin(a)], 1, .78);
  }
  wall(ink, -.08, 1.06, -.10, .38, .062, .25, 280, 2);
  for (let step = 0; step < 13; step++) {
    const t = step / 12;
    const x = .08 + .32 * Math.sin(t * 3.65);
    ink.line([x - .048, .12 + t * .87, .40 - .233 * t], [x + .048, .12 + t * .87, .40 - .233 * t], 2);
  }
  for (const [x, z, h] of [[-.68, .12, .29], [-.53, .30, .25], [.63, .19, .30], [.72, -.07, .36]]) palm(ink, x, .055, z, h, x * -.09);
}

function timor(ink: Ink) {
  lake(ink, 0, .038, .11, .93, .42);
  peak(ink, .055, .055, -.04, .76, .61, .44, 2, 1460, .25, 1.02);
  for (let step = 0; step < 18; step++) {
    const t = step / 17;
    const x = -.27 + .30 * t + Math.sin(3.7 * t) * .14;
    const y = .097 + .57 * t;
    const z = .419 - t * .40;
    ink.line([x - .065, y, z], [x + .065, y, z], 2);
  }
  profile(ink, .06, -.02, [[.63, .185, .13], [.70, .187, .13], [.755, .106, .08], [.82, .097, .075]], 590, 1);
  profile(ink, .06, -.02, [[.81, .071, .051], [.99, .076, .063], [1.16, .107, .066], [1.23, .12, .061], [1.255, .056, .035]], 690, 2);
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 300; i++) {
      const t = ink.rand();
      const a = ink.rand() * tau;
      const r = .043 - .027 * t;
      ink.dot([.06 + side * (.082 + .31 * t), 1.193 + .124 * t + Math.sin(a) * r, -.02 + Math.cos(a) * r], 2, .9);
    }
  }
  for (let i = 0; i < 270; i++) {
    const a = ink.rand() * tau;
    const t = 2 * ink.rand() - 1;
    const r = Math.sqrt(1 - t * t) * .054;
    ink.dot([.06 + r * Math.cos(a), 1.30 + t * .074, -.02 + r * Math.sin(a)], 2, .99);
  }
  palm(ink, -.67, .051, .23, .37);
  palm(ink, .66, .051, .15, .35, -.10);
}

function memorial(ink: Ink) {
  wall(ink, 0, .036, 0, 1.54, .074, .85, 350, 1);
  for (let slab = 0; slab < 7; slab++) {
    const y = .11;
    const z = .293 - slab * .098;
    const width = .4 - slab * .04;
    const h = .33 + slab * .17;
    const bias = .17 - slab * .028;
    const count = 280;
    for (let i = 0; i < count; i++) {
      const a = Math.sqrt(ink.rand());
      const b = ink.rand();
      const x = bias + (2 * b - 1) * a * width;
      ink.dot([x, y + (1 - a) * h, z + .039 * (ink.rand() - .5)], slab % 3 ? 0 : 1, .81);
    }
    for (const side of [-1, 1]) {
      ink.path([[bias - width, y, z + side * .022], [bias, y + h, z + side * .022], [bias + width, y, z + side * .022]], 2, .93);
    }
  }
  lake(ink, 0, .028, .24, .88, .28, 1);
  for (const x of [-.67, -.53, .53, .67]) sprig(ink, x, .05, -.21, .21 + Math.abs(x) * .18);
}

function darvaza(ink: Ink) {
  for (let i = 0; i < 3200; i++) {
    const a = ink.rand() * tau;
    const t = ink.rand();
    const grit = .97 + .08 * Math.sin(a * 9) + .06 * Math.sin(a * 15);
    const r = .13 + .77 * t;
    const rise = t < .79 ? .045 + .22 * (t / .79) ** 3.4 : .265 * (1 - (t - .79) / .28);
    ink.dot([r * Math.cos(a) * grit, rise + .029 * ink.rand(), r * .58 * Math.sin(a) * grit], t < .63 ? 1 : 0, .79 + ink.rand() * .38);
  }
  for (let i = 0; i < 1580; i++) {
    const a = ink.rand() * tau;
    const t = ink.rand();
    const s = ink.rand();
    const r = (.12 + .47 * (1 - t ** 1.35)) * (.9 + .1 * Math.sin(a * 11 + t * 13));
    const h = .16 + t * .49 * (.57 + .43 * Math.sin(a * 6 + t * 7) ** 2);
    ink.dot([s * r * Math.cos(a), h, s * r * .60 * Math.sin(a)], (t > .7 || i % 11 === 0) ? 2 : 1, .69 + ink.rand() * .46);
  }
  for (let row = 0; row < 4; row++) {
    const points: P[] = [];
    for (let i = 0; i <= 78; i++) {
      const a = tau * i / 78;
      const r = (.665 + row * .048) * (1 + .075 * Math.sin(a * 9));
      points.push([r * Math.cos(a), .243 - Math.abs(row - 1) * .027 + .021 * Math.sin(11 * a), r * .58 * Math.sin(a)]);
    }
    ink.path(points, row === 0 ? 2 : 0, .69);
  }
}

function burana(ink: Ink) {
  peak(ink, -.39, .058, -.30, .59, .80, .31, .69, 1000, .02, .82, 1);
  peak(ink, .25, .058, -.29, .63, 1.21, .30, .65, 1630, .025, .83, 1);
  wall(ink, .075, .05, .22, .6, .093, .42, 290, 1);
  profile(ink, .075, .22, [[.14, .207, .153], [.27, .192, .137], [.32, .127, .109], [1.00, .081, .074], [1.04, .088, .08]], 1060, 2);
  for (let band = 0; band < 12; band++) {
    const y = .36 + band * .048;
    const r = .126 - (y - .32) * .067;
    ink.ring([.075, y, .22], r, r * .91, band % 3 ? 2 : 1, .79);
  }
  arch(ink, .075, .17, .377, .047, .077, .045, 1);
  for (const [x, z, h] of [[-.66, .04, .29], [-.42, .15, .36], [.53, .22, .273], [.66, .02, .26]]) sprig(ink, x, .055, z, h);
}

function pamir(ink: Ink) {
  peak(ink, -.56, .069, -.23, .49, .87, .30, .61, 1120, .025, .86);
  peak(ink, -.15, .069, -.28, .65, 1.27, .29, .51, 1780, .05, .97);
  peak(ink, .43, .077, -.20, .67, 1.09, .35, .56, 1530, .015, .87);
  lake(ink, 0, .066, .24, .86, .33);
  for (let i = 0; i < 460; i++) {
    const t = ink.rand();
    const a = Math.PI * (ink.rand() + 1);
    const r = .91 + .09 * t;
    ink.dot([.93 * r * Math.cos(a), .057 + .075 * ink.rand(), .53 * Math.sin(a) * r], 1, .83);
  }
  for (let row = 0; row < 7; row++) {
    const t = row / 6;
    const y = .072 + t * .008;
    ink.line([-.52 + t * .28, y, .24 + t * .23], [.39 - t * .31, y, .23 + t * .24], 1, .71);
  }
}

function jam(ink: Ink) {
  peak(ink, -.58, .06, -.22, .57, 1.02, .38, 1.1, 1160, .09, .77);
  peak(ink, .57, .06, -.17, .59, .88, .38, 1.1, 960, .07, .82);
  wall(ink, .013, .041, .13, .60, .099, .49, 280, 2);
  profile(ink, .015, .12, [
    [.14, .188, .161], [.265, .151, .134], [.74, .119, .107], [.77, .154, .141],
    [.815, .144, .135], [.829, .095, .087], [1.11, .073, .071], [1.15, .105, .102],
    [1.187, .098, .095], [1.2, .056, .055], [1.34, .043, .042], [1.37, .021, .021],
  ], 1390, (y, a) => Math.cos(a * 7 + y * 25) * Math.sin(y * 50) > .69 ? 1 : 2);
  for (const [y, w] of [[.32, .15], [.43, .145], [.53, .132], [.66, .124], [.78, .155], [.815, .143], [1.157, .102]]) {
    ink.ring([.015, y, .12], w, w * .90, 1, .9);
  }
  arch(ink, .015, .159, .28, .047, .123, .051, 1);
}

export const asia: Record<string, Motif> = {
  Japan: { title: '富士山与樱花鸟居', colors: [0x8aa7f4, 0xff6c92, 0xfff1ee], draw: japan },
  'South Korea': { title: '景福宫', colors: [0x64e5ce, 0xe67e65, 0xffdc92], draw: palace },
  'North Korea': { title: '主体思想塔', colors: [0xc7c0fc, 0xff7859, 0xffe7bb], draw: juche },
  Taiwan: { title: '台北101', colors: [0x66eed0, 0x6e9eff, 0xffe9ad], draw: taipei },
  Mongolia: { title: '草原蒙古包', colors: [0xffebd5, 0x84d79e, 0xedaf64], draw: grassland },
  Kazakhstan: { title: '巴伊杰列克观景塔', colors: [0x89e3fd, 0xffbe56, 0xffefd4], draw: bayterek },
  Uzbekistan: { title: '撒马尔罕雷吉斯坦广场', colors: [0x50e4ec, 0xe2a375, 0xffe1a8], draw: registan },
  Kyrgyzstan: { title: '天山与布拉纳塔', colors: [0x7e9cd3, 0xf1ce9b, 0xe39a6c], draw: burana },
  Tajikistan: { title: '帕米尔高原蓝湖', colors: [0x8f9cf8, 0x5ad7ff, 0xeeefff], draw: pamir },
  Turkmenistan: { title: '达瓦札天然气坑', colors: [0xc28870, 0xff7c4f, 0xffe092], draw: darvaza },
  Afghanistan: { title: '贾姆宣礼塔', colors: [0xa890bb, 0x59dce2, 0xf6c693], draw: jam },
  Pakistan: { title: '费萨尔清真寺', colors: [0xd0effb, 0x72d4c0, 0xffe5af], draw: faisal },
  India: { title: '泰姬陵', colors: [0xffead3, 0x80c9cf, 0xffbe75], draw: taj },
  Bangladesh: { title: '国家烈士纪念碑', colors: [0xb9dcf4, 0x8ee3ae, 0xffeac9], draw: memorial },
  Bhutan: { title: '帕罗虎穴寺', colors: [0xab9ec4, 0xe78565, 0xffe8b7], draw: tigerNest },
  Nepal: { title: '喜马拉雅雪峰', colors: [0x849df6, 0xffb36e, 0xf2f9ff], draw: himalaya },
  'Sri Lanka': { title: '锡吉里耶狮子岩', colors: [0xc99879, 0x80d6a2, 0xffddae], draw: sigiriya },
  Cambodia: { title: '吴哥窟', colors: [0xe8a879, 0x76b9b3, 0xffdfab], draw: angkor },
  Thailand: { title: '曼谷郑王庙', colors: [0xffdfa0, 0x83dcbf, 0xfff2d9], draw: watArun },
  Myanmar: { title: '仰光大金塔', colors: [0xfbb95d, 0xc88464, 0xffedaf], draw: shwedagon },
  Laos: { title: '万象塔銮', colors: [0xffba53, 0xd58a70, 0xffe69e], draw: thatLuang },
  Vietnam: { title: '下龙湾帆影', colors: [0x6cdbaf, 0x5ec8ef, 0xffa27c], draw: haLong },
  Indonesia: { title: '婆罗浮屠', colors: [0xa6afe5, 0x8bcdaf, 0xe9cfa8], draw: borobudur },
  Malaysia: { title: '吉隆坡双子塔', colors: [0x91d6ff, 0x8b8bf9, 0xe4f6ff], draw: petronas },
  Brunei: { title: '奥马尔清真寺', colors: [0x9de2ed, 0xffbf66, 0xffedca], draw: omar },
  Philippines: { title: '马荣火山', colors: [0x9f9dcc, 0x7bd9a7, 0xffdbab], draw: mayon },
  'Timor-Leste': { title: '帝力基督像', colors: [0x79cca4, 0x79cdf4, 0xffe9c8], draw: timor },
};
