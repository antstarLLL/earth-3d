import type {Ink, Motif, P} from "./ink";

const amber: P = [0xffbf56, 0xf57c42, 0xfff0b0];
const river: P = [0x45d4dd, 0x84b7ff, 0xffe9b0];
const savanna: P = [0x9de091, 0xff9f4b, 0xffecbb];
const coral: P = [0x69dbec, 0xff8265, 0xffe4a8];
const copper: P = [0xf19256, 0x96cf98, 0xffe591];
const night: P = [0x7ba2ff, 0x6ce0e9, 0xffce81];
const tau = 2 * Math.PI;
const {sin, cos} = Math;

function sun(k: Ink, x: number, y: number, r: number, c = 1) {
  for (let i = 0; i < 480; i++) {
    const a = i * 2.4, d = r * Math.sqrt(k.rand());
    k.dot([x + cos(a) * d, y + sin(a) * d, -.48], i % 6 ? c : 2, .88);
  }
  for (let i = 0; i < 128; i++) k.dot([x + cos(i * tau / 128) * r, y + sin(i * tau / 128) * r, -.48], 2);
}

function dunes(k: Ink, amount = 1) {
  for (let i = 0; i < 24; i++) {
    const z = i / 22 - .54;
    for (let j = 0; j < 80; j++) {
      const x = 2 * (j + k.rand()) / 80 - 1;
      const y = amount * (.12 + .08 * sin(5 * x + i * .22) + .04 * cos(9 * x - z));
      k.dot([x, y, z], i % 6 ? 1 : 2, .49 + k.rand() * .43, "ripple");
    }
  }
}

function pyramid(k: Ink, x: number, z: number, r: number, h: number) {
  const corners: P[] = [[-.96, 0, .32], [.48, 0, .78], [.96, 0, -.32], [-.48, 0, -.78]];
  const peak: P = [x, h, z];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    k.line([x + r * a[0], 0, z + r * a[2]], peak, 2, 1.25);
    for (let row = 0; row < 36 * h; row++) {
      const t = row / (36 * h), w = r * (1 - t);
      for (let j = 0; j < 56 * w; j++) {
        const u = (j + k.rand()) / (56 * w);
        k.dot(
            [x + w * (a[0] * (1 - u) + b[0] * u), h * t, z + w * (a[2] * (1 - u) + b[2] * u)],
            t > .94 ? 2 : i % 2, .81);
      }
    }
  }
}

function pyramids(k: Ink, nubian = false) {
  sun(k, .56, 1.08, .19);
  dunes(k, .64);
  if (nubian) {
    for (let i = -2; i <= 2; i++) pyramid(k, i * .4, (i % 2) * .22, .27, 1.26 - Math.abs(i) * .26);
  } else {
    pyramid(k, -.2, -.16, .83, 1.28);
    pyramid(k, .59, .19, .5, .71);
    pyramid(k, -.71, .37, .33, .43);
  }
}

function water(k: Ink, level = 0) {
  for (let i = 0; i < 110; i++) {
    const x = k.rand() * 1.94 - .97, z = k.rand() - .48;
    k.line([x, level + sin(x * 15 + z * 3) * .022, z], [x + k.rand() * .15, level, z], i % 8 ? 0 : 2, .75);
  }
}
function palm(k: Ink, x: number, h: number, z: number) {
  const top: P = [x + .13, h, z];
  for (let i = 0; i < 7; i++) k.path([[x + i * .009, 0, z], [x + .037, h * .54, z + .04], top], 2, .83);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    for (let j = 0; j < 28; j++) {
      const t = j / 28, f = t * .37;
      const p: P = [top[0] + cos(a) * f, h + .17 * sin(t * 3.7) - .1 * t + .08 * sin(a) * t, z + sin(a) * f];
      k.line(
          p, [p[0] + .025 * sin(a), p[1] - .12 * sin(t * 3.14), p[2] - .025 * cos(a)], i % 4 === 0 ? 2 : 0,
          .9);
    }
  }
}
function sail(k: Ink, double = false, sunX = 0) {
  if (sunX) sun(k, sunX, .87 + Math.abs(sunX) * .42, .21);
  water(k);
  for (let i = 0; i < 14; i++) {
    const x = .44 + i * .018, y = .04 + i * .014;
    k.path([[-x, y + .09, 0], [-.32, y, .16], [.31, y, .16], [x, y + .14, 0]], i % 5 ? 1 : 2);
  }
  k.line([.12, .12, 0], [.12, 1.48, 0], 2, 1.5);
  for (let i = 0; i < 46; i++) {
    const f = i / 46;
    k.line(
        [.1, 1.42 - f * 1.08, 0], [.1 - .89 * f, 1.42 - f * .96, .18 * sin(f * Math.PI)], i % 6 ? 2 : 1, .85);
    if (double) k.line([.16, 1.24 - f * .88, 0], [.16 + .54 * f, 1.24 - f * .8, .05], i % 8 ? 1 : 2);
  }
  k.path([[.12, 1.46, 0], [-.17, 1.39, 0], [.12, 1.33, 0]], 1, 1.4);
}
function coast(k: Ink, pair = false) {
  water(k);
  sun(k, .49, .74, .25);
  palm(k, -.43, 1.02, 0);
  if (pair) palm(k, -.04, .64, .12);
  for (let i = 0; i < 740; i++) {
    const x = k.rand() - .5;
    k.dot([x - .24, (.5 - x * x * 2) * k.rand() * .36, k.rand() * .6 - .3], 1, .96);
  }
}

function tree(k: Ink, x: number, h: number, z: number, thick = false) {
  const r = thick ? .139 : .043;
  for (let i = 0; i < 22; i++) {
    const dx = cos(i * 2.4) * r, dz = sin(i * 2.4) * r;
    k.path(
        [[x + dx * 1.45, .04, z + dz], [x + dx, h * .55, z + dz], [x + dx * .74, h * .77, z + dz]],
        i % 4 ? 1 : 2, .77);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, w = (thick ? .25 : .51) * (.5 + k.rand() * .62) * h;
    const p: P = [x + cos(a) * w, h * (.87 + .2 * k.rand()), z + sin(a) * w * .69];
    k.path([[x, h * .51, z], [x + cos(a) * w * .66, h * .72, z], p], 2, .9);
    for (let j = 0; j < 132; j++) {
      const b = j * 2.4, d = Math.sqrt(k.rand()) * h * (thick ? .11 : .23);
      k.dot(
          [p[0] + cos(b) * d, p[1] + .078 * k.rand() - d * d * 1.2, p[2] + sin(b) * d], j % 11 ? 0 : 2,
          .55 + k.rand() * .7);
    }
  }
}
function plain(k: Ink, variant: number, sunset = .54) {
  sun(k, sunset, 1, .26);
  dunes(k, .37);
  tree(k, -.23, 1.12, 0, variant === 1);
  if (variant !== 2) tree(k, .55, .63, .18, variant === 1);
}
function peaks(k: Ink, flat = false, volcano = false) {
  for (let i = 0; i < 43; i++) {
    const a = i * tau / 43;
    for (let j = 0; j < 77; j++) {
      const t = j / 77, x = t * 2 - 1;
      const h = flat ? Math.min(.83, 1.55 * (1 - Math.abs(x))) : 1.19 * Math.pow(1 - Math.abs(x), .82);
      const y = (volcano ? Math.min(h, 1.04) : h) + .038 * sin(x * 19 + a * 1.6) + .062 * k.rand();
      k.dot([x, y * (.86 + .14 * cos(a)), sin(a) * .43], y > 1 ? 2 : i % 3 ? 0 : 1, .93);
    }
  }
  if (volcano)
    for (let j = 0; j < 540; j++) {
      const t = k.rand();
      k.dot([.19 * t * sin(j), 1 + t * .49, .16 * t * cos(j)], j % 3 ? 1 : 2, 1 - t * .5, "ember");
    }
  else
    water(k, .035);
}
function falls(k: Ink, wide = false) {
  const width = wide ? .96 : .52;
  for (let i = 0; i < 84; i++) {
    const x = width * (i / 42 - 1), h = 1.05 + .09 * cos(7 * x);
    const z = .14 * sin(5 * x);
    const edge = Math.abs(x) > .41;
    for (let j = 0; j < 47; j++) {
      k.dot([x + .008 * sin(j), h, z], edge ? 1 : j % 4 ? 0 : 2, .67 + k.rand() * .58, "cascade");
    }
  }
  water(k);
  for (let i = 0; i < 620; i++) k.dot([(k.rand() - .5) * 1.7, .2 * k.rand() ** 2, .23 + .26 * k.rand()], 2);
}

function arch(k: Ink, x: number, y: number, w: number, h: number, z: number, c = 2) {
  const pts: P[] = [[x - w, y, z]];
  for (let i = 0; i <= 30; i++) {
    const a = i * Math.PI / 30;
    pts.push([x - w * cos(a), y + h - w + w * sin(a), z]);
  }
  pts.push([x + w, y, z]);
  k.path(pts, c);
}
function temple(k: Ink, columns = 6, spire = false) {
  for (let j = 0; j < 4; j++)
    k.box([0, .036 * j, 0], [1.75 - .07 * j, .034, .64 - .04 * j], j % 2 ? 0 : 2, .85);
  for (let j = 0; j < columns; j++) {
    const x = 1.32 * (j / (columns - 1) - .5);
    for (let i = 0; i < 6; i++)
      k.line(
          [x + .044 * cos(i), .12, .19 + .044 * sin(i)], [x + .042 * cos(i), .9, .19 + .042 * sin(i)],
          i % 3 ? 0 : 2);
    k.box([x, .9, .19], [.16, .09, .15], 1);
  }
  k.box([0, 1, 0], [1.63, .1, .58], 0);
  for (let i = 0; i < 5; i++)
    k.path(
        [[-.85, 1.05, .31 - i * .135], [0, 1.42, -i * .135 + .31], [.85, 1.05, .31 - i * .135]],
        i === 0 ? 2 : 0);
  if (spire) k.box([0, .61, .31], [.12, .97, .12], 2);
}
function dome(k: Ink, tall = false) {
  k.box([0, .24, 0], [1.24, .48, .64], 1);
  for (let i = -3; i <= 3; i++) arch(k, .166 * i, .03, .074, .39, .33);
  k.ring([0, .51, 0], .4, .38, 2, 1.6);
  for (let i = 0; i < 19; i++) {
    const a = i * Math.PI / 38;
    k.ring([0, .52 + .48 * sin(a), 0], .395 * cos(a), .38 * cos(a), i % 5 ? 0 : 2, .86);
  }
  k.line([0, 1, 0], [0, 1.21, 0], 2, 1.6);
  for (const x of [-.73, .73]) {
    const h = tall ? 1.34 : 1.05;
    for (let i = 0; i < 9; i++)
      k.path(
          [[x + .05 * cos(i), 0, .05 * sin(i)], [x + .046 * cos(i), h, .05 * sin(i)], [x, h + .26, 0]],
          i % 2 ? 1 : 2);
    for (const y of [.34, h * .8, h]) k.ring([x, y, 0], .096, .096, 2, 1.36);
  }
}
function fort(k: Ink, sand = false, crown = 0) {
  if (crown) {
    // Stepped earthen parapets behind the gate.
    for (let j = -1; j <= 1; j++) {
      const x = j * .36, h = crown - Math.abs(j) * .18;
      for (let i = 0; i < 12; i++) {
        const y = .49 + i * (h - .49) / 12;
        k.line([x - .14 + i * .006, y, -.18], [x + .14 - i * .006, y, -.18], 1, .84);
      }
      k.line([x, h - .1, -.18], [x, h + .1, -.18], 2, 1.3);
    }
  }
  k.box([0, .32, 0], [1.65, .63, .67], 0);
  for (let i = -5; i <= 5; i++) k.box([i * .14, .665, .3], [.076, .11, .08], 2, .85);
  for (const x of [-.72, .72]) {
    for (let j = 0; j < 22; j++) k.ring([x, j * .044, .22], .18 - .002 * j, .15, j % 5 ? 0 : 2, .83);
    if (!sand)
      for (let j = 0; j < 9; j++) k.line([x + cos(j) * .16, .98, .22 + sin(j) * .16], [x, 1.31, .22], 1);
  }
  arch(k, 0, 0, .19, .48, .36);
  for (let i = 0; i < 800; i++) {
    const x = k.rand() * 1.25 - .625;
    if (Math.abs(x) > .23) k.dot([x, k.rand() * .59, .35], i % 4 ? 0 : 1, .72);
  }
}
function tower(k: Ink, twist = 0, skyline = false) {
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * .29;
    const h = .2 + k.rand() * .44;
    k.box([x, h / 2, -.37], [.24, h, .22], 1, .84);
    for (let l = .08; l < h; l += .06) k.line([x - .09, l, -.25], [x + .08, l, -.25], l > .27 ? 2 : 0, .7);
  }
  if (skyline) {
    // Cable-stayed span across the lagoon in front of Lagos.
    k.box([0, .22, .27], [1.8, .055, .17], 2);
    for (const x of [-.39, .39]) {
      k.box([x, .51, .27], [.046, .97, .068], 0);
      for (let j = 1; j <= 8; j++)
        for (const side of [-1, 1]) {
          k.line([x, .72 + j * .032, .28], [x + side * j * .05, .24, .28], j % 2 ? 0 : 2, .76);
        }
    }
    water(k);
    return;
  }
  for (let i = 0; i < 72; i++) {
    const t = i / 72, r = twist ? .115 + .14 * (.5 + .5 * cos(t * tau)) : .24 - .056 * Math.floor(4 * t);
    k.ring([twist * sin(t * 6.28), t * 1.51, 0], r, r * .7, i % 8 ? 0 : 2, .86);
  }
  k.line([0, 1.33, 0], [0, 1.78, 0], 2, 1.5);
  water(k);
}
function kuwait(k: Ink) {
  water(k);
  for (const [x, h] of [[-.57, .94], [-.05, 1.62], [.49, 1.24]]) {
    for (let i = 0; i < 14; i++) {
      const a = tau * i / 14;
      k.line([x + .067 * cos(a), 0, .067 * sin(a)], [x, h, 0], i % 2 ? 0 : 2);
    }
    if (h < 1) continue;
    for (const [height, r] of h > 1.5 ? [[.74, .2], [1.18, .1]] : [[.61, .17]]) {
      for (let i = 0; i < 26; i++) {
        const t = (i / 25 - .5) * Math.PI;
        k.ring([x, height + r * sin(t), 0], r * cos(t), r * cos(t), i % 6 ? 1 : 2, .81);
      }
    }
  }
}

function cedar(k: Ink) {
  dunes(k, .47);
  for (let i = 0; i < 11; i++) k.line([i * .01 - .05, 0, 0], [0, 1.49, 0], 1);
  for (let j = 0; j < 10; j++) {
    const y = .32 + j * .12, w = .88 - .077 * j;
    for (let i = 0; i < 330; i++) {
      const r = w * Math.sqrt(k.rand()), a = 2.4 * i;
      k.dot([r * cos(a), y + .065 * k.rand() + .22 * (w - r), r * sin(a) * .57], i % 6 ? 0 : 2, .96);
    }
  }
}
function ruin(k: Ink) {
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * .243, h = .46 + k.rand() * .73;
    k.box([x, h / 2, 0], [.15, h, .25], 0);
    k.box([x, h, 0], [.21, .086, .32], 2);
    for (let i = 0; i < 200; i++) k.dot([x + (k.rand() - .5) * .14, h * k.rand(), .13], i % 4 ? 0 : 1, .82);
  }
  dunes(k, .61);
}

function motif(title: string, colors: P, draw: Motif["draw"]): Motif {
  return {title, colors, draw};
}
export const africa: Record<string,Motif> = {
  Egypt: motif("吉萨金字塔",amber,k=>pyramids(k)),
  Sudan: motif("努比亚金字塔",copper,k=>pyramids(k,true)),
  Morocco: motif("赤土古堡",copper,k=>fort(k,true)),
  Tunisia: motif("迦太基遗迹",amber,ruin),
  Libya: motif("古城石柱",amber,k=>temple(k,5)),
  Algeria: motif("撒哈拉绿洲",savanna,k=>{dunes(k);palm(k,-.3,1.03,0);sun(k,.38,.81,.27);}),
  "W. Sahara": motif("大西洋沙丘",amber,k=>{dunes(k,2.6);sun(k,-.29,.92,.35);}),
  Mauritania: motif("沙海日落",copper,k=>{dunes(k,2.9);sun(k,.29,.76,.25);}),
  Mali: motif("萨赫勒泥堡",amber,k=>fort(k,true,1.3)),
  Niger: motif("沙漠棕榈",savanna,k=>{dunes(k,1.6);palm(k,.22,1.23,0);sun(k,-.48,.8,.19);}),
  Chad: motif("恩内迪岩塔",copper,ruin),
  Ethiopia: motif("高原岩峰",copper,k=>peaks(k)),
  Eritrea: motif("红海帆影",coral,k=>sail(k,false,.52)),
  Djibouti: motif("海湾双帆",river,k=>sail(k,true,.69)),
  Somalia: motif("印度洋三角帆",amber,k=>sail(k)),
  Somaliland: motif("亚丁湾帆影",night,k=>sail(k,true,-.6)),
  Kenya: motif("金合欢树与落日",savanna,k=>plain(k,2)),
  Tanzania: motif("乞力马扎罗雪峰",river,k=>peaks(k)),
  Uganda: motif("尼罗河瀑布",river,k=>falls(k)),
  Rwanda: motif("千丘之国",savanna,k=>peaks(k)),
  Burundi: motif("湖岸山色",night,k=>peaks(k,true)),
  "S. Sudan": motif("白尼罗河草原",savanna,k=>plain(k,0)),
  "Dem. Rep. Congo": motif("尼拉贡戈火山",copper,k=>peaks(k,false,true)),
  Congo: motif("刚果河水幕",river,k=>{falls(k,true);sun(k,-.48,1.29,.19);}),
  Gabon: motif("热带海岸",savanna,k=>coast(k,true)),
  "Eq. Guinea": motif("火山岛",coral,k=>peaks(k,false,true)),
  Cameroon: motif("喀麦隆火山",amber,k=>peaks(k,false,true)),
  "Central African Rep.": motif("林间晚照",savanna,k=>{plain(k,0,0);tree(k,-.65,.57,-.15);}),
  Nigeria: motif("拉各斯天际线",night,k=>tower(k,0,true)),
  Benin: motif("沿海棕榈",coral,k=>{coast(k);palm(k,.08,.91,-.18);}),
  Togo: motif("几内亚湾帆船",river,k=>sail(k)),
  Ghana: motif("海岸城堡",river,k=>{fort(k,true);water(k);}),
  "Côte d'Ivoire": motif("潟湖日落",coral,k=>coast(k)),
  "Burkina Faso": motif("草原猴面包树",copper,k=>plain(k,1)),
  Senegal: motif("大西洋双帆",savanna,k=>sail(k,true)),
  Gambia: motif("河口棕榈",river,k=>coast(k,true)),
  Guinea: motif("富塔贾隆高地",savanna,k=>{falls(k);tree(k,-.67,.56,.32);}),
  "Guinea-Bissau": motif("群岛风帆",coral,k=>sail(k,true)),
  Liberia: motif("胡椒海岸",savanna,k=>coast(k)),
  "Sierra Leone": motif("山海暮色",coral,k=>peaks(k)),
  Zambia: motif("维多利亚瀑布",river,k=>falls(k,true)),
  Zimbabwe: motif("石城遗迹",copper,k=>{fort(k,true);sun(k,.11,1.09,.22);}),
  Malawi: motif("马拉维湖风帆",night,k=>sail(k,false,-.67)),
  Angola: motif("卡兰杜拉瀑布",coral,k=>falls(k,true)),
  Namibia: motif("红沙丘",copper,k=>{dunes(k,2.1);sun(k,.42,1.05,.28);tree(k,-.36,.72,0);}),
  Botswana: motif("三角洲疏林",savanna,k=>{plain(k,0,-.69);water(k);}),
  Mozambique: motif("莫桑比克海峡",river,k=>sail(k,true)),
  Madagascar: motif("猴面包树大道",savanna,k=>{plain(k,1);tree(k,-.69,.84,.29,true);}),
  "South Africa": motif("开普敦桌山",river,k=>peaks(k,true)),
  Lesotho: motif("马洛蒂山",night,k=>peaks(k)),
  eSwatini: motif("草原夕照",amber,k=>plain(k,2)),

  Turkey: motif("伊斯坦布尔穹顶",night,k=>dome(k,true)),
  Cyprus: motif("地中海神庙",river,k=>temple(k)),
  "N. Cyprus": motif("海岸古堡",coral,k=>fort(k)),
  Georgia: motif("高加索古堡",copper,k=>fort(k)),
  Armenia: motif("古典柱廊",copper,k=>temple(k)),
  Azerbaijan: motif("巴库火焰塔",coral,k=>tower(k,.14)),
  Iran: motif("伊斯法罕蓝穹",river,k=>dome(k)),
  Iraq: motif("两河阶塔",amber,k=>{for(let i=0;i<14;i++)k.box([0,.043+i*.074,0],[1.65-i*.09,.08,1-i*.046],i%4?0:2);}),
  Syria: motif("帕尔米拉石柱",amber,ruin),
  Lebanon: motif("黎巴嫩雪松",savanna,cedar),
  Israel: motif("古城石墙",amber,k=>fort(k,true)),
  Palestine: motif("金色穹顶",amber,k=>dome(k)),
  Jordan: motif("佩特拉石殿",copper,k=>temple(k,6,true)),
  "Saudi Arabia": motif("沙海清真寺",savanna,k=>dome(k,true)),
  Yemen: motif("萨那古城",copper,k=>fort(k,true,1.52)),
  Oman: motif("阿拉伯海帆船",amber,k=>sail(k,true)),
  "United Arab Emirates": motif("迪拜哈利法塔",night,k=>tower(k)),
  Kuwait: motif("科威特塔",river,kuwait),
  Qatar: motif("多哈湾天际线",amber,k=>tower(k,.08)),
};
