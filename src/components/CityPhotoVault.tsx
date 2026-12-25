"use client";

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
  onPhotos: () => void;
};

export default function CityPhotoVault({
  visible,
  provinceName,
  cityName,
  visited,
  photoCount,
  lastVisit,
  photos = [],
  onPhotos,
  onClose,
}: CityPhotoVaultProps) {
  if (!visible || !cityName) return null;
  const hasPhotos = !!photos.length;

  return (
    <aside className="city-vault">
      <header className="city-vault__head">
        <div>
          <p className="city-vault__eyebrow">城市影像</p>
          <h3>{cityName}</h3>
          <p className="city-vault__sub">{provinceName ?? "中国"}</p>
          <span className={`city-vault__status ${visited ? "is-active" : "is-empty"}`}>
            {visited ? "去过" : "暂无足迹"}
          </span>
        </div>
        <button type="button" className="city-vault__close" onClick={onClose}>
          关闭
        </button>
      </header>
      <div className="city-vault__actions">
        <button type="button" className="city-vault__import-btn" onClick={onPhotos}>
          管理本机照片
        </button>
      </div>
      <section className="city-vault__stats">
        <div>
          <span>照片</span>
          <strong>{Math.max(photoCount ?? 0, photos.length)}</strong>
        </div>
        <div>
          <span>最近到访</span>
          <strong>{lastVisit ?? "--"}</strong>
        </div>
        <div>
          <span>地点</span>
          <strong>{hasPhotos ? new Set(photos.map((photo) => photo.location)).size : 0}</strong>
        </div>
      </section>
      {hasPhotos ? (
        <PhotoGrid photos={photos} />
      ) : (
        <div className="city-vault__empty">
          <p>这里还没有照片记录</p>
          <p>导入后会保存在当前浏览器</p>
        </div>
      )}
    </aside>
  );
}
