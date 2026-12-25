"use client";

type MapBreadcrumbProps = {
  appMode: "globe" | "china" | "province" | "transition";
  provinceName: string | null;
  onBackChina: () => void;
};

export default function MapBreadcrumb({
  appMode,
  provinceName,
  onBackChina,
}: MapBreadcrumbProps) {
  if (appMode === "globe") return null;
  return (
    <div className="map-breadcrumb">
      <span className="map-breadcrumb__item">全球</span>
      <span className="map-breadcrumb__sep">/</span>
      {appMode === "province" ? (
        <>
          <button
            type="button"
            className="map-breadcrumb__item map-breadcrumb__item--link"
            onClick={onBackChina}
          >
            中国
          </button>
          <span className="map-breadcrumb__sep">/</span>
          <span className="map-breadcrumb__item map-breadcrumb__item--active">
            {provinceName ?? "省级"}
          </span>
        </>
      ) : (
        <span className="map-breadcrumb__item map-breadcrumb__item--active">
          中国
        </span>
      )}
    </div>
  );
}
