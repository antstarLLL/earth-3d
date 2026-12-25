"use client";
import type { CSSProperties } from "react";

type CityPhotoBadgeProps = {
  cityName: string;
  photoCount: number;
  compact?: boolean;
  style?: CSSProperties;
};

export default function CityPhotoBadge({
  cityName,
  photoCount,
  compact,
  style,
}: CityPhotoBadgeProps) {
  return (
    <div
      className={`city-photo-badge ${compact ? "city-photo-badge--compact" : ""}`}
      style={style}
    >
      <span className="city-photo-badge__dot" />
      {!compact ? <span className="city-photo-badge__name">{cityName}</span> : null}
      <span className="city-photo-badge__count">{photoCount}</span>
    </div>
  );
}
