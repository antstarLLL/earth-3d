"use client";

import { useEffect, useRef } from "react";
import type { ProvinceMeta } from "@/types/province";
import { animatePopupIn, animatePopupOut } from "@/utils/animationManager";

type ProvinceInfoPopupProps = {
  province: ProvinceMeta | null;
  visible: boolean;
};

export default function ProvinceInfoPopup({
  province,
  visible,
}: ProvinceInfoPopupProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cardRef.current) return;
    if (visible && province) {
      animatePopupIn(cardRef.current);
      return;
    }
    animatePopupOut(cardRef.current);
  }, [province, visible]);

  if (!province) return null;

  return (
    <div
      ref={cardRef}
      className="province-popup"
      style={{ pointerEvents: visible ? "auto" : "none" }}
    >
      <div className="province-popup__head">
        <div>
          <h3 className="province-popup__title">{province.name}</h3>
          <div className="province-popup__tag">已选中</div>
        </div>
      </div>
      <div className="province-popup__grid">
        <div>
          <span className="province-popup__label">省会</span>
          <p className="province-popup__value">{province.capital}</p>
        </div>
        <div>
          <span className="province-popup__label">地区</span>
          <p className="province-popup__value">{province.region}</p>
        </div>
        <div>
          <span className="province-popup__label">人口</span>
          <p className="province-popup__value">{province.population}</p>
        </div>
        <div>
          <span className="province-popup__label">面积</span>
          <p className="province-popup__value">{province.area}</p>
        </div>
        <div>
          <span className="province-popup__label">GDP</span>
          <p className="province-popup__value">{province.gdp ?? "数据待补充"}</p>
        </div>
        <div>
          <span className="province-popup__label">简称</span>
          <p className="province-popup__value">{province.abbr ?? "暂无"}</p>
        </div>
      </div>
      <p className="province-popup__desc">{province.description}</p>
    </div>
  );
}
