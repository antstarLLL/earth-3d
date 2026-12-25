import * as THREE from "three";
import provinceMeta from "@/data/provinceMeta.json";

/**
 * Celestial Mineral Jade & Lacquer Gold palette (东方矿彩 · 鎏金青玉).
 * Cohesive museum-grade jewel tones engineered for PBR clearcoat + PMREM studio lighting.
 */
export const REGION_PALETTE: Record<
  string,
  { label: string; top: string; side: string; line: string; emissive: string }
> = {
  华北: {
    label: "华北 · 青黛",
    top: "#3b6e9c",
    side: "#1c3959",
    line: "#a8d8ff",
    emissive: "#4f94cf",
  },
  东北: {
    label: "东北 · 霜蓝",
    top: "#357f99",
    side: "#1a4659",
    line: "#9de6f5",
    emissive: "#4db8d4",
  },
  华东: {
    label: "华东 · 翡玉",
    top: "#2f857b",
    side: "#164844",
    line: "#9ef0df",
    emissive: "#48bfa8",
  },
  华中: {
    label: "华中 · 琥珀",
    top: "#9c7344",
    side: "#573d20",
    line: "#f2d39c",
    emissive: "#d49a55",
  },
  华南: {
    label: "华南 · 碧海",
    top: "#2e8b8f",
    side: "#14494f",
    line: "#9cf2f0",
    emissive: "#4ac7c9",
  },
  西南: {
    label: "西南 · 紫翠",
    top: "#5b559c",
    side: "#2d2959",
    line: "#ccc4ff",
    emissive: "#857ee0",
  },
  西北: {
    label: "西北 · 鎏沙",
    top: "#a8834b",
    side: "#5c4524",
    line: "#fae0ae",
    emissive: "#dfb065",
  },
  港澳台: {
    label: "港澳台 · 珊瑚",
    top: "#a85c6b",
    side: "#5c2c38",
    line: "#ffcad4",
    emissive: "#e38496",
  },
};

const FALLBACK = REGION_PALETTE["华东"];

export type ProvinceTone = {
  fill: THREE.Color;
  side: THREE.Color;
  line: THREE.Color;
  border: THREE.Color;
  emissive: THREE.Color;
  sideEmissive: THREE.Color;
  region: string;
};

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 33 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function darken(hex: string, amount: number): THREE.Color {
  const color = new THREE.Color(hex);
  color.multiplyScalar(amount);
  return color;
}

function resolveRegion(provinceName: string): string {
  const meta = provinceMeta[provinceName as keyof typeof provinceMeta] as
    | { region?: string }
    | undefined;
  if (meta?.region) return meta.region;
  if (
    provinceName.includes("香港") ||
    provinceName.includes("澳门") ||
    provinceName.includes("台湾")
  ) {
    return "港澳台";
  }
  return "华东";
}

export function getProvinceTone(provinceName: string): ProvinceTone {
  const region = resolveRegion(provinceName);
  const base = REGION_PALETTE[region] ?? FALLBACK;
  const shift = ((hashName(provinceName) % 9) - 4) * 0.014;
  const fill = new THREE.Color(base.top);
  fill.offsetHSL(shift, 0.02, shift * 0.45);
  const side = new THREE.Color(base.side);
  side.offsetHSL(shift * 0.6, 0.01, -0.02);

  return {
    fill,
    side,
    line: new THREE.Color(base.line),
    border: darken(base.line, 0.68),
    emissive: new THREE.Color(base.emissive),
    sideEmissive: darken(base.emissive, 0.36),
    region,
  };
}

export function getCityTone(provinceName: string, cityName: string, visited: boolean): ProvinceTone {
  const baseTone = getProvinceTone(provinceName || "浙江省");
  const shift = ((hashName(cityName) % 11) - 5) * 0.012;
  const fill = baseTone.fill.clone().offsetHSL(shift, visited ? 0.06 : -0.04, visited ? 0.07 : -0.04);
  const side = baseTone.side.clone().offsetHSL(shift * 0.5, 0, visited ? 0.04 : -0.03);
  const emissive = visited
    ? new THREE.Color("#e8c682")
    : baseTone.emissive.clone().multiplyScalar(0.8);

  return {
    fill,
    side,
    line: visited ? new THREE.Color("#f6dfaa") : baseTone.line.clone(),
    border: baseTone.border.clone(),
    emissive,
    sideEmissive: baseTone.sideEmissive.clone(),
    region: baseTone.region,
  };
}

/** Extrusion depth for sculpted diorama rhythm (visited / photos raise blocks). */
export function getProvinceDepth(options: {
  visited?: boolean;
  photoCount?: number;
  region?: string;
}): number {
  const photoBoost = Math.min(options.photoCount ?? 0, 120) / 120;
  const visitedBoost = options.visited ? 0.045 : 0;
  const regionBoost =
    options.region === "西南" || options.region === "西北"
      ? 0.032
      : options.region === "华南" || options.region === "华东"
        ? 0.015
        : 0;
  return 0.145 + visitedBoost + photoBoost * 0.065 + regionBoost;
}

export const PROVINCE_INTERACTION = {
  hoverFill: new THREE.Color("#5fcce0"),
  hoverSide: new THREE.Color("#296a80"),
  hoverLine: new THREE.Color("#f5dca8"),
  hoverEmissive: new THREE.Color("#68d4e8"),
  selectedFill: new THREE.Color("#e8c682"),
  selectedSide: new THREE.Color("#8f6d34"),
  selectedLine: new THREE.Color("#fff5dc"),
  selectedEmissive: new THREE.Color("#f2c978"),
  visitedBoost: 1.14,
  dimFill: new THREE.Color("#141c2f"),
  dimSide: new THREE.Color("#0b101d"),
  dimLine: new THREE.Color("#485b7a"),
} as const;
