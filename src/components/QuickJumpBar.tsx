"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AppMode } from "@/types/province";
import type { SearchableCountry } from "@/components/GlobeScene";
import AtlasIcon from "./AtlasIcon";
import provinceMeta from "@/data/provinceMeta.json";
import { travelArchive as travelPhotoStore, useArchiveVersion } from "@/lib/travelArchive";

type QuickJumpBarProps = {
  appMode: AppMode;
  countries: SearchableCountry[];
  onSelectCountryKey: (countryKey: string) => void;
  onSelectProvinceName: (provinceName: string) => void;
  onEnterChina: () => void;
};

const FEATURED_COUNTRIES = [
  { key: "CN", label: "中国", highlight: true },
  { key: "JP", label: "日本" },
  { key: "FR", label: "法国" },
  { key: "IS", label: "冰岛" },
  { key: "EG", label: "埃及" },
  { key: "US", label: "美国" },
];

const allProvinces = () => Object.values(provinceMeta).map((item) => {
  const store = travelPhotoStore[item.name as keyof typeof travelPhotoStore];
  return {
    name: item.name,
    capital: item.capital,
    region: item.region,
    visited: !!store?.visited,
    photoCount: store?.photoCount ?? 0,
  };
});

export default function QuickJumpBar({
  appMode,
  countries,
  onSelectCountryKey,
  onSelectProvinceName,
  onEnterChina,
}: QuickJumpBarProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        (appMode === "globe" || appMode === "china")
      ) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (e.key === "Escape" && open) {
        setOpen(false);
        setQuery("");
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appMode, open]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const countryResults = useMemo(() => {
    if (appMode !== "globe") return [];
    if (!normalizedQuery) {
      const featured = countries.filter((c) =>
        ["CN", "JP", "FR", "IS", "GB", "US", "AU", "EG", "BR", "IT"].includes(c.isoA2),
      );
      return featured.slice(0, 8);
    }
    return countries
      .filter(
        (c) =>
          c.nameZh.toLowerCase().includes(normalizedQuery) ||
          c.nameEn.toLowerCase().includes(normalizedQuery) ||
          c.sculpture?.includes(normalizedQuery) ||
          c.isoA2.toLowerCase().includes(normalizedQuery),
      )
      .slice(0, 8);
  }, [appMode, countries, normalizedQuery]);

  useArchiveVersion();
  const provinceResults = (() => {
    if (appMode !== "china") return [];
    const provinces = allProvinces();
    if (!normalizedQuery) {
      return [...provinces]
        .sort((a, b) => Number(b.visited) - Number(a.visited) || b.photoCount - a.photoCount)
        .slice(0, 8);
    }
    return provinces.filter(
      (p) =>
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.capital.toLowerCase().includes(normalizedQuery) ||
        p.region.toLowerCase().includes(normalizedQuery),
    ).slice(0, 8);
  })();

  if (appMode !== "globe" && appMode !== "china") return null;

  return (
    <div
      ref={wrapRef}
      className={`quick-jump ${appMode === "china" ? "quick-jump--compact" : ""}`}
    >
      <div className={`quick-jump__bar ${open ? "is-open" : ""}`}>
        <span className="quick-jump__icon" aria-hidden="true">
          <AtlasIcon name="search" />
        </span>
        <input
          ref={inputRef}
          type="text"
          className="quick-jump__input"
          value={query}
          placeholder={appMode === "globe" ? "搜索国家、地区或地标" : "搜索省份或省会"}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
        />
        {query ? (
          <button
            type="button"
            className="quick-jump__clear"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="清空搜索"
          >
            ✕
          </button>
        ) : (
          <kbd className="quick-jump__kbd">/</kbd>
        )}
      </div>

      {open && (
        <div className="quick-jump__dropdown">
          {appMode === "globe" && !normalizedQuery && (
            <div className="quick-jump__chips">
              {FEATURED_COUNTRIES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`quick-jump__chip ${item.highlight ? "is-gold" : ""}`}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    if (item.key === "CN") onEnterChina();
                    else onSelectCountryKey(item.key);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className="quick-jump__list">
            {appMode === "globe" ? (
              countryResults.length ? (
                countryResults.map((c) => (
                  <button
                    key={c.countryKey}
                    type="button"
                    className="quick-jump__item"
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                      if (c.isoA2 === "CN" || c.countryKey === "CN") onEnterChina();
                      else onSelectCountryKey(c.countryKey);
                    }}
                  >
                    <span className="quick-jump__item-main">
                      <strong>{c.nameZh}</strong>
                      <em>{c.nameEn}</em>
                    </span>
                    <span className="quick-jump__item-tag">
                      {c.isoA2 === "CN" ? "进入中国" : c.sculpture ?? c.region}
                    </span>
                  </button>
                ))
              ) : (
                <div className="quick-jump__empty">未找到匹配地点</div>
              )
            ) : provinceResults.length ? (
              provinceResults.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="quick-jump__item"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    onSelectProvinceName(p.name);
                  }}
                >
                  <span className="quick-jump__item-main">
                    <strong>{p.name}</strong>
                    <em>{p.capital} · {p.region}</em>
                  </span>
                  <span className={`quick-jump__item-tag ${p.visited ? "is-visited" : ""}`}>
                    {p.visited ? `${p.photoCount} 张照片` : "前往定位"}
                  </span>
                </button>
              ))
            ) : (
              <div className="quick-jump__empty">未找到匹配省份</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
