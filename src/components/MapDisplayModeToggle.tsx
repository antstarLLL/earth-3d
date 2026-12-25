"use client";

import { useCallback } from "react";
import type { MapDisplayMode } from "@/types/province";

type MapDisplayModeToggleProps = {
  currentMode: MapDisplayMode;
  onModeChange: (mode: MapDisplayMode) => void;
  visible: boolean;
};

const MODE_OPTIONS: {
  mode: MapDisplayMode;
  label: string;
  code: string;
  keyHint: string;
}[] = [
  { mode: "standard", label: "玉雕沙盘", code: "STD", keyHint: "1" },
  { mode: "terrain", label: "立体浮雕", code: "DEM", keyHint: "2" },
  { mode: "particle", label: "星尘粒子", code: "PTC", keyHint: "3" },
  { mode: "photo", label: "足迹光柱", code: "LOG", keyHint: "4" },
];

export default function MapDisplayModeToggle({
  currentMode,
  onModeChange,
  visible,
}: MapDisplayModeToggleProps) {
  const handleClick = useCallback(
    (mode: MapDisplayMode) => {
      if (mode !== currentMode) {
        onModeChange(mode);
      }
    },
    [currentMode, onModeChange],
  );

  if (!visible) return null;

  return (
    <div className="map-display-mode-toggle" role="tablist" aria-label="地图展示模式">
      <div className="map-display-mode-toggle__group">
        {MODE_OPTIONS.map(({ mode, label, code, keyHint }) => {
          const active = currentMode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              className={`map-display-mode-toggle__btn ${
                active ? "map-display-mode-toggle__btn--active" : ""
              }`}
              data-mode={mode}
              onClick={() => handleClick(mode)}
              title={`切换到${label} (快捷键 ${keyHint})`}
            >
              <span className="map-display-mode-toggle__icon">{code}</span>
              <span className="map-display-mode-toggle__label">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
