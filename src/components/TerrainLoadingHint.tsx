"use client";

type TerrainLoadingHintProps = {
  visible: boolean;
  message?: string;
};

export default function TerrainLoadingHint({
  visible,
  message = "加载真实地形图层...",
}: TerrainLoadingHintProps) {
  if (!visible) return null;

  return (
    <div className="terrain-loading-hint">
      <div className="terrain-loading-hint__spinner" />
      <div className="terrain-loading-hint__text">{message}</div>
    </div>
  );
}
