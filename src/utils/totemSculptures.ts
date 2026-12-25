import * as THREE from "three";

export type TotemShapeId =
  | "temple_heaven"
  | "ferris_wheel"
  | "great_wall"
  | "ancient_arch"
  | "yurt"
  | "sail_ship"
  | "caldera_peak"
  | "ice_crystal"
  | "pearl_tower"
  | "garden_bridge"
  | "pagoda"
  | "karst_peaks"
  | "sacred_mountain"
  | "canton_tower"
  | "palm_island"
  | "cliff_pavilion"
  | "panda"
  | "terracotta"
  | "peacock_lotus"
  | "potala_peak"
  | "dunhuang_ribbon";

export type ProvinceTotemMeta = {
  provinceName: string;
  title: string;
  subtitle: string;
  shape: TotemShapeId;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  ambientFlagship?: boolean;
};

export const PROVINCE_TOTEMS: Record<string, ProvinceTotemMeta> = {
  北京市: {
    provinceName: "北京市",
    title: "天坛祈年殿",
    subtitle: "三重琉璃宝顶 · 帝都星枢",
    shape: "temple_heaven",
    primaryColor: "#58b4ff",
    secondaryColor: "#f5d487",
    accentColor: "#fff6dc",
    ambientFlagship: true,
  },
  天津市: {
    provinceName: "天津市",
    title: "天津之眼",
    subtitle: "跨河摩天轮 · 津门霓虹",
    shape: "ferris_wheel",
    primaryColor: "#74daf5",
    secondaryColor: "#f5d487",
    accentColor: "#ffad99",
  },
  河北省: {
    provinceName: "河北省",
    title: "山海关长城",
    subtitle: "天下第一关 · 巨龙烽燧",
    shape: "great_wall",
    primaryColor: "#e8c682",
    secondaryColor: "#b89660",
    accentColor: "#fff4d6",
  },
  山西省: {
    provinceName: "山西省",
    title: "平遥古牌楼",
    subtitle: "晋商古韵 · 飞檐斗拱",
    shape: "ancient_arch",
    primaryColor: "#e6b873",
    secondaryColor: "#c47e54",
    accentColor: "#fff0cc",
  },
  内蒙古自治区: {
    provinceName: "内蒙古自治区",
    title: "草原穹庐",
    subtitle: "蒙古包星火 · 苍茫长风",
    shape: "yurt",
    primaryColor: "#fff5e4",
    secondaryColor: "#78d9b8",
    accentColor: "#f5d487",
    ambientFlagship: true,
  },
  辽宁省: {
    provinceName: "辽宁省",
    title: "星海风帆",
    subtitle: "渤海明珠 · 逐浪扬帆",
    shape: "sail_ship",
    primaryColor: "#7ce0f5",
    secondaryColor: "#e8f6ff",
    accentColor: "#f5d487",
  },
  吉林省: {
    provinceName: "吉林省",
    title: "长白山天池",
    subtitle: "雪峰火山口 · 湛蓝天镜",
    shape: "caldera_peak",
    primaryColor: "#e6f2ff",
    secondaryColor: "#4bc8f0",
    accentColor: "#f5dca8",
  },
  黑龙江省: {
    provinceName: "黑龙江省",
    title: "冰雪晶塔",
    subtitle: "北国冰雕 · 六瓣霜华",
    shape: "ice_crystal",
    primaryColor: "#9ee8ff",
    secondaryColor: "#ffffff",
    accentColor: "#68b8ff",
    ambientFlagship: true,
  },
  上海市: {
    provinceName: "上海市",
    title: "东方明珠塔",
    subtitle: "黄浦星辉 · 摩登天际",
    shape: "pearl_tower",
    primaryColor: "#f598b2",
    secondaryColor: "#7ae2ff",
    accentColor: "#fff4dc",
    ambientFlagship: true,
  },
  江苏省: {
    provinceName: "江苏省",
    title: "姑苏拱桥亭",
    subtitle: "江南园林 · 水墨画舫",
    shape: "garden_bridge",
    primaryColor: "#80e6cf",
    secondaryColor: "#f5d996",
    accentColor: "#e8fff8",
  },
  浙江省: {
    provinceName: "浙江省",
    title: "西湖雷峰塔",
    subtitle: "雷峰夕照 · 烟雨钱塘",
    shape: "pagoda",
    primaryColor: "#f5cc7a",
    secondaryColor: "#6ce0cc",
    accentColor: "#fff4d8",
    ambientFlagship: true,
  },
  安徽省: {
    provinceName: "安徽省",
    title: "黄山迎客峰",
    subtitle: "奇松怪石 · 云海仙峦",
    shape: "karst_peaks",
    primaryColor: "#7ad6b4",
    secondaryColor: "#e8d29c",
    accentColor: "#f2fff8",
  },
  福建省: {
    provinceName: "福建省",
    title: "鼓浪屿帆影",
    subtitle: "海丝福船 · 鹭岛琴声",
    shape: "sail_ship",
    primaryColor: "#6de0d8",
    secondaryColor: "#f5d487",
    accentColor: "#ffffff",
  },
  江西省: {
    provinceName: "江西省",
    title: "赣江滕王阁",
    subtitle: "落霞孤鹜 · 青花瓷韵",
    shape: "pagoda",
    primaryColor: "#7abaff",
    secondaryColor: "#f5d487",
    accentColor: "#ffffff",
  },
  山东省: {
    provinceName: "山东省",
    title: "泰山日出",
    subtitle: "五岳独尊 · 岱宗旭日",
    shape: "sacred_mountain",
    primaryColor: "#f2c472",
    secondaryColor: "#ff9b6a",
    accentColor: "#fff4d4",
  },
  河南省: {
    provinceName: "河南省",
    title: "龙门石窟龛",
    subtitle: "中原厚土 · 千年石刻",
    shape: "ancient_arch",
    primaryColor: "#e8be72",
    secondaryColor: "#c99658",
    accentColor: "#fff3d6",
  },
  湖北省: {
    provinceName: "湖北省",
    title: "江城黄鹤楼",
    subtitle: "白云千载 · 楚天飞阁",
    shape: "pagoda",
    primaryColor: "#f5c870",
    secondaryColor: "#ff9e85",
    accentColor: "#fff6de",
  },
  湖南省: {
    provinceName: "湖南省",
    title: "张家界石峰",
    subtitle: "三千奇峰 · 云雾仙柱",
    shape: "karst_peaks",
    primaryColor: "#74d4b0",
    secondaryColor: "#8ed8f0",
    accentColor: "#f5e3b0",
  },
  广东省: {
    provinceName: "广东省",
    title: "广州塔小蛮腰",
    subtitle: "珠江双曲面 · 岭南光塔",
    shape: "canton_tower",
    primaryColor: "#6be4f5",
    secondaryColor: "#f5b878",
    accentColor: "#fff2d6",
    ambientFlagship: true,
  },
  广西壮族自治区: {
    provinceName: "广西壮族自治区",
    title: "桂林喀斯特",
    subtitle: "漓江碧峰 · 山水甲天下",
    shape: "karst_peaks",
    primaryColor: "#5ee0c4",
    secondaryColor: "#9ef5e2",
    accentColor: "#f5e2a8",
  },
  海南省: {
    provinceName: "海南省",
    title: "天涯椰风",
    subtitle: "碧海银沙 · 热带椰影",
    shape: "palm_island",
    primaryColor: "#5ce0b0",
    secondaryColor: "#68d8f5",
    accentColor: "#f5d487",
    ambientFlagship: true,
  },
  重庆市: {
    provinceName: "重庆市",
    title: "洪崖洞吊脚楼",
    subtitle: "8D 魔幻山城 · 巴渝灯火",
    shape: "cliff_pavilion",
    primaryColor: "#ff9668",
    secondaryColor: "#f5d078",
    accentColor: "#fff2cc",
    ambientFlagship: true,
  },
  四川省: {
    provinceName: "四川省",
    title: "国宝大熊猫",
    subtitle: "天府竹韵 · 蜀地萌星",
    shape: "panda",
    primaryColor: "#ffffff",
    secondaryColor: "#546b8c",
    accentColor: "#6ce69c",
    ambientFlagship: true,
  },
  贵州省: {
    provinceName: "贵州省",
    title: "黄果树飞瀑",
    subtitle: "黔山银链 · 瀑雾星河",
    shape: "karst_peaks",
    primaryColor: "#7ae2ff",
    secondaryColor: "#66d4a8",
    accentColor: "#ffffff",
  },
  云南省: {
    provinceName: "云南省",
    title: "彩云孔雀羽",
    subtitle: "七彩祥云 · 苍洱花梦",
    shape: "peacock_lotus",
    primaryColor: "#5ee8d0",
    secondaryColor: "#7ab4ff",
    accentColor: "#f7d680",
    ambientFlagship: true,
  },
  西藏自治区: {
    provinceName: "西藏自治区",
    title: "布达拉宫雪峰",
    subtitle: "世界屋脊 · 圣殿琼巅",
    shape: "potala_peak",
    primaryColor: "#fff8eb",
    secondaryColor: "#e87e64",
    accentColor: "#f7d47c",
    ambientFlagship: true,
  },
  陕西省: {
    provinceName: "陕西省",
    title: "秦陵兵马俑",
    subtitle: "秦俑列阵 · 关中雄风",
    shape: "terracotta",
    primaryColor: "#f0c26e",
    secondaryColor: "#d99252",
    accentColor: "#fff3d4",
  },
  甘肃省: {
    provinceName: "甘肃省",
    title: "敦煌飞天飘带",
    subtitle: "莫高丝路 · 大漠月牙",
    shape: "dunhuang_ribbon",
    primaryColor: "#f5c66e",
    secondaryColor: "#f08c72",
    accentColor: "#80e2f5",
  },
  青海省: {
    provinceName: "青海省",
    title: "青海湖圣境",
    subtitle: "高原蓝宝石 · 昆仑雪映",
    shape: "caldera_peak",
    primaryColor: "#66d4ff",
    secondaryColor: "#f0f7ff",
    accentColor: "#f5d487",
  },
  宁夏回族自治区: {
    provinceName: "宁夏回族自治区",
    title: "塞上古关隘",
    subtitle: "大漠孤烟 · 贺兰烽火",
    shape: "great_wall",
    primaryColor: "#f0c474",
    secondaryColor: "#d49558",
    accentColor: "#fff2d6",
  },
  新疆维吾尔自治区: {
    provinceName: "新疆维吾尔自治区",
    title: "天山新月丝路",
    subtitle: "博格达雪巅 · 丝路星月",
    shape: "dunhuang_ribbon",
    primaryColor: "#f5d482",
    secondaryColor: "#7de2ff",
    accentColor: "#fff7e2",
    ambientFlagship: true,
  },
  台湾省: {
    provinceName: "台湾省",
    title: "玉山云海日出",
    subtitle: "宝岛之巅 · 阿里晨曦",
    shape: "caldera_peak",
    primaryColor: "#ffad8c",
    secondaryColor: "#74e2d0",
    accentColor: "#fff3cc",
    ambientFlagship: true,
  },
  香港特别行政区: {
    provinceName: "香港特别行政区",
    title: "维港帆影",
    subtitle: "东方之珠 · 霓虹碧波",
    shape: "sail_ship",
    primaryColor: "#f5c878",
    secondaryColor: "#74d8ff",
    accentColor: "#ff9ab8",
  },
  澳门特别行政区: {
    provinceName: "澳门特别行政区",
    title: "大三巴牌坊",
    subtitle: "莲花半岛 · 岁月拱门",
    shape: "ancient_arch",
    primaryColor: "#f5d487",
    secondaryColor: "#ffad96",
    accentColor: "#fff8e8",
  },
};

export function getProvinceTotemMeta(provinceName: string): ProvinceTotemMeta {
  return (
    PROVINCE_TOTEMS[provinceName] ?? {
      provinceName,
      title: "星图圣殿",
      subtitle: "立体粒子风物雕塑",
      shape: "pagoda",
      primaryColor: "#e8c682",
      secondaryColor: "#68d4e8",
      accentColor: "#fff5dc",
    }
  );
}

export type SculpturePointCloud = {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
  count: number;
};

type PointBuilder = {
  push: (x: number, y: number, z: number, col: THREE.Color, size?: number) => void;
  rand: () => number;
};

function createSeededRandom(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addRing(
  b: PointBuilder,
  r: number,
  z: number,
  n: number,
  col: THREE.Color,
  size = 1,
  cx = 0,
  cy = 0,
) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + b.rand() * 0.04;
    b.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z, col, size);
  }
}

function addEllipsoid(
  b: PointBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  n: number,
  col: THREE.Color,
  size = 1,
) {
  for (let i = 0; i < n; i += 1) {
    const u = b.rand();
    const v = b.rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const shell = 0.88 + b.rand() * 0.14;
    b.push(
      cx + rx * shell * Math.sin(phi) * Math.cos(theta),
      cy + ry * shell * Math.sin(phi) * Math.sin(theta),
      cz + rz * shell * Math.cos(phi),
      col,
      size,
    );
  }
}

function addLine(
  b: PointBuilder,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  n: number,
  col: THREE.Color,
  size = 1,
  jitter = 0.008,
) {
  for (let i = 0; i < n; i += 1) {
    const t = n <= 1 ? 0.5 : i / (n - 1);
    b.push(
      x0 + (x1 - x0) * t + (b.rand() - 0.5) * jitter,
      y0 + (y1 - y0) * t + (b.rand() - 0.5) * jitter,
      z0 + (z1 - z0) * t + (b.rand() - 0.5) * jitter,
      col,
      size,
    );
  }
}

function addCylinder(
  b: PointBuilder,
  rBottom: number,
  rTop: number,
  z0: number,
  z1: number,
  n: number,
  col: THREE.Color,
  size = 1,
  cx = 0,
  cy = 0,
) {
  for (let i = 0; i < n; i += 1) {
    const t = b.rand();
    const a = b.rand() * Math.PI * 2;
    const r = rBottom + (rTop - rBottom) * t;
    b.push(
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
      z0 + (z1 - z0) * t,
      col,
      size,
    );
  }
}

function addPagodaRoof(
  b: PointBuilder,
  sides: number,
  rOuter: number,
  rInner: number,
  zBase: number,
  zTop: number,
  n: number,
  col: THREE.Color,
  ridgeCol: THREE.Color,
  size = 1,
) {
  // Sweeping concave pagoda roof surface
  const surfCount = Math.floor(n * 0.72);
  for (let i = 0; i < surfCount; i += 1) {
    const seg = Math.floor(b.rand() * sides);
    const edgeT = b.rand();
    const a0 = (seg / sides) * Math.PI * 2;
    const a1 = ((seg + 1) / sides) * Math.PI * 2;
    const u = b.rand(); // 0 = eaves, 1 = apex
    const rBase = rOuter + (rInner - rOuter) * u;
    const x0 = Math.cos(a0) * rBase;
    const y0 = Math.sin(a0) * rBase;
    const x1 = Math.cos(a1) * rBase;
    const y1 = Math.sin(a1) * rBase;
    const x = x0 + (x1 - x0) * edgeT;
    const y = y0 + (y1 - y0) * edgeT;
    // Upturned eaves curve
    const zCurve = Math.pow(u, 0.78) * (zTop - zBase) + Math.pow(1 - u, 3) * 0.032;
    b.push(x, y, zBase + zCurve, col, size);
  }
  // Crisp glowing corner ridges
  const ridgePerSide = Math.max(4, Math.floor((n * 0.28) / sides));
  for (let s = 0; s < sides; s += 1) {
    const a = (s / sides) * Math.PI * 2;
    for (let k = 0; k < ridgePerSide; k += 1) {
      const u = k / (ridgePerSide - 1);
      const r = rOuter * 1.04 + (rInner - rOuter * 1.04) * u;
      const z = zBase + Math.pow(u, 0.75) * (zTop - zBase) + Math.pow(1 - u, 2.8) * 0.045;
      b.push(Math.cos(a) * r, Math.sin(a) * r, z, ridgeCol, size * 1.18);
    }
  }
}

/**
 * Synthesizes a richly sculpted 3D particle point-cloud in normalized coordinates
 * (Z ∈ [0, 1.1], X/Y ∈ [-0.55, 0.55]) for the requested Chinese landmark totem.
 */
export function buildTotemPointCloud(
  meta: ProvinceTotemMeta,
  targetCount: number,
): SculpturePointCloud {
  const rand = createSeededRandom(`${meta.provinceName}:${meta.shape}:${targetCount}`);
  const c1 = new THREE.Color(meta.primaryColor);
  const c2 = new THREE.Color(meta.secondaryColor);
  const c3 = new THREE.Color(meta.accentColor);

  const pos: number[] = [];
  const col: number[] = [];
  const siz: number[] = [];
  const seed: number[] = [];

  const b: PointBuilder = {
    rand,
    push: (x, y, z, color, size = 1) => {
      pos.push(x, y, z);
      const v = 0.9 + rand() * 0.2;
      col.push(
        Math.min(1, color.r * v),
        Math.min(1, color.g * v),
        Math.min(1, color.b * v),
      );
      siz.push(size * (0.85 + rand() * 0.35));
      seed.push(rand());
    },
  };

  const scale = targetCount / 2600;
  const N = (base: number) => Math.max(8, Math.round(base * scale));

  switch (meta.shape) {
    case "temple_heaven": {
      // 3-tier circular marble altar terrace
      addRing(b, 0.52, 0.03, N(180), c3, 1.05);
      addRing(b, 0.44, 0.11, N(160), c3, 1.0);
      addRing(b, 0.36, 0.19, N(150), c3, 1.0);
      addCylinder(b, 0.5, 0.5, 0.01, 0.06, N(120), c3, 0.8);
      // Red/gold circular hall body + 12 colonnade pillars
      addCylinder(b, 0.29, 0.29, 0.2, 0.44, N(240), c2, 0.95);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        addLine(b, Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.2, Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.44, N(12), c3, 1.1);
      }
      // 3 iconic concentric blue glazed eaves roofs
      addPagodaRoof(b, 16, 0.44, 0.28, 0.42, 0.58, N(420), c1, c2, 1.05);
      addPagodaRoof(b, 16, 0.35, 0.2, 0.57, 0.74, N(360), c1, c2, 1.08);
      addPagodaRoof(b, 16, 0.26, 0.04, 0.73, 0.96, N(360), c1, c2, 1.12);
      // Golden finial spire
      addLine(b, 0, 0, 0.94, 0, 0, 1.12, N(55), c2, 1.35);
      addEllipsoid(b, 0, 0, 1.02, 0.045, 0.045, 0.055, N(55), c3, 1.3);
      break;
    }

    case "pearl_tower": {
      // Base halo + iconic 3 diagonal tripod legs
      addRing(b, 0.42, 0.02, N(140), c2, 0.95);
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * Math.PI * 2 + 0.3;
        addLine(b, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.33, N(90), c2, 1.1);
        // 3 vertical core shafts
        addLine(b, Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.04, Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.78, N(110), c3, 1.0);
        // 3 lower mini-spheres on legs
        addEllipsoid(b, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.16, 0.048, 0.048, 0.048, N(65), c1, 1.15);
      }
      // Giant Lower Sphere
      addEllipsoid(b, 0, 0, 0.35, 0.16, 0.16, 0.16, N(520), c1, 1.18);
      addRing(b, 0.18, 0.35, N(90), c3, 1.25);
      // Upper Observation Sphere
      addEllipsoid(b, 0, 0, 0.72, 0.115, 0.115, 0.115, N(380), c1, 1.2);
      addRing(b, 0.135, 0.72, N(70), c2, 1.2);
      // Top Space Capsule & Needle Antenna
      addEllipsoid(b, 0, 0, 0.9, 0.052, 0.052, 0.052, N(130), c3, 1.22);
      addLine(b, 0, 0, 0.92, 0, 0, 1.18, N(120), c3, 1.25);
      break;
    }

    case "canton_tower": {
      // Parametric ruled-surface hyperboloid lattice (小蛮腰!)
      const zMin = 0.03;
      const zMax = 0.94;
      const zWaist = 0.62;
      const strands = 24;
      const ptsPerStrand = N(34);
      for (let s = 0; s < strands; s += 1) {
        const baseAngle = (s / strands) * Math.PI * 2;
        const dir = s % 2 === 0 ? 1 : -1;
        for (let i = 0; i < ptsPerStrand; i += 1) {
          const t = i / (ptsPerStrand - 1);
          const z = zMin + (zMax - zMin) * t;
          const dz = (z - zWaist) / 0.28;
          const rx = 0.072 * Math.sqrt(1 + dz * dz * 1.45);
          const ry = rx * 0.76; // Authentic elliptical waist
          const theta = baseAngle + dir * t * 1.95;
          const colMix = c1.clone().lerp(c2, t);
          b.push(Math.cos(theta) * rx, Math.sin(theta) * ry, z, colMix, 1.05);
        }
      }
      // Glowing horizontal deck rings
      for (let r = 0; r < 8; r += 1) {
        const t = r / 7;
        const z = zMin + (zMax - zMin) * t;
        const dz = (z - zWaist) / 0.28;
        const rx = 0.074 * Math.sqrt(1 + dz * dz * 1.45);
        addRing(b, rx, z, N(48), r === 7 ? c3 : c2, 1.1);
      }
      // Towering needle spire
      addLine(b, 0, 0, zMax, 0, 0, 1.18, N(120), c3, 1.3);
      addEllipsoid(b, 0, 0, 1.18, 0.025, 0.025, 0.025, N(30), c3, 1.5);
      break;
    }

    case "panda": {
      // Unmistakable sculpted 3D sitting Giant Panda + glowing bamboo stalk!
      const white = c1;
      const dark = c2;
      const bamboo = c3;
      // Plump sitting white torso
      addEllipsoid(b, 0, 0, 0.28, 0.25, 0.23, 0.27, N(620), white, 1.12);
      // Iconic black chest/shoulder band
      addCylinder(b, 0.24, 0.22, 0.34, 0.45, N(220), dark, 1.15);
      // Big round adorable white head
      addEllipsoid(b, 0, -0.02, 0.64, 0.21, 0.19, 0.19, N(520), white, 1.15);
      // Round black ears
      addEllipsoid(b, -0.15, 0.01, 0.80, 0.068, 0.055, 0.068, N(110), dark, 1.2);
      addEllipsoid(b, 0.15, 0.01, 0.80, 0.068, 0.055, 0.068, N(110), dark, 1.2);
      // Expressive dark eye patches facing front (-Y)
      addEllipsoid(b, -0.08, -0.19, 0.66, 0.052, 0.028, 0.042, N(75), dark, 1.3);
      addEllipsoid(b, 0.08, -0.19, 0.66, 0.052, 0.028, 0.042, N(75), dark, 1.3);
      // Bright sparkling eyes & nose
      addEllipsoid(b, -0.075, -0.215, 0.668, 0.014, 0.014, 0.014, N(18), bamboo, 1.55);
      addEllipsoid(b, 0.075, -0.215, 0.668, 0.014, 0.014, 0.014, N(18), bamboo, 1.55);
      addEllipsoid(b, 0, -0.215, 0.60, 0.028, 0.02, 0.02, N(28), dark, 1.35);
      // Front arms cradling bamboo
      addEllipsoid(b, -0.22, -0.10, 0.36, 0.08, 0.12, 0.08, N(120), dark, 1.12);
      addEllipsoid(b, 0.22, -0.10, 0.36, 0.08, 0.12, 0.08, N(120), dark, 1.12);
      // Sitting hind legs
      addEllipsoid(b, -0.17, -0.17, 0.11, 0.095, 0.12, 0.085, N(130), dark, 1.12);
      addEllipsoid(b, 0.17, -0.17, 0.11, 0.095, 0.12, 0.085, N(130), dark, 1.12);
      // Glowing emerald bamboo stalk + leaves
      addLine(b, 0.32, -0.14, 0.04, 0.38, -0.12, 0.96, N(140), bamboo, 1.25);
      for (let k = 0; k < 4; k += 1) {
        const bz = 0.44 + k * 0.15;
        const dir = k % 2 === 0 ? 1 : -1;
        addLine(b, 0.35, -0.13, bz, 0.35 + dir * 0.16, -0.14, bz + 0.09, N(28), bamboo, 1.15);
      }
      break;
    }

    case "terracotta": {
      for (let row = 0; row < 3; row++) {
        for (let col = -1; col <= 1; col++) {
          const x = col*.31, y = (row-1)*.30, z = row*.082;
          addCylinder(b, .105, .084, z+.14, z+.45, N(88), c1, .92, x, y);
          addEllipsoid(b, x, y, z+.52, .07, .07, .085, N(52), c2);
          for (const side of [-1, 1]) {
            addLine(b, x+side*.05, y, z+.02, x+side*.05, y, z+.2, N(21), c2);
          }
          addLine(b, x+.13, y, z, x+.13, y, z+.68, N(33), c3);
        }
      }
      break;
    }
    case "pagoda": {
      // 5-tier octagonal classic Chinese pagoda (雷峰塔 / 黄鹤楼)
      addRing(b, 0.44, 0.02, N(120), c2, 1.0);
      const tiers = 5;
      for (let t = 0; t < tiers; t += 1) {
        const frac = t / tiers;
        const z0 = 0.05 + frac * 0.78;
        const zRoofBase = z0 + 0.07;
        const zRoofTop = zRoofBase + 0.09;
        const bodyR = 0.25 * (1 - frac * 0.46);
        const roofR = 0.37 * (1 - frac * 0.44);
        addCylinder(b, bodyR, bodyR * 0.96, z0, zRoofBase, N(115), c2, 0.95);
        addPagodaRoof(b, 8, roofR, bodyR * 0.78, zRoofBase, zRoofTop, N(260), c1, c3, 1.08);
      }
      // Glowing vertical core + bronze spire
      addLine(b, 0, 0, 0.08, 0, 0, 1.14, N(120), c3, 1.3);
      addEllipsoid(b, 0, 0, 0.98, 0.04, 0.04, 0.055, N(45), c3, 1.35);
      break;
    }

    case "potala_peak": {
      // Rugged Himalayan snow mountain backdrop + stepped Potala Palace tiers!
      for (let i = 0; i < N(780); i += 1) {
        const x = (rand() - 0.5) * 0.96;
        const y = (rand() - 0.5) * 0.62 + 0.12;
        const distMain = Math.hypot(x * 1.1, (y - 0.16) * 1.5);
        const distSide = Math.hypot((x + 0.28) * 1.5, (y - 0.1) * 1.8);
        const h =
          Math.max(
            0,
            0.96 * Math.exp(-distMain * distMain * 3.8) +
              0.56 * Math.exp(-distSide * distSide * 5.2),
          ) +
          (Math.sin(x * 14) * Math.cos(y * 12)) * 0.03;
        if (h < 0.04) continue;
        const colMix = h > 0.58 ? c1 : c3.clone().lerp(c1, h / 0.65);
        b.push(x, y, h, colMix, h > 0.7 ? 1.22 : 0.95);
      }
      // Stepped Potala White Palace (lower terraces) & Red Palace (central citadel)
      const tiers = [
        { w: 0.58, d: 0.18, z0: 0.08, z1: 0.28, color: c1 },
        { w: 0.42, d: 0.16, z0: 0.26, z1: 0.46, color: c1 },
        { w: 0.28, d: 0.15, z0: 0.44, z1: 0.66, color: c2 },
      ];
      for (const tier of tiers) {
        for (let i = 0; i < N(290); i += 1) {
          const edge = rand() < 0.75;
          const sx = edge ? (rand() < 0.5 ? (rand() - 0.5) * tier.w : (rand() < 0.5 ? -0.5 : 0.5) * tier.w) : (rand() - 0.5) * tier.w;
          const sy = -0.14 + (rand() - 0.5) * tier.d;
          const sz = tier.z0 + rand() * (tier.z1 - tier.z0);
          b.push(sx, sy, sz, tier.color, 1.1);
        }
        // Golden cornice rim
        addLine(b, -tier.w * 0.5, -0.22, tier.z1, tier.w * 0.5, -0.22, tier.z1, N(40), c3, 1.3);
      }
      break;
    }

    case "ice_crystal": {
      // Sculpted 3D 6-fold dendritic snowflake + diamond ice spire!
      const arms = 6;
      for (let aIdx = 0; aIdx < arms; aIdx += 1) {
        const angle = (aIdx / arms) * Math.PI * 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        // Horizontal crystalline arms at 3 vertical strata
        for (let layer = 0; layer < 3; layer += 1) {
          const lz = 0.24 + layer * 0.26;
          const armLen = 0.42 - layer * 0.08;
          addLine(b, 0, 0, lz, dx * armLen, dy * armLen, lz + 0.04, N(48), c1, 1.15);
          // Dendritic side feathers
          for (const frac of [0.45, 0.72]) {
            const bx = dx * armLen * frac;
            const by = dy * armLen * frac;
            const subLen = armLen * 0.34;
            for (const sgn of [-1, 1]) {
              const sa = angle + sgn * 0.92;
              addLine(
                b,
                bx,
                by,
                lz + 0.02,
                bx + Math.cos(sa) * subLen,
                by + Math.sin(sa) * subLen,
                lz + 0.07,
                N(20),
                c2,
                1.05,
              );
            }
          }
        }
      }
      // Central translucent crystal icicle spire
      addCylinder(b, 0.14, 0.005, 0.04, 1.12, N(460), c2, 1.12);
      addRing(b, 0.34, 0.04, N(90), c3, 1.0);
      break;
    }

    case "karst_peaks": {
      // Dramatic triad of vertical sandstone/karst towers + misty valley rings + waterfall stream
      const peaks = [
        { cx: 0.0, cy: 0.02, rx: 0.15, ry: 0.13, h: 0.96 },
        { cx: -0.28, cy: -0.06, rx: 0.13, ry: 0.12, h: 0.72 },
        { cx: 0.27, cy: 0.08, rx: 0.14, ry: 0.12, h: 0.78 },
        { cx: -0.1, cy: 0.22, rx: 0.11, ry: 0.1, h: 0.56 },
      ];
      for (const pk of peaks) {
        for (let i = 0; i < N(420); i += 1) {
          const u = rand(); // vertical 0..1
          const a = rand() * Math.PI * 2;
          const profile = Math.pow(1 - u, 0.42) * (0.85 + 0.22 * Math.sin(a * 3 + u * 5));
          const x = pk.cx + Math.cos(a) * pk.rx * profile;
          const y = pk.cy + Math.sin(a) * pk.ry * profile;
          const z = 0.03 + u * pk.h;
          const colMix = c1.clone().lerp(c3, Math.pow(u, 1.4));
          b.push(x, y, z, colMix, 1.0 + u * 0.25);
        }
      }
      // Flowing river / cloud sea mist rings around the base
      addRing(b, 0.46, 0.08, N(150), c2, 0.95);
      addRing(b, 0.38, 0.18, N(120), c3, 0.85);
      // Cascading waterfall ribbon down the central cliff
      addLine(b, 0.04, -0.12, 0.72, 0.09, -0.22, 0.04, N(120), c3, 1.35, 0.025);
      break;
    }

    case "ferris_wheel": {
      // Tianjin Eye: Bridge + Dual A-Frame Piers + Giant Spoked Ferris Wheel
      addLine(b, -0.48, 0, 0.06, 0.48, 0, 0.06, N(120), c2, 1.15);
      addLine(b, -0.48, 0.07, 0.06, 0.48, 0.07, 0.06, N(90), c2, 1.0);
      // A-Frame support legs
      for (const side of [-0.07, 0.07]) {
        addLine(b, -0.24, side, 0.06, 0, side, 0.58, N(75), c2, 1.15);
        addLine(b, 0.24, side, 0.06, 0, side, 0.58, N(75), c2, 1.15);
      }
      // Twin circular wheel rims in X-Z plane
      const R = 0.42;
      const cz = 0.58;
      for (let i = 0; i < N(480); i += 1) {
        const a = (i / N(480)) * Math.PI * 2;
        const depthY = i % 2 === 0 ? -0.045 : 0.045;
        b.push(Math.cos(a) * R, depthY, cz + Math.sin(a) * R, c1, 1.18);
      }
      addRing(b, 0.06, cz, N(40), c3, 1.3);
      // 18 radial spokes + 18 glowing cabin gondolas
      const cabins = 18;
      for (let k = 0; k < cabins; k += 1) {
        const a = (k / cabins) * Math.PI * 2;
        const gx = Math.cos(a) * R;
        const gz = cz + Math.sin(a) * R;
        addLine(b, 0, 0, cz, gx, 0, gz, N(26), c1, 0.9);
        addEllipsoid(b, gx, 0, gz, 0.032, 0.038, 0.032, N(22), c3, 1.3);
      }
      break;
    }

    case "great_wall": {
      // Sinuous dragon Great Wall ramparts + towering watchtower beacon
      const segs = N(620);
      for (let i = 0; i < segs; i += 1) {
        const t = i / (segs - 1);
        const x = (t - 0.5) * 0.92;
        const y = Math.sin(t * Math.PI * 2.1) * 0.22;
        const baseZ = 0.06 + Math.sin(t * Math.PI) * 0.24 + Math.cos(t * Math.PI * 3) * 0.05;
        const wallH = 0.16;
        const isCrenel = Math.floor(t * 28) % 2 === 0;
        const topZ = baseZ + wallH + (isCrenel ? 0.04 : 0);
        const side = (rand() < 0.5 ? -1 : 1) * 0.045;
        const z = baseZ + rand() * (topZ - baseZ);
        b.push(x, y + side, z, z > baseZ + wallH * 0.85 ? c3 : c1, 1.08);
      }
      // Hero square beacon watchtower at crest
      const tx = 0.04;
      const ty = 0.04;
      const tz0 = 0.24;
      const tz1 = 0.72;
      for (let i = 0; i < N(560); i += 1) {
        const face = Math.floor(rand() * 4);
        const u = (rand() - 0.5) * 0.26;
        const z = tz0 + rand() * (tz1 - tz0);
        const taper = 1 - ((z - tz0) / (tz1 - tz0)) * 0.16;
        const half = 0.13 * taper;
        const px = face < 2 ? (face === 0 ? -half : half) : u * taper;
        const py = face >= 2 ? (face === 2 ? -half : half) : u * taper;
        b.push(tx + px, ty + py, z, c2.clone().lerp(c1, (z - tz0) / (tz1 - tz0)), 1.1);
      }
      addPagodaRoof(b, 4, 0.2, 0.04, tz1, tz1 + 0.16, N(260), c1, c3, 1.18);
      break;
    }

    case "yurt": {
      // Domed nomadic Yurt + wooden crown skylight (Toono) + swirling grassland wind ribbons
      addCylinder(b, 0.36, 0.36, 0.04, 0.34, N(580), c1, 1.05);
      // Conical dome roof
      for (let i = 0; i < N(720); i += 1) {
        const u = rand(); // 0 = rim, 1 = crown
        const a = rand() * Math.PI * 2;
        const r = 0.37 * (1 - u * 0.72);
        const z = 0.34 + Math.sin(u * Math.PI * 0.5) * 0.32;
        const isRib = Math.abs(Math.sin(a * 12)) < 0.12;
        b.push(Math.cos(a) * r, Math.sin(a) * r, z, isRib ? c3 : c1, isRib ? 1.2 : 1.0);
      }
      addRing(b, 0.11, 0.66, N(90), c3, 1.3);
      // Swirling grassland wind-ribbons around the yurt
      for (let w = 0; w < 3; w += 1) {
        for (let i = 0; i < N(220); i += 1) {
          const t = i / N(220);
          const a = t * Math.PI * 2.5 + (w * Math.PI * 2) / 3;
          const r = 0.44 + Math.sin(t * Math.PI) * 0.12;
          const z = 0.08 + t * 0.52 + Math.sin(a * 3) * 0.04;
          b.push(Math.cos(a) * r, Math.sin(a) * r, z, c2, 1.05);
        }
      }
      break;
    }

    case "sail_ship": {
      // Traditional Chinese sailing vessel with twin billowing ribbed junk sails
      // Hull
      for (let i = 0; i < N(480); i += 1) {
        const t = rand() * 2 - 1; // -1..1 length
        const u = rand(); // height along hull
        const width = (1 - t * t) * 0.14 * (0.45 + 0.55 * u);
        const side = rand() < 0.5 ? -1 : 1;
        const z = 0.06 + u * 0.16 + t * t * 0.1;
        b.push(t * 0.44, side * width, z, c2, 1.05);
      }
      // Twin masts + billowing ribbed sails
      const sails = [
        { mx: -0.06, h: 0.78, w: 0.28, z0: 0.22 },
        { mx: 0.2, h: 0.56, w: 0.2, z0: 0.24 },
      ];
      for (const s of sails) {
        addLine(b, s.mx, 0, 0.14, s.mx, 0, s.z0 + s.h, N(70), c3, 1.2);
        for (let i = 0; i < N(460); i += 1) {
          const u = rand(); // horizontal along sail
          const v = rand(); // vertical 0..1
          const sx = s.mx - s.w * 0.3 + u * s.w * (1 - v * 0.28);
          const sz = s.z0 + v * s.h * 0.88;
          const billow = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.13;
          const isBatten = Math.abs((v * 6) % 1) < 0.08;
          b.push(sx, billow, sz, isBatten ? c3 : c1, isBatten ? 1.2 : 1.02);
        }
      }
      // Ocean ripples
      addRing(b, 0.46, 0.04, N(120), c1, 0.9);
      break;
    }

    case "caldera_peak": {
      // Dramatic mountain volcano / sacred summit with turquoise caldera lake + halo
      for (let i = 0; i < N(1450); i += 1) {
        const a = rand() * Math.PI * 2;
        const r = 0.14 + rand() * 0.4;
        const ridge = 1 + 0.14 * Math.sin(a * 5) + 0.08 * Math.cos(a * 3);
        const slope = Math.max(0, 1 - (r - 0.14) / 0.4);
        const z = 0.04 + Math.pow(slope, 1.15) * 0.68 * ridge;
        b.push(
          Math.cos(a) * r,
          Math.sin(a) * r,
          z,
          z > 0.52 ? c1 : c1.clone().lerp(c3, 1 - slope),
          1.05,
        );
      }
      // Glowing turquoise crater lake inside the caldera
      for (let i = 0; i < N(420); i += 1) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 0.165;
        b.push(Math.cos(a) * r, Math.sin(a) * r, 0.62, c2, 1.2);
      }
      // Sunrise / celestial halo arc behind summit
      addRing(b, 0.22, 0.88, N(120), c3, 1.25);
      break;
    }

    case "garden_bridge": {
      // Jiangnan arched stone moon bridge + reflections + waterside hexagonal pavilion
      for (let i = 0; i < N(720); i += 1) {
        const t = rand() * 2 - 1; // -1..1
        const w = (rand() - 0.5) * 0.16;
        const archZ = 0.06 + Math.cos(t * Math.PI * 0.5) * 0.34;
        const thickness = rand() * 0.055;
        const isRail = Math.abs(w) > 0.065;
        b.push(t * 0.46, w, archZ + (isRail ? 0.06 : -thickness), isRail ? c2 : c1, 1.08);
      }
      // Moon reflection arch beneath water
      for (let i = 0; i < N(220); i += 1) {
        const t = rand() * 2 - 1;
        const z = 0.04;
        const y = Math.cos(t * Math.PI * 0.5) * 0.24 * (rand() < 0.5 ? 1 : -1);
        b.push(t * 0.42, y, z, c1, 0.9);
      }
      // Hexagonal lakeside pavilion at bridge crest
      const px = 0.26;
      const py = 0.16;
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        addLine(b, px + Math.cos(a) * 0.12, py + Math.sin(a) * 0.12, 0.14, px + Math.cos(a) * 0.12, py + Math.sin(a) * 0.12, 0.42, N(18), c2, 1.1);
      }
      // Miniature roof over pavilion
      for (let i = 0; i < N(380); i += 1) {
        const a = rand() * Math.PI * 2;
        const u = rand();
        const r = 0.21 * (1 - u);
        const z = 0.42 + Math.pow(u, 0.72) * 0.26 + Math.pow(1 - u, 3) * 0.04;
        b.push(px + Math.cos(a) * r, py + Math.sin(a) * r, z, c3, 1.15);
      }
      break;
    }

    case "sacred_mountain": {
      // Mount Tai summit + glowing golden stairway + South Heavenly Gate + rising sun!
      for (let i = 0; i < N(1150); i += 1) {
        const x = (rand() - 0.5) * 0.9;
        const y = (rand() - 0.5) * 0.72;
        const d = Math.hypot(x * 1.15, y * 1.35);
        const h = 0.74 * Math.exp(-d * d * 3.2) + 0.06 * Math.sin(x * 10 + y * 8);
        if (h < 0.05) continue;
        b.push(x, y, h, c1.clone().lerp(c3, h / 0.8), 1.05);
      }
      // Illuminated 18-bend stairway up front slope
      addLine(b, 0, -0.36, 0.08, 0, -0.05, 0.72, N(150), c3, 1.35, 0.02);
      // South Heavenly Gate archway at summit
      addLine(b, -0.09, 0, 0.70, -0.09, 0, 0.86, N(30), c3, 1.25);
      addLine(b, 0.09, 0, 0.70, 0.09, 0, 0.86, N(30), c3, 1.25);
      addLine(b, -0.14, 0, 0.86, 0.14, 0, 0.86, N(40), c3, 1.3);
      // Giant rising sun disc hovering behind summit
      addEllipsoid(b, 0.16, 0.22, 0.86, 0.14, 0.03, 0.14, N(280), c2, 1.35);
      break;
    }

    case "palm_island": {
      // Tropical island lagoon + curved coconut palm + 9 radiating arching palm fronds!
      addRing(b, 0.44, 0.04, N(140), c2, 1.0);
      addRing(b, 0.30, 0.06, N(110), c3, 1.05);
      // Curved slender trunk
      const crownX = 0.09;
      const crownY = 0.02;
      const crownZ = 0.78;
      for (let i = 0; i < N(340); i += 1) {
        const t = i / N(340);
        const cx = Math.sin(t * Math.PI * 0.65) * 0.12;
        const cy = Math.sin(t * Math.PI * 0.5) * 0.03;
        const z = 0.06 + t * (crownZ - 0.06);
        const r = 0.045 * (1 - t * 0.45);
        const a = rand() * Math.PI * 2;
        b.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z, c3, 1.05);
      }
      // 9 parabolic feathery palm fronds
      const fronds = 9;
      for (let f = 0; f < fronds; f += 1) {
        const angle = (f / fronds) * Math.PI * 2 + 0.2;
        const len = 0.34 + (f % 2) * 0.07;
        for (let i = 0; i < N(110); i += 1) {
          const t = rand();
          const r = t * len;
          const archZ = crownZ + Math.sin(t * Math.PI * 0.72) * 0.18 - t * t * 0.26;
          const spread = (rand() - 0.5) * 0.075 * Math.sin(t * Math.PI);
          const x = crownX + Math.cos(angle) * r - Math.sin(angle) * spread;
          const y = crownY + Math.sin(angle) * r + Math.cos(angle) * spread;
          b.push(x, y, archZ, c1.clone().lerp(c2, t * 0.4), 1.15);
        }
      }
      // 3 coconuts clustered at crown
      for (let c = 0; c < 3; c += 1) {
        const ca = (c / 3) * Math.PI * 2;
        addEllipsoid(b, crownX + Math.cos(ca) * 0.04, crownY + Math.sin(ca) * 0.04, crownZ - 0.03, 0.032, 0.032, 0.036, N(25), c3, 1.3);
      }
      break;
    }

    case "cliff_pavilion": {
      // Hongyadong multi-tiered glowing cliffside stilted pavilions + lantern steam!
      const levels = 4;
      for (let lv = 0; lv < levels; lv += 1) {
        const z0 = 0.08 + lv * 0.21;
        const z1 = z0 + 0.16;
        const w = 0.54 - lv * 0.07;
        const yOff = -0.14 + lv * 0.08;
        // Stilts & glowing facade windows
        for (let i = 0; i < N(240); i += 1) {
          const x = (rand() - 0.5) * w;
          const z = z0 + rand() * (z1 - z0);
          b.push(x, yOff + (rand() - 0.5) * 0.14, z, i % 3 === 0 ? c3 : c1, 1.12);
        }
        // Upturned timber eaves ridge
        addLine(b, -w * 0.58, yOff - 0.08, z1 + 0.02, w * 0.58, yOff - 0.08, z1 + 0.02, N(55), c2, 1.3);
      }
      // Rising glowing lantern / spicy steam spirals
      for (let s = 0; s < 3; s += 1) {
        for (let i = 0; i < N(110); i += 1) {
          const t = i / N(110);
          const a = t * Math.PI * 3.5 + s * 2.1;
          const r = 0.12 + t * 0.14;
          b.push(Math.cos(a) * r, Math.sin(a) * r, 0.35 + t * 0.72, c3, 1.15);
        }
      }
      break;
    }

    case "peacock_lotus": {
      // Sculpted radiant Yunnan Peacock with 11-plume fanned iridescent tail!
      // Slender curved neck & body
      addEllipsoid(b, 0, -0.06, 0.22, 0.1, 0.14, 0.12, N(220), c2, 1.15);
      addLine(b, 0, -0.12, 0.28, 0, -0.16, 0.54, N(70), c2, 1.25);
      addEllipsoid(b, 0, -0.17, 0.57, 0.045, 0.055, 0.045, N(60), c1, 1.3);
      // 11 radiant fanned tail plumes in the X-Z plane with glowing ocelli eyes!
      const plumes = 11;
      for (let p = 0; p < plumes; p += 1) {
        const frac = p / (plumes - 1);
        const angle = (frac - 0.5) * Math.PI * 0.92; // fan arc
        const len = 0.58 + Math.cos(angle) * 0.22;
        const tx = Math.sin(angle) * len;
        const tz = 0.24 + Math.cos(angle) * len;
        const ty = 0.06 + Math.abs(frac - 0.5) * 0.08;
        addLine(b, 0, 0.02, 0.24, tx, ty, tz, N(75), c1.clone().lerp(c2, 0.35), 1.05, 0.014);
        // Radiant gold/jade ocellus ("peacock eye") at tip
        addEllipsoid(b, tx, ty, tz, 0.045, 0.025, 0.052, N(55), c3, 1.38);
      }
      addRing(b, 0.34, 0.04, N(110), c3, 0.95);
      break;
    }

    case "ancient_arch": {
      // Classical architectural facade / Ruins of St. Paul / Pingyao archway
      const cols = [-0.34, -0.14, 0.14, 0.34];
      for (const cx of cols) {
        addLine(b, cx, 0, 0.04, cx, 0, 0.72, N(85), c1, 1.18);
      }
      // Horizontal entablatures
      for (const hz of [0.06, 0.32, 0.56, 0.72]) {
        const half = hz > 0.65 ? 0.36 : 0.42;
        addLine(b, -half, 0, hz, half, 0, hz, N(95), c3, 1.22);
      }
      // Central grand arch curve
      for (let i = 0; i < N(120); i += 1) {
        const a = (i / N(120)) * Math.PI;
        b.push(Math.cos(a) * 0.14, 0, 0.20 + Math.sin(a) * 0.12, c2, 1.25);
      }
      // Triangular ornate gable pediment + rose emblem
      addLine(b, -0.34, 0, 0.72, 0, 0, 1.02, N(75), c1, 1.22);
      addLine(b, 0.34, 0, 0.72, 0, 0, 1.02, N(75), c1, 1.22);
      addEllipsoid(b, 0, 0, 0.84, 0.06, 0.03, 0.06, N(70), c3, 1.35);
      // Subtle facade body fill
      for (let i = 0; i < N(480); i += 1) {
        const z = 0.06 + rand() * 0.66;
        const x = (rand() - 0.5) * 0.68;
        if (Math.abs(x) < 0.11 && z < 0.28) continue; // leave grand doorway open!
        b.push(x, (rand() - 0.5) * 0.07, z, c1.clone().lerp(c2, 0.35), 0.95);
      }
      break;
    }

    case "dunhuang_ribbon": {
      // Sweeping 3D helical Dunhuang celestial ribbons + Crescent Oasis Moon + Snow Peak
      for (let r = 0; r < 2; r += 1) {
        for (let i = 0; i < N(580); i += 1) {
          const t = i / N(580);
          const a = t * Math.PI * 3.2 + r * Math.PI;
          const rad = 0.16 + Math.sin(t * Math.PI) * 0.26;
          const ribbonW = (rand() - 0.5) * 0.065;
          const x = Math.cos(a) * rad;
          const y = Math.sin(a) * rad;
          const z = 0.12 + t * 0.88 + ribbonW;
          const colMix = c1.clone().lerp(c2, t);
          b.push(x, y, z, colMix, 1.15);
        }
      }
      // Glowing Crescent Moon floating at center-top
      for (let i = 0; i < N(260); i += 1) {
        const a = -Math.PI * 0.65 + (i / N(260)) * Math.PI * 1.45;
        const rOuter = 0.19;
        const r = rOuter - rand() * 0.055 * Math.cos(a * 0.65);
        b.push(Math.cos(a) * r, 0, 0.62 + Math.sin(a) * r, c3, 1.32);
      }
      // Desert dune wave base
      addRing(b, 0.42, 0.05, N(140), c1, 0.95);
      break;
    }
  }

  const count = pos.length / 3;
  return {
    positions: new Float32Array(pos),
    colors: new Float32Array(col),
    sizes: new Float32Array(siz),
    seeds: new Float32Array(seed),
    count,
  };
}
