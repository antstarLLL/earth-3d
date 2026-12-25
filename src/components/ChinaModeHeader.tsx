"use client";

import { travelArchive as travelPhotoStore } from "@/lib/travelArchive";
import type { AppMode, MapDisplayMode } from "@/types/province";

type ChinaModeHeaderProps = {
  visible: boolean;
  appMode: AppMode;
  mapDisplayMode: MapDisplayMode;
  provinceName?: string | null;
};

const MODE_SUBTITLE: Record<MapDisplayMode, string> = {
  standard: "青绿山河浮雕 · 江河水脉 · 34 省 3D 粒子星雕",
  terrain: "GPU 实时浮雕着色 · 坡度岩石 · 等高线水系",
  particle: "15 万级 GPU 星尘山河 · 鼠标交互波纹场",
  photo: "金缮足迹光柱 · 时空航线 · 影像档案馆",
};

const STORE_ENTRIES = Object.values(travelPhotoStore);
const VISITED_PROVINCES = STORE_ENTRIES.filter((p) => p.visited).length;
const TOTAL_PHOTOS = STORE_ENTRIES.reduce((sum, p) => sum + (p.photoCount ?? 0), 0);

export default function ChinaModeHeader({
  visible,
  appMode,
  mapDisplayMode,
  provinceName,
}: ChinaModeHeaderProps) {
  if (!visible) return null;

  const isProvince = appMode === "province" && !!provinceName;

  return (
    <div className="china-mode-header">
      <div className="china-mode-header__eyebrow">
        <span>✦</span>
        <span>{isProvince ? "PROVINCE DIORAMA" : "CHINA CARTOGRAPHY"}</span>
      </div>
      <h2>{isProvince ? provinceName : "中国立体版图"}</h2>
      <p>{MODE_SUBTITLE[mapDisplayMode]}</p>

      <div className="china-mode-header__footer">
        <div className="china-mode-header__swatches" aria-hidden="true">
          <span title="华北 · 青黛" style={{ background: "#3b6e9c" }} />
          <span title="华东 · 翡玉" style={{ background: "#2f857b" }} />
          <span title="华中 · 琥珀" style={{ background: "#9c7344" }} />
          <span title="西南 · 紫翠" style={{ background: "#5b559c" }} />
          <span title="西北 · 鎏沙" style={{ background: "#a8834b" }} />
        </div>
        <span className="china-mode-header__stat">
          {VISITED_PROVINCES} 省 · {TOTAL_PHOTOS} 影像
        </span>
      </div>
    </div>
  );
}
