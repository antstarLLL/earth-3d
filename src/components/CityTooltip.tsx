"use client";

type CityTooltipProps = {
  visible: boolean;
  name: string;
  visited?: boolean;
  photoCount?: number;
  lastVisit?: string | null;
  x: number;
  y: number;
};

export default function CityTooltip({
  visible,
  name,
  visited,
  photoCount,
  lastVisit,
  x,
  y,
}: CityTooltipProps) {
  if (!visible) return null;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const clampedX = Math.max(100, Math.min(vw - 100, x));
  const clampedY = Math.max(76, Math.min(vh - 60, y));

  return (
    <div
      className="city-tooltip"
      style={{
        left: clampedX,
        top: clampedY,
      }}
    >
      <strong>{name}</strong>
      {visited ? (
        <div className="city-tooltip__meta">
          <span>{photoCount ?? 0} 影像</span>
          <span>{lastVisit ?? "--"}</span>
        </div>
      ) : (
        <div className="city-tooltip__meta">
          <span>点击查看或导入影像</span>
        </div>
      )}
    </div>
  );
}
