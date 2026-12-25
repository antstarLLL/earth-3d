"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import PhotoGrid from "@/components/PhotoGrid";
import type { VaultPhoto } from "@/components/PhotoPreviewModal";

type CityPhotoVaultProps = {
  visible: boolean;
  provinceName: string | null;
  cityName: string | null;
  visited?: boolean;
  photoCount?: number;
  lastVisit?: string | null;
  photos?: VaultPhoto[];
  onClose: () => void;
};

export default function CityPhotoVault({
  visible,
  provinceName,
  cityName,
  visited,
  photoCount,
  lastVisit,
  photos,
  onClose,
}: CityPhotoVaultProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localPhotos, setLocalPhotos] = useState<VaultPhoto[]>([]);

  useEffect(
    () => () => {
      for (const photo of localPhotos) {
        if (photo.url.startsWith("blob:")) URL.revokeObjectURL(photo.url);
      }
    },
    [localPhotos],
  );

  const mergedPhotos = useMemo(
    () => [...(localPhotos ?? []), ...(photos ?? [])],
    [localPhotos, photos],
  );

  if (!visible || !cityName) return null;
  const hasPhotos = !!mergedPhotos.length;

  const handleImportLocalImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const today = new Date().toISOString().slice(0, 10);
    const imported = files.map((file, idx) => ({
      url: URL.createObjectURL(file),
      title: file.name.replace(/\.[^/.]+$/, "") || `本地图片 ${idx + 1}`,
      date: today,
      location: `${cityName} · 本地导入`,
    }));
    setLocalPhotos((prev) => [...imported, ...prev]);
    event.currentTarget.value = "";
  };

  return (
    <aside className="city-vault">
      <header className="city-vault__head">
        <div>
          <p className="city-vault__eyebrow">CITY PHOTO VAULT</p>
          <h3>{cityName}</h3>
          <p className="city-vault__sub">{provinceName ?? "中国"}</p>
          <span className={`city-vault__status ${visited ? "is-active" : "is-empty"}`}>
            {visited ? "ACTIVE" : "EMPTY"}
          </span>
        </div>
        <button type="button" className="city-vault__close" onClick={onClose}>
          关闭
        </button>
      </header>
      <div className="city-vault__actions">
        <button
          type="button"
          className="city-vault__import-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          导入本地图片
        </button>
        <input
          ref={fileInputRef}
          className="city-vault__file-input"
          type="file"
          accept="image/*"
          multiple
          onChange={handleImportLocalImages}
        />
      </div>
      <section className="city-vault__stats">
        <div>
          <span>Photos</span>
          <strong>{Math.max(photoCount ?? 0, mergedPhotos.length)}</strong>
        </div>
        <div>
          <span>Last Visit</span>
          <strong>{lastVisit ?? "--"}</strong>
        </div>
        <div>
          <span>Locations</span>
          <strong>{hasPhotos ? new Set(mergedPhotos.map((photo) => photo.location)).size : 0}</strong>
        </div>
      </section>
      {hasPhotos ? (
        <PhotoGrid photos={mergedPhotos} />
      ) : (
        <div className="city-vault__empty">
          <p>这里还没有照片记录</p>
          <p>下次旅行后可以把照片存入这个城市仓库</p>
        </div>
      )}
    </aside>
  );
}
