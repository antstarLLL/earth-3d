import { travelArchive as store, type TravelPhoto } from "@/lib/travelArchive";
import { getProvinceTotemMeta } from "./totemSculptures";
import { isLandmark, type LandmarkProvince } from "./landmarkStops";
import type { ProvinceFeature } from "./createProvinceMesh";
import { getScenicArtworkUrl } from "./photoArtwork";

export type FilmPhoto = TravelPhoto;
export type FilmShot = {
  province: LandmarkProvince;
  caption: string;
  date: string;
  photo: FilmPhoto | null;
};

export function photosFor(province: LandmarkProvince): FilmPhoto[] {
  const entry = store[province];
  return Object.values(entry?.cities ?? {}).flatMap(city => city.photos ?? [])
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function makeShot(province: LandmarkProvince): FilmShot {
  const entry = store[province];
  const photos = photosFor(province);
  // Prefer personal images to sample catalogue entries without a local file.
  const photo = photos.find(item => item.localId) ?? photos[0] ?? null;
  const title = getProvinceTotemMeta(province).title;
  const caption = province === "广东省" ? "广州塔 · 珠江夜色" :
    province === "浙江省" ? "西湖夕照" : title;
  return { province, caption, date: photo?.date || entry?.lastVisit || "", photo };
}

export function initialShots(): FilmShot[] {
  const shots = Object.entries(store).flatMap(([name, entry]) =>
    entry.visited && isLandmark(name) ? [makeShot(name)] : []);
  return shots.length ? shots.sort(chronological) : [makeShot("山东省")];
}

export function chronological(a: FilmShot, b: FilmShot) {
  return (a.date || "9999").localeCompare(b.date || "9999");
}

// GeoJSON exterior rings in the atlas have mixed winding. Test containment
// in lon/lat, subtracting holes without relying on spherical winding.
export function locatePhoto(features: ProvinceFeature[], lng: number, lat: number) {
  function inside(ring: number[][]) {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, y] = ring[i], [x0, y0] = ring[j];
      if ((y > lat) !== (y0 > lat) && lng < (x0 - x) * (lat - y) / (y0 - y) + x) hit = !hit;
    }
    return hit;
  }
  for (const { geometry, properties } of features) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    const name = properties?.name;
    if (isLandmark(name) && polygons.some(([outer, ...holes]) => inside(outer) && !holes.some(inside))) {
      return name;
    }
  }
  return null;
}

export type FilmStill = { image: HTMLImageElement; illustration: boolean };
export async function loadStill(shot: FilmShot): Promise<FilmStill | null> {
  const image = new Image();
  const { photo, province } = shot;
  if (photo && (photo.url.startsWith("blob:") || /^\/(?!\/)/.test(photo.url))) {
    image.src = photo.url;
    try {
      await image.decode();
      return { image, illustration: false };
    } catch { /* The archive may only have a catalogue entry. */ }
  }
  image.src = getScenicArtworkUrl(photo?.title || shot.caption, photo?.location || province, shot.date);
  try {
    await image.decode();
    return { image, illustration: true };
  } catch {
    return null;
  }
}
