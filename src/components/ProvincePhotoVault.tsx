"use client";

import { useMemo, useState } from "react";
import PhotoGrid from "@/components/PhotoGrid";
import { travelArchive as travelPhotoStore, useArchiveVersion } from "@/lib/travelArchive";
import { resolveProvinceAdcodeValue } from "@/lib/provinceAdcodes";

type ProvincePhotoVaultProps = {
  provinceName: string | null;
  visible: boolean;
  onClose: () => void;
  onPhotos: () => void;
  onEnterProvinceMap?: (payload: { provinceName: string; adcode: string }) => void;
};

type StoreCity = {
  name: string;
  adcode?: string;
  visited?: boolean;
  photoCount: number;
  lastVisit?: string | null;
  photos: Array<{
    url: string;
    title: string;
    date: string;
    location: string;
  }>;
};

type StoreCityRaw = {
  adcode?: string;
  visited?: boolean;
  photoCount?: number;
  lastVisit?: string | null;
  photos?: Array<{
    url: string;
    title: string;
    date: string;
    location: string;
  }>;
};

export default function ProvincePhotoVault({
  provinceName,
  visible,
  onClose,
  onPhotos,
  onEnterProvinceMap,
}: ProvincePhotoVaultProps) {
  const [activeCity, setActiveCity] = useState<string>("全部");
  const [timelineFilter, setTimelineFilter] = useState<string>("全部时间");
  const [sortBy, setSortBy] = useState<"latest" | "earliest">("latest");
  useArchiveVersion();
  const provinceData = provinceName ? travelPhotoStore[provinceName] : null;
  const cities = useMemo(() => {
    const raw = provinceData?.cities;
    if (!raw) return [] as StoreCity[];
    if (Array.isArray(raw)) {
      return raw as unknown as StoreCity[];
    }
    return Object.entries(raw as Record<string, StoreCityRaw>).map(([name, value]) => ({
      name,
      adcode: value?.adcode,
      visited: value?.visited,
      photoCount: value?.photoCount ?? 0,
      lastVisit: value?.lastVisit ?? null,
      photos: value?.photos ?? [],
    }));
  }, [provinceData]);
  const safeCity = activeCity === "全部" || cities.some((city) => city.name === activeCity)
    ? activeCity
    : "全部";
  const scopedPhotos = useMemo(() => {
    if (!provinceData || !cities.length) return [];
    if (safeCity === "全部") return cities.flatMap((c) => c.photos ?? []);
    return cities.find((c) => c.name === safeCity)?.photos ?? [];
  }, [cities, provinceData, safeCity]);
  const timelineOptions = useMemo(() => {
    const set = new Set<string>();
    for (const photo of scopedPhotos) {
      const month = photo.date?.slice(0, 7);
      if (month) set.add(month);
    }
    return ["全部时间", ...Array.from(set).sort().reverse()];
  }, [scopedPhotos]);
  const safeTimeline = timelineOptions.includes(timelineFilter)
    ? timelineFilter
    : "全部时间";
  const photos = useMemo(() => {
    const filtered =
      safeTimeline === "全部时间"
        ? scopedPhotos
        : scopedPhotos.filter((photo) => photo.date?.startsWith(safeTimeline));
    return [...filtered].sort((a, b) => {
      if (sortBy === "latest") return b.date.localeCompare(a.date);
      return a.date.localeCompare(b.date);
    });
  }, [safeTimeline, scopedPhotos, sortBy]);

  const resolvedAdcode = useMemo(() => {
    if (!provinceName) return "";
    return resolveProvinceAdcodeValue(
      provinceName,
      undefined,
      (provinceData as { adcode?: string } | null)?.adcode,
    );
  }, [provinceData, provinceName]);

  if (!visible || !provinceName) return null;

  return (
    <aside className="province-vault">
      <header className="province-vault__head">
        <div>
          <p className="province-vault__eyebrow">旅行记录</p>
          <h3>{provinceName}</h3>
          <span className={`province-vault__status ${provinceData?.visited ? "is-active" : "is-empty"}`}>
            {provinceData?.visited ? "去过" : "暂无足迹"}
          </span>
        </div>
        <button type="button" className="province-vault__close" onClick={onClose}>
          关闭
        </button>
      </header>
      {onEnterProvinceMap && resolvedAdcode ? (
        <div className="province-vault__enter-wrap">
          <button
            type="button"
            className="province-vault__enter-btn"
            onClick={() =>
              onEnterProvinceMap({
                provinceName,
                adcode: resolvedAdcode,
              })
            }
          >
            查看城市地图
          </button>
          <button className="province-vault__enter-btn" onClick={onPhotos}>管理本机照片</button>
        </div>
      ) : null}

      <section className="province-vault__stats">
        <div><span>照片</span><strong>{provinceData?.photoCount ?? 0}</strong></div>
        <div><span>城市</span><strong>{cities.filter(city => city.visited).length}</strong></div>
        <div><span>最近到访</span><strong>{provinceData?.lastVisit ?? "--"}</strong></div>
      </section>

      {provinceData?.visited ? (
        <>
          <div className="province-vault__tabs">
            <button
              type="button"
              className={safeCity === "全部" ? "is-active" : ""}
              onClick={() => setActiveCity("全部")}
            >
              全部
            </button>
            {cities.map((city) => (
              <button
                key={city.name}
                type="button"
                className={safeCity === city.name ? "is-active" : ""}
                onClick={() => setActiveCity(city.name)}
              >
                {city.name}
              </button>
            ))}
          </div>
          <div className="province-vault__filters">
            <label>
              时间线
              <select
                value={safeTimeline}
                onChange={(event) => setTimelineFilter(event.target.value)}
              >
                {timelineOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              排序
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as "latest" | "earliest")}
              >
                <option value="latest">最新优先</option>
                <option value="earliest">最早优先</option>
              </select>
            </label>
          </div>
          <PhotoGrid photos={photos} />
        </>
      ) : (
        <div className="province-vault__empty">这里还没有旅行照片。</div>
      )}
    </aside>
  );
}
