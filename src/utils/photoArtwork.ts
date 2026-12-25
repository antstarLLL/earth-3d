/**
 * Generates curated, gallery-grade scenic postcard SVG data URLs for travel
 * photo entries whose static image files are not yet populated locally.
 * Real uploaded/blob URLs or valid local images still render unmodified.
 */

type ScenePalette = {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  orb: string;
  orbGlow: string;
  ridgeFar: string;
  ridgeNear: string;
  water: string;
  accent: string;
  motif: "pagoda" | "coast" | "mountain" | "skyline";
};

function resolvePalette(title: string, location: string): ScenePalette {
  const key = `${title} ${location}`;
  if (key.includes("西湖") || key.includes("日落") || key.includes("湖")) {
    return {
      skyTop: "#13172b",
      skyMid: "#3c2948",
      skyLow: "#cf7a63",
      orb: "#ffe2a8",
      orbGlow: "#f59d70",
      ridgeFar: "#272442",
      ridgeNear: "#15182c",
      water: "#1f243d",
      accent: "#f2c982",
      motif: "pagoda",
    };
  }
  if (key.includes("灵隐") || key.includes("秋")) {
    return {
      skyTop: "#161d29",
      skyMid: "#39313f",
      skyLow: "#c48458",
      orb: "#f7dba7",
      orbGlow: "#d98856",
      ridgeFar: "#2d2838",
      ridgeNear: "#181924",
      water: "#1a202d",
      accent: "#e8b974",
      motif: "pagoda",
    };
  }
  if (key.includes("海") || key.includes("栈桥") || key.includes("青岛") || key.includes("舟山")) {
    return {
      skyTop: "#0a1526",
      skyMid: "#19344c",
      skyLow: "#5b92a8",
      orb: "#f6e8c8",
      orbGlow: "#7fd4e6",
      ridgeFar: "#152b40",
      ridgeNear: "#0c1b2b",
      water: "#122c42",
      accent: "#79d8ee",
      motif: "coast",
    };
  }
  if (key.includes("城") || key.includes("外滩") || key.includes("深圳") || key.includes("广州")) {
    return {
      skyTop: "#090f20",
      skyMid: "#1b2747",
      skyLow: "#3d5478",
      orb: "#f5dca8",
      orbGlow: "#78c8e6",
      ridgeFar: "#141f38",
      ridgeNear: "#0b1224",
      water: "#0e1930",
      accent: "#e8c682",
      motif: "skyline",
    };
  }
  return {
    skyTop: "#0c1424",
    skyMid: "#1e324a",
    skyLow: "#607d8b",
    orb: "#f5dca8",
    orbGlow: "#a4c8d8",
    ridgeFar: "#1b2d42",
    ridgeNear: "#101c2c",
    water: "#142436",
    accent: "#e8c682",
    motif: "mountain",
  };
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildMotifSvg(motif: ScenePalette["motif"], accent: string): string {
  if (motif === "pagoda") {
    return `
      <g transform="translate(268, 134)" fill="#0d1020">
        <path d="M18 0 L24 10 L12 10 Z"/>
        <path d="M10 12 L26 12 L29 19 L7 19 Z"/>
        <path d="M8 21 L28 21 L32 29 L4 29 Z"/>
        <path d="M6 31 L30 31 L35 41 L1 41 Z"/>
        <rect x="12" y="41" width="12" height="14"/>
      </g>
      <path d="M0 192 Q90 176 172 184 T360 182 L360 240 L0 240 Z" fill="#0d1122" opacity="0.65"/>
      <ellipse cx="180" cy="198" rx="76" ry="3.2" fill="${accent}" opacity="0.42"/>
      <ellipse cx="180" cy="208" rx="48" ry="2.2" fill="${accent}" opacity="0.28"/>
    `;
  }
  if (motif === "coast") {
    return `
      <path d="M40 188 L195 188 L195 193 L40 193 Z" fill="#0b1522"/>
      <rect x="74" y="193" width="3" height="14" fill="#0b1522"/>
      <rect x="116" y="193" width="3" height="14" fill="#0b1522"/>
      <rect x="158" y="193" width="3" height="14" fill="#0b1522"/>
      <path d="M188 172 L208 172 L212 180 L184 180 Z" fill="#0b1522"/>
      <rect x="191" y="180" width="14" height="8" fill="#0b1522"/>
      <path d="M0 206 Q90 199 180 206 T360 204" stroke="${accent}" stroke-width="1.2" fill="none" opacity="0.35"/>
      <path d="M0 218 Q90 212 180 218 T360 216" stroke="${accent}" stroke-width="1" fill="none" opacity="0.22"/>
    `;
  }
  if (motif === "skyline") {
    return `
      <g fill="#0b1224">
        <rect x="46" y="138" width="16" height="54"/>
        <rect x="68" y="118" width="20" height="74"/>
        <rect x="96" y="144" width="14" height="48"/>
        <rect x="122" y="102" width="18" height="90"/>
        <polygon points="131,84 134,102 128,102"/>
        <rect x="242" y="128" width="18" height="64"/>
        <rect x="268" y="114" width="22" height="78"/>
        <rect x="296" y="140" width="16" height="52"/>
      </g>
      <g fill="${accent}" opacity="0.55">
        <rect x="73" y="126" width="3" height="3"/><rect x="80" y="126" width="3" height="3"/>
        <rect x="73" y="136" width="3" height="3"/><rect x="128" y="116" width="4" height="3"/>
        <rect x="275" y="124" width="4" height="3"/><rect x="275" y="134" width="4" height="3"/>
      </g>
    `;
  }
  return `
    <path d="M0 194 L72 140 L126 168 L194 118 L256 162 L314 134 L360 176 L360 240 L0 240 Z" fill="#0c1524" opacity="0.72"/>
    <path d="M174 132 L194 118 L212 134 L196 128 Z" fill="#fff5e4" opacity="0.45"/>
  `;
}

const artworkCache = new Map<string, string>();

export function getScenicArtworkUrl(title: string, location: string, date?: string): string {
  const cacheKey = `${title}|${location}|${date ?? ""}`;
  const cached = artworkCache.get(cacheKey);
  if (cached) return cached;

  const palette = resolvePalette(title, location);
  const safeTitle = escapeXml(title || "星图足迹");
  const safeLocation = escapeXml(location || "中国");
  const safeDate = escapeXml(date ?? "");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="360" height="240">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${palette.skyTop}"/>
        <stop offset="56%" stop-color="${palette.skyMid}"/>
        <stop offset="100%" stop-color="${palette.skyLow}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="54%" r="42%">
        <stop offset="0%" stop-color="${palette.orbGlow}" stop-opacity="0.72"/>
        <stop offset="55%" stop-color="${palette.orbGlow}" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="${palette.orbGlow}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${palette.water}"/>
        <stop offset="100%" stop-color="#070b15"/>
      </linearGradient>
    </defs>
    <rect width="360" height="240" fill="url(#sky)"/>
    <rect width="360" height="240" fill="url(#glow)"/>
    <g fill="#fff8e8" opacity="0.65">
      <circle cx="48" cy="34" r="1.2"/><circle cx="112" cy="24" r="0.9"/>
      <circle cx="242" cy="30" r="1.4"/><circle cx="308" cy="46" r="1"/>
      <circle cx="276" cy="20" r="0.8"/><circle cx="84" cy="54" r="0.8"/>
    </g>
    <circle cx="180" cy="128" r="24" fill="${palette.orb}" opacity="0.94"/>
    <path d="M0 164 Q64 134 128 154 T258 148 T360 160 L360 240 L0 240 Z" fill="${palette.ridgeFar}" opacity="0.86"/>
    <path d="M0 180 Q76 156 154 174 T360 170 L360 240 L0 240 Z" fill="${palette.ridgeNear}"/>
    <rect x="0" y="186" width="360" height="54" fill="url(#water)"/>
    ${buildMotifSvg(palette.motif, palette.accent)}
    <rect x="10" y="10" width="340" height="220" rx="6" fill="none" stroke="${palette.accent}" stroke-opacity="0.22" stroke-width="0.9"/>
    <text x="20" y="30" fill="${palette.accent}" font-family="serif" font-size="9" letter-spacing="2.4" opacity="0.85">TIANSHU ARCHIVE</text>
    <text x="340" y="30" text-anchor="end" fill="#fff5e6" font-family="monospace" font-size="9" opacity="0.62">${safeDate}</text>
    <text x="20" y="218" fill="#fff7ea" font-family="sans-serif" font-size="11.5" font-weight="600" opacity="0.9">${safeTitle}</text>
    <text x="340" y="218" text-anchor="end" fill="${palette.accent}" font-family="sans-serif" font-size="9.5" opacity="0.78">${safeLocation}</text>
  </svg>`;

  const url = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  artworkCache.set(cacheKey, url);
  return url;
}
