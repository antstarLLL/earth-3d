"use client";

import type { FallbackLevel } from "@/utils/terrainAssetResolver";

type TerrainFallbackNoticeProps = {
  visible: boolean;
  fallbackLevel: FallbackLevel | null;
  fallbackMessage?: string | null;
};

export default function TerrainFallbackNotice({
  visible,
  fallbackLevel,
  fallbackMessage,
}: TerrainFallbackNoticeProps) {
  if (!visible || !fallbackMessage || fallbackLevel === "maptiler") {
    return null;
  }

  return (
    <div className="terrain-fallback-notice">
      <div className="terrain-fallback-notice__icon">
        {fallbackLevel === "naturalearth" ? "🗺️" : "📐"}
      </div>
      <div className="terrain-fallback-notice__text">{fallbackMessage}</div>
    </div>
  );
}
