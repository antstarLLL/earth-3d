"use client";

import { getProvinceSpecialties } from "@/data/provinceSpecialties";

type ProvinceSpecialtyFloatProps = {
  visible: boolean;
  provinceName: string;
  x: number;
  y: number;
};

export default function ProvinceSpecialtyFloat({
  visible,
  provinceName,
  x,
  y,
}: ProvinceSpecialtyFloatProps) {
  if (!visible || !provinceName) return null;
  const items = getProvinceSpecialties(provinceName);
  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const clampedX = Math.max(120, Math.min(vw - 120, x));
  const clampedY = Math.max(195, Math.min(vh - 90, y));

  return (
    <div
      key={provinceName}
      className="province-specialty-float"
      style={{ left: clampedX, top: clampedY }}
      aria-hidden="true"
    >
      <div className="province-specialty-float__title">
        <span>✦</span>
        <strong>
          {provinceName.replace(/省|市|自治区|特别行政区|壮族|回族|维吾尔/g, "")}
        </strong>
        <span>风物志</span>
      </div>
      <div className="province-specialty-float__list">
        {items.map((item, index) => (
          <div
            key={`${item.name}-${index}`}
            className="province-specialty-float__chip"
            style={{ animationDelay: `${index * 0.06}s` }}
          >
            <span className="province-specialty-float__icon">{item.icon}</span>
            <span className="province-specialty-float__meta">
              <em>{item.kind}</em>
              <strong>{item.name}</strong>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
