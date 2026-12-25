"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import GlobeLegend from "@/components/GlobeLegend";
import {
  loadCountrySurfaces,
  updateCountryStates,
  updateSurfaceLift,
  type CountrySurface,
} from "@/lib/countryGeometry";
import { cameraPositionForLatLng } from "@/lib/geo";
import {
  createDynamicClouds,
  createStarfield,
  type DynamicCloudsHandle,
  type StarfieldHandle,
} from "@/lib/earthEffects";
import {
  EARTH_TEXTURE_URLS,
} from "@/lib/earthTextures";

export type EarthCountry = {
  id: string;
  nameZh: string;
  lat: number;
  lng: number;
  emojis: string[];
};

export type EarthSceneProps = {
  countries: EarthCountry[];
  activeCountryId: string | null;
  focusLat: number;
  focusLng: number;
  onSelectCountry?: (id: string) => void;
};

const EARTH_RADIUS = 1;
const EARTH_SEGMENTS = 64;
const CAMERA_DISTANCE = 2.45;
const EARTH_SPIN = 0.00028;
const FLY_LERP = 0.055;

function configureTexture(texture: THREE.Texture, renderer: THREE.WebGLRenderer) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
}

async function loadTextureWithFallback(
  urls: readonly string[],
  renderer: THREE.WebGLRenderer,
): Promise<THREE.Texture> {
  const loader = new THREE.TextureLoader();
  let lastError: unknown;
  for (const url of urls) {
    try {
      const texture = await new Promise<THREE.Texture>((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      });
      configureTexture(texture, renderer);
      return texture;
    } catch (error) {
      lastError = error;
      console.warn(`[EarthScene] Failed to load texture: ${url}`, error);
    }
  }
  throw lastError ?? new Error("All texture URLs failed");
}

export default function EarthScene({
  countries,
  activeCountryId,
  focusLat,
  focusLng,
  onSelectCountry,
}: EarthSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef({ lat: focusLat, lng: focusLng });
  const activeIdRef = useRef(activeCountryId);
  const onSelectRef = useRef(onSelectCountry);

  const nameZhByMyth = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of countries) map[c.id] = c.nameZh;
    return map;
  }, [countries]);

  useEffect(() => {
    focusRef.current = { lat: focusLat, lng: focusLng };
  }, [focusLat, focusLng]);

  useEffect(() => {
    activeIdRef.current = activeCountryId;
  }, [activeCountryId]);

  useEffect(() => {
    onSelectRef.current = onSelectCountry;
  }, [onSelectCountry]);

  useEffect(() => {
    const container = containerRef.current;
    const label = labelRef.current;
    if (!container) return;

    const getSize = () => ({
      w: container.clientWidth,
      h: container.clientHeight,
    });
    const { w: initialW, h: initialH } = getSize();
    if (initialH <= 0 || initialW <= 0) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a1428, 0.016);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 200);
    const defaultCam = new THREE.Vector3(0, 0.12, CAMERA_DISTANCE);
    camera.position.copy(defaultCam);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(initialW, initialH, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xfff4e6, 0.58));
    scene.add(new THREE.HemisphereLight(0xfff8ef, 0x2a3a5a, 0.5));
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.9);
    sunLight.position.set(4.5, 2.2, 3.8);
    scene.add(sunLight);
    const fillLight = new THREE.DirectionalLight(0x88b8ff, 0.5);
    fillLight.position.set(-3.5, -1, -2.5);
    scene.add(fillLight);

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const clock = new THREE.Clock();
    let earthSpin = 0;
    let earthMesh: THREE.Mesh | null = null;
    let starfield: StarfieldHandle | null = null;
    let dynamicClouds: DynamicCloudsHandle | null = null;
    const countriesGroup = new THREE.Group();
    let countrySurfaces: CountrySurface[] = [];
    let hoveredIso: string | null = null;
    let lastActiveId: string | null = activeIdRef.current;

    const desiredCamPos = defaultCam.clone();
    const currentCamPos = defaultCam.clone();
    let autoFly = true;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.8;
    controls.rotateSpeed = 0.5;
    controls.target.set(0, 0, 0);
    controls.update();
    controls.addEventListener("start", () => {
      autoFly = false;
    });

    const earthGeometry = new THREE.SphereGeometry(
      EARTH_RADIUS,
      EARTH_SEGMENTS,
      EARTH_SEGMENTS,
    );

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.045, 48, 48),
      new THREE.MeshBasicMaterial({
        color: 0x4488ff,
        transparent: true,
        opacity: 0.18,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    earthGroup.add(atmosphere);

    let disposed = false;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const proj = new THREE.Vector3();

    const showLabel = (surface: CountrySurface) => {
      if (!label) return;
      label.textContent = surface.nameZh;
      label.style.opacity = "1";
    };

    const hideLabel = () => {
      if (!label) return;
      label.style.opacity = "0";
    };

    const updateLabelPosition = (surface: CountrySurface) => {
      if (!label || !earthMesh) return;
      proj.copy(surface.centroid).multiplyScalar(1.02);
      proj.applyMatrix4(earthMesh.matrixWorld);
      proj.project(camera);
      const rect = container.getBoundingClientRect();
      const x = ((proj.x + 1) / 2) * rect.width;
      const y = ((-proj.y + 1) / 2) * rect.height;
      if (proj.z > 1) {
        label.style.opacity = "0";
        return;
      }
      label.style.left = `${x}px`;
      label.style.top = `${y}px`;
      label.style.transform = "translate(-50%, -50%)";
    };

    const setHover = (surface: CountrySurface | null) => {
      const iso = surface?.isoA3 ?? null;
      if (hoveredIso === iso) return;
      hoveredIso = iso;
      updateCountryStates(
        countrySurfaces,
        activeIdRef.current,
        hoveredIso,
      );
      renderer.domElement.style.cursor = surface ? "pointer" : "grab";
      if (surface) {
        showLabel(surface);
      } else {
        hideLabel();
      }
    };

    const loadingEl = document.createElement("div");
    loadingEl.className =
      "pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-cyan-200/70";
    loadingEl.textContent = "加载地球与国界数据…";
    container.appendChild(loadingEl);

    (async () => {
      try {
        const [landTex, cloudTex, nightTex, starTex, surfaces] =
          await Promise.all([
            loadTextureWithFallback(EARTH_TEXTURE_URLS.land, renderer),
            loadTextureWithFallback(EARTH_TEXTURE_URLS.clouds, renderer),
            loadTextureWithFallback(EARTH_TEXTURE_URLS.night, renderer),
            loadTextureWithFallback(EARTH_TEXTURE_URLS.stars, renderer),
            loadCountrySurfaces(activeIdRef.current ?? undefined, nameZhByMyth),
          ]);

        if (disposed) return;

        starfield = createStarfield(starTex);
        scene.add(starfield.group);

        earthMesh = new THREE.Mesh(
          earthGeometry,
          new THREE.MeshPhongMaterial({
            map: landTex,
            emissiveMap: nightTex,
            emissive: new THREE.Color(0xffeedd),
            emissiveIntensity: 0.2,
            specular: new THREE.Color(0x555555),
            shininess: 16,
          }),
        );
        earthGroup.add(earthMesh);

        countrySurfaces = surfaces;
        for (const s of countrySurfaces) {
          countriesGroup.add(s.group);
        }
        earthMesh.add(countriesGroup);

        dynamicClouds = createDynamicClouds(cloudTex, EARTH_RADIUS, EARTH_SEGMENTS);
        earthGroup.add(dynamicClouds.primary);
        earthGroup.add(dynamicClouds.secondary);

        updateCountryStates(countrySurfaces, activeIdRef.current ?? null, null);
        loadingEl.remove();
      } catch (error) {
        console.error("[EarthScene] Load failed", error);
        loadingEl.textContent =
          "加载失败：请运行 npm run textures:download 与 npm run geo:download";
      }
    })();

    const pickCountry = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(countriesGroup.children, true);
      for (const hit of hits) {
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const iso = node.userData.isoA3 as string | undefined;
          if (iso) {
            return countrySurfaces.find((s) => s.isoA3 === iso) ?? null;
          }
          node = node.parent;
        }
      }
      return null;
    };

    const onPointerMove = (event: PointerEvent) => {
      const surface = pickCountry(event.clientX, event.clientY);
      setHover(surface);
    };

    const onPointerDown = (event: PointerEvent) => {
      const surface = pickCountry(event.clientX, event.clientY);
      if (!surface?.mythId || !onSelectRef.current) return;
      onSelectRef.current(surface.mythId);
      autoFly = true;
      updateCountryStates(countrySurfaces, surface.mythId, hoveredIso);
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerleave", () => setHover(null));
    renderer.domElement.style.cursor = "grab";

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      if (lastActiveId !== activeIdRef.current) {
        lastActiveId = activeIdRef.current;
        autoFly = true;
        updateCountryStates(
          countrySurfaces,
          activeIdRef.current,
          hoveredIso,
        );
      }

      for (const s of countrySurfaces) {
        updateSurfaceLift(s, 0.16);
      }

      const hovered = countrySurfaces.find((s) => s.isoA3 === hoveredIso);
      if (hovered) updateLabelPosition(hovered);

      if (activeIdRef.current) {
        const { lat, lng } = focusRef.current;
        desiredCamPos.copy(
          cameraPositionForLatLng(lat, lng, CAMERA_DISTANCE, earthSpin),
        );
        if (autoFly) {
          currentCamPos.lerp(desiredCamPos, FLY_LERP);
          camera.position.copy(currentCamPos);
        } else {
          currentCamPos.copy(camera.position);
        }
      } else if (autoFly) {
        currentCamPos.lerp(defaultCam, FLY_LERP * 0.6);
        camera.position.copy(currentCamPos);
      }
      camera.lookAt(0, 0, 0);

      const elapsed = clock.getElapsedTime();
      starfield?.update(elapsed);

      earthSpin += EARTH_SPIN;
      if (earthMesh) {
        earthMesh.updateMatrixWorld(true);
        earthMesh.rotation.y = earthSpin;
      }
      dynamicClouds?.update(elapsed, earthSpin);

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      const { w, h } = getSize();
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    requestAnimationFrame(handleResize);
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      resizeObserver.disconnect();
      window.removeEventListener("resize", handleResize);
      controls.dispose();
      renderer.dispose();

      countrySurfaces.forEach((s) => {
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        s.borderLine.geometry.dispose();
        (s.borderLine.material as THREE.Material).dispose();
        s.glowLine.geometry.dispose();
        (s.glowLine.material as THREE.Material).dispose();
      });

      starfield?.dispose();
      dynamicClouds?.dispose();
      earthGeometry.dispose();
      atmosphere.geometry.dispose();
      (atmosphere.material as THREE.Material).dispose();

      if (earthMesh) {
        const mat = earthMesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      if (loadingEl.parentElement) container.removeChild(loadingEl);
    };
  }, [nameZhByMyth]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden rounded-[32px]"
      aria-label="Three.js 地球场景"
      data-active-country={activeCountryId}
    >
      <div
        ref={labelRef}
        className="pointer-events-none absolute z-20 whitespace-nowrap rounded-md border border-cyan-400/60 bg-cyan-500/20 px-3 py-1 text-sm font-semibold text-white opacity-0 shadow-[0_0_20px_rgba(0,229,255,0.45)] backdrop-blur transition-opacity duration-150"
      />
      <GlobeLegend />
    </div>
  );
}
