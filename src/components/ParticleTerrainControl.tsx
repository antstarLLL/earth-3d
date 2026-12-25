"use client";

import { useCallback } from "react";
import type { ParticleTerrainConfig } from "@/utils/particleTerrainLayer";

type ParticleTerrainControlProps = {
  visible: boolean;
  config: ParticleTerrainConfig;
  onChange: (config: Partial<ParticleTerrainConfig>) => void;
};

const COUNT_PRESETS = [30000, 50000, 80000, 120000, 150000];

export default function ParticleTerrainControl({
  visible,
  config,
  onChange,
}: ParticleTerrainControlProps) {
  const handleCountChange = useCallback(
    (count: number) => {
      onChange({ particleCount: count });
    },
    [onChange],
  );

  const handleHeightChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ heightScale: parseFloat(e.target.value) });
    },
    [onChange],
  );

  const handleOpacityChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ opacity: parseFloat(e.target.value) });
    },
    [onChange],
  );

  const handleAnimationToggle = useCallback(() => {
    onChange({ animationEnabled: !config.animationEnabled });
  }, [config.animationEnabled, onChange]);

  if (!visible) return null;

  return (
    <div className="particle-terrain-control">
      <div className="particle-terrain-control__section">
        <span className="particle-terrain-control__label">粒子数量</span>
        <div className="particle-terrain-control__btns">
          {COUNT_PRESETS.map((count) => (
            <button
              key={count}
              className={`particle-terrain-control__btn ${
                config.particleCount === count ? "particle-terrain-control__btn--active" : ""
              }`}
              onClick={() => handleCountChange(count)}
            >
              {count >= 1000 ? `${count / 1000}k` : count}
            </button>
          ))}
        </div>
      </div>
      <div className="particle-terrain-control__section">
        <span className="particle-terrain-control__label">
          地形高度 {config.heightScale.toFixed(0)}
        </span>
        <input
          type="range"
          className="particle-terrain-control__range"
          min={2}
          max={40}
          step={1}
          value={config.heightScale}
          onChange={handleHeightChange}
        />
      </div>
      <div className="particle-terrain-control__section">
        <span className="particle-terrain-control__label">
          透明度 {config.opacity.toFixed(2)}
        </span>
        <input
          type="range"
          className="particle-terrain-control__range"
          min={0.1}
          max={1}
          step={0.05}
          value={config.opacity}
          onChange={handleOpacityChange}
        />
      </div>
      <div className="particle-terrain-control__section">
        <button
          className={`particle-terrain-control__btn particle-terrain-control__btn--wide ${
            config.animationEnabled ? "particle-terrain-control__btn--active" : ""
          }`}
          onClick={handleAnimationToggle}
        >
          动画 {config.animationEnabled ? "开" : "关"}
        </button>
      </div>
    </div>
  );
}
