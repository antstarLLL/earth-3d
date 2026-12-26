import { useEffect, useState, useSyncExternalStore } from "react";
import catalogue from "@/data/travelPhotoStore.json";
import {
  exportLocalPhotoBackup,
  listLocalPhotoRecords,
  parseLocalPhotoBackup,
  prepareLocalPhoto,
  readLocalPhoto,
  removeLocalPhoto,
  writeLocalPhotos,
  type LocalPhotoPlacement,
  type LocalPhotoRecord,
  type PreparedLocalPhoto,
} from "@/lib/localPhotos";

export type TravelPhoto = {
  url: string;
  localId?: string;
  title: string;
  date: string;
  location: string;
  coordinates?: { lng: number; lat: number };
};

type Visit = {
  adcode: string;
  visited: boolean;
  photoCount: number;
  lastVisit: string | null;
  cover: string | null;
};

export type CityArchive = Visit & { photos: TravelPhoto[] };
export type ProvinceArchive = Visit & {
  cityCount: number;
  cities: Record<string, CityArchive>;
};
export type TravelCatalogue = Record<string, ProvinceArchive>;

type LocalPhoto = TravelPhoto & {
  localId: string;
  fileName: string;
  province: string;
  city: string;
};

const seed: TravelCatalogue = catalogue;
export const travelArchive: TravelCatalogue = { ...seed };

const listeners = new Set<() => void>();
const thumbnailUrls = new Map<string, string>();
let records: LocalPhotoRecord[] = [];
let localPhotos: LocalPhoto[] = [];
let version = 0;
let initialization: Promise<void> | undefined;
let pendingWrites = Promise.resolve();
let channel: BroadcastChannel | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Updates the shared catalogue while keeping the original seed entries intact.
function updateCatalogue(next: LocalPhotoRecord[]) {
  const affected = new Set(records.map((record) => record.province));
  const nextIds = new Set(next.map((record) => record.id));
  for (const [id, url] of thumbnailUrls) {
    if (!nextIds.has(id)) {
      URL.revokeObjectURL(url);
      thumbnailUrls.delete(id);
    }
  }
  for (const province of affected) {
    if (seed[province]) travelArchive[province] = seed[province];
    else delete travelArchive[province];
  }

  records = next.sort((a, b) => b.date.localeCompare(a.date) || b.importedAt - a.importedAt);
  const newProvinces = new Map<string, ProvinceArchive>();
  const newCities = new Set<CityArchive>();
  localPhotos = records.map((record) => {
    let url = thumbnailUrls.get(record.id);
    if (!url) {
      url = URL.createObjectURL(record.thumbnail);
      thumbnailUrls.set(record.id, url);
    }
    const photo: LocalPhoto = {
      url,
      title: record.title,
      fileName: record.fileName,
      date: record.date,
      location: `${record.province} · ${record.city}`,
      localId: record.id,
      province: record.province,
      city: record.city,
    };

    const month = record.date.slice(0, 7);
    const baseProvince = seed[record.province];
    let province = newProvinces.get(record.province);
    if (!province) {
      province = {
        adcode: record.provinceCode,
        visited: true,
        photoCount: baseProvince?.photoCount ?? 0,
        cityCount: Object.values(baseProvince?.cities ?? {}).filter((city) => city.visited).length,
        lastVisit: baseProvince?.lastVisit ?? null,
        cover: baseProvince?.cover ?? url,
        cities: { ...baseProvince?.cities },
      };
      newProvinces.set(record.province, province);
      travelArchive[record.province] = province;
    }
    province.photoCount += 1;
    if (!province.lastVisit || month > province.lastVisit) province.lastVisit = month;

    let city = province.cities[record.city];
    if (!city || !newCities.has(city)) {
      if (!city?.visited) province.cityCount += 1;
      city = {
        adcode: city?.adcode || record.cityCode,
        visited: true,
        photoCount: city?.photoCount ?? 0,
        lastVisit: city?.lastVisit ?? null,
        cover: city?.cover ?? url,
        photos: [...(city?.photos ?? [])],
      };
      newCities.add(city);
      province.cities[record.city] = city;
    }
    city.photoCount += 1;
    if (!city.lastVisit || month > city.lastVisit) city.lastVisit = month;
    city.photos.push(photo);
    return photo;
  });

  version += 1;
  for (const listener of listeners) listener();
}

function enqueue<T>(change: () => Promise<T>): Promise<T> {
  const job = pendingWrites.then(change);
  pendingWrites = job.then(() => undefined, () => undefined);
  return job;
}

export function loadLocalPhotos() {
  if (initialization) return initialization;
  if (!channel && typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel("earth-3d-photos");
    channel.onmessage = () => {
      void enqueue(async () => updateCatalogue(await listLocalPhotoRecords())).catch(() => {});
    };
  }
  initialization = enqueue(async () => updateCatalogue(await listLocalPhotoRecords())).catch((error) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

export function useArchiveVersion() {
  useEffect(() => {
    void loadLocalPhotos().catch(() => {});
  }, []);
  return useSyncExternalStore(subscribe, () => version, () => 0);
}

export function getLocalPhotos(): readonly LocalPhoto[] {
  return localPhotos;
}

async function saveLocalPhotos(files: readonly File[], placement: LocalPhotoPlacement) {
  await loadLocalPhotos();
  const accepted: PreparedLocalPhoto[] = [];
  const rejected: string[] = [];
  for (const file of files) {
    try {
      accepted.push(await prepareLocalPhoto(file, placement));
    } catch (error) {
      rejected.push(`${file.name}：${error instanceof Error ? error.message : "无法读取图片。"}`);
    }
  }
  if (accepted.length) {
    await enqueue(async () => {
      await writeLocalPhotos(accepted);
      updateCatalogue([...records, ...accepted.map(({ record }) => record)]);
      channel?.postMessage("changed");
    });
  }
  return { saved: accepted.length, rejected };
}

async function deleteLocalPhoto(id: string) {
  await loadLocalPhotos();
  await enqueue(async () => {
    await removeLocalPhoto(id);
    updateCatalogue(records.filter((record) => record.id !== id));
    channel?.postMessage("changed");
  });
}

export async function downloadArchiveBackup(): Promise<number> {
  await loadLocalPhotos();
  const bundle = await exportLocalPhotoBackup();
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tiangshu-travel-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return bundle.count;
}

export async function restoreArchiveBackup(file: File): Promise<{ imported: number; skipped: number }> {
  await loadLocalPhotos();
  const existingIds = new Set(records.map((r) => r.id));
  const { accepted, skipped } = await parseLocalPhotoBackup(file, existingIds);
  if (accepted.length) {
    await enqueue(async () => {
      await writeLocalPhotos(accepted);
      updateCatalogue([...records, ...accepted.map(({ record }) => record)]);
      channel?.postMessage("changed");
    });
  }
  return { imported: accepted.length, skipped };
}

export const archive = {
  catalogue: travelArchive,
  storage: { save: saveLocalPhotos, read: readLocalPhoto, remove: deleteLocalPhoto },
};

export function useLocalPhotoSource(photo: Pick<TravelPhoto, "url" | "localId"> | undefined): string | undefined {
  const id = photo?.localId;
  const [original, setOriginal] = useState<{ id: string; url: string }>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    let url: string | undefined;
    void readLocalPhoto(id).then((file) => {
      if (!active) return;
      url = URL.createObjectURL(file);
      setOriginal({ id, url });
    }).catch(() => {});
    return () => {
      active = false;
      if (url) {
        URL.revokeObjectURL(url);
        setOriginal((current) => current?.url === url ? undefined : current);
      }
    };
  }, [id]);
  return id && original?.id === id ? original.url : photo?.url;
}
