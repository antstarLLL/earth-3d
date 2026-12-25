export const GLOBE_COLORS = {
  defaultCap: "rgba(18, 30, 52, 0.08)",
  defaultSide: "rgba(12, 22, 40, 0.24)",
  defaultStroke: "rgba(232, 198, 130, 0.22)",
  chinaCap: "rgba(232, 198, 130, 0.22)",
  chinaSide: "rgba(186, 146, 78, 0.52)",
  chinaStroke: "rgba(248, 222, 158, 0.86)",
  hoverCap: "rgba(104, 212, 232, 0.34)",
  hoverSide: "rgba(68, 166, 196, 0.54)",
  hoverStroke: "rgba(245, 220, 168, 0.94)",
  selectedCap: "rgba(232, 198, 130, 0.40)",
  selectedSide: "rgba(198, 152, 76, 0.68)",
  selectedStroke: "rgba(255, 244, 214, 0.96)",
} as const;

// Refined celestial mineral hues (slate-teal, cerulean, jade, indigo, antique bronze)
const COUNTRY_HUES = [196, 208, 184, 218, 172, 226, 38, 192, 204, 178, 214];

function hashCountryKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function hslToRgba(h: number, s: number, l: number, a: number): string {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;

  if (hp >= 0 && hp < 1) {
    r = c;
    g = x;
  } else if (hp >= 1 && hp < 2) {
    r = x;
    g = c;
  } else if (hp >= 2 && hp < 3) {
    g = c;
    b = x;
  } else if (hp >= 3 && hp < 4) {
    g = x;
    b = c;
  } else if (hp >= 4 && hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const m = light - c / 2;
  const rr = Math.round((r + m) * 255);
  const gg = Math.round((g + m) * 255);
  const bb = Math.round((b + m) * 255);
  return `rgba(${rr}, ${gg}, ${bb}, ${a})`;
}

export function getCountryPartitionColor(
  iso: string,
): { cap: string; side: string; stroke: string } {
  if (iso === "CN") {
    return {
      cap: GLOBE_COLORS.chinaCap,
      side: GLOBE_COLORS.chinaSide,
      stroke: GLOBE_COLORS.chinaStroke,
    };
  }
  const hash = hashCountryKey(iso || "unknown");
  const baseHue = COUNTRY_HUES[hash % COUNTRY_HUES.length];
  const hueOffset = Math.floor(hash / COUNTRY_HUES.length) % 10;
  const hue = (baseHue + hueOffset) % 360;
  const sat = 22 + (hash % 12);
  const light = 32 + (hash % 10);

  return {
    cap: hslToRgba(hue, sat, light, 0.085),
    side: hslToRgba(
      (hue + 6) % 360,
      Math.min(sat + 6, 36),
      Math.max(light - 10, 20),
      0.2,
    ),
    stroke: "rgba(232, 198, 130, 0.20)",
  };
}

export const GLOBE_ALTITUDE = {
  default: 0.005,
  china: 0.016,
  hover: 0.018,
  selected: 0.022,
} as const;

export const TEXTURE_PATHS = {
  day: "/assets/textures/earth_day_8k.jpg",
  bump: "/assets/textures/earth_bump_4k.jpg",
  night: "/assets/textures/earth_night_8k.jpg",
  clouds: "/assets/textures/earth_clouds_4k.png",
  stars: "/assets/textures/stars_8k.jpg",
} as const;
