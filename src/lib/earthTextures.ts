/**
 * Local earth textures (public/textures/).
 * Re-download: npm run textures:download
 *
 * Attribution:
 * - land.jpg  — Blue Marble style (three-globe / NASA Visible Earth 74218)
 * - clouds.png — Earth clouds (Solar System Scope 2k / NASA 57730)
 * - night.jpg — City lights (three-globe / NASA 55167)
 * - stars.jpg — Starfield (three-globe night-sky)
 */
export const EARTH_TEXTURE_URLS = {
  land: ["/textures/land.jpg"],
  clouds: ["/textures/clouds.png"],
  night: ["/textures/night.jpg"],
  stars: ["/textures/stars.jpg"],
} as const;

export const EARTH_TEXTURE_ATTRIBUTION = {
  land: "https://visibleearth.nasa.gov/images/74218",
  clouds: "https://visibleearth.nasa.gov/images/57730",
  night: "https://visibleearth.nasa.gov/images/55167",
  stars: "Equirectangular starfield",
};
