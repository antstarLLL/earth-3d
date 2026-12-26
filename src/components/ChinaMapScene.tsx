"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { Feature, FeatureCollection, GeoJsonProperties, Geometry } from "geojson";
import { geoCentroid } from "d3-geo";
import ProvincePhotoBadge from "@/components/ProvincePhotoBadge";
import ProvinceTooltip from "@/components/ProvinceTooltip";
import DragonFlightHud from "@/components/DragonFlightHud";
import { Fireflies, MountainPrint } from "@/components/AtlasOrnaments";
import type { MapSeason } from "@/components/SeasonPicker";
import { cityLights, createAtmosphere, skyLight, type MapAtmosphere, type SkySettings } from "@/utils/mapAtmosphere";
import { createWindField } from "@/utils/windField";
import { createSeasonWeather } from "@/utils/mapSeasons";
import FlightPicker from "./FlightPicker";
import type { FlightRoute } from "@/utils/flightRoutes";
import { adaptiveResolution } from "@/utils/adaptiveResolution";
import type { FlightLandscape } from "@/utils/flightLandscape";
import { createDragonFlight, type DragonFlight, type FlightStatus } from "@/utils/dragonFlight";
import TerrainExaggerationControl from "@/components/TerrainExaggerationControl";
import TerrainSourceHint from "@/components/TerrainSourceHint";
import ParticleTerrainControl from "@/components/ParticleTerrainControl";
import provinceMeta from "@/data/provinceMeta.json";
import { travelArchive as travelPhotoStore, useArchiveVersion } from "@/lib/travelArchive";
import type { AppMode, MapDisplayMode, ProvinceMeta } from "@/types/province";
import { animateProvinceLift } from "@/utils/animationManager";
import { createChinaProjection, lngLatToXY } from "@/utils/geoProjection";
import { createProvinceMeshes, type ProvinceFeature } from "@/utils/createProvinceMesh";
import { createGeoJsonRasterMask, type GeoJsonRasterMask } from "@/utils/geojsonMask";
import {
  bakeChinaTopoDataMap,
  createProvinceTopShaderMaterial,
  createProvinceSideShaderMaterial,
  type ChinaTopoDataMap,
} from "@/utils/provinceSurfaceShader";
import {
  createChinaRiversAndAura,
  type ChinaRiversAndAuraHandle,
} from "@/utils/chinaMajorRivers";
import { createChinaDragonLayer, type ChinaDragonLayerHandle } from "@/utils/chinaDragonLayer";
import { createTripRouteLayer, type TripRouteLayerHandle } from "@/utils/tripRouteLayer";
import { createCinemaGradePass } from "@/utils/cinemaGradePass";
import { createCelestialGodRays } from "@/utils/celestialGodRays";
import type { TripRouteResult } from "@/lib/mapProvider";
import { parseJpegExifGps } from "@/utils/exifGpsParser";
import { animateGroupVisibility, setGroupOpacity } from "@/utils/transitionManager";
import {
  clearTerrainCache,
  loadHydroAssets,
  loadReliefOnly,
} from "@/utils/terrainAssetResolver";
import {
  createHydroLayer,
  setHydroLayerVisibility,
  disposeHydroLayer,
  type HydroLayerGroup,
} from "@/utils/hydroLayerFactory";
import {
  filterHydroByBBox,
  simplifyShortLines,
  getCurrentChinaBBox,
} from "@/utils/hydroFilter";
import {
  loadReliefCanvas,
  createPseudoHeightSampler,
  createFallbackHeightSampler,
  clearHeightSamplerCache,
  type HeightSampler,
} from "@/utils/terrainHeightSampler";
import {
  createTerrainMesh,
  disposeTerrainMesh,
  type TerrainMeshResult,
} from "@/utils/terrainMeshFactory";
import { getTheme, type MapTheme, defaultThemeId } from "@/theme/mapThemes";
import {
  createParticleTerrainLayer,
  type ParticleTerrainLayer,
  DEFAULT_PARTICLE_CONFIG,
  type ParticleTerrainConfig,
} from "@/utils/particleTerrainLayer";
import {
  createMountainRidgeLayer,
  type MountainRidgeLayer,
} from "@/utils/mountainRidgeLayer";
import { disposeObject3D } from "@/utils/disposeThreeObject";
import {
  getProvinceTone,
  getProvinceDepth,
  PROVINCE_INTERACTION,
} from "@/lib/provincePalette";
import {
  buildConvexHullPath,
  createFlylineLayer,
  createOutlineChaseLayer,
  type FlylineLayer,
  type OutlineChaseLayer,
} from "@/utils/mapAccentEffects";
import { createCelestialStudioEnvMap } from "@/utils/studioEnvMap";
import {
  createCartographicStage,
  type CartographicStageHandle,
} from "@/utils/cartographicStage";
import {
  createFootprintBeaconLayer,
  type FootprintBeaconLayer,
  type FootprintNode,
} from "@/utils/footprintBeaconLayer";
import {
  createProvinceParticleTotems,
  type ProvinceParticleTotemHandle,
  type TotemDisplayMode,
} from "@/utils/provinceParticleTotems";
import TravelFilm from "@/components/TravelFilm";
import { locatePhoto } from "@/utils/filmShots";
import { createFilmPlayer, type FilmPlayback, type FilmPlayer } from "@/utils/travelFilm";
import { createDragonTour } from "@/utils/dragonTour";
import { LANDMARK_PROVINCES, isLandmark } from "@/utils/landmarkStops";
import type { ProvinceTotemMeta } from "@/utils/totemSculptures";

type ProvinceRenderable = {
  name: string;
  group: THREE.Group;
  meshes: THREE.Mesh[];
  lineSegments: THREE.LineLoop[];
  glowLines: THREE.LineLoop[];
  visited: boolean;
  photoCount: number;
  cityCount: number;
  lastVisit: string | null;
  depth: number;
  anchorLocal: THREE.Vector3;
  badgeAnchor?: THREE.Object3D;
  label?: THREE.Sprite;
};

type BadgePosition = {
  name: string;
  photoCount: number;
  x: number;
  y: number;
  compact: boolean;
  dotOnly: boolean;
};

export type ChinaMapSceneHandle = {
  enterChinaMode: (approach: Promise<void>, onReveal: () => void) => Promise<void>;
  exitChinaMode: () => Promise<void>;
  loadChinaProvinceGeoJSON: () => Promise<void>;
  updateProvinceHover: (provinceName: string | null) => void;
  updateProvinceSelected: (provinceName: string | null) => void;
  bindProvinceInfoCard: (provinceName: string | null) => void;
  setMapDisplayMode: (mode: MapDisplayMode) => void;
  zoom: (scale: number) => void;
  resetCamera: () => void;
  toggleTiltView: () => void;
  selectProvinceByName: (provinceName: string) => void;
  frameTripRoute: (route: TripRouteResult) => void;
  dismissPearl: () => boolean;
};

type ChinaMapSceneProps = {
  appMode: AppMode;
  season: MapSeason;
  sky: SkySettings;
  utcHourOffset: number;
  mapDisplayMode?: MapDisplayMode;
  bloomEnabled?: boolean;
  totemMode?: TotemDisplayMode;
  dragonVisible?: boolean;
  onFlightChange: (active: boolean) => void;
  scenicTourActive?: boolean;
  filmOpen: boolean;
  onCloseFilm: () => void;
  tripRoute?: TripRouteResult | null;
  lightRoute: string[] | null;
  travelReplayActive?: boolean;
  onStopScenicTour?: () => void;
  onStopTravelReplay?: () => void;
  onActiveTotemChange?: (totem: ProvinceTotemMeta | null) => void;
  onSelectProvince: (province: ProvinceMeta | null) => void;
};

// True Z-up 2.5D camera presets (target = (-0.32, 0.04, 0.14)):
// Default = exact 45° diorama angle (dy = -5.15, dz = +5.15) so 3D particle totems & mountains stand tall!
// Give the route and the long east-west extent room in a narrow viewport.
const mapZoom = (aspect: number) => THREE.MathUtils.clamp(aspect / 1.55, .33, 1);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(-0.32, 0.04, 0.14);
const DEFAULT_CAMERA_POS = new THREE.Vector3(-0.32, -5.11, 5.29);
const LOW_CINEMATIC_CAMERA_POS = new THREE.Vector3(-0.18, -5.75, 3.25);
const TOPDOWN_CAMERA_POS = new THREE.Vector3(-0.32, -1.45, 7.65);
const TERRAIN_BASE_Z = 0.16;
const TERRAIN_BASE_SCALE = 0.3;

function createLabelSprite(text: string, visited: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Clean cartographic typography without cluttered circle/oval backdrops
  const fontSize = Math.max(22, 32 - Math.max(0, text.length - 3) * 3);
  ctx.font = `600 ${fontSize}px 'Noto Sans SC', 'Microsoft YaHei', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Crisp dark halo stroke for effortless contrast over any 3D tile or terrain
  ctx.lineJoin = "round";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(5, 9, 20, 0.88)";
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);

  ctx.shadowBlur = visited ? 6 : 4;
  ctx.shadowColor = visited ? "rgba(232, 198, 130, 0.42)" : "rgba(6, 10, 22, 0.85)";
  ctx.fillStyle = visited ? "#ebd4a2" : "rgba(216, 226, 240, 0.88)";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    opacity: visited ? 0.88 : 0.74,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.84, 0.245, 1);
  return sprite;
}

function createObsidianBackdropDome(seasons: THREE.Vector4, air: MapAtmosphere) {
  const geom = new THREE.SphereGeometry(32, 36, 28);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uDaylight: { value: air.light },
      uEvents: { value: air.events },
      uTopColor: { value: new THREE.Color("#060b18") },
      uMidColor: { value: new THREE.Color("#040711") },
      uHorizonGlow: { value: new THREE.Color("#142640") },
      uGoldAura: { value: new THREE.Color("#2e2214") },
      uSeasons: { value: seasons },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${skyLight}
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonGlow;
      uniform vec3 uGoldAura;
      uniform vec4 uSeasons;
      varying vec3 vDir;
      void main() {
        // Z-up sky gradient: zenith is +Z, luminous atmospheric horizon band near Z = 0
        float h = clamp(vDir.z * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uMidColor, uTopColor, smoothstep(0.25, 0.92, h));
        float horizon = exp(-pow(vDir.z * 3.0, 2.0));
        col += uHorizonGlow * horizon * 0.32;
        float warmSpot = max(0.0, dot(vDir, normalize(vec3(0.2, 0.85, 0.28))));
        col += uGoldAura * pow(warmSpot, 3.0) * 0.26;
        float sky = .36 + .64 * horizon;
        col += sky * (uSeasons.x * vec3(.038,.127,.111)
          + uSeasons.y * vec3(.008,.062,.118)
          + uSeasons.z * vec3(.16,.044,.011)
          + uSeasons.w * vec3(.056,.124,.206));
        float sunset = max(0., dot(vDir, normalize(vec3(-.45,.83,-.32))));
        col += uSeasons.z * vec3(1.,.32,.061) * (.24*pow(sunset,9.)+.38*pow(sunset,82.));
        gl_FragColor = vec4(illuminateSky(col, normalize(vDir)), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 0;
  return mesh;
}

const ChinaMapScene = forwardRef<ChinaMapSceneHandle, ChinaMapSceneProps>(
  function ChinaMapScene(
    {
      appMode,
      season, sky, utcHourOffset,
      mapDisplayMode = "standard",
      bloomEnabled = true,
      totemMode = "all",
      dragonVisible = true,
      onFlightChange,
      scenicTourActive = false,
      filmOpen, onCloseFilm,
      lightRoute, tripRoute = null, travelReplayActive = false,
      onStopScenicTour,
      onStopTravelReplay,
      onActiveTotemChange,
      onSelectProvince,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const atmosphere = useRef(createAtmosphere());
    const skyRef = useRef({ sky, utcHourOffset });
    useEffect(() => { skyRef.current = { sky, utcHourOffset }; }, [sky, utcHourOffset]);
    const seasonWeights = useRef(new THREE.Vector4(0, 0, 0, 0));
    useEffect(() => {
      const tween = gsap.to(seasonWeights.current, {
        x: Number(season === "spring"), y: Number(season === "summer"),
        z: Number(season === "autumn"), w: Number(season === "winter"),
        duration: 1.55, ease: "sine.inOut",
      });
      return () => { tween.kill(); };
    }, [season]);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const composerRef = useRef<EffectComposer | null>(null);
    const bloomPassRef = useRef<UnrealBloomPass | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const chinaMapGroupRef = useRef<THREE.Group>(new THREE.Group());
    const provinceMapRef = useRef<Map<string, ProvinceRenderable>>(new Map());
    const stageRef = useRef<CartographicStageHandle | null>(null);
    const flylineLayerRef = useRef<FlylineLayer | null>(null);
    const outlineChaseRef = useRef<OutlineChaseLayer | null>(null);
    const archiveVersion = useArchiveVersion();
    const lightRouteRef = useRef<string[] | null>(null);
    const footprintLayerRef = useRef<FootprintBeaconLayer | null>(null);
    const totemLayerRef = useRef<ProvinceParticleTotemHandle | null>(null);
    const topoDataMapRef = useRef<ChinaTopoDataMap | null>(null);
    const chinaMaskRef = useRef<GeoJsonRasterMask | null>(null);
    const riversAndAuraRef = useRef<ChinaRiversAndAuraHandle | null>(null);
    const dragonLayerRef = useRef<ChinaDragonLayerHandle | null>(null);
    const tripRouteLayerRef = useRef<TripRouteLayerHandle | null>(null);
    const tripRouteDataRef = useRef<TripRouteResult | null>(tripRoute);
    useEffect(() => {
      tripRouteDataRef.current = tripRoute;
      tripRouteLayerRef.current?.setRoute(tripRoute);
    }, [tripRoute]);
    const customPinGroupRef = useRef<THREE.Group | null>(null);
    const provinceTopShadersRef = useRef<THREE.ShaderMaterial[]>([]);
    const totemModeRef = useRef<TotemDisplayMode>(totemMode);
    const dragonVisibleRef = useRef(dragonVisible);
    const scenicTourRef = useRef(scenicTourActive);
    const filmRef = useRef<FilmPlayer | null>(null);
    const tourRef = useRef<ReturnType<typeof createDragonTour> | null>(null);
    const travelReplayRef = useRef(travelReplayActive);
    const onStopScenicTourRef = useRef(onStopScenicTour);
    const onStopTravelReplayRef = useRef(onStopTravelReplay);
    const onActiveTotemChangeRef = useRef(onActiveTotemChange);
    const [pearlActive, setPearlActive] = useState(false);
    const [flightStatus, setFlightStatus] = useState<FlightStatus | null>(null);
    const flightRef = useRef<DragonFlight | null>(null);
    const flightWorldRef = useRef<FlightLandscape | null>(null);
    const [pickingFlight, setPickingFlight] = useState(false);
    const flightExpiry = useRef<number | undefined>(undefined);
    const reducedFlight = useRef(false);
    const releaseFlight = useCallback(() => {
      clearTimeout(flightExpiry.current);
      const world = flightWorldRef.current;
      if (!world) return;
      reducedFlight.current = world.clouds.reduced;
      composerRef.current?.removePass(world.clouds.pass);
      world.dispose();
      flightWorldRef.current = null;
    }, []);
    const [preparingFlight, setPreparingFlight] = useState(false);
    const canGuide = !filmOpen && appMode === "china" && dragonVisible && !flightStatus && !scenicTourActive && !travelReplayActive;
    const [dropNotice, setDropNotice] = useState<string | null>(null);
    const [replayCaption, setReplayCaption] = useState<string | null>(null);
    const activeHeroProvinceRef = useRef<string | null>(null);
    const lastFrameTimeRef = useRef(0);
    const pickableMeshesRef = useRef<THREE.Mesh[]>([]);
    const raycasterRef = useRef(new THREE.Raycaster());
    const pointerRef = useRef(new THREE.Vector2());
    const pointerPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.22));
    const rafRef = useRef(0);
    const startRenderRef = useRef<() => void>(() => undefined);
    const isLoadedRef = useRef(false);
    const badgeAnchorsRef = useRef<Map<string, THREE.Object3D>>(new Map());
    const hoveredProvinceRef = useRef<string | null>(null);
    const selectedProvinceRef = useRef<string | null>(null);
    const interactionEnabledRef = useRef(false);
    const appModeRef = useRef(appMode);
    const bloomEnabledRef = useRef(bloomEnabled);
    const viewPresetIndexRef = useRef<0 | 1 | 2>(0);
    const lastBadgeSignatureRef = useRef<string>("");
    const lastBadgeUpdateAtRef = useRef(0);

    const [tooltip, setTooltip] = useState<{
      name: string;
      visited: boolean;
      photoCount: number;
      cityCount: number;
      lastVisit: string | null;
      x: number;
      y: number;
    } | null>(null);
    const [badgePositions, setBadgePositions] = useState<BadgePosition[]>([]);

    const mapDisplayModeRef = useRef<MapDisplayMode>(mapDisplayMode);
    const hydroLayerRef = useRef<HydroLayerGroup | null>(null);
    const standardMaterialsRef = useRef<
      Map<string, { top: THREE.Material; side: THREE.Material }>
    >(new Map());
    const isTerrainActiveRef = useRef(false);
    const isParticleActiveRef = useRef(false);
    const isPhotoModeRef = useRef(false);
    const geoJsonFeaturesRef = useRef<ProvinceFeature[]>([]);
    const projectionRef = useRef<ReturnType<typeof createChinaProjection> | null>(null);
    const terrainMeshRef = useRef<TerrainMeshResult | null>(null);
    const terrainGroupRef = useRef<THREE.Group | null>(null);
    const mountainRidgeLayerRef = useRef<MountainRidgeLayer | null>(null);
    const [terrainExaggeration, setTerrainExaggeration] = useState(2);
    const terrainExaggerationRef = useRef(2);
    const [terrainSourceText, setTerrainSourceText] = useState("");
    const themeRef = useRef<MapTheme>(getTheme(defaultThemeId));
    const particleLayerRef = useRef<ParticleTerrainLayer | null>(null);
    const particleConfigRef = useRef<ParticleTerrainConfig>({ ...DEFAULT_PARTICLE_CONFIG });
    const [particleConfig, setParticleConfig] = useState<ParticleTerrainConfig>({
      ...DEFAULT_PARTICLE_CONFIG,
    });

    useEffect(() => {
      appModeRef.current = appMode;
      startRenderRef.current();
    }, [appMode]);

    useEffect(() => {
      bloomEnabledRef.current = bloomEnabled;
      if (bloomPassRef.current) {
        bloomPassRef.current.enabled = bloomEnabled;
      }
    }, [bloomEnabled]);

    useEffect(() => {
      const wrap = containerRef.current;
      if (!wrap) return;
      gsap.set(wrap, { opacity: 0, transformOrigin: "50% 50%" });
    }, []);

    useEffect(() => {
      mapDisplayModeRef.current = mapDisplayMode;
    }, [mapDisplayMode]);

    useEffect(() => {
      onStopScenicTourRef.current = onStopScenicTour;
    }, [onStopScenicTour]);

    useEffect(() => {
      onStopTravelReplayRef.current = onStopTravelReplay;
    }, [onStopTravelReplay]);

    useEffect(() => {
      dragonVisibleRef.current = dragonVisible;
      dragonLayerRef.current?.setVisible(dragonVisible);
    }, [dragonVisible]);

    useEffect(() => {
      dragonLayerRef.current?.pearl.setEnabled(canGuide);
    }, [canGuide]);

    useEffect(() => {
      onActiveTotemChangeRef.current = onActiveTotemChange;
    }, [onActiveTotemChange]);

    const resolveEffectiveTotemMode = useCallback((): TotemDisplayMode => {
      if (totemModeRef.current === "off") return "off";
      // In Terrain & Particle modes, keep ambient micro-totems hidden so mountain relief shines,
      // while hovering/selecting ANY province still summons its Hero 3D Holographic Sculpture!
      if (isTerrainActiveRef.current || isParticleActiveRef.current) {
        return "focus";
      }
      return totemModeRef.current;
    }, []);

    const syncTotemLayerMode = useCallback(() => {
      totemLayerRef.current?.setDisplayMode(resolveEffectiveTotemMode());
    }, [resolveEffectiveTotemMode]);

    const getVaultInfo = useCallback((provinceName: string) => {
      const storeEntry =
        travelPhotoStore[provinceName];
      if (!storeEntry) {
        return {
          visited: false,
          photoCount: 0,
          cityCount: 0,
          lastVisit: null as string | null,
        };
      }
      return {
        visited: !!storeEntry.visited,
        photoCount: storeEntry.photoCount ?? 0,
        cityCount: storeEntry.cityCount ?? 0,
        lastVisit: storeEntry.lastVisit ?? null,
      };
    }, []);

    const updateProvinceStyle = useCallback(
      (province: ProvinceRenderable, state: "default" | "hover" | "selected") => {
        const isHover = state === "hover";
        const isSelected = state === "selected";
        const isTerrain = isTerrainActiveRef.current;
        const isParticle = isParticleActiveRef.current;
        const isPhoto = isPhotoModeRef.current;
        const visited = province.visited && (!isPhoto || !lightRouteRef.current || lightRouteRef.current.includes(province.name));
        const theme = themeRef.current;

        const photoElevate = isPhoto && visited ? 0.14 : 0;
        const targetZ = isSelected
          ? 0.24 + photoElevate
          : isHover
            ? 0.1 + photoElevate
            : photoElevate;
        animateProvinceLift(province.group, targetZ, isSelected ? 0.36 : 0.24);
        gsap.to(province.group.scale, {
          x: isSelected ? 1.028 : 1,
          y: isSelected ? 1.028 : 1,
          z: isSelected ? 1.05 : 1,
          duration: isSelected ? 0.36 : 0.24,
          ease: "power2.out",
          overwrite: "auto",
        });

        for (const mesh of province.meshes) {
          const [topMat, sideMat] = mesh.material as Array<THREE.ShaderMaterial>;
          if (!topMat?.uniforms || !sideMat?.uniforms) continue;

          const hideSurface = isTerrain || isParticle ? 1.0 : 0.0;
          const photoFlag = isPhoto ? 1.0 : 0.0;
          const targetHover = isHover ? 1.0 : 0.0;
          const targetSelected = isSelected ? 1.0 : 0.0;

          topMat.uniforms.uVisited.value = Number(visited);
          sideMat.uniforms.uVisited.value = Number(visited);
          topMat.uniforms.uHideSurface.value = hideSurface;
          topMat.uniforms.uPhotoMode.value = photoFlag;
          sideMat.uniforms.uHideSurface.value = hideSurface;
          sideMat.uniforms.uPhotoMode.value = photoFlag;

          const topOpacity = isTerrain || isParticle
            ? 1.0
            : isPhoto
              ? isSelected
                ? 0.98
                : isHover
                  ? 0.9
                  : visited
                    ? 0.96
                    : 0.44
              : isSelected
                ? 0.99
                : isHover
                  ? 0.98
                  : 0.96;

          const sideOpacity = isTerrain || isParticle
            ? 0.0
            : isPhoto
              ? visited || isSelected
                ? 0.98
                : 0.36
              : 0.98;

          topMat.uniforms.uOpacity.value = topOpacity;
          sideMat.uniforms.uOpacity.value = sideOpacity;
          topMat.depthWrite = !(isTerrain || isParticle) && (!isPhoto || visited || isHover || isSelected);
          sideMat.depthWrite = !(isTerrain || isParticle) && (!isPhoto || visited || isSelected);

          gsap.to(topMat.uniforms.uHover, {
            value: targetHover,
            duration: 0.24,
            ease: "power2.out",
            overwrite: "auto",
          });
          gsap.to(topMat.uniforms.uSelected, {
            value: targetSelected,
            duration: 0.32,
            ease: "power2.out",
            overwrite: "auto",
          });
          gsap.to(sideMat.uniforms.uHover, {
            value: targetHover,
            duration: 0.24,
            ease: "power2.out",
            overwrite: "auto",
          });
          gsap.to(sideMat.uniforms.uSelected, {
            value: targetSelected,
            duration: 0.32,
            ease: "power2.out",
            overwrite: "auto",
          });
        }

        const tone = getProvinceTone(province.name);
        for (const line of province.lineSegments) {
          const lineMaterial = line.material as THREE.LineBasicMaterial;
          if (isTerrain) {
            lineMaterial.color.set(
              isSelected ? "#e8cf9c" : isHover ? "#68cce2" : theme.borderHex,
            );
            lineMaterial.opacity = isSelected ? 0.78 : isHover ? 0.58 : 0.20;
            line.position.z = 0.24;
          } else if (isParticle) {
            lineMaterial.color.set(isSelected ? "#e8cf9c" : isHover ? "#68cce2" : "#c8a86a");
            lineMaterial.opacity = isSelected ? 0.74 : isHover ? 0.54 : 0.18;
            line.position.z = 0.08;
          } else if (isPhoto) {
            lineMaterial.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedLine
                : visited
                  ? new THREE.Color("#d9bc82")
                  : PROVINCE_INTERACTION.dimLine,
            );
            lineMaterial.opacity = isSelected ? 0.84 : isHover ? 0.70 : visited ? 0.56 : 0.18;
            line.position.z = 0;
          } else {
            lineMaterial.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedLine
                : isHover
                  ? PROVINCE_INTERACTION.hoverLine
                  : visited
                    ? new THREE.Color("#d9bc82")
                    : tone.line,
            );
            lineMaterial.opacity = isSelected ? 0.82 : isHover ? 0.72 : visited ? 0.50 : 0.34;
            line.position.z = 0;
          }
          lineMaterial.transparent = true;
          lineMaterial.needsUpdate = true;
        }

        for (const line of province.glowLines) {
          const lineMaterial = line.material as THREE.LineBasicMaterial;
          lineMaterial.opacity = isSelected
            ? 0.40
            : isHover
              ? 0.24
              : isTerrain || isParticle
                ? 0.02
                : isPhoto
                  ? visited
                    ? 0.22
                    : 0.01
                  : visited
                    ? 0.11
                    : 0.04;
          lineMaterial.color.copy(
            isSelected
              ? PROVINCE_INTERACTION.selectedLine
              : isHover
                ? PROVINCE_INTERACTION.hoverLine
                : visited
                  ? new THREE.Color("#f2c978")
                  : tone.emissive,
          );
          lineMaterial.needsUpdate = true;
        }

        if (province.label) {
          const mat = province.label.material as THREE.SpriteMaterial;
          const isHeroTotem =
            activeHeroProvinceRef.current === province.name && totemModeRef.current !== "off";
          const hiddenInParticle = isParticle && !isSelected && !isHover;
          const dimmedInPhoto = isPhoto && !visited && !isHover && !isSelected;
          mat.opacity = isHeroTotem
            ? 0.12
            : hiddenInParticle
              ? 0.16
              : dimmedInPhoto
                ? 0.22
                : isSelected
                  ? 1
                  : isHover
                    ? 0.98
                    : isTerrain
                      ? 0.78
                      : visited
                        ? 0.95
                        : 0.76;
          province.label.position.z =
            province.depth + (isTerrain ? 0.54 : isPhoto && visited ? 0.34 : 0.14) + (isSelected ? 0.1 : 0);
        }
      },
      [],
    );

    const refreshAllProvinceStyles = useCallback(() => {
      provinceMapRef.current.forEach((province) => {
        const state =
          selectedProvinceRef.current === province.name
            ? "selected"
            : hoveredProvinceRef.current === province.name
              ? "hover"
              : "default";
        updateProvinceStyle(province, state);
      });
    }, [updateProvinceStyle]);

    const applyTerrainMode = useCallback(async () => {
      if (isTerrainActiveRef.current) return;
      const mapGroup = chinaMapGroupRef.current;
      const projection = projectionRef.current;
      const features = geoJsonFeaturesRef.current;
      if (!projection || !features.length) return;

      isTerrainActiveRef.current = true;
      stageRef.current?.setModeTint("terrain");

      // Load shaded relief texture & canvas immediately without waiting for 28MB hydro JSON!
      const [reliefAsset, reliefCanvas] = await Promise.all([
        loadReliefOnly(),
        loadReliefCanvas(),
      ]);

      if (!isTerrainActiveRef.current || mapDisplayModeRef.current !== "terrain") return;

      const heightSampler: HeightSampler = reliefCanvas
        ? createPseudoHeightSampler()
        : createFallbackHeightSampler();

      setTerrainSourceText(
        reliefCanvas
          ? "3D GPU 浮雕着色器 · Natural Earth 阴影混合 · 实时等高线"
          : "3D GPU 程序地貌浮雕 · 实时等高线",
      );

      if (terrainMeshRef.current) {
        disposeTerrainMesh(terrainMeshRef.current);
        terrainMeshRef.current = null;
      }
      if (terrainGroupRef.current) {
        mapGroup.remove(terrainGroupRef.current);
        terrainGroupRef.current = null;
      }

      const terrainGroup = new THREE.Group();
      terrainGroup.name = "china-terrain-group";
      terrainGroupRef.current = terrainGroup;

      const exaggeration = terrainExaggerationRef.current;
      const terrainResult = createTerrainMesh({
        features: features as Feature<Geometry, GeoJsonProperties>[],
        heightSampler,
        reliefTexture: reliefAsset.reliefTexture,
        segments: 240,
        baseZ: TERRAIN_BASE_Z,
        elevationScale: TERRAIN_BASE_SCALE,
        exaggeration,
        projection,
        theme: themeRef.current,
      });

      terrainMeshRef.current = terrainResult;
      Object.assign(terrainResult.material.uniforms, atmosphere.current.surface);
      terrainResult.material.uniforms.uSeasons.value = seasonWeights.current;
      terrainGroup.add(terrainResult.mesh);
      mapGroup.add(terrainGroup);

      // Glowing alpine ridges conforming to exact terrain height
      if (mountainRidgeLayerRef.current) {
        mountainRidgeLayerRef.current.dispose();
        mapGroup.remove(mountainRidgeLayerRef.current.group);
      }
      const ridgeLayer = createMountainRidgeLayer(
        projection,
        TERRAIN_BASE_SCALE * exaggeration,
        TERRAIN_BASE_Z,
      );
      mountainRidgeLayerRef.current = ridgeLayer;
      mapGroup.add(ridgeLayer.group);

      refreshAllProvinceStyles();

      // Stream hydro rivers & lakes asynchronously in background so terrain opens instantaneously!
      loadHydroAssets()
        .then(({ riversGeoJson, lakesGeoJson }) => {
          if (!isTerrainActiveRef.current || mapDisplayModeRef.current !== "terrain") return;
          if (hydroLayerRef.current) {
            disposeHydroLayer(hydroLayerRef.current);
            mapGroup.remove(hydroLayerRef.current.group);
          }
          const bbox = getCurrentChinaBBox();
          const filteredRivers = riversGeoJson
            ? simplifyShortLines(filterHydroByBBox(riversGeoJson, bbox))
            : null;
          const filteredLakes = lakesGeoJson
            ? filterHydroByBBox(lakesGeoJson, bbox)
            : null;
          const hydro = createHydroLayer(filteredRivers, filteredLakes, projection, {
            baseZ: TERRAIN_BASE_Z,
            elevationScale: TERRAIN_BASE_SCALE,
            exaggeration: terrainExaggerationRef.current,
          });
          hydroLayerRef.current = hydro;
          mapGroup.add(hydro.group);
          setHydroLayerVisibility(hydro, true);
        })
        .catch(() => {
          /* optional hydro overlay */
        });
    }, [refreshAllProvinceStyles]);

    const disableTerrainMode = useCallback(() => {
      if (!isTerrainActiveRef.current) return;
      const mapGroup = chinaMapGroupRef.current;

      if (terrainMeshRef.current) {
        disposeTerrainMesh(terrainMeshRef.current);
        terrainMeshRef.current = null;
      }
      if (terrainGroupRef.current) {
        mapGroup.remove(terrainGroupRef.current);
        terrainGroupRef.current = null;
      }
      if (mountainRidgeLayerRef.current) {
        mountainRidgeLayerRef.current.dispose();
        mapGroup.remove(mountainRidgeLayerRef.current.group);
        mountainRidgeLayerRef.current = null;
      }
      if (hydroLayerRef.current) {
        disposeHydroLayer(hydroLayerRef.current);
        mapGroup.remove(hydroLayerRef.current.group);
        hydroLayerRef.current = null;
      }

      setTerrainSourceText("");
      isTerrainActiveRef.current = false;
    }, []);

    const applyParticleMode = useCallback(async () => {
      if (isParticleActiveRef.current) return;
      const mapGroup = chinaMapGroupRef.current;
      const projection = projectionRef.current;
      const features = geoJsonFeaturesRef.current;
      if (!projection || !features.length) return;

      isParticleActiveRef.current = true;
      stageRef.current?.setModeTint("particle");

      if (particleLayerRef.current) {
        particleLayerRef.current.dispose();
        mapGroup.remove(particleLayerRef.current.group);
        particleLayerRef.current = null;
      }

      refreshAllProvinceStyles();

      const geojson: FeatureCollection<Geometry, GeoJsonProperties> = {
        type: "FeatureCollection",
        features: features as Feature<Geometry, GeoJsonProperties>[],
      };

      const layer = await createParticleTerrainLayer(
        geojson,
        projection,
        particleConfigRef.current,
        seasonWeights.current,
        atmosphere.current.surface,
      );
      if (!isParticleActiveRef.current || mapDisplayModeRef.current !== "particle") {
        layer.dispose();
        return;
      }
      particleLayerRef.current = layer;
      mapGroup.add(layer.group);
    }, [refreshAllProvinceStyles]);

    const disableParticleMode = useCallback(() => {
      if (!isParticleActiveRef.current) return;
      const mapGroup = chinaMapGroupRef.current;

      if (particleLayerRef.current) {
        particleLayerRef.current.dispose();
        mapGroup.remove(particleLayerRef.current.group);
        particleLayerRef.current = null;
      }

      isParticleActiveRef.current = false;
    }, []);

    const applyPhotoMode = useCallback(() => {
      isPhotoModeRef.current = true;
      stageRef.current?.setModeTint("photo");
      footprintLayerRef.current?.setVisible(true);
      refreshAllProvinceStyles();
    }, [refreshAllProvinceStyles]);

    const disablePhotoMode = useCallback(() => {
      if (!isPhotoModeRef.current) return;
      isPhotoModeRef.current = false;
      footprintLayerRef.current?.setVisible(false);
    }, []);

    const handleParticleConfigChange = useCallback(
      (patch: Partial<ParticleTerrainConfig>) => {
        const next = { ...particleConfigRef.current, ...patch };
        particleConfigRef.current = next;
        setParticleConfig(next);
        particleLayerRef.current?.updateConfig(patch);
      },
      [],
    );

    const applyDisplayMode = useCallback(
      async (mode: MapDisplayMode) => {
        if (mode === "terrain") {
          disableParticleMode();
          disablePhotoMode();
          await applyTerrainMode();
        } else if (mode === "particle") {
          disableTerrainMode();
          disablePhotoMode();
          await applyParticleMode();
        } else if (mode === "photo") {
          disableTerrainMode();
          disableParticleMode();
          applyPhotoMode();
        } else {
          disableTerrainMode();
          disableParticleMode();
          disablePhotoMode();
          stageRef.current?.setModeTint("standard");
          refreshAllProvinceStyles();
        }
        syncTotemLayerMode();
        riversAndAuraRef.current?.setVisible(mode === "standard" || mode === "photo");
      },
      [
        applyParticleMode,
        applyPhotoMode,
        applyTerrainMode,
        disableParticleMode,
        disablePhotoMode,
        disableTerrainMode,
        refreshAllProvinceStyles,
        syncTotemLayerMode,
      ],
    );

    const setMapDisplayMode = useCallback(
      async (mode: MapDisplayMode) => {
        mapDisplayModeRef.current = mode;
        if (!isLoadedRef.current) return;
        await applyDisplayMode(mode);
      },
      [applyDisplayMode],
    );

    const handleExaggerationChange = useCallback((value: number) => {
      terrainExaggerationRef.current = value;
      setTerrainExaggeration(value);
      if (isTerrainActiveRef.current && terrainMeshRef.current) {
        // Real-time GPU uniform morph — ZERO mesh rebuild!
        terrainMeshRef.current.setExaggeration(value, true);

        // Update alpine ridge ribbons to track the new elevation scale
        const projection = projectionRef.current;
        const mapGroup = chinaMapGroupRef.current;
        if (projection) {
          if (mountainRidgeLayerRef.current) {
            mountainRidgeLayerRef.current.dispose();
            mapGroup.remove(mountainRidgeLayerRef.current.group);
          }
          const ridgeLayer = createMountainRidgeLayer(
            projection,
            TERRAIN_BASE_SCALE * value,
            TERRAIN_BASE_Z,
          );
          mountainRidgeLayerRef.current = ridgeLayer;
          mapGroup.add(ridgeLayer.group);
        }
      }
    }, []);

    const refreshBadgePositions = useCallback(() => {
      const container = containerRef.current;
      const camera = cameraRef.current;
      if (!container || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const camDist = camera.position.length();
      const next: BadgePosition[] = [];
      const tempVec = new THREE.Vector3();

      badgeAnchorsRef.current.forEach((anchor, provinceName) => {
        if (activeHeroProvinceRef.current === provinceName) return;
        if (isPhotoModeRef.current && lightRouteRef.current && !lightRouteRef.current.includes(provinceName)) return;
        anchor.getWorldPosition(tempVec).project(camera);
        if (tempVec.z <= -1 || tempVec.z >= 1) return;
        const data = getVaultInfo(provinceName);
        if (!data.visited || !data.photoCount) return;
        next.push({
          name: provinceName,
          photoCount: data.photoCount,
          x: ((tempVec.x + 1) / 2) * w,
          y: ((-tempVec.y + 1) / 2) * h,
          compact: w < 1100 || camDist > 8.6,
          dotOnly: camDist > 10.4,
        });
      });

      const signature = next
        .map(
          (item) =>
            `${item.name}:${item.photoCount}:${Math.round(item.x)}:${Math.round(item.y)}:${item.compact ? 1 : 0}:${item.dotOnly ? 1 : 0}`,
        )
        .join("|");
      if (signature === lastBadgeSignatureRef.current) return;
      lastBadgeSignatureRef.current = signature;
      setBadgePositions(next);
    }, [getVaultInfo]);

    const syncFootprints = useCallback((route: string[] | null) => {
      const nodes: FootprintNode[] = [];
      const provinces = provinceMapRef.current;
      for (const province of provinces.values()) {
        const data = getVaultInfo(province.name);
        Object.assign(province, data);
        if (data.visited && data.photoCount > 0 && !province.badgeAnchor) {
          const anchor = new THREE.Object3D();
          anchor.position.copy(province.anchorLocal).setZ(province.depth + .18);
          chinaMapGroupRef.current.add(anchor);
          province.badgeAnchor = anchor;
          badgeAnchorsRef.current.set(province.name, anchor);
        } else if (!data.visited && province.badgeAnchor) {
          province.badgeAnchor.removeFromParent();
          province.badgeAnchor = undefined;
          badgeAnchorsRef.current.delete(province.name);
        }
      }
      for (const name of route ?? provinces.keys()) {
        const province = provinces.get(name);
        if (!province?.visited) continue;
        nodes.push({ name, position: province.anchorLocal.clone().setZ(province.depth + .14),
          photoCount: province.photoCount, lastVisit: province.lastVisit });
      }
      footprintLayerRef.current?.setNodes(nodes, !!route);
    }, [getVaultInfo]);

    useEffect(() => {
      lightRouteRef.current = lightRoute;
      if (!isLoadedRef.current) return;
      syncFootprints(lightRoute);
      refreshAllProvinceStyles();
    }, [archiveVersion, lightRoute, syncFootprints, refreshAllProvinceStyles]);

    const bindProvinceInfoCard = useCallback(
      (provinceName: string | null) => {
        if (!provinceName) {
          onSelectProvince(null);
          return;
        }
        const info =
          provinceMeta[provinceName as keyof typeof provinceMeta] ??
          ({
            name: provinceName,
            capital: "暂无数据",
            region: "中国",
            population: "暂无数据",
            area: "暂无数据",
            description: "该省份详细数据待补充。",
          } as ProvinceMeta);
        onSelectProvince(info);
      },
      [onSelectProvince],
    );

    const syncHeroTotem = useCallback(
      (overrideName?: string | null) => {
        const target = totemModeRef.current === "off" ? null :
          overrideName !== undefined
            ? overrideName
            : (hoveredProvinceRef.current ?? selectedProvinceRef.current);
        const prev = activeHeroProvinceRef.current;
        if (target === prev) return;
        activeHeroProvinceRef.current = target;
        const meta = totemLayerRef.current?.setActiveProvince(target) ?? null;
        onActiveTotemChangeRef.current?.(totemModeRef.current === "off" ? null : meta);

        // Update affected sprite labels so the floating 3D sculpture is completely unobstructed
        if (prev) {
          const prevProv = provinceMapRef.current.get(prev);
          if (prevProv) {
            const st =
              selectedProvinceRef.current === prev
                ? "selected"
                : hoveredProvinceRef.current === prev
                  ? "hover"
                  : "default";
            updateProvinceStyle(prevProv, st);
          }
        }
        if (target) {
          const nextProv = provinceMapRef.current.get(target);
          if (nextProv) {
            const st =
              selectedProvinceRef.current === target
                ? "selected"
                : hoveredProvinceRef.current === target
                  ? "hover"
                  : "default";
            updateProvinceStyle(nextProv, st);
          }
        }
      },
      [updateProvinceStyle],
    );

    useEffect(() => {
      totemModeRef.current = totemMode;
      syncTotemLayerMode();
      if (scenicTourRef.current || travelReplayRef.current) syncHeroTotem(selectedProvinceRef.current);
      else syncHeroTotem();
    }, [totemMode, syncTotemLayerMode, syncHeroTotem]);

    const updateProvinceHover = useCallback(
      (provinceName: string | null) => {
        const previous = hoveredProvinceRef.current;
        if (previous === provinceName) return;
        if (previous && previous !== selectedProvinceRef.current) {
          const previousProvince = provinceMapRef.current.get(previous);
          if (previousProvince) updateProvinceStyle(previousProvince, "default");
        }
        hoveredProvinceRef.current = provinceName;
        if (provinceName && provinceName !== selectedProvinceRef.current) {
          const current = provinceMapRef.current.get(provinceName);
          if (current) updateProvinceStyle(current, "hover");
        }
        if (!scenicTourRef.current) {
          syncHeroTotem();
        }
      },
      [syncHeroTotem, updateProvinceStyle],
    );

    const resetCamera = useCallback(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      viewPresetIndexRef.current = 0;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(camera.position, {
        x: DEFAULT_CAMERA_POS.x,
        y: DEFAULT_CAMERA_POS.y,
        z: DEFAULT_CAMERA_POS.z,
        duration: 0.78,
        ease: "power2.out",
      });
      gsap.to(controls.target, {
        x: DEFAULT_CAMERA_TARGET.x,
        y: DEFAULT_CAMERA_TARGET.y,
        z: DEFAULT_CAMERA_TARGET.z,
        duration: 0.78,
        ease: "power2.out",
      });
    }, []);

    const toggleTiltView = useCallback(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const next = ((viewPresetIndexRef.current + 1) % 3) as 0 | 1 | 2;
      viewPresetIndexRef.current = next;
      const dest =
        next === 0
          ? DEFAULT_CAMERA_POS
          : next === 1
            ? LOW_CINEMATIC_CAMERA_POS
            : TOPDOWN_CAMERA_POS;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(camera.position, {
        x: dest.x,
        y: dest.y,
        z: dest.z,
        duration: 0.82,
        ease: "power2.inOut",
      });
      gsap.to(controls.target, {
        x: DEFAULT_CAMERA_TARGET.x,
        y: DEFAULT_CAMERA_TARGET.y,
        z: DEFAULT_CAMERA_TARGET.z,
        duration: 0.82,
        ease: "power2.inOut",
      });
    }, []);

    const focusChinaCameraOnProvince = useCallback((provinceName: string) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const province = provinceMapRef.current.get(provinceName);
      if (!province) return;

      const world = province.anchorLocal.clone();
      chinaMapGroupRef.current.localToWorld(world);

      // Keep province slightly left-of-center so right drawer doesn't occlude the 3D sculpture
      const targetX = THREE.MathUtils.clamp(world.x + 0.42, -1.4, 1.4);
      const targetY = THREE.MathUtils.clamp(world.y, -1.25, 1.25);
      const isTopDown = viewPresetIndexRef.current === 2;
      const camOffsetY = isTopDown ? -1.15 : -3.55;
      const camZ = isTopDown ? 5.9 : 3.25;

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(controls.target, {
        x: targetX,
        y: targetY,
        z: world.z + 0.32,
        duration: 0.78,
        ease: "power2.out",
      });
      gsap.to(camera.position, {
        x: targetX + 0.16,
        y: targetY + camOffsetY,
        z: camZ,
        duration: 0.78,
        ease: "power2.out",
      });
    }, []);

    const refreshSelectionAccents = useCallback((provinceName: string | null) => {
      const fly = flylineLayerRef.current;
      const chase = outlineChaseRef.current;
      if (!fly || !chase) return;

      if (!provinceName) {
        fly.clear();
        chase.clearProvince();
        return;
      }

      const source = provinceMapRef.current.get(provinceName);
      if (!source) {
        fly.clear();
        chase.clearProvince();
        return;
      }

      const from = source.anchorLocal.clone();
      const candidates = Array.from(provinceMapRef.current.values())
        .filter((p) => p.name !== provinceName)
        .map((p) => ({
          to: p.anchorLocal.clone(),
          dist: from.distanceTo(p.anchorLocal),
          score: (p.visited ? 2.4 : 1) + Math.min(p.photoCount, 40) / 40,
        }))
        .sort((a, b) => b.score / (0.35 + b.dist) - a.score / (0.35 + a.dist))
        .slice(0, 7);

      fly.setSource(
        from,
        candidates.map((c) => c.to),
      );

      const rings: THREE.Vector3[][] = [];
      for (const line of source.lineSegments) {
        const pos = line.geometry.getAttribute("position");
        if (!pos || pos.count < 3) continue;
        const ring: THREE.Vector3[] = [];
        for (let i = 0; i < pos.count; i += 1) {
          ring.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i) + 0.025));
        }
        rings.push(ring);
      }
      chase.setRings(rings);
    }, []);

    const updateProvinceSelected = useCallback(
      (provinceName: string | null) => {
        const previous = selectedProvinceRef.current;
        if (previous) {
          const previousProvince = provinceMapRef.current.get(previous);
          if (previousProvince) updateProvinceStyle(previousProvince, "default");
        }

        selectedProvinceRef.current = provinceName;
        if (provinceName) {
          const current = provinceMapRef.current.get(provinceName);
          if (current) updateProvinceStyle(current, "selected");
        }
        refreshSelectionAccents(provinceName);
        syncHeroTotem(provinceName);
      },
      [refreshSelectionAccents, syncHeroTotem, updateProvinceStyle],
    );

    const closeProvincePopup = useCallback(() => {
      updateProvinceHover(null);
      updateProvinceSelected(null);
      bindProvinceInfoCard(null);
      setTooltip(null);
    }, [bindProvinceInfoCard, updateProvinceHover, updateProvinceSelected]);

    const launchFlight = async (route: FlightRoute) => {
      setPickingFlight(false);
      const scene = sceneRef.current, controls = controlsRef.current;
      const canvas = rendererRef.current?.domElement;
      if (!canGuide || !scene || !controls || !canvas || preparingFlight || flightRef.current) return;
      // Stop the residual orbit at click time, before the first texture decode.
      gsap.killTweensOf(controls.object.position);
      gsap.killTweensOf(controls.target);
      const home = controls.object.position.clone(), origin = controls.target.clone();
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = damping;
      controls.object.position.copy(home);
      controls.target.copy(origin);
      controls.object.lookAt(origin);
      clearTimeout(flightExpiry.current);
      if (flightWorldRef.current?.route !== route) {
        releaseFlight();
        let cancelled = false;
        const cancel = () => { cancelled = true; };
        const escape = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return;
          event.stopImmediatePropagation();
          cancel();
        };
        controls.addEventListener("start", cancel);
        window.addEventListener("keydown", escape, true);
        setPreparingFlight(true);
        try {
          const { loadFlightLandscape } = await import("@/utils/flightLandscape");
          if (cancelled || sceneRef.current !== scene) return;
          const world = await loadFlightLandscape(scene.environment, route);
          if (cancelled || sceneRef.current !== scene || !canvas.isConnected || appModeRef.current !== "china") {
            world.dispose();
            return;
          }
          world.clouds.setReduced(reducedFlight.current);
          flightWorldRef.current = world;
          composerRef.current?.insertPass(world.clouds.pass, 1);
        } catch {
          setDropNotice("实景地图加载失败，请重试");
          window.setTimeout(() => setDropNotice(null), 3200);
          return;
        } finally {
          controls.removeEventListener("start", cancel);
          window.removeEventListener("keydown", escape, true);
          setPreparingFlight(false);
        }
      }
      if (appModeRef.current !== "china" || !dragonVisibleRef.current ||
          filmRef.current || scenicTourRef.current || travelReplayRef.current) {
        releaseFlight();
        return;
      }
      interactionEnabledRef.current = false;
      dragonLayerRef.current?.pearl.setEnabled(false);
      setTooltip(null);
      updateProvinceHover(null);
      const world = flightWorldRef.current;
      world.camera.aspect = canvas.clientWidth / canvas.clientHeight;
      flightRef.current = createDragonFlight({
        controls, canvas, world,
        onChange: setFlightStatus,
        onFinish() {
          interactionEnabledRef.current = true;
          flightExpiry.current = window.setTimeout(releaseFlight, 45000);
          onFlightChange(false);
          setFlightStatus(null);
          canvas.style.cursor = "grab";
        },
      });
      onFlightChange(true);
    };

    const handleProvinceClick = useCallback(
      (provinceName: string | null) => {
        if (!provinceName) {
          resetCamera();
          closeProvincePopup();
          return;
        }
        updateProvinceSelected(provinceName);
        bindProvinceInfoCard(provinceName);
        focusChinaCameraOnProvince(provinceName);

        const province = provinceMapRef.current.get(provinceName);
        if (!province) return;

        // Luminous gold shockwave pulse ring at selected province
        const mapGroup = chinaMapGroupRef.current;
        const scanRing = new THREE.Mesh(
          new THREE.RingGeometry(0.03, 0.075, 48),
          new THREE.MeshBasicMaterial({
            color: 0xf5dca8,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        scanRing.position.set(
          province.anchorLocal.x,
          province.anchorLocal.y,
          province.anchorLocal.z + 0.06,
        );
        scanRing.renderOrder = 48;
        mapGroup.add(scanRing);
        gsap.to(scanRing.scale, {
          x: 13,
          y: 13,
          duration: 0.7,
          ease: "power2.out",
        });
        gsap.to(scanRing.material as THREE.MeshBasicMaterial, {
          opacity: 0,
          duration: 0.7,
          ease: "power2.out",
          onComplete: () => {
            mapGroup.remove(scanRing);
            (scanRing.material as THREE.Material).dispose();
            scanRing.geometry.dispose();
          },
        });
      },
      [
        bindProvinceInfoCard,
        closeProvincePopup,
        focusChinaCameraOnProvince,
        resetCamera,
        updateProvinceSelected,
      ],
    );

    const selectProvinceByName = useCallback(
      (provinceName: string) => {
        if (provinceMapRef.current.has(provinceName)) {
          handleProvinceClick(provinceName);
        }
      },
      [handleProvinceClick],
    );

    const loadChinaProvinceGeoJSON = useCallback(async (approach?: Promise<void>) => {
      const scene = sceneRef.current;
      const container = containerRef.current;
      if (!scene || !container) return;

      // Fetch during the flight, but defer synchronous terrain baking until
      // the globe camera settles behind the seal.
      const [response] = await Promise.all([
        fetch("/assets/geo/china-provinces.geojson"),
        approach,
      ]);
      const geojson = (await response.json()) as FeatureCollection<
        Geometry,
        GeoJsonProperties
      >;

      const projection = createChinaProjection(
        geojson,
        container.clientWidth || 1200,
        container.clientHeight || 700,
      );
      projectionRef.current = projection;
      const lights = atmosphere.current.surface.uCityLights;
      lights.value?.dispose();
      lights.value = cityLights(projection);
      geoJsonFeaturesRef.current = geojson.features as ProvinceFeature[];

      const mapGroup = chinaMapGroupRef.current;
      flylineLayerRef.current?.dispose();
      outlineChaseRef.current?.dispose();
      footprintLayerRef.current?.dispose();
      totemLayerRef.current?.dispose();
      riversAndAuraRef.current?.dispose();
      topoDataMapRef.current?.dispose();
      chinaMaskRef.current?.dispose();
      flylineLayerRef.current = null;
      outlineChaseRef.current = null;
      footprintLayerRef.current = null;
      totemLayerRef.current = null;
      riversAndAuraRef.current = null;
      topoDataMapRef.current = null;
      chinaMaskRef.current = null;
      provinceTopShadersRef.current = [];
      mapGroup.clear();
      provinceMapRef.current.clear();
      badgeAnchorsRef.current.clear();
      pickableMeshesRef.current = [];

      // Bake per-pixel topographic elevation + analytical normal map across China's exact bounds
      const chinaMask = createGeoJsonRasterMask(
        geojson.features as Feature<Geometry, GeoJsonProperties>[],
        projection,
        1024,
      );
      const topoDataMap = bakeChinaTopoDataMap(projection, chinaMask.bounds, 512, 384);
      chinaMaskRef.current = chinaMask;
      topoDataMapRef.current = topoDataMap;

      const baseLine = new THREE.LineBasicMaterial({
        color: 0xe8c682,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        depthTest: true,
      });
      const glowLineMaterial = new THREE.LineBasicMaterial({
        color: 0xf5dca8,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });

      for (const feature of geojson.features as ProvinceFeature[]) {
        const provinceName =
          (feature.properties?.name as string) ||
          (feature.properties?.fullname as string) ||
          (feature.properties?.NAME as string) ||
          (feature.properties?.Name as string);
        if (!provinceName) continue;

        const vaultInfo = getVaultInfo(provinceName);
        const tone = getProvinceTone(provinceName);
        const depth = getProvinceDepth({
          visited: vaultInfo.visited,
          photoCount: vaultInfo.photoCount,
          region: tone.region,
        });

        const provinceTopTemplate = createProvinceTopShaderMaterial({
          topoMap: topoDataMap,
          regionTint: tone.fill,
          emissiveTint: tone.emissive,
          visited: vaultInfo.visited,
        });
        const provinceSideTemplate = createProvinceSideShaderMaterial({
          baseColor: tone.side,
          accentColor: tone.line,
          depth,
          visited: vaultInfo.visited,
        });

        const bundle = createProvinceMeshes(feature, projection, {
          topMaterial: provinceTopTemplate,
          sideMaterial: provinceSideTemplate,
          lineMaterial: baseLine,
          depth,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.015,
        });
        provinceTopTemplate.dispose();
        provinceSideTemplate.dispose();
        if (!bundle.meshes.length) continue;

        for (const mesh of bundle.meshes) {
          const mats = mesh.material as THREE.ShaderMaterial[];
          if (mats[0]?.isShaderMaterial) {
            Object.assign(mats[0].uniforms, atmosphere.current.surface);
            mats[0].uniforms.uSeasons.value = seasonWeights.current;
            provinceTopShadersRef.current.push(mats[0]);
          }
        }

        mapGroup.add(bundle.group);

        const centroidFromProps = feature.properties?.centroid as number[] | undefined;
        const centerFromProps = feature.properties?.center as number[] | undefined;
        const computedCentroid =
          centroidFromProps ||
          centerFromProps ||
          (geoCentroid(feature as GeoJSON.Feature) as [number, number] | null);

        let anchorLocal = new THREE.Vector3(0, 0, depth + 0.05);
        if (computedCentroid) {
          const point = projection(computedCentroid as [number, number]);
          if (point) {
            anchorLocal = new THREE.Vector3(point[0] / 100, -(point[1] / 100), depth + 0.05);
          }
        } else {
          const box = new THREE.Box3().setFromObject(bundle.group);
          box.getCenter(anchorLocal);
          anchorLocal.z = depth + 0.05;
        }

        const renderable: ProvinceRenderable = {
          name: provinceName,
          group: bundle.group,
          meshes: bundle.meshes,
          lineSegments: bundle.lineSegments,
          glowLines: [],
          visited: vaultInfo.visited,
          photoCount: vaultInfo.photoCount,
          cityCount: vaultInfo.cityCount,
          lastVisit: vaultInfo.lastVisit,
          depth,
          anchorLocal,
        };

        for (const mesh of renderable.meshes) {
          mesh.renderOrder = 24;
        }
        for (const line of renderable.lineSegments) {
          line.renderOrder = 25;
        }
        for (const line of bundle.lineSegments) {
          const glow = line.clone();
          glow.material = glowLineMaterial.clone();
          glow.position.z += 0.014;
          glow.renderOrder = 26;
          renderable.glowLines.push(glow);
          bundle.group.add(glow);
        }

        const shortName = provinceName
          .replace("维吾尔自治区", "")
          .replace("壮族自治区", "")
          .replace("回族自治区", "")
          .replace("自治区", "")
          .replace("特别行政区", "")
          .replace("省", "")
          .replace("市", "");

        const label = createLabelSprite(shortName, vaultInfo.visited);
        if (label) {
          label.position.set(anchorLocal.x, anchorLocal.y, depth + 0.14);
          label.renderOrder = 35;
          renderable.label = label;
          mapGroup.add(label);
        }

        provinceMapRef.current.set(provinceName, renderable);
        pickableMeshesRef.current.push(...bundle.meshes);
        updateProvinceStyle(renderable, "default");

        if (renderable.visited) {
          for (const glow of renderable.glowLines) {
            gsap.to(glow.material as THREE.LineBasicMaterial, {
              opacity: 0.16,
              duration: 2.0 + Math.random() * 0.9,
              yoyo: true,
              repeat: -1,
              ease: "sine.inOut",
            });
          }
        }
      }

      baseLine.dispose();
      glowLineMaterial.dispose();

      // Accent layers: Shimmering major Chinese rivers + coastal bathymetry, GPU comet flylines, outline chase, Footprint pillars, and 3D Particle Totems
      const riversAndAura = createChinaRiversAndAura(projection, chinaMask, seasonWeights.current);
      const flylayer = createFlylineLayer();
      const chaseLayer = createOutlineChaseLayer();
      const footprintLayer = createFootprintBeaconLayer();
      const totemLayer = createProvinceParticleTotems();

      riversAndAuraRef.current = riversAndAura;
      flylineLayerRef.current = flylayer;
      outlineChaseRef.current = chaseLayer;
      footprintLayerRef.current = footprintLayer;
      totemLayerRef.current = totemLayer;
      mapGroup.add(
        riversAndAura.group,
        flylayer.group,
        chaseLayer.group,
        footprintLayer.group,
        totemLayer.group,
      );

      const capitalPoints: THREE.Vector3[] = [];
      const totemAnchors: Array<{ name: string; anchor: THREE.Vector3 }> = [];
      provinceMapRef.current.forEach((p) => {
        capitalPoints.push(p.anchorLocal);
        totemAnchors.push({ name: p.name, anchor: p.anchorLocal });
      });
      chaseLayer.setNationalPath(buildConvexHullPath(capitalPoints, 0.18));
      syncFootprints(null);
      totemLayer.setProvinces(totemAnchors);
      totemLayer.setDisplayMode(resolveEffectiveTotemMode());

      // Center map cleanly in world XY
      const mapBounds = new THREE.Box3().setFromObject(mapGroup);
      const mapCenter = new THREE.Vector3();
      mapBounds.getCenter(mapCenter);
      mapGroup.position.set(-mapCenter.x - 0.32, -mapCenter.y + 0.05, 0.12);
      mapGroup.rotation.set(0, 0, 0);
      mapGroup.scale.setScalar(1.06);
      setGroupOpacity(mapGroup, 0);
      mapGroup.visible = false;
      mapGroup.renderOrder = 20;
      isLoadedRef.current = true;
    }, [getVaultInfo, resolveEffectiveTotemMode, syncFootprints, updateProvinceStyle]);

    const enterChinaMode = useCallback(async (approach: Promise<void>, onReveal: () => void) => {
      const scene = sceneRef.current;
      const wrap = containerRef.current;
      if (!scene) return;
      if (isLoadedRef.current) {
        await approach;
      } else {
        await loadChinaProvinceGeoJSON(approach);
      }
      const mapGroup = chinaMapGroupRef.current;
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      interactionEnabledRef.current = false;

      if (camera && controls) {
        viewPresetIndexRef.current = 0;
        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);
        camera.position.copy(DEFAULT_CAMERA_POS).add(new THREE.Vector3(0, -1.1, 1.8));
        controls.target.copy(DEFAULT_CAMERA_TARGET);
        controls.update();
      }

      if (wrap) {
        gsap.killTweensOf(wrap);
        wrap.style.visibility = "visible";
        wrap.classList.add("is-blooming");
        gsap.set(wrap, { opacity: 0, scale: 0.96 });
      }

      mapGroup.visible = true;
      setGroupOpacity(mapGroup, 0);

      // Render once while hidden, then start the tweens on a fresh frame
      // so shader compilation time is never counted toward the crossfade.
      startRenderRef.current();
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      onReveal();

      const tasks: Promise<void>[] = [
        new Promise<void>((resolve) => {
          if (!wrap) {
            resolve();
            return;
          }
          gsap.to(wrap, {
            opacity: 1,
            scale: 1,
            duration: 1.15,
            ease: "sine.inOut",
            onComplete: () => {
              wrap.classList.remove("is-blooming");
              resolve();
            },
          });
        }),
        animateGroupVisibility(mapGroup, {
          fromOpacity: 0,
          toOpacity: 1,
          fromScale: 0.88,
          toScale: 1.06,
          fromZ: 0.0,
          toZ: 0.12,
          duration: 1.25,
          ease: "sine.inOut",
        }),
      ];

      if (camera) {
        tasks.push(
          new Promise<void>((resolve) => {
            gsap.to(camera.position, {
              x: DEFAULT_CAMERA_POS.x,
              y: DEFAULT_CAMERA_POS.y,
              z: DEFAULT_CAMERA_POS.z,
              duration: 1.35,
              ease: "sine.inOut",
              onComplete: () => resolve(),
            });
          }),
        );
      }

      await Promise.all(tasks);
      refreshAllProvinceStyles();
      refreshBadgePositions();
      interactionEnabledRef.current = true;
    }, [loadChinaProvinceGeoJSON, refreshAllProvinceStyles, refreshBadgePositions]);

    const exitChinaMode = useCallback(async () => {
      const mapGroup = chinaMapGroupRef.current;
      const wrap = containerRef.current;
      interactionEnabledRef.current = false;
      flylineLayerRef.current?.clear();
      outlineChaseRef.current?.clearProvince();
      totemLayerRef.current?.setActiveProvince(null);
      activeHeroProvinceRef.current = null;
      onActiveTotemChangeRef.current?.(null);
      disableTerrainMode();
      disableParticleMode();
      disablePhotoMode();
      if (wrap) wrap.classList.add("is-blooming");

      await Promise.all([
        new Promise<void>((resolve) => {
          if (!wrap) {
            resolve();
            return;
          }
          gsap.to(wrap, {
            opacity: 0,
            scale: 0.96,
            duration: 0.65,
            ease: "power2.inOut",
            onComplete: () => {
              wrap.classList.remove("is-blooming");
              resolve();
            },
          });
        }),
        animateGroupVisibility(mapGroup, {
          fromOpacity: 1,
          toOpacity: 0,
          fromScale: 1.06,
          toScale: 0.9,
          fromZ: 0.12,
          toZ: 0.02,
          duration: 0.65,
          ease: "power2.inOut",
        }),
      ]);

      mapGroup.visible = false;
      setBadgePositions([]);
      resetCamera();
      closeProvincePopup();
    }, [
      closeProvincePopup,
      disableParticleMode,
      disablePhotoMode,
      disableTerrainMode,
      resetCamera,
    ]);

    const frameTripRoute = useCallback((route: TripRouteResult) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      const projection = projectionRef.current ?? createChinaProjection();
      if (!camera || !controls || !route.stops.length) return;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const s of route.stops) {
        const xy = lngLatToXY(projection, s.location.lng, s.location.lat);
        if (!xy) continue;
        minX = Math.min(minX, xy[0]);
        maxX = Math.max(maxX, xy[0]);
        minY = Math.min(minY, xy[1]);
        maxY = Math.max(maxY, xy[1]);
      }
      if (!Number.isFinite(minX)) return;

      const cx = (minX + maxX) * 0.5 + 0.35; // Slight right offset so right-hand planner panel doesn't cover route
      const cy = (minY + maxY) * 0.5;
      const span = Math.max(Math.hypot(maxX - minX, maxY - minY), 1.4);
      const dist = THREE.MathUtils.clamp(span * 2.05 + 2.4, 4.2, 8.6);

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(controls.target, {
        x: cx,
        y: cy,
        z: 0.28,
        duration: 1.05,
        ease: "power3.out",
      });
      gsap.to(camera.position, {
        x: cx,
        y: cy - dist * 0.72,
        z: dist * 0.74,
        duration: 1.05,
        ease: "power3.out",
        onUpdate: () => controls.update(),
      });
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        enterChinaMode,
        exitChinaMode,
        loadChinaProvinceGeoJSON,
        updateProvinceHover,
        updateProvinceSelected,
        bindProvinceInfoCard,
        setMapDisplayMode,
        resetCamera,
        zoom: scale => controlsRef.current?.dollyIn(scale),
        toggleTiltView,
        selectProvinceByName,
        frameTripRoute,
        dismissPearl: () => dragonLayerRef.current?.pearl.dismiss() ?? false,
      }),
      [
        bindProvinceInfoCard,
        enterChinaMode,
        exitChinaMode,
        frameTripRoute,
        loadChinaProvinceGeoJSON,
        resetCamera,
        selectProvinceByName,
        setMapDisplayMode,
        toggleTiltView,
        updateProvinceHover,
        updateProvinceSelected,
      ],
    );

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
      // Map sits on XY with vertical elevation along +Z, so +Z MUST be camera.up for true 2.5D OrbitControls!
      camera.up.set(0, 0, 1);
      camera.position.copy(DEFAULT_CAMERA_POS);
      camera.lookAt(DEFAULT_CAMERA_TARGET);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.setClearColor(0x050812, 1);
      rendererRef.current = renderer;
      container.appendChild(renderer.domElement);

      // Procedural PMREM studio environment map for luxury porcelain/jade clearcoat reflections
      const studioEnv = createCelestialStudioEnvMap(renderer);
      scene.environment = studioEnv.envMap;

      // Post-processing EffectComposer with MSAA HalfFloat target + Selective UnrealBloom
      const renderTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 4,
        depthTexture: new THREE.DepthTexture(w, h),
      });
      const composer = new EffectComposer(renderer, renderTarget);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.44, 0.92);
      bloomPass.enabled = bloomEnabledRef.current;
      const cinemaGrade = createCinemaGradePass(w, h);
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(cinemaGrade.pass);
      composer.addPass(outputPass);
      composerRef.current = composer;
      bloomPassRef.current = bloomPass;

      // Real interactive Z-up 2.5D OrbitControls (45° default tilt, free 360° orbit & low-angle hero tilt!)
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.068;
      controls.screenSpacePanning = true;
      controls.rotateSpeed = 0.62;
      controls.zoomSpeed = 0.85;
      controls.panSpeed = 0.65;
      controls.minDistance = 2.6;
      controls.maxDistance = 13.5;
      controls.minPolarAngle = 0.12;
      controls.maxPolarAngle = Math.PI * 0.43;
      controls.target.copy(DEFAULT_CAMERA_TARGET);
      controls.update();
      controls.addEventListener("start", () => {
        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);
        if (scenicTourRef.current) {
          onStopScenicTourRef.current?.();
        }
        if (travelReplayRef.current) {
          onStopTravelReplayRef.current?.();
        }
      });
      controlsRef.current = controls;

      // Obsidian nebula sky dome + subtle cinematic volumetric god-rays
      const air = atmosphere.current;
      const backdropDome = createObsidianBackdropDome(seasonWeights.current, air);
      const godRays = createCelestialGodRays(seasonWeights.current, air);
      const weather = createSeasonWeather(air.particles, air.wind, air.measuredWind);
      const windField = createWindField();
      scene.add(backdropDome, godRays.mesh, weather);

      // Studio three-point celestial lighting (restrained luxury museum contrast)
      const ambient = new THREE.AmbientLight(0xdce8ff, 0.36);
      const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.05);
      keyLight.position.set(5.5, -4.5, 9.0);
      const fillLight = new THREE.DirectionalLight(0x68d4e8, 0.46);
      fillLight.position.set(-6.0, 4.0, 5.5);
      const rimLight = new THREE.DirectionalLight(0xf2c982, 0.36);
      rimLight.position.set(0.5, 7.5, 4.0);
      scene.add(ambient, keyLight, fillLight, rimLight);

      // GPU procedural cartographic stage + starlight dust
      const stage = createCartographicStage({
        radius: 7.4,
        center: [-0.32, 0.02, -0.08],
        dustCount: 240,
      });
      stageRef.current = stage;
      scene.add(stage.group);

      // 3D Imperial Jade & Gold Chinese Dragon + drifting ink-jade sea of clouds encircling China
      let dragonTime = 0;
      const dragonLayer = createChinaDragonLayer(camera, renderer, setPearlActive, seasonWeights.current, air);
      dragonLayer.setVisible(dragonVisibleRef.current);
      dragonLayerRef.current = dragonLayer;
      scene.add(dragonLayer.group);

      // 3D glowing trip route layer (external map MCP / local fallback)
      // Mount directly on `scene` (like dragonLayer) so `chinaMapGroupRef.current.clear()`
      // during GeoJSON reload never detaches it.
      const tripRouteLayer = createTripRouteLayer();
      tripRouteLayerRef.current = tripRouteLayer;
      if (tripRouteDataRef.current) tripRouteLayer.setRoute(tripRouteDataRef.current);
      scene.add(tripRouteLayer.group);

      // Group holding user-dropped local EXIF GPS memory beacons
      const customPinGroup = new THREE.Group();
      customPinGroup.name = "exif-custom-pins";
      customPinGroupRef.current = customPinGroup;
      chinaMapGroupRef.current.add(customPinGroup);

      const rootGroup = chinaMapGroupRef.current;
      scene.add(rootGroup);

      const standardMaterials = standardMaterialsRef.current;
      const provinceMap = provinceMapRef.current;
      const badgeAnchors = badgeAnchorsRef.current;
      const head = new THREE.Vector3();
      let visiting: string | null = null;
      function updateLandmarks(time: number, flying: boolean) {
        const layer = totemLayerRef.current;
        if (!layer) return;
        const idle = !hoveredProvinceRef.current && !selectedProvinceRef.current &&
          !filmRef.current && !scenicTourRef.current && !travelReplayRef.current;
        const automatic = idle && !flying && interactionEnabledRef.current &&
          appModeRef.current === "china" && totemModeRef.current === "all";
        let next: string | null = null;
        if (automatic && dragonLayer.getHeadPosition(head)) {
          rootGroup.worldToLocal(head);
          // Give the current landmark a small lead, but allow a closer
          // neighbour to take over even in the Pearl River Delta.
          let nearest = .48;
          for (const name of LANDMARK_PROVINCES) {
            const anchor = provinceMap.get(name)?.anchorLocal;
            if (!anchor) continue;
            const distance = Math.hypot(head.x-anchor.x, head.y-anchor.y);
            const score = visiting === name ? distance * .72 : distance;
            if (score < nearest) {
              nearest = score;
              next = name;
            }
          }
        }
        if (idle && (next || visiting)) syncHeroTotem(next);
        visiting = next;
        const focus = activeHeroProvinceRef.current;
        const province = focus ? provinceMap.get(focus) : null;
        const lift = isTerrainActiveRef.current || isParticleActiveRef.current
          ? .48 : (province?.group.position.z ?? 0);
        layer.update(time, !!visiting, scenicTourRef.current || !!filmRef.current, lift);
      }

      const adapt = adaptiveResolution(renderer, composer);
      const render = () => {
        rafRef.current = 0;
        if (document.hidden || appModeRef.current === "globe" || appModeRef.current === "province") return;

        const now = performance.now();
        const dt = lastFrameTimeRef.current
          ? Math.min(0.05, (now - lastFrameTimeRef.current) / 1000)
          : 0.016;
        lastFrameTimeRef.current = now;
        const timeSec = now * 0.001;

        const flight = flightRef.current;
        const film = filmRef.current;
        adapt(now, appModeRef.current === "china" && !film && !flight?.paused);
        if (flight?.paused || film?.paused) {
          rafRef.current = requestAnimationFrame(render);
          return;
        }
        const tour = film ? film.advance(dt) : !flight ? tourRef.current?.(dt) : undefined;
        if (film) camera.lookAt(controls.target);
        else if (!flight) controls.update();
        const pose = flight?.update(dt);
        if (flight && pose === null) {
          flight.dispose();
          flightRef.current = null;
        }
        if (renderPass.scene !== (pose?.world.scene ?? scene)) {
          totemLayerRef.current?.setVisible(!pose);
        }
        renderPass.scene = pose?.world.scene ?? scene;
        renderPass.camera = pose?.world.camera ?? camera;
        if (pose) {
          dragonTime += dt;
          dragonLayer.update(dragonTime, pose);
          composer.render();
          rafRef.current = requestAnimationFrame(render);
          return;
        }
        stage.update(timeSec);
        air.update(dt, skyRef.current.utcHourOffset, skyRef.current.sky, seasonWeights.current);
        if (rootGroup.visible && projectionRef.current) {
          if (!windField.mesh.parent) rootGroup.add(windField.mesh);
          windField.update(skyRef.current.sky.live, projectionRef.current, timeSec);
        }
        const { x: dawn, y: day, z: dusk, w: night } = air.light;
        keyLight.position.set(5.5 + 2.5*dawn - 13.5*dusk, -4.5, 9 - 5.6*(dawn + dusk));
        keyLight.intensity = 1.05 + .34*day - .6*night;
        keyLight.color.setRGB(1, .871 - .34*dawn - .45*dusk, .658 - .28*dawn - .46*dusk + .34*night);
        ambient.intensity = .36 + .15*day - .16*night;
        weather.visible = air.particles.lengthSq() > .00001;
        weather.material.uniforms.uTime.value = timeSec;

        if (isTerrainActiveRef.current && terrainMeshRef.current) {
          terrainMeshRef.current.update(timeSec);
        }
        if (isParticleActiveRef.current && particleLayerRef.current) {
          particleLayerRef.current.updateAnimation(timeSec);
        }
        if (isPhotoModeRef.current && footprintLayerRef.current) {
          footprintLayerRef.current.update(timeSec);
        }
        if (appModeRef.current === "china" || appModeRef.current === "transition") {
          flylineLayerRef.current?.update(dt);
          outlineChaseRef.current?.update(timeSec);
          riversAndAuraRef.current?.update(timeSec);
          dragonTime += dt;
          dragonLayer.update(dragonTime, null, tour, !!visiting);
          tripRouteLayerRef.current?.update(timeSec);
          godRays.update(timeSec);
          cinemaGrade.update(timeSec, film || flight ? 0.12 : 0.24);
          updateLandmarks(timeSec, !!flight);
          const topShaders = provinceTopShadersRef.current;
          for (let i = 0; i < topShaders.length; i += 1) {
            topShaders[i].uniforms.uTime.value = timeSec;
          }
        }
        if (!film && !flight && appModeRef.current === "china" && now - lastBadgeUpdateAtRef.current > 90) {
          refreshBadgePositions();
          lastBadgeUpdateAtRef.current = now;
        }

        composer.render();
        film?.draw();
        rafRef.current = requestAnimationFrame(render);
      };

      const startRender = () => {
        if (!isLoadedRef.current || rafRef.current || document.hidden || appModeRef.current === "globe") return;
        rafRef.current = requestAnimationFrame(render);
      };
      startRenderRef.current = startRender;

      const handleVisibilityChange = () => {
        if (document.hidden) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        } else {
          startRender();
        }
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);
      startRender();

      const resizeObserver = new ResizeObserver(() => {
        if (!container || filmRef.current) return;
        const rw = Math.max(container.clientWidth, 1);
        const rh = Math.max(container.clientHeight, 1);
        renderer.setSize(rw, rh);
        composer.setSize(rw, rh);
        bloomPass.resolution.set(rw, rh);
        cinemaGrade.setSize(rw, rh);
        camera.aspect = rw / rh;
        camera.zoom = mapZoom(camera.aspect);
        camera.updateProjectionMatrix();
        const flightCamera = flightWorldRef.current?.camera;
        if (flightCamera) {
          flightCamera.aspect = camera.aspect;
          flightCamera.updateProjectionMatrix();
        }
        if (flightRef.current?.paused) composer.render();
        refreshBadgePositions();
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
        startRenderRef.current = () => undefined;
        flightRef.current?.dispose();
        flightRef.current = null;
        releaseFlight();
        controls.dispose();
        scene.traverse((object) => {
          gsap.killTweensOf(object);
          const renderable = object as THREE.Object3D & {
            material?: THREE.Material | THREE.Material[];
          };
          if (Array.isArray(renderable.material)) {
            renderable.material.forEach((m) => gsap.killTweensOf(m));
          } else if (renderable.material) {
            gsap.killTweensOf(renderable.material);
          }
        });
        flylineLayerRef.current?.dispose();
        outlineChaseRef.current?.dispose();
        footprintLayerRef.current?.dispose();
        totemLayerRef.current?.dispose();
        riversAndAuraRef.current?.dispose();
        dragonLayerRef.current?.dispose();
        topoDataMapRef.current?.dispose();
        chinaMaskRef.current?.dispose();
        air.surface.uCityLights.value?.dispose();
        stage.dispose();
        studioEnv.dispose();
        terrainMeshRef.current?.dispose();
        particleLayerRef.current?.dispose();
        mountainRidgeLayerRef.current?.dispose();
        if (hydroLayerRef.current) disposeHydroLayer(hydroLayerRef.current);
        flylineLayerRef.current = null;
        outlineChaseRef.current = null;
        footprintLayerRef.current = null;
        totemLayerRef.current = null;
        riversAndAuraRef.current = null;
        dragonLayerRef.current = null;
        tripRouteLayerRef.current?.dispose();
        tripRouteLayerRef.current = null;
        godRays.dispose();
        cinemaGrade.dispose();
        topoDataMapRef.current = null;
        chinaMaskRef.current = null;
        provinceTopShadersRef.current = [];
        terrainMeshRef.current = null;
        particleLayerRef.current = null;
        mountainRidgeLayerRef.current = null;
        hydroLayerRef.current = null;
        disposeObject3D(scene);
        clearTerrainCache();
        clearHeightSamplerCache();
        standardMaterials.forEach(({ top, side }) => {
          top.dispose();
          side.dispose();
        });
        standardMaterials.clear();
        isLoadedRef.current = false;
        provinceMap.clear();
        pickableMeshesRef.current = [];
        badgeAnchors.clear();
        composer.dispose();
        renderTarget.dispose();
        renderer.renderLists.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    }, [refreshBadgePositions, releaseFlight, syncHeroTotem]);

    useEffect(() => {
      const wrap = containerRef.current;
      if (!wrap) return;
      if (appMode === "globe") {
        releaseFlight();
        gsap.killTweensOf(wrap);
        wrap.classList.remove("is-blooming");
        gsap.set(wrap, { opacity: 0, scale: 1 });
      } else if (appMode === "province") {
        gsap.to(wrap, { opacity: 0.04, duration: 0.35, ease: "power2.out" });
      } else if (appMode === "china") {
        if (Number.parseFloat(wrap.style.opacity || "0") < 0.4) {
          wrap.classList.remove("is-blooming");
          gsap.set(wrap, { opacity: 1, scale: 1 });
        }
      }
    }, [appMode, releaseFlight]);

    useEffect(() => {
      if (appMode === "china") {
        const timer = window.setTimeout(() => refreshBadgePositions(), 80);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }, [appMode, refreshBadgePositions]);

    useEffect(() => {
      if (appMode !== "china" || !isLoadedRef.current) return;
      const frame = requestAnimationFrame(() => {
        void applyDisplayMode(mapDisplayMode);
      });
      return () => cancelAnimationFrame(frame);
    }, [appMode, mapDisplayMode, applyDisplayMode]);

    // Run the tour on the render clock. Pausing a hidden tab freezes the
    // route, the camera and the landmark choreography at the same instant.
    useEffect(() => {
      scenicTourRef.current = scenicTourActive;
      const camera = cameraRef.current, controls = controlsRef.current;
      if (!scenicTourActive || appMode !== "china" || !isLoadedRef.current || !camera || !controls) return;
      const anchors = new Map<string, THREE.Vector3>();
      for (const name of LANDMARK_PROVINCES) {
        const province = provinceMapRef.current.get(name);
        if (!province) {
          onStopScenicTourRef.current?.();
          return;
        }
        anchors.set(name, chinaMapGroupRef.current.localToWorld(province.anchorLocal.clone()));
      }
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      const head = controls.target.clone().add(new THREE.Vector3(-1, 1, 1));
      const direction = new THREE.Vector3(1, 0, 0);
      dragonLayerRef.current?.getHeadPosition(head, direction);
      const selected = selectedProvinceRef.current;
      const start = isLandmark(selected) ? selected : LANDMARK_PROVINCES[0];
      // Replay the arrival animation even when the first stop was already open.
      syncHeroTotem(null);
      tourRef.current = createDragonTour(camera, controls.target, head, direction,
        name => anchors.get(name)!.clone(), updateProvinceSelected, start);
      return () => { tourRef.current = null; };
    }, [appMode, scenicTourActive, syncHeroTotem, updateProvinceSelected]);

    // Borrow the live map for the film. The dialog owns input while the map
    // renders at the output aspect, independently of viewport size and DPR.
    const connectFilm = useCallback((playback: FilmPlayback) => {
      const camera = cameraRef.current!, controls = controlsRef.current!;
      const renderer = rendererRef.current!, composer = composerRef.current!;
      const container = containerRef.current!;
      const position = camera.position.clone(), target = controls.target.clone();
      const selection = selectedProvinceRef.current, previousMode = totemModeRef.current;
      const enabled = controls.enabled;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.enabled = false;
      updateProvinceHover(null);
      totemModeRef.current = "focus";
      syncTotemLayerMode();
      const head = target.clone().add(new THREE.Vector3(-1, 1, 1));
      const direction = new THREE.Vector3(1, 0, 0);
      dragonLayerRef.current?.getHeadPosition(head, direction);
      const resize = (w: number, h: number) => {
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ratio = renderer.getPixelRatio();
      // Film dimensions are fixed, independent of the interactive resolution.
      const interactiveRatio = composer.readBuffer.width / Math.max(1, renderer.getSize(new THREE.Vector2()).x);
      composer.setPixelRatio(ratio);
      camera.zoom = 1;
      resize(playback.canvas.width / ratio, playback.canvas.height / ratio);
      const player = createFilmPlayer(playback, {
        camera, target: controls.target, head, direction, source: renderer.domElement,
        home: DEFAULT_CAMERA_POS, centre: DEFAULT_CAMERA_TARGET,
        anchor: name => chinaMapGroupRef.current.localToWorld(provinceMapRef.current.get(name)!.anchorLocal.clone()),
        select: name => {
          updateProvinceSelected(name);
          flylineLayerRef.current?.clear();
        },
      });
      filmRef.current = player;
      return { player, dispose() {
        filmRef.current = null;
        if (rendererRef.current !== renderer) return;
        composer.setPixelRatio(interactiveRatio);
        camera.zoom = mapZoom(container.clientWidth / Math.max(container.clientHeight, 1));
        resize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
        controls.enabled = enabled;
        camera.position.copy(position);
        controls.target.copy(target);
        controls.update();
        totemModeRef.current = previousMode;
        syncTotemLayerMode();
        updateProvinceSelected(selection);
      }};
    }, [syncTotemLayerMode, updateProvinceHover, updateProvinceSelected]);

    // Chronological Travel Replay ("足迹电影回放"): flies smoothly across visited provinces in date order
    useEffect(() => {
      travelReplayRef.current = travelReplayActive;
      if (!travelReplayActive || appMode !== "china" || !isLoadedRef.current) {
        return undefined;
      }
      const visitedStops = Array.from(provinceMapRef.current.values())
        .filter((p) => p.visited)
        .sort((a, b) => (a.lastVisit ?? "0000").localeCompare(b.lastVisit ?? "0000"));
      if (!visitedStops.length) return undefined;

      let step = 0;
      const flyStop = (idx: number) => {
        const stop = visitedStops[idx % visitedStops.length];
        updateProvinceSelected(stop.name);
        setReplayCaption(
          `${stop.lastVisit ?? "足迹"} · ${stop.name.replace(/省|市|自治区|特别行政区/g, "")} · ${stop.photoCount} 张影像`,
        );
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (camera && controls) {
          const world = stop.anchorLocal.clone();
          chinaMapGroupRef.current.localToWorld(world);
          const azimuth = (idx % 2 === 0 ? 1 : -1) * 0.72;
          gsap.killTweensOf(camera.position);
          gsap.killTweensOf(controls.target);
          gsap.to(controls.target, {
            x: world.x,
            y: world.y,
            z: world.z + 0.35,
            duration: 1.25,
            ease: "power2.inOut",
          });
          gsap.to(camera.position, {
            x: world.x + azimuth,
            y: world.y - 2.75,
            z: world.z + 2.05,
            duration: 1.35,
            ease: "power2.inOut",
          });
        }
      };

      flyStop(0);
      const timer = window.setInterval(() => {
        step += 1;
        flyStop(step);
      }, 4200);

      return () => {
        window.clearInterval(timer);
        setReplayCaption(null);
      };
    }, [appMode, travelReplayActive, updateProvinceSelected]);

    const handlePhotoDrop = useCallback(async (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (appMode !== "china" || !projectionRef.current || !customPinGroupRef.current) return;
      const files = Array.from(event.dataTransfer.files).filter((f) =>
        f.type.startsWith("image/jpeg") || /\.jpe?g$/i.test(f.name),
      );
      if (!files.length) {
        setDropNotice("请拖入带 GPS 信息的 JPG 照片");
        window.setTimeout(() => setDropNotice(null), 3200);
        return;
      }

      let pinned = 0;
      for (const file of files) {
        const exif = await parseJpegExifGps(file);
        if (!exif) continue;
        const projPt = projectionRef.current([exif.lng, exif.lat]);
        if (!projPt) continue;
        const x = projPt[0] / 100;
        const y = -(projPt[1] / 100);
        // Spawn luminous gold EXIF memory beacon on China 3D map
        const pillarGeom = new THREE.CylinderGeometry(0.012, 0.022, 0.58, 10);
        pillarGeom.rotateX(Math.PI / 2);
        pillarGeom.translate(x, y, 0.45);
        const pillarMat = new THREE.MeshBasicMaterial({
          color: 0xf6d37e,
          transparent: true,
          opacity: 0.9,
        });
        const orbGeom = new THREE.SphereGeometry(0.048, 12, 12);
        const orbMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
        const orb = new THREE.Mesh(orbGeom, orbMat);
        orb.position.set(x, y, 0.76);
        customPinGroupRef.current.add(new THREE.Mesh(pillarGeom, pillarMat), orb);
        pinned += 1;
      }
      setDropNotice(
        pinned > 0
          ? `已本地解析并点亮 ${pinned} 处照片足迹坐标（未上传任何文件）`
          : "未在照片中检测到 EXIF GPS 定位信息",
      );
      window.setTimeout(() => setDropNotice(null), 3800);
    }, [appMode]);

    useEffect(() => {
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      if (!renderer || !camera) return;
      const dom = renderer.domElement;

      const pearl = dragonLayerRef.current?.pearl;
      let downX = 0;
      let downY = 0;
      const hitPoint = new THREE.Vector3();

      const handlePointerDown = (event: PointerEvent) => {
        downX = event.clientX;
        downY = event.clientY;
        if (appMode === "china" && interactionEnabledRef.current) pearl?.down(event);
      };

      const handlePointerMove = (event: PointerEvent) => {
        if (appMode !== "china" || !interactionEnabledRef.current) return;
        const cursor = pearl?.move(event);
        if (cursor) {
          dom.style.cursor = cursor;
          setTooltip(null);
          updateProvinceHover(null);
          return;
        }
        const rect = dom.getBoundingClientRect();
        pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(pointerRef.current, camera);

        // Drive live GPU ripple interaction when Particle Terrain mode is active
        if (isParticleActiveRef.current && particleLayerRef.current) {
          if (raycasterRef.current.ray.intersectPlane(pointerPlaneRef.current, hitPoint)) {
            chinaMapGroupRef.current.worldToLocal(hitPoint);
            particleLayerRef.current.setPointerLocal(hitPoint.x, hitPoint.y, true);
          }
        }

        const intersects = raycasterRef.current.intersectObjects(
          pickableMeshesRef.current,
          false,
        );
        if (!intersects.length) {
          dom.style.cursor = "grab";
          setTooltip(null);
          updateProvinceHover(null);
          return;
        }
        dom.style.cursor = "pointer";
        const target = intersects[0].object as THREE.Mesh;
        const provinceName = (target.userData?.name as string) || null;
        if (!provinceName) return;
        updateProvinceHover(provinceName);
        const info = getVaultInfo(provinceName);
        setTooltip({
          name: provinceName,
          visited: info.visited,
          photoCount: info.photoCount,
          cityCount: info.cityCount,
          lastVisit: info.lastVisit,
          x: event.clientX,
          y: event.clientY,
        });
      };

      const handlePointerLeave = () => {
        pearl?.leave();
        if (isParticleActiveRef.current && particleLayerRef.current) {
          particleLayerRef.current.setPointerLocal(0, 0, false);
        }
        if (appMode !== "china" || !interactionEnabledRef.current) return;
        dom.style.cursor = "grab";
        setTooltip(null);
        updateProvinceHover(null);
      };

      const handleClick = (event: PointerEvent) => {
        if (appMode !== "china" || !interactionEnabledRef.current) return;
        if (pearl?.consumeClick()) return;
        // Ignore clicks that were actually orbit drags
        const dragDist = Math.hypot(event.clientX - downX, event.clientY - downY);
        if (dragDist > 6) return;

        // The first click is already moving the camera. Use the original
        // selection on a double click, not the province now under the cursor.
        if (event.detail === 2 && selectedProvinceRef.current && canGuide) {
          const province = provinceMapRef.current.get(selectedProvinceRef.current);
          if (province) {
            setTooltip(null);
            const anchor = chinaMapGroupRef.current.localToWorld(province.anchorLocal.clone());
            pearl?.summon(anchor, true);
            return;
          }
        }

        const rect = dom.getBoundingClientRect();
        pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(pointerRef.current, camera);
        const intersects = raycasterRef.current.intersectObjects(
          pickableMeshesRef.current,
          false,
        );
        if (!intersects.length) {
          handleProvinceClick(null);
          return;
        }
        const provinceName = (intersects[0].object.userData?.name as string) || null;
        if (!provinceName) return;
        if (scenicTourRef.current) {
          onStopScenicTourRef.current?.();
        }
        handleProvinceClick(provinceName);
      };

      dom.style.cursor = "grab";
      dom.addEventListener("pointerdown", handlePointerDown, true);
      if (pearl) {
        dom.addEventListener("pointerup", pearl.up);
        dom.addEventListener("pointercancel", pearl.up);
        dom.addEventListener("lostpointercapture", pearl.up);
        window.addEventListener("blur", pearl.dismiss);
      }
      dom.addEventListener("pointermove", handlePointerMove);
      dom.addEventListener("pointerleave", handlePointerLeave);
      dom.addEventListener("click", handleClick);
      return () => {
        dom.removeEventListener("pointerdown", handlePointerDown, true);
        if (pearl) {
          dom.removeEventListener("pointerup", pearl.up);
          dom.removeEventListener("pointercancel", pearl.up);
          dom.removeEventListener("lostpointercapture", pearl.up);
          window.removeEventListener("blur", pearl.dismiss);
        }
        dom.removeEventListener("pointermove", handlePointerMove);
        dom.removeEventListener("pointerleave", handlePointerLeave);
        dom.removeEventListener("click", handleClick);
      };
    }, [appMode, canGuide, getVaultInfo, handleProvinceClick, updateProvinceHover]);

    return (
      <div
        ref={containerRef}
        className="china-map-wrap"
        onDragOver={(e) => e.preventDefault()}
        onDrop={flightStatus ? (event) => event.preventDefault() : handlePhotoDrop}
        style={{
          pointerEvents: appMode === "china" ? "auto" : "none",
          visibility: appMode === "globe" ? "hidden" : "visible",
        }}
      >
        {filmOpen && appMode === "china" && (
          <TravelFilm connect={connectFilm} onClose={onCloseFilm}
            locate={(lng, lat) => locatePhoto(geoJsonFeaturesRef.current, lng, lat)} />
        )}
        {pickingFlight && canGuide && <FlightPicker onPick={launchFlight} onClose={() => setPickingFlight(false)} />}
        {flightStatus && <DragonFlightHud status={flightStatus} controller={flightRef} />}
        {canGuide && (
          <div className="dragon-actions">
            <button type="button" className="dragon-guide dragon-launch" onClick={() => setPickingFlight(true)} aria-haspopup="dialog" disabled={preparingFlight}>
              <svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round">
                <path d="M2 16 12 3l10 13-10-4zM6 19l6-2.5 6 2.5M12 3v9" />
              </svg>
              {preparingFlight ? "载入实景…" : "御龙飞行"}
              <MountainPrint /><Fireflies />
            </button>
            <button
              type="button"
              className="dragon-guide"
              aria-pressed={pearlActive}
              title="快速划过地图唤出龙珠，拖动引龙，连点三次翻滚。双击省份绕行，点龙首互动，Esc 收珠"
              onClick={() => dragonLayerRef.current?.pearl.toggle()}
            >
              <span className="dragon-guide__pearl" aria-hidden="true" />
              {pearlActive ? "拖动引龙 · 收珠 ×" : "龙珠引路"}
            </button>
          </div>
        )}
        {(dropNotice || (travelReplayActive && replayCaption)) && (
          <div className="atlas-caption" role="status">{dropNotice ?? replayCaption}</div>
        )}
        <ProvinceTooltip
          visible={!!tooltip && appMode === "china" && !scenicTourActive}
          name={tooltip?.name ?? ""}
          visited={tooltip?.visited}
          photoCount={tooltip?.photoCount}
          cityCount={tooltip?.cityCount}
          lastVisit={tooltip?.lastVisit}
          x={tooltip?.x ?? 0}
          y={(tooltip?.y ?? 0) + 10}
        />
        <TerrainExaggerationControl
          visible={!flightStatus && appMode === "china" && mapDisplayMode === "terrain"}
          value={terrainExaggeration}
          onChange={handleExaggerationChange}
        />
        <TerrainSourceHint
          visible={!flightStatus && appMode === "china" && mapDisplayMode === "terrain" && !!terrainSourceText}
          source={terrainSourceText}
        />
        <ParticleTerrainControl
          visible={!flightStatus && appMode === "china" && mapDisplayMode === "particle"}
          config={particleConfig}
          onChange={handleParticleConfigChange}
        />
        {!flightStatus && !scenicTourActive && appMode === "china" && mapDisplayMode !== "particle"
          ? badgePositions.map((badge) => (
              <ProvincePhotoBadge
                key={badge.name}
                name={badge.name}
                photoCount={badge.photoCount}
                compact={badge.compact}
                dotOnly={badge.dotOnly}
                style={{
                  position: "absolute",
                  left: badge.x,
                  top: badge.y,
                  transform: "translate(-50%, -140%)",
                  zIndex: 38,
                }}
              />
            ))
          : null}
      </div>
    );
  },
);

export default ChinaMapScene;
