"use client";

import AtlasIcon from "./AtlasIcon";
import type { CountryPanelInfo } from "@/types/country";

type CountryInfoCardProps = {
  country: CountryPanelInfo | null;
  visible: boolean;
  onClose?: () => void;
};

export default function CountryInfoCard({
  country,
  visible,
  onClose,
}: CountryInfoCardProps) {
  if (!visible || !country) return null;

  const code = country.isoA2 === "--" ? "" : country.isoA2;
  return (
    <div className="country-info-card">
      <div className="country-info-card__head">
        {country.flag ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={country.flag}
            alt=""
            className="country-info-card__flag"
            width={44}
            height={28}
          />
        ) : (
          <div className="country-info-card__flag country-info-card__flag--placeholder">
            {code || <AtlasIcon name="rose" />}
          </div>
        )}
        <div className="country-info-card__titles">
          <div className="country-info-card__name-zh">{country.nameZh}</div>
          <div className="country-info-card__name-en">
            {country.nameEn}{code && ` · ${code}`}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            className="country-info-card__close"
            onClick={onClose}
            aria-label="关闭国家卡片"
          >
            ✕
          </button>
        )}
      </div>
      {country.sculpture && <div className="country-sculpture">
        <AtlasIcon name="rose" /><strong>{country.sculpture}</strong><span>粒子地标</span>
      </div>}
      {country.region !== "暂无数据" && <div className="country-info-card__body">
        <div>
          <div className="country-info-card__label">首都</div>
          <div className="country-info-card__value">{country.capital}</div>
        </div>
        <div>
          <div className="country-info-card__label">大洲</div>
          <div className="country-info-card__value">{country.region}</div>
        </div>
        <div className="country-info-card__value--wide">
          <div className="country-info-card__label">人口</div>
          <div className="country-info-card__value is-mono">{country.population}</div>
        </div>
        <div className="country-info-card__value--wide">
          <div className="country-info-card__label">国土面积</div>
          <div className="country-info-card__value is-mono">{country.area}</div>
        </div>
      </div>}
    </div>
  );
}
