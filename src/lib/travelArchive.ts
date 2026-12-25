import catalogue from "@/data/travelPhotoStore.json";

export type TravelPhoto = {
  url: string;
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

export interface PhotoStorage {
  save(file: File): Promise<{ id: string; url: string }>;
  read(id: string): Promise<Blob>;
  remove(id: string): Promise<void>;
}

export interface TravelArchive {
  catalogue: TravelCatalogue;
  storage?: PhotoStorage;
}

export const archive: TravelArchive = { catalogue };
export const travelArchive = archive.catalogue;
