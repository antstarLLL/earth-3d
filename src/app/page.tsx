"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChinaMapSceneHandle } from "@/components/ChinaMapScene";
import CityPhotoVault from "@/components/CityPhotoVault";
import CountryInfoCard from "@/components/CountryInfoCard";
import type {
  GlobeSceneHandle,
  GlobeTelemetry,
  SearchableCountry,
} from "@/components/GlobeScene";
import MapDisplayModeToggle from "@/components/MapDisplayModeToggle";
import SkyControls from "@/components/SkyControls";
import TripPlannerPanel from "@/components/TripPlannerPanel";
import type { TripRouteResult } from "@/lib/mapProvider";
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

import AtlasIcon from "@/components/AtlasIcon";
import { Fireflies, MountainPrint, SearchContours, SummitMark } from "@/components/AtlasOrnaments";
import TravelSidebar, { exportPoster, useTravelSummary } from "@/components/TravelSidebar";

const panelTitles = { menu: "旅行与探索", layers: "图层", settings: "场景设置", sky: "昼夜与气象" };
type Panel = keyof typeof panelTitles;

const LocalPhotos = dynamic(() => import("@/components/LocalPhotos"), { ssr: false });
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
  const [totemMode, setTotemMode] = useState<TotemDisplayMode>("focus");
  const { visitCount, photoCount } = useTravelSummary();
  const [managingPhotos, setManagingPhotos] = useState(false);
  const [lightRoute, setLightRoute] = useState<string[] | null>(null);
  const [journal, setJournal] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [dragonVisible, setDragonVisible] = useState(true);
  const [season, setSeason] = useState<MapSeason>("original");
  const [flying, setFlying] = useState(false);
  const [scenicTourActive, setScenicTourActive] = useState(false);
  const [filmOpen, setFilmOpen] = useState(false);
  const [tripPlannerOpen, setTripPlannerOpen] = useState(false);
  const [tripRoute, setTripRoute] = useState<TripRouteResult | null>(null);
  const mcpLastIdRef = useRef(0);

  // Lightweight live MCP command bridge (Direction 3):
  // listens to /api/mcp/command so external AI clients running scripts/mcp-server.mjs
  // can steer the open 3D map tab in real time.
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/mcp/command?since=${mcpLastIdRef.current}`, { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          latestId?: number;
          commands?: Array<{ id: number; type: string; payload?: Record<string, unknown> }>;
        };
        if (typeof data.latestId === "number" && mcpLastIdRef.current === 0) {
          mcpLastIdRef.current = data.latestId;
          return;
        }
        for (const cmd of data.commands ?? []) {
          mcpLastIdRef.current = Math.max(mcpLastIdRef.current, cmd.id);
          if (cmd.type === "open_trip_planner") {
            setTripPlannerOpen(true);
          } else if (cmd.type === "clear_route") {
            setTripRoute(null);
          } else if (cmd.type === "plan_route" && cmd.payload?.route) {
            setTripRoute(cmd.payload.route as TripRouteResult);
            setTripPlannerOpen(true);
          } else if (cmd.type === "open_film") {
            setFilmOpen(true);
          } else if (
            cmd.type === "set_season" &&
            typeof cmd.payload?.season === "string" &&
            ["original", "spring", "summer", "autumn", "winter"].includes(cmd.payload.season)
          ) {
            setSeason(cmd.payload.season as MapSeason);
          }
        }
      } catch {
        // Ignore transient offline polls silently
      }
    };
    const timer = window.setInterval(() => void poll(), 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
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
    setLightRoute(null);
    setMapDisplayMode(mode);
    chinaMapRef.current?.setMapDisplayMode(mode);
    provinceMapRef.current?.setMapDisplayMode(mode);
  }, []);

  const handleHover = useCallback((iso: string | null) => {
    setHoveredCountry(iso);
  }, []);

  const enterChinaMode = useCallback(async () => {
    if (appMode !== "globe") return;
    setSelectedCountry(null);
    setSelectedCountryInfo(null);
    setHoveredCountry(null);
    setTransition(CHINA_ENTRY);
    setPanel(null);
    setJournal(false);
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
    setPanel(null);
    setJournal(false);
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
    setLightRoute(null);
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
      setPanel(null);
      setJournal(false);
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
    setPanel(null);
    setJournal(false);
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

  useEffect(() => {
    if (!panel) return;
    const dismiss = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".atlas-pop,[data-panel]")) setPanel(null);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [panel]);

  const resetGlobe = useCallback(() => {
    setSelectedCountry(null);
    setSelectedCountryInfo(null);
    globeRef.current?.resetOrbit();
  }, []);

  // Global keyboard shortcuts: 1-4 display modes, R reset camera, Escape step back
  useEffect(() => {
    if (flying || filmOpen || managingPhotos) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector(".photo-modal, dialog[open]")) return;
      if (event.key === "Escape") {
        if (panel) { setPanel(null); return; }
        if (journal) { setJournal(false); return; }
        if (travelReplayActive) { setTravelReplayActive(false); return; }
      }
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
          resetGlobe();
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
    managingPhotos,
    filmOpen,
    panel,
    journal,
    travelReplayActive,
    handleMapDisplayModeChange,
    scenicTourActive,
    selectedCountryInfo,
    resetGlobe,
    selectedProvince,
  ]);

  const enteringChina = appMode === "transition" && transition.dragon;
  const showGlobeHud = appMode === "globe" || enteringChina;
  const isMapMode = !flying && (appMode === "china" || appMode === "province");
  const mapRef = appMode === "china" ? chinaMapRef : provinceMapRef;
  const playing = scenicTourActive || travelReplayActive;
  const showJournal = journal && !flying && !filmOpen && appMode !== "transition";

  function stopPlayback() {
    setScenicTourActive(false);
    setTravelReplayActive(false);
  }

  function resetView() {
    if (showGlobeHud) resetGlobe();
    else mapRef.current?.resetCamera();
  }

  function zoom(scale: number) {
    if (showGlobeHud) globeRef.current?.zoom(scale);
    else mapRef.current?.zoom(scale);
  }

  function togglePanel(name: Panel) {
    setPanel(prev => prev === name || (prev === "sky" && name === "settings") ? null : name);
  }

  function toggleJournal() {
    setPanel(null);
    setJournal(prev => !prev);
  }

  function managePhotos() {
    stopPlayback();
    setPanel(null);
    setLightRoute(null);
    setManagingPhotos(true);
  }

  // The journal is available in all three scenes. Finish any camera transfer
  // before asking the national scene to focus a stop or start playback.
  async function openInChina(action: "film" | "replay" | "tour" | { province: string } | { route: string[] }) {
    setPanel(null);
    setJournal(false);
    stopPlayback();
    if (appMode === "globe") await enterChinaMode();
    else if (appMode === "province") await exitProvinceCityMap();
    setLightRoute(null);
    if (typeof action === "object" && "route" in action) {
      chinaMapRef.current?.updateProvinceSelected(null);
      chinaMapRef.current?.bindProvinceInfoCard(null);
      chinaMapRef.current?.resetCamera();
      handleMapDisplayModeChange("photo");
      setLightRoute(action.route);
    } else if (action === "film") setFilmOpen(true);
    else if (action === "replay" || action === "tour") {
      setSelectedProvince(null);
      setSelectedProvinceName(null);
      setSelectedProvinceAdcode(null);
      if (action === "replay") setTravelReplayActive(true);
      else {
        if (totemMode === "off") setTotemMode("all");
        setScenicTourActive(true);
      }
    } else {
      chinaMapRef.current?.selectProvinceByName(action.province);
    }
  }

  return (
    <div className={`globe-page ${showGlobeHud ? "globe-page--globe" : "globe-page--map"}`}>
      <div className="globe-page__atmosphere" aria-hidden="true" />
      {managingPhotos && <LocalPhotos province={currentProvinceName ?? selectedProvinceName}
        city={selectedCityName} onClose={() => setManagingPhotos(false)} />}
      {showJournal && <TravelSidebar selected={selectedProvinceName}
        onPhotos={managePhotos} onLightFootprints={route => void openInChina({ route })}
        onClose={() => setJournal(false)} onVisit={province => void openInChina({ province })}
        onFilm={() => void openInChina("film")} onReplay={() => void openInChina("replay")} />}

      <div
        className="globe-stage"
        inert={enteringChina}
        data-china-entry={enteringChina ? (revealingChina ? "reveal" : "approach") : undefined}
      >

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
          onFlightChange={active => {
            setFlying(active);
            setJournal(false);
            setPanel(null);
          }}
          scenicTourActive={scenicTourActive}
          lightRoute={lightRoute}
          travelReplayActive={travelReplayActive}
          filmOpen={filmOpen}
          onCloseFilm={() => setFilmOpen(false)}
          tripRoute={tripRoute}
          onStopScenicTour={() => setScenicTourActive(false)}
          onStopTravelReplay={() => setTravelReplayActive(false)}
          onActiveTotemChange={setActiveTotem}
          onSelectProvince={(province) => {
            if (province) setJournal(false);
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

        {!flying && !filmOpen && (isMapMode || showGlobeHud) && (
          <div className="atlas-ui">
            <header className="atlas-bar">
              <div className="atlas-search">
                <button aria-label="主菜单" title="主菜单" data-panel="menu"
                  aria-expanded={panel === "menu"} onClick={() => togglePanel("menu")}>
                  <AtlasIcon name="menu" />
                </button>
                <SearchContours />
                {appMode === "province" ? (
                  <button className="atlas-up" onClick={exitProvinceCityMap}>
                    <AtlasIcon name="back" />中国　/　{currentProvinceName}
                  </button>
                ) : (
                  <QuickJumpBar key={showGlobeHud ? "globe" : "china"}
                    appMode={showGlobeHud ? "globe" : "china"} countries={searchableCountries}
                    onSelectCountryKey={key => globeRef.current?.selectCountryByKey(key)}
                    onSelectProvinceName={name => void openInChina({ province: name })}
                    onEnterChina={enterChinaMode} />
                )}
              </div>
              {appMode !== "province" &&
                <nav aria-label="当前位置" className="atlas-crumb">
                  {showGlobeHud ? "地球" : <>
                    <button onClick={exitChinaMode} aria-label="返回地球">地球</button>
                    <AtlasIcon name="next" /><span>中国</span>
                  </>}
                </nav>}
              <div className="atlas-actions">
                <button aria-expanded={journal} aria-label="我的足迹" title="我的足迹" onClick={toggleJournal}>
                  <AtlasIcon name="route" /><span>我的足迹</span>
                </button>
                {appMode === "china" && (
                  <button
                    aria-expanded={tripPlannerOpen}
                    aria-label="路线规划"
                    title="路线规划（高德 MCP / 本地轨迹）"
                    onClick={() => setTripPlannerOpen((prev) => !prev)}
                  >
                    <AtlasIcon name="compass" /><span>路线规划</span>
                  </button>
                )}
                <button aria-label="回忆电影" title="回忆电影" onClick={() => void openInChina("film")}>
                  <AtlasIcon name="film" /><span>回忆电影</span>
                </button>
                <button aria-label="场景设置" title="场景设置" data-panel="settings"
                  aria-expanded={panel === "settings" || panel === "sky"} onClick={() => togglePanel("settings")}>
                  <AtlasIcon name="settings" />
                </button>
              </div>
            </header>
            {appMode === "china" && (
              <TripPlannerPanel
                open={tripPlannerOpen}
                activeRoute={tripRoute}
                onClose={() => setTripPlannerOpen(false)}
                onRouteChange={setTripRoute}
                onFocusRoute={(route) => chinaMapRef.current?.frameTripRoute(route)}
              />
            )}
            {!playing && <nav className="atlas-rail" aria-label="地图工具">
              {isMapMode && <>
                <button aria-label="图层" title="图层" data-panel="layers"
                  aria-expanded={panel === "layers"} onClick={() => togglePanel("layers")}><AtlasIcon name="layer" /></button>
                <button aria-label="切换视角" title="切换视角" onClick={() => mapRef.current?.toggleTiltView()}>
                  <AtlasIcon name="compass" />
                </button>
              </>}
              <button aria-label="归位" title="归位 (R)" onClick={resetView}><AtlasIcon name="target" /></button>
              <button aria-label="放大" title="放大" onClick={() => zoom(.8)}><AtlasIcon name="plus" /></button>
              <button aria-label="缩小" title="缩小" onClick={() => zoom(1.25)}><AtlasIcon name="minus" /></button>
            </nav>}
            {panel && <aside className={`atlas-pop atlas-pop--${panel}`} aria-label={panelTitles[panel]}>
              {panel === "sky" ? (
                <SkyControls value={sky} offset={utcHourOffset} onChange={setSky} onOffset={setUtcHourOffset}
                  province={selectedProvinceName} onClose={() => setPanel(null)} />
              ) : <>
                <header>{panelTitles[panel]}
                  <button aria-label="关闭面板" onClick={() => setPanel(null)}><AtlasIcon name="x" /></button>
                </header>
                {panel === "menu" && <>
                  {isMapMode && <button onClick={exitChinaMode}><AtlasIcon name="world" />返回地球</button>}
                  <button onClick={toggleJournal}><AtlasIcon name="album" />我的足迹</button>
                  <button onClick={() => void openInChina("replay")} disabled={!visitCount}><AtlasIcon name="play" />足迹回放</button>
                  <button onClick={() => void openInChina("film")}><AtlasIcon name="film" />回忆电影</button>
                  <button onClick={exportPoster} disabled={!visitCount}><AtlasIcon name="download" />导出足迹海报</button>
                  <button onClick={() => void openInChina("tour")} title="自动巡礼全国 34 景，可先选省从当地出发">
                    <AtlasIcon name="compass" />星雕巡礼
                  </button>
                  <p>{showGlobeHud ? "拖动地球旋转，滚轮缩放。选择国家可查看资料。" :
                    "拖动旋转，右键平移，滚轮缩放。按 1 至 4 切换图层，按 R 归位。"}</p>
                </>}
                {panel === "layers" && <>
                  <MapDisplayModeToggle currentMode={mapDisplayMode} visible={isMapMode}
                    onModeChange={mode => { handleMapDisplayModeChange(mode); setPanel(null); }} />
                  {appMode === "china" && <>
                    <label>地标
                      <select value={totemMode} onChange={e => setTotemMode(e.target.value as TotemDisplayMode)}>
                        <option value="focus">聚焦星雕</option><option value="all">全览星雕</option><option value="off">关闭星雕</option>
                      </select>
                    </label>
                    <label>游龙与云海<input type="checkbox" checked={dragonVisible} onChange={e => setDragonVisible(e.target.checked)} /></label>
                  </>}
                </>}
                {panel === "settings" && (showGlobeHud ? <>
                  <label>晨昏光照<input type="checkbox" checked={lightingMode === "cinematic"}
                    onChange={e => setLightingMode(e.target.checked ? "cinematic" : "daylight")} /></label>
                  <label>洋流<input type="checkbox" checked={showOceanCurrents} onChange={e => setShowOceanCurrents(e.target.checked)} /></label>
                  <label>自动旋转<input type="checkbox" checked={autoRotate} onChange={e => setAutoRotate(e.target.checked)} /></label>
                  <label>时间偏移　{utcHourOffset} h
                    <input type="range" min="-12" max="12" step=".5" value={utcHourOffset} onChange={e => {
                      setUtcHourOffset(Number(e.target.value));
                      setSky(prev => ({ ...prev, solar: true, live: undefined }));
                    }} />
                  </label>
                  {utcHourOffset !== 0 && <button onClick={() => setUtcHourOffset(0)}>恢复当前时间</button>}
                  <p>视点　{formatLat(telemetry.lat)}　{formatLng(telemetry.lng)}　高度 {telemetry.altitude.toFixed(2)}</p>
                </> : <>
                  {appMode === "china" && <>
                    <SeasonPicker value={season} onChange={setSeason} />
                    <button onClick={() => setPanel("sky")} title="昼夜与气象">昼夜与气象<AtlasIcon name="next" /></button>
                  </>}
                  <label>辉光<input type="checkbox" checked={bloomEnabled} onChange={e => setBloomEnabled(e.target.checked)} /></label>
                  {!playing && <button onClick={() => setPanel("layers")}>地图图层<AtlasIcon name="next" /></button>}
                </>)}
              </>}
            </aside>}
            <div className="atlas-brand">
              <SummitMark /><strong>天枢</strong><span>{visitCount} 省　·　{photoCount} 张照片</span>
              <Fireflies />
            </div>
            {showGlobeHud && <button className="enter-china-cta" onClick={enterChinaMode}>
              进入中国<AtlasIcon name="right" /><MountainPrint /><Fireflies />
            </button>}
            {lightRoute && appMode === "china" && !playing && <button className="return-footprints"
              onClick={() => setLightRoute(null)}>已点亮 {lightRoute.length} 个地区　·　显示全部足迹</button>}
            {playing && <button className="atlas-stop" onClick={stopPlayback}>
              <AtlasIcon name="stop" />{scenicTourActive ? "停止巡礼" : "停止回放"}
            </button>}
          </div>
        )}

        <TerrainLegend visible={mapDisplayMode === "terrain" && isMapMode && !filmOpen} />
        {!flying && !filmOpen && appMode === "china" && !travelReplayActive && activeTotem && totemMode !== "off" && (
          <div
            key={`caption-${activeTotem.provinceName}`}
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
                <span>{isLandmark(activeTotem.provinceName) ? "一省一景" : "地标"}</span>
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
          onPhotos={managePhotos}
          key={`vault-${selectedProvinceName}`}
          provinceName={selectedProvinceName}
          visible={!flying && !filmOpen && appMode === "china" && !!selectedProvince && !cityPhotoVaultVisible}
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
          onPhotos={managePhotos}
          key={`city-${selectedCityName}`}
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
