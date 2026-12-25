import * as THREE from "three";

export type MapThemeId = "terrain-diorama" | "neon";

export interface MapTheme {
  id: MapThemeId;
  label: string;
  background: string;
  backgroundHex: number;
  terrainLow: string;
  terrainMid: string;
  terrainHigh: string;
  terrainSnow: string;
  water: string;
  waterHex: number;
  border: string;
  borderHex: number;
  hover: string;
  hoverHex: number;
  selected: string;
  selectedHex: number;
  photo: string;
  photoHex: number;
  glow: string;
  glowHex: number;
  labelColor: string;
  labelText: string;
  fogColor: string;
  fogHex: number;
  fogDensity: number;
  uiPanelBg: string;
  uiBorder: string;
  uiTextPrimary: string;
  uiTextSecondary: string;
  uiAccent: string;
  uiAccentGold: string;
  terrainMaterial: {
    lowColor: THREE.Color;
    midColor: THREE.Color;
    highColor: THREE.Color;
    snowColor: THREE.Color;
    waterColor: THREE.Color;
    emissiveColor: THREE.Color;
    emissiveIntensity: number;
    roughness: number;
    metalness: number;
    hillshadeStrength: number;
    contourStrength: number;
  };
  lights: {
    directionalColor: number;
    directionalIntensity: number;
    directionalPosition: [number, number, number];
    ambientColor: number;
    ambientIntensity: number;
    rimColor: number;
    rimIntensity: number;
    rimPosition: [number, number, number];
  };
}

const dioramaColors = {
  background: "#02060b",
  terrainLow: "#1f4a2e",
  terrainMid: "#4a7040",
  terrainHigh: "#9e9878",
  terrainSnow: "#e8e2cc",
  water: "#2ca6c8",
  border: "rgba(118,234,255,0.70)",
  hover: "#60d7ff",
  selected: "#f2c15d",
  photo: "#ffcc66",
  glow: "#3ae0ff",
  labelColor: "rgba(201,215,217,0.55)",
  labelText: "#c9d7d9",
  fogColor: "#030a10",
  uiPanelBg: "rgba(5,9,12,0.72)",
  uiBorder: "rgba(180,210,200,0.18)",
  uiTextPrimary: "#f3f7f2",
  uiTextSecondary: "#9fb4aa",
  uiAccent: "#42dfff",
  uiAccentGold: "#f2c15d",
};

export const mapThemes: Record<MapThemeId, MapTheme> = {
  "terrain-diorama": {
    id: "terrain-diorama",
    label: "地形沙盘",
    ...dioramaColors,
    backgroundHex: 0x02060b,
    waterHex: 0x2ca6c8,
    borderHex: 0x76eaff,
    hoverHex: 0x60d7ff,
    selectedHex: 0xf2c15d,
    photoHex: 0xffcc66,
    glowHex: 0x3ae0ff,
    fogHex: 0x030a10,
    fogDensity: 0.028,
    terrainMaterial: {
      lowColor: new THREE.Color("#1f4a2e"),
      midColor: new THREE.Color("#4a7040"),
      highColor: new THREE.Color("#9e9878"),
      snowColor: new THREE.Color("#e8e2cc"),
      waterColor: new THREE.Color("#2ca6c8"),
      emissiveColor: new THREE.Color("#081a10"),
      emissiveIntensity: 0.10,
      roughness: 0.78,
      metalness: 0.02,
      hillshadeStrength: 0.78,
      contourStrength: 0.10,
    },
    lights: {
      directionalColor: 0xf0e0c8,
      directionalIntensity: 1.55,
      directionalPosition: [-4, -5, 8],
      ambientColor: 0x3a4a38,
      ambientIntensity: 0.32,
      rimColor: 0x5ad0ff,
      rimIntensity: 0.50,
      rimPosition: [3, 4, 2],
    },
  },
  neon: {
    id: "neon",
    label: "科幻霓虹",
    background: "#040b1a",
    backgroundHex: 0x040b1a,
    terrainLow: "#0a1e38",
    terrainMid: "#1a3a5e",
    terrainHigh: "#3a6a8e",
    terrainSnow: "#8ab8e0",
    water: "#00c8ff",
    waterHex: 0x00c8ff,
    border: "rgba(80,200,255,0.6)",
    borderHex: 0x50c8ff,
    hover: "#00e8ff",
    hoverHex: 0x00e8ff,
    selected: "#4fc3ff",
    selectedHex: 0x4fc3ff,
    photo: "#4fc3ff",
    photoHex: 0x4fc3ff,
    glow: "#00c8ff",
    glowHex: 0x00c8ff,
    labelColor: "rgba(120,200,255,0.8)",
    labelText: "#78c8ff",
    fogColor: "#040b1a",
    fogHex: 0x040b1a,
    fogDensity: 0.04,
    uiPanelBg: "rgba(4,11,26,0.78)",
    uiBorder: "rgba(80,200,255,0.2)",
    uiTextPrimary: "#e0f0ff",
    uiTextSecondary: "#7aafdf",
    uiAccent: "#00c8ff",
    uiAccentGold: "#4fc3ff",
    terrainMaterial: {
      lowColor: new THREE.Color("#0a1e38"),
      midColor: new THREE.Color("#1a3a5e"),
      highColor: new THREE.Color("#3a6a8e"),
      snowColor: new THREE.Color("#8ab8e0"),
      waterColor: new THREE.Color("#00c8ff"),
      emissiveColor: new THREE.Color("#051525"),
      emissiveIntensity: 0.18,
      roughness: 0.88,
      metalness: 0.04,
      hillshadeStrength: 0.55,
      contourStrength: 0.08,
    },
    lights: {
      directionalColor: 0x56d7ff,
      directionalIntensity: 1.04,
      directionalPosition: [280, -160, 360],
      ambientColor: 0x8bbfff,
      ambientIntensity: 0.72,
      rimColor: 0x00c8ff,
      rimIntensity: 0.3,
      rimPosition: [-180, 120, 220],
    },
  },
};

export const defaultThemeId: MapThemeId = "terrain-diorama";

export function getTheme(id: MapThemeId): MapTheme {
  return mapThemes[id] ?? mapThemes[defaultThemeId];
}
