"use client";
import type { CSSProperties } from "react";

type ProvincePhotoBadgeProps = {
  name: string;
  photoCount: number;
  compact?: boolean;
  dotOnly?: boolean;
  style?: CSSProperties;
};

export default function ProvincePhotoBadge({
  name,
  photoCount,
  compact,
  dotOnly,
  style,
}: ProvincePhotoBadgeProps) {
  return (
    <div
      className={`province-photo-badge ${compact ? "province-photo-badge--compact" : ""} ${dotOnly ? "province-photo-badge--dot-only" : ""}`}
      style={style}
    >
      <span className="province-photo-badge__dot" />
      {!compact && !dotOnly ? (
        <>
          <span className="province-photo-badge__name">{name}</span>
          <span className="province-photo-badge__count">{photoCount} Photos</span>
        </>
      ) : !dotOnly ? (
        <span className="province-photo-badge__count">{photoCount}</span>
      ) : null}
    </div>
  );
}
