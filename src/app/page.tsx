"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import ActionHint from "@/components/ActionHint";
import BottomActionHint from "@/components/BottomActionHint";
import type { ChinaMapSceneHandle } from "@/components/ChinaMapScene";
import ChinaModeHeader from "@/components/ChinaModeHeader";
import CityPhotoVault from "@/components/CityPhotoVault";
import CountryInfoCard from "@/components/CountryInfoCard";
import type {
  GlobeSceneHandle,
  GlobeTelemetry,
  SearchableCountry,
} from "@/components/GlobeScene";
import MapBreadcrumb from "@/components/MapBreadcrumb";
import MapDisplayModeToggle from "@/components/MapDisplayModeToggle";
import SkyControls from "@/components/SkyControls";
import { originalSky } from "@/utils/mapAtmosphere";
import SeasonPicker, { type MapSeason } from "@/components/SeasonPicker";
import QuickJumpBar from "@/components/QuickJumpBar";
import TerrainLegend from "@/components/TerrainLegend";
import TransitionVeil from "@/components/TransitionVeil";
import type {
  ProvinceCityMapSceneHandle,
  CityVaultSelection,
} from "@/components/ProvinceCityMapScene";
import ProvincePhotoVault from "@/components/ProvincePhotoVault";
import type { CountrySelection, CountryPanelInfo } from "@/types/country";
import type { AppMode, MapDisplayMode, ProvinceMeta } from "@/types/province";
import type { GlobeLightingMode } from "@/utils/globeShaders";
import type { TotemDisplayMode } from "@/utils/provinceParticleTotems";
import type { ProvinceTotemMeta } from "@/utils/totemSculptures";
import { isLandmark } from "@/utils/landmarkStops";
import { resolveProvinceAdcodeValue } from "@/lib/provinceAdcodes";
import { travelArchive as travelPhotoStore } from "@/lib/travelArchive";
import { downloadTravelFootprintPoster } from "@/utils/posterGenerator";

const GlobeScene = dynamic(() => import("@/components/GlobeScene"), { ssr: false });
const ChinaMapScene = dynamic(() => import("@/components/ChinaMapScene"), { ssr: false });
const ProvinceCityMapScene = dynamic(
  () => import("@/components/ProvinceCityMapScene"),
  { ssr: false },
);

const CHINA_ENTRY = { label: "跃迁至中国立体版图", dragon: true };

function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;
}

function formatLng(lng: number): string {
  return `${Math.abs(lng).toFixed(1)}°${lng >= 0 ? "E" : "W"}`;
}

export default function Home() {
  const globeRef = useRef<GlobeSceneHandle | null>(null);
  const chinaMapRef = useRef<ChinaMapSceneHandle | null>(null);
  const provinceMapRef = useRef<ProvinceCityMapSceneHandle | null>(null);

  const [appMode, setAppMode] = useState<AppMode>("globe");
  const [mapDisplayMode, setMapDisplayMode] = useState<MapDisplayMode>("standard");
  const [lightingMode, setLightingMode] = useState<GlobeLightingMode>("cinematic");
  const [autoRotate, setAutoRotate] = useState(true);
  const [bloomEnabled, setBloomEnabled] = useState(true);
  const [totemMode, setTotemMode] = useState<TotemDisplayMode>("all");
  const [dragonVisible, setDragonVisible] = useState(true);
  const [season, setSeason] = useState<MapSeason>("original");
  const [flying, setFlying] = useState(false);
  const [scenicTourActive, setScenicTourActive] = useState(false);
  const [filmOpen, setFilmOpen] = useState(false);
  const [travelReplayActive, setTravelReplayActive] = useState(false);
  const [sky, setSky] = useState(originalSky);
  const [utcHourOffset, setUtcHourOffset] = useState(0);
  const [showOceanCurrents, setShowOceanCurrents] = useState(true);
  const [activeTotem, setActiveTotem] = useState<ProvinceTotemMeta | null>(null);
  const [telemetry, setTelemetry] = useState<GlobeTelemetry>({
    lat: 28,
    lng: 102,
    altitude: 2.28,
  });
  const [searchableCountries, setSearchableCountries] = useState<SearchableCountry[]>([]);

  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedCountryInfo, setSelectedCountryInfo] =
    useState<CountryPanelInfo | null>(null);
  const [selectedProvince, setSelectedProvince] = useState<ProvinceMeta | null>(null);
  const [selectedProvinceName, setSelectedProvinceName] = useState<string | null>(null);
  const [selectedProvinceAdcode, setSelectedProvinceAdcode] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<CityVaultSelection | null>(null);
  const [selectedCityName, setSelectedCityName] = useState<string | null>(null);
  const [currentProvinceName, setCurrentProvinceName] = useState<string | null>(null);
  const [cityPhotoVaultVisible, setCityPhotoVaultVisible] = useState(false);
  const [transition, setTransition] = useState(CHINA_ENTRY);
  const [revealingChina, setRevealingChina] = useState(false);

  const handleMapDisplayModeChange = useCallback((mode: MapDisplayMode) => {
    setMapDisplayMode(mode);
    chinaMapRef.current?.setMapDisplayMode(mode);
    provinceMapRef.current?.setMapDisplayMode(mode);
  }, []);

  const handleHover = useCallback((iso: string | null) => {
    setHoveredCountry(iso);
  }, []);

  const enterChinaMode = useCallback(async () => {
    if (appMode !== "globe") return;
    setTransition(CHINA_ENTRY);
    setAppMode("transition");
    const approach = globeRef.current?.enterChinaMode() ?? Promise.resolve();
    const entry = chinaMapRef.current?.enterChinaMode(approach, () => setRevealingChina(true));
    await (entry ?? approach);
    setAppMode("china");
    setRevealingChina(false);
  }, [appMode]);

  const exitChinaMode = useCallback(async () => {
    if (appMode !== "china" && appMode !== "province") return;
    setScenicTourActive(false);
    setTravelReplayActive(false);
    setActiveTotem(null);
    if (appMode === "province") {
      await provinceMapRef.current?.exitProvinceMode();
    }
    setTransition({ label: "返回寰宇星图", dragon: false });
    setAppMode("transition");
    await Promise.all([
      chinaMapRef.current?.exitChinaMode(),
      globeRef.current?.exitChinaMode(),
    ]);
    setSelectedProvince(null);
    setSelectedProvinceName(null);
    setSelectedProvinceAdcode(null);
    setSelectedCity(null);
    setSelectedCityName(null);
    setCurrentProvinceName(null);
    setCityPhotoVaultVisible(false);
    setMapDisplayMode("standard");
    setAppMode("globe");
  }, [appMode]);

  const enterProvinceCityMap = useCallback(
    async ({ provinceName, adcode }: { provinceName: string; adcode: string }) => {
      if (appMode !== "china") return;
      setScenicTourActive(false);
      setTravelReplayActive(false);
      setActiveTotem(null);
      setTransition({ label: `进入 ${provinceName} 立体沙盘`, dragon: false });
      setCurrentProvinceName(provinceName);
      setSelectedProvinceName(provinceName);
      setSelectedProvinceAdcode(adcode);
      setSelectedCity(null);
      setSelectedCityName(null);
      setCityPhotoVaultVisible(false);
      setAppMode("transition");
      try {
        const provinceScene = await new Promise<ProvinceCityMapSceneHandle>(
          (resolve, reject) => {
            let attempts = 0;
            const waitForMount = () => {
              if (provinceMapRef.current) {
                resolve(provinceMapRef.current);
                return;
              }
              attempts += 1;
              if (attempts >= 120) {
                reject(new Error("省级场景挂载超时"));
                return;
              }
              requestAnimationFrame(waitForMount);
            };
            waitForMount();
          },
        );
        await provinceScene.enterProvinceCityMap({
          provinceName,
          adcode,
        });
        setAppMode("province");
      } catch (error) {
        console.error("[province] enterProvinceCityMap failed:", error);
        setCurrentProvinceName(null);
        setSelectedProvinceAdcode(null);
        setAppMode("china");
      }
    },
    [appMode],
  );

  const exitProvinceCityMap = useCallback(async () => {
    if (appMode !== "province") return;
    setTransition({ label: "返回中国版图", dragon: false });
    setAppMode("transition");
    await provinceMapRef.current?.exitProvinceCityMap();
    setSelectedCity(null);
    setSelectedCityName(null);
    setCityPhotoVaultVisible(false);
    setAppMode("china");
    setCurrentProvinceName(null);
    setSelectedProvinceAdcode(null);
  }, [appMode]);

  const handleSelect = useCallback(
    async (selection: CountrySelection) => {
      setSelectedCountry(selection.countryKey);
      setSelectedCountryInfo(selection.info);
      if (selection.info.isoA2 === "CN" || selection.countryKey === "CN") {
        await enterChinaMode();
      }
    },
    [enterChinaMode],
  );

  // Global keyboard shortcuts: 1-4 display modes, R reset camera, Escape step back
  useEffect(() => {
    if (flying || filmOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }

      if (appMode === "china" || appMode === "province") {
        if (event.key === "1") handleMapDisplayModeChange("standard");
        else if (event.key === "2") handleMapDisplayModeChange("terrain");
        else if (event.key === "3") handleMapDisplayModeChange("particle");
        else if (event.key === "4") handleMapDisplayModeChange("photo");
        else if (event.key === "r" || event.key === "R") {
          if (appMode === "china") chinaMapRef.current?.resetCamera();
          else provinceMapRef.current?.resetCamera();
        } else if (event.key === "Escape") {
          if (appMode === "china" && chinaMapRef.current?.dismissPearl()) return;
          if (scenicTourActive) {
            setScenicTourActive(false);
            return;
          }
          if (appMode === "province") {
            if (cityPhotoVaultVisible) {
              setSelectedCity(null);
              setCityPhotoVaultVisible(false);
              provinceMapRef.current?.hideCityPhotoVault();
            } else {
              void exitProvinceCityMap();
            }
          } else if (selectedProvince) {
            setSelectedProvince(null);
            setSelectedProvinceName(null);
            setSelectedProvinceAdcode(null);
            chinaMapRef.current?.updateProvinceSelected(null);
            chinaMapRef.current?.bindProvinceInfoCard(null);
          }
        }
      } else if (appMode === "globe") {
        if (event.key === "r" || event.key === "R") {
          globeRef.current?.resetOrbit();
        } else if (event.key === "Escape" && selectedCountryInfo) {
          setSelectedCountry(null);
          setSelectedCountryInfo(null);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    appMode,
    cityPhotoVaultVisible,
    exitProvinceCityMap,
    flying,
    filmOpen,
    handleMapDisplayModeChange,
    scenicTourActive,
    selectedCountryInfo,
    selectedProvince,
  ]);

  const enteringChina = appMode === "transition" && transition.dragon;
  const showGlobeHud = appMode === "globe" || enteringChina;
  const isMapMode = !flying && (appMode === "china" || appMode === "province");

  return (
    <div className={`globe-page ${showGlobeHud ? "globe-page--globe" : "globe-page--map"}`}>
      <div className="globe-page__atmosphere" aria-hidden="true" />
      <div className="globe-page__grain" aria-hidden="true" />

      <div
        className="globe-stage"
        inert={enteringChina}
        data-china-entry={enteringChina ? (revealingChina ? "reveal" : "approach") : undefined}
      >
        <div className="globe-stage__frame" aria-hidden="true" />

        {/* 3D WebGL Scenes */}
        {appMode !== "province" && (
          <GlobeScene
            ref={globeRef}
            appMode={appMode}
            hoveredCountry={hoveredCountry}
            selectedCountry={selectedCountry}
            lightingMode={lightingMode}
            autoRotate={autoRotate}
            utcHourOffset={utcHourOffset}
            showOceanCurrents={showOceanCurrents}
            onHoverCountry={handleHover}
            onSelectCountry={handleSelect}
            onTelemetryChange={setTelemetry}
            onCountriesReady={setSearchableCountries}
          />
        )}

        <ChinaMapScene
          ref={chinaMapRef}
          appMode={appMode}
          mapDisplayMode={mapDisplayMode}
          bloomEnabled={bloomEnabled}
          totemMode={totemMode}
          dragonVisible={dragonVisible}
          season={season}
          sky={sky}
          utcHourOffset={utcHourOffset}
          onFlightChange={setFlying}
          scenicTourActive={scenicTourActive}
          travelReplayActive={travelReplayActive}
          filmOpen={filmOpen}
          onCloseFilm={() => setFilmOpen(false)}
          onStopScenicTour={() => setScenicTourActive(false)}
          onStopTravelReplay={() => setTravelReplayActive(false)}
          onActiveTotemChange={setActiveTotem}
          onSelectProvince={(province) => {
            setSelectedProvince(province);
            setSelectedProvinceName(province?.name ?? null);
            if (province?.name) {
              const storeAdcode = (
                travelPhotoStore[province.name] as
                  | { adcode?: string }
                  | undefined
              )?.adcode;
              setSelectedProvinceAdcode(
                resolveProvinceAdcodeValue(province.name, undefined, storeAdcode) || null,
              );
            } else {
              setSelectedProvinceAdcode(null);
            }
          }}
        />

        {currentProvinceName && (
          <ProvinceCityMapScene
            ref={provinceMapRef}
            appMode={appMode}
            mapDisplayMode={mapDisplayMode}
            bloomEnabled={bloomEnabled}
            currentProvinceName={currentProvinceName}
            currentProvinceAdcode={selectedProvinceAdcode}
            onSelectCity={(city) => {
              setSelectedCity(city);
              setSelectedCityName(city?.cityName ?? null);
              setCityPhotoVaultVisible(!!city);
            }}
          />
        )}

        <TransitionVeil active={appMode === "transition"} {...transition} />

        {/* TOP BAR HUD — cleanly partitioned into Left / Center / Right with ZERO overlap */}
        {!flying && <header className="hud-topbar">
          <div className="hud-topbar__left">
            {showGlobeHud ? (
              <div className="globe-brand">
                <p className="globe-brand__mark">✦ TIANSHU · CELESTIAL ATLAS ✦</p>
                <h1 className="globe-page__title">天枢</h1>
                <p className="globe-page__subtitle">寰宇星图 · 立体山河与城市影像志</p>
              </div>
            ) : (
              <div className="hud-nav-cluster">
                {appMode === "province" && (
                  <button
                    type="button"
                    className="hud-pill-btn hud-pill-btn--primary"
                    disabled={appMode !== "province"}
                    onClick={exitProvinceCityMap}
                  >
                    <span aria-hidden="true">←</span>
                    <span>返回中国</span>
                  </button>
                )}
                <button
                  type="button"
                  className="hud-pill-btn"
                  disabled={appMode === "transition"}
                  onClick={exitChinaMode}
                >
                  <span aria-hidden="true">←</span>
                  <span>返回全球</span>
                </button>
                {appMode === "china" && <SeasonPicker value={season} onChange={setSeason} />}
              </div>
            )}
          </div>

          <div className="hud-topbar__center">
            {showGlobeHud && (
              <QuickJumpBar
                appMode="globe"
                countries={searchableCountries}
                onSelectCountryKey={(key) => globeRef.current?.selectCountryByKey(key)}
                onSelectProvinceName={(name) => chinaMapRef.current?.selectProvinceByName(name)}
                onEnterChina={enterChinaMode}
              />
            )}
            {isMapMode && (
              <div className="hud-center-stack">
                <MapBreadcrumb
                  appMode={appMode}
                  provinceName={currentProvinceName}
                  onBackChina={exitProvinceCityMap}
                />
                {appMode === "china" && (
                  <QuickJumpBar
                    appMode={appMode}
                    countries={searchableCountries}
                    onSelectCountryKey={(key) => globeRef.current?.selectCountryByKey(key)}
                    onSelectProvinceName={(name) =>
                      chinaMapRef.current?.selectProvinceByName(name)
                    }
                    onEnterChina={enterChinaMode}
                  />
                )}
              </div>
            )}
          </div>

          <div className="hud-topbar__right">
            {showGlobeHud ? (
              <div className="orbital-dock">
                <div className="orbital-telemetry" aria-label="实时轨道坐标">
                  <span className="orbital-telemetry__dot" />
                  <span>{formatLat(telemetry.lat)}</span>
                  <span className="orbital-telemetry__sep">·</span>
                  <span>{formatLng(telemetry.lng)}</span>
                  <span className="orbital-telemetry__sep">·</span>
                  <span>ALT {telemetry.altitude.toFixed(2)}</span>
                </div>
                <div className="orbital-actions">
                  <button
                    type="button"
                    className={`hud-icon-btn ${lightingMode === "cinematic" ? "is-active" : ""}`}
                    onClick={() =>
                      setLightingMode((m) => (m === "cinematic" ? "daylight" : "cinematic"))
                    }
                    title="切换昼夜晨昏 / 全景日光"
                  >
                    {lightingMode === "cinematic" ? "☾ 晨昏" : "☀ 日光"}
                  </button>
                  <button
                    type="button"
                    className={`hud-icon-btn ${showOceanCurrents ? "is-active" : ""}`}
                    onClick={() => setShowOceanCurrents((v) => !v)}
                    title="显示 / 隐藏全球洋流循环"
                  >
                    ≈ 洋流
                  </button>
                  <button
                    type="button"
                    className={`hud-icon-btn ${autoRotate ? "is-active" : ""}`}
                    onClick={() => setAutoRotate((v) => !v)}
                    title="暂停 / 开启自转"
                  >
                    {autoRotate ? "⟳ 自转" : "⏸ 静止"}
                  </button>
                  <button
                    type="button"
                    className="hud-icon-btn"
                    onClick={() => globeRef.current?.resetOrbit()}
                    title="重置地球视角 (R)"
                  >
                    ⌖ 归位
                  </button>
                </div>
              </div>
            ) : isMapMode ? (
              <div className="map-controls-dock">
                <MapDisplayModeToggle
                  currentMode={mapDisplayMode}
                  onModeChange={handleMapDisplayModeChange}
                  visible={isMapMode}
                />
                <div className="map-camera-tools">
                  {appMode === "china" && (
                    <>
                      <SkyControls value={sky} offset={utcHourOffset} onChange={setSky} onOffset={setUtcHourOffset}
                        province={selectedProvinceName} />
                      <button
                        type="button"
                        className={`hud-icon-btn ${totemMode !== "off" ? "is-active" : ""}`}
                        onClick={() =>
                          setTotemMode((m) =>
                            m === "all" ? "focus" : m === "focus" ? "off" : "all",
                          )
                        }
                        title="切换 3D 粒子风物星雕（全览 / 聚焦 / 关闭）"
                      >
                        {totemMode === "all"
                          ? "❖ 全览星雕"
                          : totemMode === "focus"
                            ? "❖ 聚焦星雕"
                            : "❖ 星雕关"}
                      </button>
                      <button
                        type="button"
                        className={`hud-icon-btn ${dragonVisible ? "is-active" : ""}`}
                        onClick={() => setDragonVisible((v) => !v)}
                        title="显示 / 隐藏 鎏金白龙与云海背景"
                      >
                        龙 游龙
                      </button>
                      <button
                        type="button"
                        className={`hud-icon-btn ${travelReplayActive ? "is-touring" : ""}`}
                        onClick={() => {
                          setScenicTourActive(false);
                          setTravelReplayActive((prev) => !prev);
                        }}
                        title="按时间顺序自动飞行回放你的旅行足迹"
                      >
                        {travelReplayActive ? "⏸ 停止回放" : "▶ 足迹回放"}
                      </button>
                      <button
                        type="button"
                        className="hud-icon-btn"
                        onClick={() => {
                          setTravelReplayActive(false);
                          setScenicTourActive(false);
                          setFilmOpen(true);
                        }}
                        title="编辑旅行回忆电影，预览并导出视频"
                      >
                        ▷ 回忆电影
                      </button>
                      <button
                        type="button"
                        className="hud-icon-btn"
                        onClick={() => {
                          const stops = Object.entries(travelPhotoStore)
                            .filter(([, v]) => (v as { visited?: boolean }).visited)
                            .map(([provinceName, v]) => {
                              const entry = v as {
                                lastVisit?: string | null;
                                photoCount?: number;
                                cityCount?: number;
                              };
                              return {
                                provinceName,
                                lastVisit: entry.lastVisit ?? null,
                                photoCount: entry.photoCount ?? 0,
                                cityCount: entry.cityCount ?? 0,
                              };
                            })
                            .sort((a, b) =>
                              (a.lastVisit ?? "0000").localeCompare(b.lastVisit ?? "0000"),
                            );
                          const total = stops.reduce((sum, s) => sum + s.photoCount, 0);
                          downloadTravelFootprintPoster(stops, total);
                        }}
                        title="导出个人山河足迹海报 PNG"
                      >
                        ↓ 海报
                      </button>
                      <button
                        type="button"
                        className={`hud-icon-btn ${scenicTourActive ? "is-touring" : ""}`}
                        onClick={() => {
                          setTravelReplayActive(false);
                          if (totemMode === "off") setTotemMode("all");
                          setScenicTourActive((prev) => {
                            const next = !prev;
                            if (next) {
                              setSelectedProvince(null);
                              setSelectedProvinceName(null);
                              setSelectedProvinceAdcode(null);
                            }
                            return next;
                          });
                        }}
                        title="自动巡礼全国 34 景，可先选省从当地出发"
                      >
                        {scenicTourActive ? "⏸ 停止巡礼" : "✦ 星雕巡礼"}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="hud-icon-btn"
                    onClick={() =>
                      appMode === "china"
                        ? chinaMapRef.current?.toggleTiltView()
                        : provinceMapRef.current?.toggleTiltView()
                    }
                    title="切换视角（45° 立体沙盘 / 30° 低空电影 / 俯视全览）"
                  >
                    ◫ 视角
                  </button>
                  <button
                    type="button"
                    className="hud-icon-btn"
                    onClick={() => {
                      setScenicTourActive(false);
                      if (appMode === "china") chinaMapRef.current?.resetCamera();
                      else provinceMapRef.current?.resetCamera();
                    }}
                    title="重置相机 (R)"
                  >
                    ⌖ 归位
                  </button>
                  <button
                    type="button"
                    className={`hud-icon-btn ${bloomEnabled ? "is-active" : ""}`}
                    onClick={() => setBloomEnabled((v) => !v)}
                    title="开关 HDR 泛光特效"
                  >
                    ✦ 辉光
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </header>}

        {/* Context Cards & Legends */}
        <ChinaModeHeader
          visible={isMapMode}
          appMode={appMode}
          mapDisplayMode={mapDisplayMode}
          provinceName={currentProvinceName}
        />

        <TerrainLegend visible={mapDisplayMode === "terrain" && isMapMode} />

        {/* Holographic 3D Particle Sculpture Caption Plaque */}
        {!flying && appMode === "china" && activeTotem && totemMode !== "off" && (
          <div
            key={activeTotem.provinceName}
            className={`totem-caption ${mapDisplayMode === "terrain" ? "totem-caption--raised" : ""}`}
            aria-live="polite"
          >
            <span
              className="totem-caption__orb"
              style={{
                background: activeTotem.primaryColor,
                boxShadow: `0 0 14px ${activeTotem.primaryColor}`,
              }}
            />
            <div className="totem-caption__text">
              <div className="totem-caption__eyebrow">
                <span>{isLandmark(activeTotem.provinceName) ? "一省一景" : "3D PARTICLE SCULPTURE"}</span>
                {scenicTourActive && <span className="totem-caption__tour-tag">星雕巡礼中</span>}
              </div>
              <div className="totem-caption__headline">
                <strong>{activeTotem.title}</strong>
                <em>{activeTotem.provinceName.replace(/省|市|自治区|特别行政区|壮族|回族|维吾尔/g, "")}</em>
              </div>
              <p className="totem-caption__sub">{activeTotem.subtitle}</p>
            </div>
          </div>
        )}

        {/* Bottom Hints (never collide with TerrainLegend) */}
        {showGlobeHud && (
          <div
            style={{
              position: "fixed",
              left: 28,
              bottom: 26,
              zIndex: 30,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 14px",
              borderRadius: 999,
              border: "1px solid rgba(232,198,130,0.22)",
              background: "rgba(8,13,26,0.72)",
              backdropFilter: "blur(12px)",
              fontSize: 12,
              color: "#e8d6ad",
            }}
            className="utc-control"
            aria-label="UTC 昼夜时间滑块"
          >
            <span>UTC {utcHourOffset === 0 ? "实时" : `${utcHourOffset > 0 ? "+" : ""}${utcHourOffset}h`}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={utcHourOffset}
              onChange={e => {
                setUtcHourOffset(Number(e.target.value));
                setSky(prev => ({ ...prev, solar: true, live: undefined }));
              }}
              style={{ width: 108, accentColor: "#e8c682", cursor: "pointer" }}
            />
            {utcHourOffset !== 0 && (
              <button
                type="button"
                onClick={() => setUtcHourOffset(0)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#68d4e8",
                  cursor: "pointer",
                  fontSize: 11,
                  padding: 0,
                }}
              >
                重置
              </button>
            )}
          </div>
        )}
        {showGlobeHud && <ActionHint onEnterChina={enterChinaMode} />}
        <BottomActionHint
          visible={isMapMode && mapDisplayMode !== "terrain"}
          isProvince={appMode === "province"}
        />

        {/* Right Info / Photo Vault Drawers */}
        <CountryInfoCard
          country={selectedCountryInfo}
          visible={appMode === "globe" && !!selectedCountryInfo}
          onClose={() => {
            setSelectedCountry(null);
            setSelectedCountryInfo(null);
          }}
        />

        <ProvincePhotoVault
          provinceName={selectedProvinceName}
          visible={!flying && appMode === "china" && !!selectedProvince && !cityPhotoVaultVisible}
          onEnterProvinceMap={enterProvinceCityMap}
          onClose={() => {
            setSelectedProvince(null);
            setSelectedProvinceName(null);
            setSelectedProvinceAdcode(null);
            chinaMapRef.current?.updateProvinceSelected(null);
            chinaMapRef.current?.bindProvinceInfoCard(null);
          }}
        />

        <CityPhotoVault
          key={selectedCityName ?? "city-vault"}
          visible={appMode === "province" && cityPhotoVaultVisible}
          provinceName={currentProvinceName}
          cityName={selectedCityName}
          visited={selectedCity?.visited}
          photoCount={selectedCity?.photoCount}
          lastVisit={selectedCity?.lastVisit}
          photos={selectedCity?.photos}
          onClose={() => {
            setSelectedCity(null);
            setCityPhotoVaultVisible(false);
            provinceMapRef.current?.hideCityPhotoVault();
          }}
        />
      </div>
    </div>
  );
}
