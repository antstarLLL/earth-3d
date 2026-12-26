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
import type {
  Feature,
  FeatureCollection,
  GeoJsonProperties,
  Geometry,
  MultiPolygon,
  Polygon,
} from "geojson";
import CityPhotoBadge from "@/components/CityPhotoBadge";
import CityTooltip from "@/components/CityTooltip";
import { adaptiveResolution } from "@/utils/adaptiveResolution";
import type { VaultPhoto } from "@/components/PhotoPreviewModal";
import TerrainExaggerationControl from "@/components/TerrainExaggerationControl";
import TerrainSourceHint from "@/components/TerrainSourceHint";
import ParticleTerrainControl from "@/components/ParticleTerrainControl";
import { travelArchive as travelPhotoStore, useArchiveVersion } from "@/lib/travelArchive";
import { animateProvinceLift } from "@/utils/animationManager";
import { createChinaProjection, lngLatToXY } from "@/utils/geoProjection";
import { createChinaMapMaterials } from "@/utils/materialFactory";
import { createProvinceMeshes } from "@/utils/createProvinceMesh";
import { animateGroupVisibility, setGroupOpacity } from "@/utils/transitionManager";
import type { AppMode, MapDisplayMode } from "@/types/province";
import { loadHydroAssets, loadReliefOnly } from "@/utils/terrainAssetResolver";
import {
  createHydroLayer,
  setHydroLayerVisibility,
  disposeHydroLayer,
  type HydroLayerGroup,
} from "@/utils/hydroLayerFactory";
import {
  filterHydroByBBox,
  simplifyShortLines,
  getProvinceBBox,
} from "@/utils/hydroFilter";
import {
  loadReliefCanvas,
  createPseudoHeightSampler,
  createFallbackHeightSampler,
  type HeightSampler,
} from "@/utils/terrainHeightSampler";
import {
  createTerrainMesh,
  disposeTerrainMesh,
  type TerrainMeshResult,
} from "@/utils/terrainMeshFactory";
import {
  createParticleTerrainLayer,
  DEFAULT_PARTICLE_CONFIG,
  type ParticleTerrainConfig,
  type ParticleTerrainLayer,
} from "@/utils/particleTerrainLayer";
import { getTheme, type MapTheme, defaultThemeId } from "@/theme/mapThemes";
import { disposeObject3D } from "@/utils/disposeThreeObject";
import { getCityTone, PROVINCE_INTERACTION } from "@/lib/provincePalette";
import { createCelestialStudioEnvMap } from "@/utils/studioEnvMap";
import { createCinemaGradePass } from "@/utils/cinemaGradePass";
import {
  createCartographicStage,
  type CartographicStageHandle,
} from "@/utils/cartographicStage";
import {
  createFootprintBeaconLayer,
  type FootprintBeaconLayer,
  type FootprintNode,
} from "@/utils/footprintBeaconLayer";

type CityRenderable = {
  name: string;
  adcode: string;
  group: THREE.Group;
  meshes: THREE.Mesh[];
  lines: THREE.LineLoop[];
  glowLines: THREE.LineLoop[];
  visited: boolean;
  photoCount: number;
  lastVisit: string | null;
  depth: number;
  anchorLocal: THREE.Vector3;
  badgeAnchor?: THREE.Object3D;
  label?: THREE.Sprite;
  marker?: THREE.Mesh;
};

export type CityVaultSelection = {
  cityName: string;
  visited: boolean;
  photoCount: number;
  lastVisit: string | null;
  photos: VaultPhoto[];
};

type ProvinceMapSceneProps = {
  appMode: AppMode;
  mapDisplayMode?: MapDisplayMode;
  bloomEnabled?: boolean;
  currentProvinceName?: string | null;
  currentProvinceAdcode?: string | null;
  onSelectCity: (city: CityVaultSelection | null) => void;
};

type ProvinceModeParams = {
  provinceName: string;
  adcode: string;
};

export type ProvinceMapSceneHandle = {
  enterProvinceMode: (provinceFeature: ProvinceModeParams) => Promise<void>;
  exitProvinceMode: () => Promise<void>;
  loadProvinceGeoJSON: (adcode: string) => Promise<FeatureCollection<Geometry, GeoJsonProperties>>;
  enterProvinceCityMap: (provinceFeature: ProvinceModeParams) => Promise<void>;
  exitProvinceCityMap: () => Promise<void>;
  loadProvinceCityGeoJSON: (adcode: string) => Promise<FeatureCollection<Geometry, GeoJsonProperties>>;
  hideCityPhotoVault: () => void;
  setMapDisplayMode: (mode: MapDisplayMode) => void;
  zoom: (scale: number) => void;
  resetCamera: () => void;
  toggleTiltView: () => void;
};

type BadgePos = {
  name: string;
  photoCount: number;
  x: number;
  y: number;
  compact: boolean;
};

// True Z-up 45° 2.5D diorama camera presets for city-level scene
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0, 0.14);
const DEFAULT_CAM_POS = new THREE.Vector3(0, -4.65, 4.78);
const LOW_CAM_POS = new THREE.Vector3(0, -5.25, 2.95);
const TOPDOWN_CAM_POS = new THREE.Vector3(0, -1.25, 7.15);

function normalizeRegionName(input: string): string {
  return input.replace(/(省|市|自治州|地区|盟)$/g, "");
}

export function getRegionName(feature: Feature<Geometry, GeoJsonProperties>) {
  return (
    (feature.properties?.fullname as string) ||
    (feature.properties?.name as string) ||
    (feature.properties?.NAME as string) ||
    (feature.properties?.Name as string) ||
    "未知区域"
  );
}

export function getRegionAdcode(feature: Feature<Geometry, GeoJsonProperties>) {
  return String(
    (feature.properties?.adcode as string) ||
      (feature.properties?.code as string) ||
      (feature.properties?.AD_CODE as string) ||
      (feature.properties?.ad_code as string) ||
      "",
  );
}

export function getProvinceAdcode(feature: Feature<Geometry, GeoJsonProperties>) {
  return getRegionAdcode(feature);
}

function createCityLabelSprite(text: string, visited: boolean, scaleFactor: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 104;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const short = text.replace(/市$|自治州$|地区$|盟$/, "");
  const fontSize = Math.max(21, 30 - Math.max(0, short.length - 3) * 2.5);
  ctx.font = `600 ${fontSize}px 'Noto Sans SC', 'Microsoft YaHei', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = "rgba(5, 9, 20, 0.88)";
  ctx.strokeText(short, canvas.width / 2, canvas.height / 2);

  ctx.fillStyle = visited ? "#ebd4a2" : "rgba(216, 226, 240, 0.88)";
  ctx.fillText(short, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    opacity: visited ? 0.88 : 0.74,
  });
  const sprite = new THREE.Sprite(material);
  const inv = 1 / Math.max(scaleFactor, 0.75);
  sprite.scale.set(0.74 * inv, 0.215 * inv, 1);
  return sprite;
}

function createObsidianBackdropDome() {
  const geom = new THREE.SphereGeometry(28, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color("#060b18") },
      uMidColor: { value: new THREE.Color("#040711") },
      uGlow: { value: new THREE.Color("#142640") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uGlow;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.z * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uMidColor, uTopColor, smoothstep(0.2, 0.92, h));
        col += uGlow * exp(-pow(vDir.z * 3.0, 2.0)) * 0.32;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 0;
  return mesh;
}

const ProvinceMapScene = forwardRef<ProvinceMapSceneHandle, ProvinceMapSceneProps>(
  function ProvinceMapScene(
    {
      appMode,
      mapDisplayMode = "standard",
      bloomEnabled = true,
      currentProvinceName,
      currentProvinceAdcode,
      onSelectCity,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const composerRef = useRef<EffectComposer | null>(null);
    const bloomPassRef = useRef<UnrealBloomPass | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const stageRef = useRef<CartographicStageHandle | null>(null);
    const provinceMapGroupRef = useRef<THREE.Group>(new THREE.Group());
    const cityMapRef = useRef<Map<string, CityRenderable>>(new Map());
    const geoCacheRef = useRef<Map<string, FeatureCollection<Geometry, GeoJsonProperties>>>(
      new Map(),
    );
    const pickableMeshesRef = useRef<THREE.Mesh[]>([]);
    const badgeAnchorsRef = useRef<Map<string, THREE.Object3D>>(new Map());
    const footprintLayerRef = useRef<FootprintBeaconLayer | null>(null);
    const pointerRef = useRef(new THREE.Vector2());
    const raycasterRef = useRef(new THREE.Raycaster());
    const pointerPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.22));
    const rafRef = useRef(0);
    const startRenderRef = useRef<() => void>(() => undefined);
    const hoveredCityRef = useRef<string | null>(null);
    const selectedCityRef = useRef<string | null>(null);
    const interactionEnabledRef = useRef(false);
    const appModeRef = useRef(appMode);
    const bloomEnabledRef = useRef(bloomEnabled);
    const viewPresetRef = useRef<0 | 1 | 2>(0);
    const currentProvinceNameRef = useRef<string | null>(null);
    const currentProvinceAdcodeRef = useRef<string | null>(null);
    const lastBadgeSigRef = useRef("");
    const lastBadgeUpdateAtRef = useRef(0);
    const mapFitScaleRef = useRef(1);

    const [tooltip, setTooltip] = useState<{
      name: string;
      visited: boolean;
      photoCount: number;
      lastVisit: string | null;
      x: number;
      y: number;
    } | null>(null);
    const [badgePositions, setBadgePositions] = useState<BadgePos[]>([]);

    const mapDisplayModeRef = useRef<MapDisplayMode>(mapDisplayMode);
    const hydroLayerRef = useRef<HydroLayerGroup | null>(null);
    const isTerrainActiveRef = useRef(false);
    const isParticleActiveRef = useRef(false);
    const isPhotoModeRef = useRef(false);
    const cityFeaturesRef = useRef<Array<Feature<Geometry, GeoJsonProperties>>>([]);
    const cityProjectionRef = useRef<ReturnType<typeof createChinaProjection> | null>(null);
    const terrainMeshRef = useRef<TerrainMeshResult | null>(null);
    const terrainGroupRef = useRef<THREE.Group | null>(null);
    const particleLayerRef = useRef<ParticleTerrainLayer | null>(null);
    const particleConfigRef = useRef<ParticleTerrainConfig>({
      ...DEFAULT_PARTICLE_CONFIG,
      particleCount: 50000,
    });
    const [particleConfig, setParticleConfig] = useState<ParticleTerrainConfig>({
      ...DEFAULT_PARTICLE_CONFIG,
      particleCount: 50000,
    });
    const [terrainExaggeration, setTerrainExaggeration] = useState(2);
    const terrainExaggerationRef = useRef(2);
    const [terrainSourceText, setTerrainSourceText] = useState("");
    const themeRef = useRef<MapTheme>(getTheme(defaultThemeId));

    useEffect(() => {
      appModeRef.current = appMode;
      startRenderRef.current();
    }, [appMode]);

    useEffect(() => {
      bloomEnabledRef.current = bloomEnabled;
      if (bloomPassRef.current) bloomPassRef.current.enabled = bloomEnabled;
    }, [bloomEnabled]);

    useEffect(() => {
      mapDisplayModeRef.current = mapDisplayMode;
    }, [mapDisplayMode]);

    useEffect(() => {
      if (currentProvinceName) currentProvinceNameRef.current = currentProvinceName;
      if (currentProvinceAdcode) currentProvinceAdcodeRef.current = currentProvinceAdcode;
    }, [currentProvinceAdcode, currentProvinceName]);

    const getCityPhotoData = useCallback((provinceName: string, cityName: string) => {
      const province = travelPhotoStore[provinceName as keyof typeof travelPhotoStore] as
        | {
            cities?: Record<
              string,
              {
                visited?: boolean;
                photoCount?: number;
                lastVisit?: string | null;
                photos?: VaultPhoto[];
              }
            >;
          }
        | undefined;
      const cityMap = province?.cities ?? {};
      const targetKey = Object.keys(cityMap).find(
        (key) => normalizeRegionName(key) === normalizeRegionName(cityName),
      );
      const cityData = targetKey ? cityMap[targetKey] : undefined;
      return {
        visited: !!cityData?.visited,
        photoCount: cityData?.photoCount ?? 0,
        lastVisit: cityData?.lastVisit ?? null,
        photos: cityData?.photos ?? [],
      };
    }, []);

    const updateCityStyle = useCallback(
      (city: CityRenderable, state: "default" | "hover" | "selected") => {
        const isHover = state === "hover";
        const isSelected = state === "selected";
        const isTerrain = isTerrainActiveRef.current;
        const isParticle = isParticleActiveRef.current;
        const isPhoto = isPhotoModeRef.current;
        const theme = themeRef.current;
        const provinceName = currentProvinceNameRef.current ?? "";
        const tone = getCityTone(provinceName, city.name, city.visited);

        const photoElevate = isPhoto && city.visited ? 0.1 : 0;
        animateProvinceLift(
          city.group,
          isSelected ? 0.16 + photoElevate : isHover ? 0.07 + photoElevate : photoElevate,
          0.24,
        );

        for (const mesh of city.meshes) {
          const [top, sideMat] = mesh.material as Array<THREE.MeshPhysicalMaterial>;

          if (isTerrain || isParticle) {
            top.color.set(isSelected ? "#e8c682" : "#68d4e8");
            top.emissive.set(isSelected ? "#e8c682" : "#68d4e8");
            top.emissiveIntensity = isSelected ? 0.55 : isHover ? 0.35 : 0;
            top.opacity = isSelected ? 0.2 : isHover ? 0.12 : 0;
            top.transparent = true;
            top.depthWrite = false;
            top.needsUpdate = true;

            sideMat.opacity = 0;
            sideMat.transparent = true;
            sideMat.depthWrite = false;
            sideMat.needsUpdate = true;
          } else if (isPhoto) {
            const active = city.visited;
            top.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedFill
                : isHover
                  ? PROVINCE_INTERACTION.hoverFill
                  : active
                    ? new THREE.Color("#d4ae6a").lerp(tone.fill, 0.28)
                    : PROVINCE_INTERACTION.dimFill,
            );
            top.emissive.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedEmissive
                : active
                  ? new THREE.Color("#e8c682")
                  : new THREE.Color("#0b1224"),
            );
            top.emissiveIntensity = isSelected ? 0.38 : isHover ? 0.24 : active ? 0.22 : 0.03;
            top.opacity = isSelected ? 0.96 : isHover ? 0.88 : active ? 0.92 : 0.35;
            top.transparent = true;
            top.depthWrite = active || isSelected || isHover;
            top.needsUpdate = true;

            sideMat.color.copy(active ? new THREE.Color("#705327") : PROVINCE_INTERACTION.dimSide);
            sideMat.opacity = active || isSelected ? 0.94 : 0.32;
            sideMat.transparent = true;
            sideMat.depthWrite = active || isSelected;
            sideMat.needsUpdate = true;
          } else {
            top.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedFill
                : isHover
                  ? PROVINCE_INTERACTION.hoverFill
                  : tone.fill,
            );
            top.emissive.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedEmissive
                : isHover
                  ? PROVINCE_INTERACTION.hoverEmissive
                  : tone.emissive,
            );
            top.emissiveIntensity = isSelected ? 0.34 : isHover ? 0.22 : city.visited ? 0.16 : 0.08;
            top.opacity = isSelected ? 0.96 : isHover ? 0.94 : city.visited ? 0.93 : 0.88;
            top.transparent = true;
            top.depthWrite = true;
            top.needsUpdate = true;

            sideMat.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedSide
                : isHover
                  ? PROVINCE_INTERACTION.hoverSide
                  : tone.side,
            );
            sideMat.emissive.copy(tone.sideEmissive);
            sideMat.emissiveIntensity = isSelected ? 0.18 : 0.08;
            sideMat.opacity = 0.96;
            sideMat.transparent = true;
            sideMat.depthWrite = true;
            sideMat.needsUpdate = true;
          }
        }

        for (const lineLoop of city.lines) {
          const mat = lineLoop.material as THREE.LineBasicMaterial;
          if (isTerrain || isParticle) {
            mat.color.set(isSelected ? "#e8cf9c" : isHover ? "#68cce2" : theme.borderHex);
            mat.opacity = isSelected ? 0.78 : isHover ? 0.56 : 0.26;
            lineLoop.position.z = isTerrain ? 0.2 : 0.08;
          } else {
            mat.color.copy(
              isSelected
                ? PROVINCE_INTERACTION.selectedLine
                : isHover
                  ? PROVINCE_INTERACTION.hoverLine
                  : isPhoto && !city.visited
                    ? PROVINCE_INTERACTION.dimLine
                    : tone.line,
            );
            mat.opacity = isSelected ? 0.84 : isHover ? 0.72 : isPhoto && !city.visited ? 0.20 : 0.46;
            lineLoop.position.z = 0;
          }
          mat.needsUpdate = true;
        }

        for (const lineLoop of city.glowLines) {
          const mat = lineLoop.material as THREE.LineBasicMaterial;
          mat.opacity = isSelected
            ? 0.40
            : isHover
              ? 0.24
              : isTerrain || isParticle
                ? 0.02
                : city.visited
                  ? 0.14
                  : 0.02;
          mat.needsUpdate = true;
        }

        if (city.label) {
          const mat = city.label.material as THREE.SpriteMaterial;
          mat.opacity =
            isParticle && !isSelected && !isHover
              ? 0.18
              : isPhoto && !city.visited && !isHover && !isSelected
                ? 0.22
                : isSelected
                  ? 1
                  : isHover
                    ? 0.96
                    : city.visited
                      ? 0.94
                      : 0.75;
        }
      },
      [],
    );

    const refreshAllCityStyles = useCallback(() => {
      cityMapRef.current.forEach((city) => {
        const state =
          selectedCityRef.current === city.name
            ? "selected"
            : hoveredCityRef.current === city.name
              ? "hover"
              : "default";
        updateCityStyle(city, state);
      });
    }, [updateCityStyle]);

    const applyTerrainMode = useCallback(async () => {
      if (isTerrainActiveRef.current) return;
      const mapGroup = provinceMapGroupRef.current;
      const projection = cityProjectionRef.current;
      const features = cityFeaturesRef.current;
      if (!projection || !features.length) return;

      isTerrainActiveRef.current = true;
      stageRef.current?.setModeTint("terrain");

      const [reliefAsset, reliefCanvas] = await Promise.all([
        loadReliefOnly(),
        loadReliefCanvas(),
      ]);
      if (!isTerrainActiveRef.current || mapDisplayModeRef.current !== "terrain") return;

      const heightSampler: HeightSampler = reliefCanvas
        ? createPseudoHeightSampler()
        : createFallbackHeightSampler();
      setTerrainSourceText("省级 3D GPU 浮雕着色器 · 实时等高线");

      if (terrainMeshRef.current) {
        disposeTerrainMesh(terrainMeshRef.current);
        terrainMeshRef.current = null;
      }
      if (terrainGroupRef.current) {
        mapGroup.remove(terrainGroupRef.current);
        terrainGroupRef.current = null;
      }

      const terrainGroup = new THREE.Group();
      terrainGroupRef.current = terrainGroup;

      const terrainResult = createTerrainMesh({
        features,
        heightSampler,
        reliefTexture: reliefAsset.reliefTexture,
        segments: 180,
        baseZ: 0.12,
        elevationScale: 0.16,
        exaggeration: terrainExaggerationRef.current,
        projection,
        theme: themeRef.current,
      });

      terrainMeshRef.current = terrainResult;
      terrainGroup.add(terrainResult.mesh);
      mapGroup.add(terrainGroup);
      refreshAllCityStyles();

      const provinceFeature = features[0];
      const bbox = provinceFeature
        ? getProvinceBBox(provinceFeature)
        : ([73, 18, 135, 54] as [number, number, number, number]);

      loadHydroAssets()
        .then(({ riversGeoJson, lakesGeoJson }) => {
          if (!isTerrainActiveRef.current || mapDisplayModeRef.current !== "terrain") return;
          if (hydroLayerRef.current) {
            disposeHydroLayer(hydroLayerRef.current);
            mapGroup.remove(hydroLayerRef.current.group);
          }
          const filteredRivers = riversGeoJson
            ? simplifyShortLines(filterHydroByBBox(riversGeoJson, bbox))
            : null;
          const filteredLakes = lakesGeoJson
            ? filterHydroByBBox(lakesGeoJson, bbox)
            : null;
          const hydro = createHydroLayer(filteredRivers, filteredLakes, projection, {
            baseZ: 0.12,
            elevationScale: 0.16,
            exaggeration: terrainExaggerationRef.current,
          });
          hydroLayerRef.current = hydro;
          mapGroup.add(hydro.group);
          setHydroLayerVisibility(hydro, true);
        })
        .catch(() => {
          /* ignore */
        });
    }, [refreshAllCityStyles]);

    const disableTerrainMode = useCallback(() => {
      if (!isTerrainActiveRef.current) return;
      const mapGroup = provinceMapGroupRef.current;

      if (terrainMeshRef.current) {
        disposeTerrainMesh(terrainMeshRef.current);
        terrainMeshRef.current = null;
      }
      if (terrainGroupRef.current) {
        mapGroup.remove(terrainGroupRef.current);
        terrainGroupRef.current = null;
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
      const mapGroup = provinceMapGroupRef.current;
      const projection = cityProjectionRef.current;
      const features = cityFeaturesRef.current;
      if (!projection || !features.length) return;

      isParticleActiveRef.current = true;
      stageRef.current?.setModeTint("particle");

      if (particleLayerRef.current) {
        particleLayerRef.current.dispose();
        mapGroup.remove(particleLayerRef.current.group);
        particleLayerRef.current = null;
      }

      refreshAllCityStyles();

      const geojson: FeatureCollection<Geometry, GeoJsonProperties> = {
        type: "FeatureCollection",
        features,
      };
      const layer = await createParticleTerrainLayer(geojson, projection, {
        ...particleConfigRef.current,
        baseZ: 0.14,
      });
      if (!isParticleActiveRef.current || mapDisplayModeRef.current !== "particle") {
        layer.dispose();
        return;
      }
      particleLayerRef.current = layer;
      mapGroup.add(layer.group);
    }, [refreshAllCityStyles]);

    const disableParticleMode = useCallback(() => {
      if (!isParticleActiveRef.current) return;
      const mapGroup = provinceMapGroupRef.current;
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
      refreshAllCityStyles();
    }, [refreshAllCityStyles]);

    const disablePhotoMode = useCallback(() => {
      if (!isPhotoModeRef.current) return;
      isPhotoModeRef.current = false;
      footprintLayerRef.current?.setVisible(false);
    }, []);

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
          refreshAllCityStyles();
        }
      },
      [
        applyParticleMode,
        applyPhotoMode,
        applyTerrainMode,
        disableParticleMode,
        disablePhotoMode,
        disableTerrainMode,
        refreshAllCityStyles,
      ],
    );

    const setMapDisplayMode = useCallback(
      async (mode: MapDisplayMode) => {
        mapDisplayModeRef.current = mode;
        if (!provinceMapGroupRef.current.visible) return;
        await applyDisplayMode(mode);
      },
      [applyDisplayMode],
    );

    const handleExaggerationChange = useCallback((value: number) => {
      terrainExaggerationRef.current = value;
      setTerrainExaggeration(value);
      if (isTerrainActiveRef.current && terrainMeshRef.current) {
        terrainMeshRef.current.setExaggeration(value, true);
      }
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

    const refreshBadges = useCallback(() => {
      const container = containerRef.current;
      const camera = cameraRef.current;
      if (!container || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const compact = camera.position.length() > 7.5 || w < 1200;
      const next: BadgePos[] = [];
      const tempVec = new THREE.Vector3();

      badgeAnchorsRef.current.forEach((anchor, name) => {
        anchor.getWorldPosition(tempVec).project(camera);
        if (tempVec.z <= -1 || tempVec.z >= 1) return;
        const city = cityMapRef.current.get(name);
        if (!city?.visited || !city.photoCount) return;
        next.push({
          name,
          photoCount: city.photoCount,
          x: ((tempVec.x + 1) / 2) * w,
          y: ((-tempVec.y + 1) / 2) * h,
          compact,
        });
      });

      const sig = next
        .map((b) => `${b.name}:${b.photoCount}:${Math.round(b.x)}:${Math.round(b.y)}:${b.compact ? 1 : 0}`)
        .join("|");
      if (sig === lastBadgeSigRef.current) return;
      lastBadgeSigRef.current = sig;
      setBadgePositions(next);
    }, []);

    const resetCamera = useCallback(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      viewPresetRef.current = 0;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(camera.position, {
        x: DEFAULT_CAM_POS.x,
        y: DEFAULT_CAM_POS.y,
        z: DEFAULT_CAM_POS.z,
        duration: 0.72,
        ease: "power2.out",
      });
      gsap.to(controls.target, {
        x: DEFAULT_CAM_TARGET.x,
        y: DEFAULT_CAM_TARGET.y,
        z: DEFAULT_CAM_TARGET.z,
        duration: 0.72,
        ease: "power2.out",
      });
    }, []);

    const toggleTiltView = useCallback(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const next = ((viewPresetRef.current + 1) % 3) as 0 | 1 | 2;
      viewPresetRef.current = next;
      const dest =
        next === 0 ? DEFAULT_CAM_POS : next === 1 ? LOW_CAM_POS : TOPDOWN_CAM_POS;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.to(camera.position, {
        x: dest.x,
        y: dest.y,
        z: dest.z,
        duration: 0.75,
        ease: "power2.inOut",
      });
      gsap.to(controls.target, {
        x: DEFAULT_CAM_TARGET.x,
        y: DEFAULT_CAM_TARGET.y,
        z: DEFAULT_CAM_TARGET.z,
        duration: 0.75,
        ease: "power2.inOut",
      });
    }, []);

    const resetCityState = useCallback(() => {
      hoveredCityRef.current = null;
      selectedCityRef.current = null;
      cityMapRef.current.forEach((city) => updateCityStyle(city, "default"));
    }, [updateCityStyle]);

    const hideCityPhotoVault = useCallback(() => {
      onSelectCity(null);
      resetCityState();
      setTooltip(null);
    }, [onSelectCity, resetCityState]);

    const showCityPhotoVault = useCallback(
      (cityName: string) => {
        const provinceName = currentProvinceNameRef.current;
        if (!provinceName) return;
        const cityData = getCityPhotoData(provinceName, cityName);
        onSelectCity({
          cityName,
          visited: cityData.visited,
          photoCount: cityData.photoCount,
          lastVisit: cityData.lastVisit,
          photos: cityData.photos,
        });
      },
      [getCityPhotoData, onSelectCity],
    );

    const archiveVersion = useArchiveVersion();
    const syncCityFootprints = useCallback((provinceName: string) => {
      const nodes: FootprintNode[] = [];
      for (const city of cityMapRef.current.values()) {
        const { visited, photoCount, lastVisit } = getCityPhotoData(provinceName, city.name);
        Object.assign(city, { visited, photoCount, lastVisit });
        if (visited && photoCount) {
          if (!city.badgeAnchor) {
            const anchor = new THREE.Object3D();
            anchor.position.copy(city.anchorLocal).setZ(city.depth + .2);
            city.group.add(anchor);
            city.badgeAnchor = anchor;
            badgeAnchorsRef.current.set(city.name, anchor);
          }
          nodes.push({ name: city.name, position: city.anchorLocal.clone().setZ(city.depth + .08), photoCount, lastVisit });
        } else if (city.badgeAnchor) {
          city.badgeAnchor.removeFromParent();
          city.badgeAnchor = undefined;
          badgeAnchorsRef.current.delete(city.name);
        }
      }
      footprintLayerRef.current?.setNodes(nodes);
    }, [getCityPhotoData]);

    const previousVersion = useRef(archiveVersion);
    useEffect(() => {
      if (previousVersion.current === archiveVersion) return;
      previousVersion.current = archiveVersion;
      const province = currentProvinceNameRef.current;
      if (!province || !cityMapRef.current.size) return;
      syncCityFootprints(province);
      refreshAllCityStyles();
      if (selectedCityRef.current) showCityPhotoVault(selectedCityRef.current);
    }, [archiveVersion, syncCityFootprints, refreshAllCityStyles, showCityPhotoVault]);

    const handleCityHover = useCallback(
      (cityName: string | null) => {
        const prev = hoveredCityRef.current;
        if (prev === cityName) return;
        if (prev && prev !== selectedCityRef.current) {
          const prevCity = cityMapRef.current.get(prev);
          if (prevCity) updateCityStyle(prevCity, "default");
        }
        hoveredCityRef.current = cityName;
        if (cityName && cityName !== selectedCityRef.current) {
          const city = cityMapRef.current.get(cityName);
          if (city) updateCityStyle(city, "hover");
        }
      },
      [updateCityStyle],
    );

    const handleCityClick = useCallback(
      (cityName: string | null) => {
        if (!cityName) {
          hideCityPhotoVault();
          return;
        }
        const prev = selectedCityRef.current;
        if (prev) {
          const prevCity = cityMapRef.current.get(prev);
          if (prevCity) updateCityStyle(prevCity, "default");
        }
        selectedCityRef.current = cityName;
        const current = cityMapRef.current.get(cityName);
        if (current) {
          updateCityStyle(current, "selected");

          // Subtle click shockwave ring
          const mapGroup = provinceMapGroupRef.current;
          const inv = 1 / Math.max(mapFitScaleRef.current, 0.8);
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.025 * inv, 0.06 * inv, 36),
            new THREE.MeshBasicMaterial({
              color: 0xf5dca8,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          ring.position.set(
            current.anchorLocal.x,
            current.anchorLocal.y,
            current.depth + 0.06,
          );
          ring.renderOrder = 48;
          mapGroup.add(ring);
          gsap.to(ring.scale, { x: 10, y: 10, duration: 0.65, ease: "power2.out" });
          gsap.to(ring.material as THREE.MeshBasicMaterial, {
            opacity: 0,
            duration: 0.65,
            ease: "power2.out",
            onComplete: () => {
              mapGroup.remove(ring);
              (ring.material as THREE.Material).dispose();
              ring.geometry.dispose();
            },
          });
        }
        showCityPhotoVault(cityName);
      },
      [hideCityPhotoVault, showCityPhotoVault, updateCityStyle],
    );

    const loadProvinceGeoJSON = useCallback(async (adcode: string) => {
      if (geoCacheRef.current.has(adcode)) {
        return geoCacheRef.current.get(adcode)!;
      }
      const localPaths = [
        `/assets/geo/provinces/${adcode}_full.json`,
        `/assets/geo/provinces/${adcode}.json`,
      ];
      let json: FeatureCollection<Geometry, GeoJsonProperties> | null = null;
      for (const path of localPaths) {
        const res = await fetch(path);
        if (res.ok) {
          json = (await res.json()) as FeatureCollection<Geometry, GeoJsonProperties>;
          break;
        }
      }
      if (!json) {
        const fallbackUrls = [
          `https://geo.datav.aliyun.com/areas_v3/bound/${adcode}_full.json`,
          `https://geojson.cn/api/china/${adcode}.json`,
        ];
        for (const url of fallbackUrls) {
          try {
            const res = await fetch(url);
            if (res.ok) {
              json = (await res.json()) as FeatureCollection<Geometry, GeoJsonProperties>;
              break;
            }
          } catch {
            /* ignore */
          }
        }
      }
      if (!json) throw new Error(`省份数据加载失败: ${adcode}`);
      geoCacheRef.current.set(adcode, json);
      return json;
    }, []);

    const createCityMeshes = useCallback(
      (cityGeoJson: FeatureCollection<Geometry, GeoJsonProperties>) => {
        const container = containerRef.current;
        if (!container) return;
        const mapGroup = provinceMapGroupRef.current;

        footprintLayerRef.current?.dispose();
        footprintLayerRef.current = null;
        mapGroup.clear();
        cityMapRef.current.clear();
        pickableMeshesRef.current = [];
        badgeAnchorsRef.current.clear();

        const projection = createChinaProjection(
          cityGeoJson,
          container.clientWidth || 1200,
          container.clientHeight || 700,
        );
        cityProjectionRef.current = projection;
        cityFeaturesRef.current = cityGeoJson.features as Array<
          Feature<Geometry, GeoJsonProperties>
        >;

        const { topMaterial, sideMaterial, lineMaterial, glowLineMaterial } =
          createChinaMapMaterials();

        // First pass: create city extruded meshes to measure unscaled bounding box
        const createdEntries: Array<{
          cityName: string;
          cityAdcode: string;
          bundle: ReturnType<typeof createProvinceMeshes>;
          photoData: ReturnType<typeof getCityPhotoData>;
          depth: number;
          anchorLocal: THREE.Vector3;
        }> = [];

        for (const feature of cityGeoJson.features as Array<
          Feature<Geometry, GeoJsonProperties>
        >) {
          if (
            !feature.geometry ||
            (feature.geometry.type !== "Polygon" &&
              feature.geometry.type !== "MultiPolygon")
          ) {
            continue;
          }
          const cityName = getRegionName(feature);
          const cityAdcode = getRegionAdcode(feature);
          const provinceName = currentProvinceNameRef.current ?? "";
          const photoData = getCityPhotoData(provinceName, cityName);
          const depth = photoData.visited
            ? 0.16 + Math.min(photoData.photoCount, 60) / 600
            : 0.11;

          const bundle = createProvinceMeshes(
            feature as Feature<Polygon | MultiPolygon, GeoJsonProperties>,
            projection,
            {
              topMaterial,
              sideMaterial,
              lineMaterial,
              depth,
              bevelEnabled: true,
              bevelThickness: 0.014,
              bevelSize: 0.008,
            },
          );
          if (!bundle.meshes.length) continue;

          // The boundary files use a different ring winding from d3's spherical
          // centroid. Project their supplied centre or use the local mesh bounds.
          const center = feature.properties?.centroid ?? feature.properties?.center;
          const point = Array.isArray(center) && Number.isFinite(center[0]) && Number.isFinite(center[1])
            ? lngLatToXY(projection, center[0], center[1]) : null;
          const anchorLocal = point
            ? new THREE.Vector3(point[0], point[1], 0)
            : new THREE.Box3().setFromObject(bundle.group).getCenter(new THREE.Vector3());
          anchorLocal.z = depth + .04;

          createdEntries.push({
            cityName,
            cityAdcode,
            bundle,
            photoData,
            depth,
            anchorLocal,
          });
          mapGroup.add(bundle.group);
        }

        // Compute fit scale before adding sprites so labels maintain constant readable visual size!
        mapGroup.scale.set(1, 1, 1);
        mapGroup.position.set(0, 0, 0);
        mapGroup.rotation.set(0, 0, 0);
        const rawBox = new THREE.Box3().setFromObject(mapGroup);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxSize = Math.max(rawSize.x, rawSize.y, 0.0001);
        const scale = THREE.MathUtils.clamp(4.45 / maxSize, 0.75, 7.6);
        mapFitScaleRef.current = scale;

        for (const entry of createdEntries) {
          const { cityName, cityAdcode, bundle, photoData, depth, anchorLocal } = entry;
          const renderable: CityRenderable = {
            name: cityName,
            adcode: cityAdcode,
            group: bundle.group,
            meshes: bundle.meshes,
            lines: bundle.lineSegments,
            glowLines: [],
            visited: photoData.visited,
            photoCount: photoData.photoCount,
            lastVisit: photoData.lastVisit,
            depth,
            anchorLocal,
          };

          for (const mesh of renderable.meshes) {
            mesh.renderOrder = 44;
            mesh.userData = {
              ...mesh.userData,
              type: "city",
              name: cityName,
              adcode: cityAdcode,
            };
            pickableMeshesRef.current.push(mesh);
          }
          for (const lineLoop of renderable.lines) {
            lineLoop.renderOrder = 45;
          }
          for (const line of bundle.lineSegments) {
            const glow = line.clone();
            glow.material = glowLineMaterial.clone();
            glow.position.z += 0.02;
            glow.renderOrder = 46;
            renderable.glowLines.push(glow);
            bundle.group.add(glow);
          }

          const label = createCityLabelSprite(cityName, photoData.visited, scale);
          if (label) {
            label.position.set(anchorLocal.x, anchorLocal.y, depth + 0.14);
            label.renderOrder = 49;
            renderable.label = label;
            bundle.group.add(label);
          }

          cityMapRef.current.set(cityName, renderable);
          updateCityStyle(renderable, "default");
        }

        const footprintLayer = createFootprintBeaconLayer();
        footprintLayerRef.current = footprintLayer;
        syncCityFootprints(currentProvinceNameRef.current ?? "");
        mapGroup.add(footprintLayer.group);

        // Fit the land itself. Labels and decorative beacons should not move the camera.
        const center = rawBox.getCenter(new THREE.Vector3());
        mapGroup.scale.set(scale, scale, 1.05);
        mapGroup.position.set(-center.x * scale, -center.y * scale, .14);
        mapGroup.updateMatrixWorld(true);
        mapGroup.renderOrder = 40;

        topMaterial.dispose();
        sideMaterial.dispose();
        lineMaterial.dispose();
        glowLineMaterial.dispose();
      },
      [getCityPhotoData, syncCityFootprints, updateCityStyle],
    );

    const enterProvinceMode = useCallback(
      async (provinceFeature: ProvinceModeParams) => {
        currentProvinceNameRef.current = provinceFeature.provinceName;
        currentProvinceAdcodeRef.current = provinceFeature.adcode;
        interactionEnabledRef.current = false;
        hideCityPhotoVault();

        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (camera && controls) {
          viewPresetRef.current = 0;
          gsap.killTweensOf(camera.position);
          gsap.killTweensOf(controls.target);
          camera.position.copy(DEFAULT_CAM_POS);
          controls.target.copy(DEFAULT_CAM_TARGET);
          controls.update();
        }

        const json = await loadProvinceGeoJSON(provinceFeature.adcode);
        createCityMeshes(json);
        if (!cityMapRef.current.size) {
          throw new Error(`省级地图渲染失败：${provinceFeature.provinceName} 没有可用城市边界`);
        }

        const mapGroup = provinceMapGroupRef.current;
        const targetScaleX = mapGroup.scale.x;
        mapGroup.visible = true;
        setGroupOpacity(mapGroup, 0.01);

        await animateGroupVisibility(mapGroup, {
          fromOpacity: 0,
          toOpacity: 1,
          fromScale: targetScaleX * 0.62,
          toScale: targetScaleX,
          fromZ: 0.04,
          toZ: 0.14,
          duration: 0.92,
          ease: "power3.out",
        });

        // Keep Z extrusion scale crisp after uniform scale animation
        mapGroup.scale.set(targetScaleX, targetScaleX, 1.05);
        await applyDisplayMode(mapDisplayModeRef.current);
        refreshBadges();
        interactionEnabledRef.current = true;
      },
      [
        applyDisplayMode,
        createCityMeshes,
        hideCityPhotoVault,
        loadProvinceGeoJSON,
        refreshBadges,
      ],
    );

    const exitProvinceMode = useCallback(async () => {
      interactionEnabledRef.current = false;
      hideCityPhotoVault();
      disableTerrainMode();
      disableParticleMode();
      disablePhotoMode();
      const mapGroup = provinceMapGroupRef.current;
      const sx = mapGroup.scale.x;
      await animateGroupVisibility(mapGroup, {
        fromOpacity: 1,
        toOpacity: 0,
        fromScale: sx,
        toScale: sx * 0.55,
        fromZ: 0.14,
        toZ: 0.04,
        duration: 0.58,
        ease: "power2.inOut",
      });
      mapGroup.visible = false;
      badgeAnchorsRef.current.clear();
      lastBadgeSigRef.current = "";
      setBadgePositions([]);
    }, [disableParticleMode, disablePhotoMode, disableTerrainMode, hideCityPhotoVault]);

    useImperativeHandle(
      ref,
      () => ({
        enterProvinceMode,
        exitProvinceMode,
        loadProvinceGeoJSON,
        enterProvinceCityMap: enterProvinceMode,
        exitProvinceCityMap: exitProvinceMode,
        loadProvinceCityGeoJSON: loadProvinceGeoJSON,
        hideCityPhotoVault,
        setMapDisplayMode,
        resetCamera,
        zoom: scale => controlsRef.current?.dollyIn(scale),
        toggleTiltView,
      }),
      [
        enterProvinceMode,
        exitProvinceMode,
        hideCityPhotoVault,
        loadProvinceGeoJSON,
        resetCamera,
        setMapDisplayMode,
        toggleTiltView,
      ],
    );

    useEffect(() => {
      if (appMode !== "province" || !provinceMapGroupRef.current.visible) return;
      const frame = requestAnimationFrame(() => {
        void applyDisplayMode(mapDisplayMode);
      });
      return () => cancelAnimationFrame(frame);
    }, [appMode, mapDisplayMode, applyDisplayMode]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
      camera.up.set(0, 0, 1);
      camera.position.copy(DEFAULT_CAM_POS);
      camera.lookAt(DEFAULT_CAM_TARGET);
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

      const studioEnv = createCelestialStudioEnvMap(renderer);
      scene.environment = studioEnv.envMap;

      const renderTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 4,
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

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.068;
      controls.screenSpacePanning = true;
      controls.rotateSpeed = 0.62;
      controls.zoomSpeed = 0.85;
      controls.minDistance = 2.6;
      controls.maxDistance = 12.2;
      controls.minPolarAngle = 0.12;
      controls.maxPolarAngle = Math.PI * 0.43;
      controls.target.copy(DEFAULT_CAM_TARGET);
      controls.update();
      controls.addEventListener("start", () => {
        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);
      });
      controlsRef.current = controls;

      const backdropDome = createObsidianBackdropDome();
      scene.add(backdropDome);

      const ambient = new THREE.AmbientLight(0xdce8ff, 0.36);
      const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.05);
      keyLight.position.set(5, -4, 8.5);
      const fillLight = new THREE.DirectionalLight(0x68d4e8, 0.46);
      fillLight.position.set(-5.5, 4, 5);
      const rimLight = new THREE.DirectionalLight(0xf2c982, 0.36);
      rimLight.position.set(0, 7, 3.5);
      scene.add(ambient, keyLight, fillLight, rimLight);

      const stage = createCartographicStage({
        radius: 6.4,
        center: [0, 0, -0.06],
        dustCount: 160,
      });
      stageRef.current = stage;
      scene.add(stage.group);

      scene.add(provinceMapGroupRef.current);
      provinceMapGroupRef.current.visible = false;

      const cityMap = cityMapRef.current;
      const badgeAnchors = badgeAnchorsRef.current;

      const adapt = adaptiveResolution(renderer, composer);
      const render = () => {
        rafRef.current = 0;
        if (
          document.hidden ||
          (appModeRef.current !== "province" && appModeRef.current !== "transition")
        ) {
          return;
        }
        const now = performance.now();
        adapt(now, appModeRef.current === "province");
        const timeSec = now * 0.001;
        controls.update();
        stage.update(timeSec);

        if (isTerrainActiveRef.current && terrainMeshRef.current) {
          terrainMeshRef.current.update(timeSec);
        }
        if (isParticleActiveRef.current && particleLayerRef.current) {
          particleLayerRef.current.updateAnimation(timeSec);
        }
        if (isPhotoModeRef.current && footprintLayerRef.current) {
          footprintLayerRef.current.update(timeSec);
        }
        if (appModeRef.current === "province" && now - lastBadgeUpdateAtRef.current > 100) {
          refreshBadges();
          lastBadgeUpdateAtRef.current = now;
        }

        cinemaGrade.update(timeSec, 0.22);
        composer.render();
        rafRef.current = requestAnimationFrame(render);
      };

      const startRender = () => {
        if (
          rafRef.current ||
          document.hidden ||
          (appModeRef.current !== "province" && appModeRef.current !== "transition")
        ) {
          return;
        }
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
        const rw = Math.max(container.clientWidth, 1);
        const rh = Math.max(container.clientHeight, 1);
        renderer.setSize(rw, rh);
        composer.setSize(rw, rh);
        bloomPass.resolution.set(rw, rh);
        cinemaGrade.setSize(rw, rh);
        camera.aspect = rw / rh;
        camera.zoom = Math.min(1, camera.aspect * .9);
        camera.updateProjectionMatrix();
        refreshBadges();
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        cancelAnimationFrame(rafRef.current);
        // A remount needs a fresh frame even when cleanup cancelled the first one.
        rafRef.current = 0;
        startRenderRef.current = () => undefined;
        controls.dispose();
        scene.traverse((object) => gsap.killTweensOf(object));
        stage.dispose();
        studioEnv.dispose();
        footprintLayerRef.current?.dispose();
        terrainMeshRef.current?.dispose();
        particleLayerRef.current?.dispose();
        if (hydroLayerRef.current) disposeHydroLayer(hydroLayerRef.current);
        footprintLayerRef.current = null;
        terrainMeshRef.current = null;
        particleLayerRef.current = null;
        hydroLayerRef.current = null;
        disposeObject3D(scene);
        cityMap.clear();
        pickableMeshesRef.current = [];
        badgeAnchors.clear();
        cinemaGrade.dispose();
        composer.dispose();
        renderTarget.dispose();
        renderer.renderLists.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    }, [refreshBadges]);

    useEffect(() => {
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      if (!renderer || !camera) return;
      const dom = renderer.domElement;

      let downX = 0;
      let downY = 0;
      const hitPoint = new THREE.Vector3();

      const handleDown = (event: PointerEvent) => {
        downX = event.clientX;
        downY = event.clientY;
      };

      const handleMove = (event: PointerEvent) => {
        if (appMode !== "province" || !interactionEnabledRef.current) return;
        const rect = dom.getBoundingClientRect();
        pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(pointerRef.current, camera);

        if (isParticleActiveRef.current && particleLayerRef.current) {
          if (raycasterRef.current.ray.intersectPlane(pointerPlaneRef.current, hitPoint)) {
            provinceMapGroupRef.current.worldToLocal(hitPoint);
            particleLayerRef.current.setPointerLocal(hitPoint.x, hitPoint.y, true);
          }
        }

        const hits = raycasterRef.current.intersectObjects(pickableMeshesRef.current, false);
        if (!hits.length) {
          dom.style.cursor = "grab";
          setTooltip(null);
          handleCityHover(null);
          return;
        }
        dom.style.cursor = "pointer";
        const name = (hits[0].object.userData?.name as string) || null;
        if (!name) return;
        handleCityHover(name);
        const provinceName = currentProvinceNameRef.current ?? "";
        const photo = getCityPhotoData(provinceName, name);
        setTooltip({
          name,
          visited: photo.visited,
          photoCount: photo.photoCount,
          lastVisit: photo.lastVisit,
          x: event.clientX,
          y: event.clientY,
        });
      };

      const handleLeave = () => {
        if (isParticleActiveRef.current && particleLayerRef.current) {
          particleLayerRef.current.setPointerLocal(0, 0, false);
        }
        if (appMode !== "province" || !interactionEnabledRef.current) return;
        dom.style.cursor = "grab";
        setTooltip(null);
        handleCityHover(null);
      };

      const handleClick = (event: PointerEvent) => {
        if (appMode !== "province" || !interactionEnabledRef.current) return;
        if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;
        const rect = dom.getBoundingClientRect();
        pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(pointerRef.current, camera);
        const hits = raycasterRef.current.intersectObjects(pickableMeshesRef.current, false);
        if (!hits.length) {
          handleCityClick(null);
          return;
        }
        const name = (hits[0].object.userData?.name as string) || null;
        handleCityClick(name);
      };

      dom.style.cursor = "grab";
      dom.addEventListener("pointerdown", handleDown);
      dom.addEventListener("pointermove", handleMove);
      dom.addEventListener("pointerleave", handleLeave);
      dom.addEventListener("click", handleClick);
      return () => {
        dom.removeEventListener("pointerdown", handleDown);
        dom.removeEventListener("pointermove", handleMove);
        dom.removeEventListener("pointerleave", handleLeave);
        dom.removeEventListener("click", handleClick);
      };
    }, [appMode, getCityPhotoData, handleCityClick, handleCityHover]);

    return (
      <div
        ref={containerRef}
        className="province-map-wrap"
        style={{
          opacity: appMode === "province" || appMode === "transition" ? 1 : 0,
          pointerEvents: appMode === "province" ? "auto" : "none",
          visibility: appMode === "province" || appMode === "transition" ? "visible" : "hidden",
        }}
      >
        <CityTooltip
          visible={!!tooltip && appMode === "province"}
          name={tooltip?.name ?? ""}
          visited={tooltip?.visited}
          photoCount={tooltip?.photoCount}
          lastVisit={tooltip?.lastVisit}
          x={tooltip?.x ?? 0}
          y={tooltip?.y ?? 0}
        />
        <TerrainExaggerationControl
          visible={appMode === "province" && mapDisplayMode === "terrain"}
          value={terrainExaggeration}
          onChange={handleExaggerationChange}
        />
        <TerrainSourceHint
          visible={
            appMode === "province" && mapDisplayMode === "terrain" && !!terrainSourceText
          }
          source={terrainSourceText}
        />
        <ParticleTerrainControl
          visible={appMode === "province" && mapDisplayMode === "particle"}
          config={particleConfig}
          onChange={handleParticleConfigChange}
        />
        {appMode === "province" && mapDisplayMode !== "particle"
          ? badgePositions.map((badge) => (
              <CityPhotoBadge
                key={badge.name}
                cityName={badge.name}
                photoCount={badge.photoCount}
                compact={badge.compact}
                style={{
                  position: "absolute",
                  left: badge.x,
                  top: badge.y,
                  transform: "translate(-50%, -140%)",
                  zIndex: 48,
                }}
              />
            ))
          : null}
      </div>
    );
  },
);

export default ProvinceMapScene;
