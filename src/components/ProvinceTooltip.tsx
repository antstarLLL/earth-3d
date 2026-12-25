"use client";

type ProvinceTooltipProps = {
  visible: boolean;
  name: string;
  visited?: boolean;
  photoCount?: number;
  cityCount?: number;
  lastVisit?: string | null;
  x: number;
  y: number;
};

export default function ProvinceTooltip({
  visible,
  name,
  visited,
  photoCount,
  cityCount,
  lastVisit,
  x,
  y,
}: ProvinceTooltipProps) {
  if (!visible) return null;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const clampedX = Math.max(110, Math.min(vw - 110, x));
  const clampedY = Math.max(40, Math.min(vh - 86, y));

  return (
    <div
      className="china-province-tooltip"
      style={{
        left: clampedX,
        top: clampedY,
      }}
    >
      <div className="china-province-tooltip__head">
        <strong>{name}</strong>
        <span className={`china-province-tooltip__dot ${visited ? "is-visited" : ""}`} />
      </div>
      {visited ? (
        <div className="china-province-tooltip__meta">
          <span>{photoCount ?? 0} 影像</span>
          <span>{cityCount ?? 0} 城</span>
          <span>{lastVisit ?? "--"}</span>
        </div>
      ) : (
        <div className="china-province-tooltip__meta">
          <span>点击展开省份档案</span>
        </div>
      )}
    </div>
  );
}
