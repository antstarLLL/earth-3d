"use client";

import type { ProvinceMeta } from "@/types/province";

type ProvinceInfoCardProps = {
  province: ProvinceMeta | null;
  visible: boolean;
};

export default function ProvinceInfoCard({
  province,
  visible,
}: ProvinceInfoCardProps) {
  if (!visible || !province) return null;

  return (
    <div className="province-info-card">
      <div className="province-info-card__head">
        <div className="province-info-card__name">{province.name}</div>
        <div className="province-info-card__region">{province.region}</div>
      </div>
      <div className="province-info-card__body">
        <div>
          <div className="province-info-card__label">省会/首府</div>
          <div className="province-info-card__value">{province.capital}</div>
        </div>
        <div>
          <div className="province-info-card__label">人口</div>
          <div className="province-info-card__value">{province.population}</div>
        </div>
        <div>
          <div className="province-info-card__label">面积</div>
          <div className="province-info-card__value">{province.area}</div>
        </div>
        <div className="province-info-card__desc">{province.description}</div>
      </div>
    </div>
  );
}
