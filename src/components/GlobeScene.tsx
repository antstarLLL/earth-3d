"use client";

import dynamic from "next/dynamic";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { sculptureAnchor, worldMotifs } from "@/utils/world/catalogue";
import { createConstellation } from "@/utils/world/constellation";
import gsap from "gsap";
import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";
import countryMeta from "@/data/countryMeta.json";
import { resolveIsoA2 } from "@/lib/countryIso";
import type { CountryPanelInfo, CountrySelection } from "@/types/country";
import type { AppMode } from "@/types/province";
import {
  GLOBE_ALTITUDE,
  GLOBE_COLORS,
  TEXTURE_PATHS,
  getCountryPartitionColor,
} from "@/lib/globeStyles";
import {
  createEarthDayNightMaterial,
  createGlobeCelestialRig,
  type GlobeCelestialRig,
  type GlobeLightingMode,
} from "@/utils/globeShaders";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

export type GlobeTelemetry = {
  lat: number;
  lng: number;
  altitude: number;
};

export type SearchableCountry = {
  countryKey: string;
  isoA2: string;
  nameZh: string;
  nameEn: string;
  region: string;
  sculpture?: string;
};

export type GlobePolygon = GeoJSON.Feature & {
  properties: GeoJSON.GeoJsonProperties & {
    isoA2?: string;
    label?: string;
    countryKey?: string;
    partitionKey?: string;
    restInfo?: CountryPanelInfo;
    anchor?: [number, number];
  };
};

export type GlobeSceneProps = {
  appMode: AppMode;
  hoveredCountry: string | null;
  selectedCountry: string | null;
  lightingMode?: GlobeLightingMode;
  autoRotate?: boolean;
  utcHourOffset?: number;
  showOceanCurrents?: boolean;
  onHoverCountry: (iso: string | null) => void;
  onSelectCountry: (selection: CountrySelection) => void;
  onTelemetryChange?: (telemetry: GlobeTelemetry) => void;
  onCountriesReady?: (countries: SearchableCountry[]) => void;
};

export type GlobeSceneHandle = {
  enterChinaMode: () => Promise<void>;
  exitChinaMode: () => Promise<void>;
  flyToCountry: (countryKey: string, options?: { altitude?: number; durationMs?: number }) => void;
  selectCountryByKey: (countryKey: string) => void;
  zoom: (scale: number) => void;
  resetOrbit: () => void;
};

const regionNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });
const extraLabels: Record<string, string> = {
  "N. Cyprus": "北塞浦路斯", Somaliland: "索马里兰", Kosovo: "科索沃", Taiwan: "台湾地区",
};
const CHINA_BEACON_RINGS = [
  { lat: 35.8, lng: 104.2, maxR: 5.2, propagationSpeed: 1.15, repeatPeriod: 2400 },
];

const GlobeScene = forwardRef<GlobeSceneHandle, GlobeSceneProps>(function GlobeScene(
  {
    appMode,
    hoveredCountry,
    selectedCountry,
    lightingMode = "cinematic",
    autoRotate = true,
    utcHourOffset = 0,
    showOceanCurrents = true,
    onHoverCountry,
    onSelectCountry,
    onTelemetryChange,
    onCountriesReady,
  },
  ref,
) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const sculpture = useRef<ReturnType<typeof createConstellation> | null>(null);
  const focused = useRef<string | null>(null);
  const rigRafRef = useRef<number>(0);
  const appModeRef = useRef(appMode);
  const flyingToChinaRef = useRef(false);
  const autoRotateRef = useRef(autoRotate);
  const lightingModeRef = useRef<GlobeLightingMode>(lightingMode);
  const cinematicMixRef = useRef(lightingMode === "cinematic" ? 1 : 0);
  const utcHourOffsetRef = useRef(utcHourOffset);
  const showOceanCurrentsRef = useRef(showOceanCurrents);
  const earthShaderMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const celestialRigRef = useRef<GlobeCelestialRig | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [polygons, setPolygons] = useState<GlobePolygon[]>([]);
  const [dimensions, setDimensions] = useState({ w: 800, h: 600 });
  const [earthMaterial, setEarthMaterial] = useState<THREE.ShaderMaterial | undefined>(undefined);

  const syncGlobeAnimation = useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const exploring = appModeRef.current === "globe" && !flyingToChinaRef.current;
    globe.controls().autoRotate = exploring && autoRotateRef.current && !focused.current && !document.hidden;
    // pointOfView needs the globe's render loop until its last visible frame.
    if ((exploring || flyingToChinaRef.current) && !document.hidden) {
      globe.resumeAnimation();
    } else {
      globe.pauseAnimation();
    }
  }, []);

  useEffect(() => {
    appModeRef.current = appMode;
    syncGlobeAnimation();
  }, [appMode, syncGlobeAnimation]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    syncGlobeAnimation();
  }, [autoRotate, syncGlobeAnimation]);

  useEffect(() => {
    lightingModeRef.current = lightingMode;
    const target = lightingMode === "cinematic" ? 1 : 0;
    gsap.to(cinematicMixRef, {
      current: target,
      duration: 0.85,
      ease: "power2.inOut",
      overwrite: "auto",
    });
  }, [lightingMode]);

  useEffect(() => {
    utcHourOffsetRef.current = utcHourOffset;
  }, [utcHourOffset]);

  useEffect(() => {
    showOceanCurrentsRef.current = showOceanCurrents;
    celestialRigRef.current?.setOceanFlowVisible(showOceanCurrents);
  }, [showOceanCurrents]);

  useEffect(() => {
    document.addEventListener("visibilitychange", syncGlobeAnimation);
    return () => document.removeEventListener("visibilitychange", syncGlobeAnimation);
  }, [syncGlobeAnimation]);

  // Preload day/night/bump/cloud textures for the custom GLSL Earth shader (with cloud shadows!)
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const loadTex = (url: string) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      });

    Promise.all([
      loadTex(TEXTURE_PATHS.day),
      loadTex(TEXTURE_PATHS.night),
      loadTex(TEXTURE_PATHS.bump),
      loadTex(TEXTURE_PATHS.clouds).catch(() => null),
    ])
      .then(([dayTex, nightTex, bumpTex, cloudTex]) => {
        if (cancelled) {
          dayTex.dispose();
          nightTex.dispose();
          bumpTex.dispose();
          cloudTex?.dispose();
          return;
        }
        const mat = createEarthDayNightMaterial(dayTex, nightTex, bumpTex, cloudTex);
        earthShaderMatRef.current = mat;
        setEarthMaterial(mat);
      })
      .catch((err) => {
        console.warn("[GlobeScene] Custom Earth shader texture fallback:", err);
      });

    return () => {
      cancelled = true;
      const mat = earthShaderMatRef.current;
      if (mat) {
        (mat.uniforms.uDayMap?.value as THREE.Texture | undefined)?.dispose();
        (mat.uniforms.uNightMap?.value as THREE.Texture | undefined)?.dispose();
        (mat.uniforms.uBumpMap?.value as THREE.Texture | undefined)?.dispose();
        if (mat.uniforms.uHasCloudMap?.value > 0.5) {
          (mat.uniforms.uCloudMap?.value as THREE.Texture | undefined)?.dispose();
        }
        mat.dispose();
        earthShaderMatRef.current = null;
      }
    };
  }, []);

  const resolveFallbackKey = useCallback(
    (f: GeoJSON.Feature, props: Record<string, unknown>, index: number) => {
      return (
        String(
          f.id ??
            props.iso_a3 ??
            props.name ??
            props.NAME ??
            `country-${index}`,
        ) || `country-${index}`
      );
    },
    [],
  );

  useEffect(() => {
    let active = true;

    // Load local TopoJSON directly (zero external CORS errors, instant offline-ready load!)
    fetch("/assets/geo/countries-110m.json")
      .then((r) => r.json() as Promise<Topology>)
      .then((topology) => {
        if (!active) return;
        const collection = topology.objects.countries as GeometryCollection;
        const geo = feature(topology, collection);
        const features = (geo as GeoJSON.FeatureCollection).features.map((f, index) => {
          const props = { ...(f.properties ?? {}) } as Record<string, unknown>;
          const isoA2 = resolveIsoA2(props).toUpperCase();
          const fallbackKey = resolveFallbackKey(f, props, index);
          const countryKey = isoA2 || fallbackKey;
          const partitionKey = countryKey || fallbackKey;
          const meta = isoA2 ? countryMeta[isoA2 as keyof typeof countryMeta] : undefined;
          return {
            ...f,
            properties: {
              ...props,
              isoA2,
              countryKey,
              anchor: sculptureAnchor(f.geometry),
              label:
                meta?.nameZh ??
                extraLabels[props.name as string] ??
                (isoA2 ? regionNames.of(isoA2) : null) ??
                (props.name as string) ??
                (props.NAME as string) ??
                countryKey,
              partitionKey,
            },
          } as GlobePolygon;
        });

        setPolygons(features);

        if (onCountriesReady) {
          const seen = new Set<string>();
          const searchable: SearchableCountry[] = [];
          for (const poly of features) {
            const key = poly.properties?.countryKey;
            if (!key || seen.has(key)) continue;
            seen.add(key);
            const iso = poly.properties?.isoA2 ?? "";
            const meta = iso ? countryMeta[iso as keyof typeof countryMeta] : undefined;
            searchable.push({
              countryKey: key,
              isoA2: iso || "--",
              nameZh: meta?.nameZh ?? poly.properties?.label ?? key,
              nameEn: meta?.nameEn ?? (poly.properties?.name as string) ?? key,
              region: meta?.region ?? "全球",
              sculpture: worldMotifs[poly.properties?.name]?.title,
            });
          }
          onCountriesReady(searchable);
        }
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, [onCountriesReady, resolveFallbackKey]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setDimensions({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setDimensions({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const camera = globeRef.current?.camera();
    if (!(camera instanceof THREE.PerspectiveCamera) || !dimensions.h) return;
    camera.zoom = Math.min(1, dimensions.w / dimensions.h * 1.12);
    camera.updateProjectionMatrix();
  }, [dimensions]);

  const getCountryKey = useCallback((d: object) => {
    const poly = d as GlobePolygon;
    return poly.properties?.countryKey || poly.properties?.isoA2 || "";
  }, []);

  const getPartitionKey = useCallback((d: object) => {
    const poly = d as GlobePolygon;
    return poly.properties?.partitionKey || poly.properties?.isoA2 || "unknown";
  }, []);

  const polygonAltitude = useCallback(
    (d: object) => {
      const countryKey = getCountryKey(d);
      if (countryKey && countryKey === selectedCountry) return GLOBE_ALTITUDE.selected;
      if (countryKey && countryKey === hoveredCountry) return GLOBE_ALTITUDE.hover;
      if (countryKey === "CN") return GLOBE_ALTITUDE.china;
      return GLOBE_ALTITUDE.default;
    },
    [getCountryKey, hoveredCountry, selectedCountry],
  );

  const polygonCapColor = useCallback(
    (d: object) => {
      const countryKey = getCountryKey(d);
      if (countryKey && countryKey === selectedCountry) return GLOBE_COLORS.selectedCap;
      if (countryKey && countryKey === hoveredCountry) return GLOBE_COLORS.hoverCap;
      return getCountryPartitionColor(getPartitionKey(d)).cap;
    },
    [getCountryKey, getPartitionKey, hoveredCountry, selectedCountry],
  );

  const polygonSideColor = useCallback(
    (d: object) => {
      const countryKey = getCountryKey(d);
      if (countryKey && countryKey === selectedCountry) return GLOBE_COLORS.selectedSide;
      if (countryKey && countryKey === hoveredCountry) return GLOBE_COLORS.hoverSide;
      return getCountryPartitionColor(getPartitionKey(d)).side;
    },
    [getCountryKey, getPartitionKey, hoveredCountry, selectedCountry],
  );

  const polygonStrokeColor = useCallback(
    (d: object) => {
      const countryKey = getCountryKey(d);
      if (countryKey && countryKey === selectedCountry) return GLOBE_COLORS.selectedStroke;
      if (countryKey && countryKey === hoveredCountry) return GLOBE_COLORS.hoverStroke;
      return getCountryPartitionColor(getPartitionKey(d)).stroke;
    },
    [getCountryKey, getPartitionKey, hoveredCountry, selectedCountry],
  );

  const flyToCountry = useCallback(
    (countryKey: string, options?: { altitude?: number; durationMs?: number }) => {
      const poly = polygons.find(
        (p) => p.properties?.countryKey === countryKey || p.properties?.isoA2 === countryKey,
      );
      const iso = poly?.properties?.isoA2 ?? countryKey;
      const meta = countryMeta[iso as keyof typeof countryMeta];
      let lat = meta?.lat ?? 20;
      let lng = meta?.lng ?? 104;
      if (poly?.properties?.anchor) [lng, lat] = poly.properties.anchor;
      const globe = globeRef.current;
      if (!globe) return;
      const altitude = options?.altitude ?? 1.62;
      const durationMs = options?.durationMs ?? (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1150);
      globe.pointOfView({ lat, lng, altitude }, durationMs);
    },
    [polygons],
  );

  const resetOrbit = useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointOfView({ lat: 24, lng: 104, altitude: 2.42 }, 1100);
  }, []);

  const buildCountryInfo = useCallback((poly: GlobePolygon): CountryPanelInfo => {
    const countryKey = getCountryKey(poly);
    const iso = poly.properties?.isoA2 ?? "";
    const meta = iso ? countryMeta[iso as keyof typeof countryMeta] : undefined;
    const metaFlag = (meta as { flag?: string } | undefined)?.flag;
    const fallbackName =
      (poly.properties?.label as string) ??
      (poly.properties?.name as string) ??
      (poly.properties?.NAME as string) ??
      countryKey;
    const restInfo = poly.properties?.restInfo;
    return {
      countryKey,
      isoA2: iso || "--",
      nameZh: meta?.nameZh ?? restInfo?.nameZh ?? fallbackName,
      nameEn: meta?.nameEn ?? restInfo?.nameEn ?? poly.properties?.name ?? fallbackName,
      capital: meta?.capital ?? restInfo?.capital ?? "暂无数据",
      region: meta?.region ?? restInfo?.region ?? "暂无数据",
      population: meta?.population ?? restInfo?.population ?? "暂无数据",
      area: meta?.area ?? restInfo?.area ?? "暂无数据",
      flag: metaFlag ?? restInfo?.flag,
      sculpture: worldMotifs[poly.properties?.name]?.title,
    };
  }, [getCountryKey]);

  const selectCountryByKey = useCallback(
    (countryKey: string) => {
      if (appModeRef.current !== "globe") return;
      const poly = polygons.find(
        (p) => p.properties?.countryKey === countryKey || p.properties?.isoA2 === countryKey,
      );
      if (!poly) return;
      const info = buildCountryInfo(poly);
      onSelectCountry({ countryKey: info.countryKey, info });
      if (info.countryKey !== "CN") flyToCountry(info.countryKey);
    },
    [buildCountryInfo, flyToCountry, onSelectCountry, polygons],
  );

  // Mount properly scaled celestial rig (true R=100 clouds, Fresnel atmosphere, armillary rings, 3D stars)
  useEffect(() => {
    if (!polygons.length) return;
    let cancelled = false;
    let cloudTexture: THREE.Texture | null = null;
    let mountedGlobe: GlobeMethods | undefined;
    let lastTelemetryTime = 0;
    const sunDir = new THREE.Vector3();

    const setup = () => {
      if (cancelled) return;
      const globe = globeRef.current;
      if (!globe) {
        requestAnimationFrame(setup);
        return;
      }
      mountedGlobe = globe;
      sculpture.current = createConstellation(globe.scene(), globe.camera(), globe.renderer());

      const controls = globe.controls();
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.34;
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.minDistance = 135;
      controls.maxDistance = 460;

      // Configure AgX filmic tone mapping (Blender 4.x color science) for smooth highlight roll-off
      const renderer = globe.renderer();
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.06;

      // Start framed gracefully toward East Asia with full view of the 3D horological armillary & moon
      globe.pointOfView({ lat: 24, lng: 104, altitude: 2.42 });
      syncGlobeAnimation();

      const globeRadius =
        typeof globe.getGlobeRadius === "function" ? globe.getGlobeRadius() : 100;

      const mountRig = (tex: THREE.Texture | null) => {
        if (cancelled) {
          tex?.dispose();
          return;
        }
        const rig = createGlobeCelestialRig(globeRadius, tex);
        rig.setOceanFlowVisible(showOceanCurrentsRef.current);
        celestialRigRef.current = rig;
        globe.scene().add(rig.group);

        const startTime = performance.now();
        const tick = () => {
          if (cancelled) return;
          const now = performance.now();
          const t = (now - startTime) * 0.001;

          if (appModeRef.current === "globe" && !document.hidden) {
            // Compute real-time UTC subsolar position + user interactive time scrubber offset!
            const utcDate = new Date(Date.now() + utcHourOffsetRef.current * 3600000);
            const utcHours =
              utcDate.getUTCHours() +
              utcDate.getUTCMinutes() / 60 +
              utcDate.getUTCSeconds() / 3600;
            const startOfYear = Date.UTC(utcDate.getUTCFullYear(), 0, 0);
            const dayOfYear = Math.floor((utcDate.getTime() - startOfYear) / 86400000);
            // Solar declination & subsolar longitude in three-globe spherical coordinates
            const declRad =
              THREE.MathUtils.degToRad(23.44) *
              Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
            const subsolarLng = (12 - utcHours) * 15;
            const phi = Math.PI / 2 - declRad;
            const theta = THREE.MathUtils.degToRad(90 - subsolarLng);
            sunDir
              .set(
                Math.sin(phi) * Math.cos(theta),
                Math.cos(phi),
                Math.sin(phi) * Math.sin(theta),
              )
              .normalize();

            const mat = earthShaderMatRef.current;
            if (mat) {
              mat.uniforms.uSunDir.value.copy(sunDir);
              mat.uniforms.uCinematicMix.value = cinematicMixRef.current;
              mat.uniforms.uTime.value = t;
            }
            rig.update(t, sunDir, cinematicMixRef.current);
            sculpture.current?.update(t);

            if (onTelemetryChange && now - lastTelemetryTime > 140) {
              lastTelemetryTime = now;
              const pov = globe.pointOfView();
              if (pov && Number.isFinite(pov.lat) && Number.isFinite(pov.lng)) {
                onTelemetryChange({
                  lat: pov.lat,
                  lng: pov.lng,
                  altitude: pov.altitude ?? 2.28,
                });
              }
            }
          }
          rigRafRef.current = requestAnimationFrame(tick);
        };
        tick();
      };

      const loader = new THREE.TextureLoader();
      loader.load(
        TEXTURE_PATHS.clouds,
        (tex) => {
          cloudTexture = tex;
          mountRig(tex);
        },
        undefined,
        () => mountRig(null),
      );
    };

    setup();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rigRafRef.current);
      sculpture.current?.dispose();
      sculpture.current = null;
      if (celestialRigRef.current && mountedGlobe) {
        mountedGlobe.scene().remove(celestialRigRef.current.group);
        celestialRigRef.current.dispose();
        celestialRigRef.current = null;
      }
      cloudTexture?.dispose();
    };
  }, [onTelemetryChange, polygons.length, syncGlobeAnimation]);

  const preview = selectedCountry || hoveredCountry;
  useEffect(() => {
    focused.current = selectedCountry;
    syncGlobeAnimation();
  }, [selectedCountry, syncGlobeAnimation]);

  useEffect(() => {
    const globe = globeRef.current;
    const layer = sculpture.current;
    if (!globe || !layer) return;
    const poly = polygons.find(item => item.properties?.countryKey === preview);
    const name = poly?.properties?.name;
    const anchor = poly?.properties?.anchor;
    const motif = worldMotifs[name];
    if (appMode !== "globe" || !motif || !anchor) {
      layer.show(null);
      return;
    }
    const selected = !!selectedCountry;
    const [lng, lat] = anchor;
    const location = globe.getCoords(lat, lng, selected ? GLOBE_ALTITUDE.selected : GLOBE_ALTITUDE.hover);
    const show = () => layer.show({ name, motif, selected, anchor: new THREE.Vector3().copy(location) });
    if (selected) show();
    else {
      layer.show(null);
      const timer = window.setTimeout(show, 380);
      return () => window.clearTimeout(timer);
    }
  }, [appMode, polygons, preview, selectedCountry]);

  const handlePolygonHover = useCallback(
    (d: object | null) => {
      if (appMode !== "globe") return;
      if (!d) {
        onHoverCountry(null);
        return;
      }
      const countryKey = getCountryKey(d);
      onHoverCountry(countryKey || null);
    },
    [appMode, getCountryKey, onHoverCountry],
  );

  const handlePolygonClick = useCallback(
    (d: object) => {
      if (appMode !== "globe") return;
      const key = getCountryKey(d);
      if (key) selectCountryByKey(key);
    },
    [appMode, getCountryKey, selectCountryByKey],
  );

  const enterChinaMode = useCallback(async () => {
    const globe = globeRef.current;
    const wrap = containerRef.current;
    if (!globe || !wrap) return;

    const controls = globe.controls();
    controls.autoRotate = false;
    controls.enabled = false;
    gsap.killTweensOf(wrap);
    wrap.classList.remove("is-dissolving");
    gsap.set(wrap, {
      opacity: 1,
      scale: 1,
      transformOrigin: "50% 48%",
    });

    sculpture.current?.hideImmediately();
    flyingToChinaRef.current = true;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      flyToCountry("CN", { altitude: 1.18, durationMs: 1250 });
    }
    await new Promise<void>((resolve) => {
      gsap.timeline({ onComplete: resolve })
        .call(() => wrap.classList.add("is-dissolving"), [], 0.38)
        .to(wrap, { opacity: 0, duration: 0.98, ease: "sine.inOut" }, 0.35);
    });
    flyingToChinaRef.current = false;
    syncGlobeAnimation();
  }, [flyToCountry, syncGlobeAnimation]);

  const exitChinaMode = useCallback(async () => {
    const globe = globeRef.current;
    const wrap = containerRef.current;
    if (!globe || !wrap) return;

    const controls = globe.controls();
    controls.enabled = true;
    gsap.killTweensOf(wrap);
    wrap.classList.add("is-dissolving");
    gsap.set(wrap, {
      opacity: 0,
      scale: 1.08,
      transformOrigin: "50% 48%",
    });
    globe.pointOfView({ lat: 24, lng: 104, altitude: 2.42 }, 1150);

    await new Promise<void>((resolve) => {
      gsap.to(wrap, {
        opacity: 1,
        scale: 1,
        duration: 1.0,
        ease: "power2.out",
        onComplete: () => {
          wrap.classList.remove("is-dissolving");
          controls.autoRotate = autoRotateRef.current;
          resolve();
        },
      });
    });
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      enterChinaMode,
      exitChinaMode,
      flyToCountry,
      selectCountryByKey,
      resetOrbit,
      zoom: scale => {
        const globe = globeRef.current;
        if (!globe) return;
        const { lat, lng, altitude } = globe.pointOfView();
        globe.pointOfView({ lat, lng, altitude: Math.max(.35, Math.min(3.6, (altitude + 1) * scale - 1)) }, 240);
      },
    }),
    [enterChinaMode, exitChinaMode, flyToCountry, resetOrbit, selectCountryByKey],
  );

  const ringColor = useCallback(
    () => (t: number) => `rgba(232, 198, 130, ${Math.max(0, (1 - t) * 0.34).toFixed(3)})`,
    [],
  );

  return (
    <div ref={containerRef} className="globe-canvas-wrap">
      {dimensions.w > 0 && dimensions.h > 0 && (
        <Globe
          ref={globeRef}
          width={dimensions.w}
          height={dimensions.h}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={earthMaterial}
          globeImageUrl={earthMaterial ? undefined : TEXTURE_PATHS.day}
          bumpImageUrl={earthMaterial ? undefined : TEXTURE_PATHS.bump}
          showAtmosphere={false}
          polygonsData={polygons}
          polygonAltitude={polygonAltitude}
          polygonCapColor={polygonCapColor}
          polygonSideColor={polygonSideColor}
          polygonStrokeColor={polygonStrokeColor}
          polygonsTransitionDuration={320}
          onPolygonHover={handlePolygonHover}
          onPolygonClick={handlePolygonClick}
          ringsData={CHINA_BEACON_RINGS}
          ringColor={ringColor}
          ringMaxRadius="maxR"
          ringPropagationSpeed="propagationSpeed"
          ringRepeatPeriod="repeatPeriod"
          ringAltitude={0.018}
          polygonLabel={(d: object) => {
            const countryKey = getCountryKey(d);
            if (
              appMode !== "globe" ||
              !countryKey ||
              countryKey !== hoveredCountry ||
              countryKey === selectedCountry
            ) {
              return "";
            }
            const poly = d as GlobePolygon;
            const label = poly.properties?.label ?? "";
            const isChina = countryKey === "CN";
            return `<div class="globe-hover-pill${isChina ? " globe-hover-pill--cn" : ""}">
              <span class="globe-hover-pill__dot"></span>
              <span>${label}</span>
              ${isChina ? '<span class="globe-hover-pill__cta">点击进入 3D 版图 →</span>' : ""}
            </div>`;
          }}
        />
      )}
    </div>
  );
});

export default GlobeScene;
