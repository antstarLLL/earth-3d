const COLOR_STOPS: { t: number; r: number; g: number; b: number }[] = [
  { t: 0.00, r: 0x06 / 255, g: 0x23 / 255, b: 0x33 / 255 },
  { t: 0.12, r: 0x10 / 255, g: 0x4a / 255, b: 0x61 / 255 },
  { t: 0.25, r: 0x1f / 255, g: 0x4a / 255, b: 0x2e / 255 },
  { t: 0.40, r: 0x4f / 255, g: 0x72 / 255, b: 0x38 / 255 },
  { t: 0.55, r: 0x9e / 255, g: 0x8f / 255, b: 0x51 / 255 },
  { t: 0.70, r: 0x94 / 255, g: 0x6b / 255, b: 0x40 / 255 },
  { t: 0.85, r: 0x70 / 255, g: 0x5c / 255, b: 0x47 / 255 },
  { t: 0.95, r: 0x85 / 255, g: 0x7d / 255, b: 0x76 / 255 },
  { t: 1.00, r: 0xde / 255, g: 0xd8 / 255, b: 0xcc / 255 },
];

export function getTerrainColor(height: number): { r: number; g: number; b: number } {
  const h = height < 0 ? 0 : height > 1 ? 1 : height;
  const stops = COLOR_STOPS;
  if (h <= stops[0].t) return { r: stops[0].r, g: stops[0].g, b: stops[0].b };
  if (h >= stops[stops.length - 1].t) {
    const last = stops[stops.length - 1];
    return { r: last.r, g: last.g, b: last.b };
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (h >= a.t && h <= b.t) {
      const t = (h - a.t) / (b.t - a.t);
      const s = t * t * (3 - 2 * t);
      return {
        r: a.r + (b.r - a.r) * s,
        g: a.g + (b.g - a.g) * s,
        b: a.b + (b.b - a.b) * s,
      };
    }
  }
  const last = stops[stops.length - 1];
  return { r: last.r, g: last.g, b: last.b };
}
