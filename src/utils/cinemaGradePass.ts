import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

/**
 * Film-grade finishing ShaderPass running right before OutputPass:
 * - Subtle local micro-contrast (clarity) to make dragon scales & mountain ridges pop
 * - Restrained warm-highlight / deep-sapphire-shadow split toning
 * - Gentle optical lens vignette keeping HUD edges legible
 * - Fine temporal dithering eliminating 8-bit banding in dark obsidian skies
 */
const CINEMA_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 800) },
    uTime: { value: 0 },
    uVignette: { value: 0.24 },
    uClarity: { value: 0.16 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uVignette;
    uniform float uClarity;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = max(base.rgb, vec3(0.0));

      // Gentle 4-tap unsharp clarity for crisp scales, contours, and typography edges
      vec2 px = 1.0 / max(uResolution, vec2(1.0));
      vec3 blur = (
        texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb +
        texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb
      ) * 0.25;
      vec3 detail = col - max(blur, vec3(0.0));
      col = max(col + detail * uClarity, vec3(0.0));

      // Filmic split-toning: obsidian-sapphire shadow floor + subtle champagne highlight lift
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowW = 1.0 - smoothstep(0.0, 0.26, luma);
      float highW = smoothstep(0.32, 1.25, luma);
      col *= mix(vec3(1.0), vec3(0.95, 0.99, 1.06), shadowW * 0.45);
      col *= mix(vec3(1.0), vec3(1.03, 1.01, 0.96), highW * 0.35);

      // Soft optical vignette framing China & dragon
      vec2 centered = (vUv - 0.5) * vec2(1.12, 1.0);
      float vig = 1.0 - smoothstep(0.42, 1.05, length(centered)) * uVignette;
      col *= vig;

      // Micro film-dither to prevent dark-sky 8-bit gradient banding
      float dither = (hash12(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5) * (1.0 / 220.0);
      col = max(col + dither, vec3(0.0));

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

export type CinemaGradeHandle = {
  pass: ShaderPass;
  setSize: (w: number, h: number) => void;
  update: (timeSec: number, vignetteStrength?: number) => void;
  dispose: () => void;
};

export function createCinemaGradePass(width: number, height: number): CinemaGradeHandle {
  const pass = new ShaderPass(CINEMA_GRADE_SHADER);
  pass.uniforms.uResolution.value.set(width, height);

  return {
    pass,
    setSize(w: number, h: number) {
      pass.uniforms.uResolution.value.set(Math.max(1, w), Math.max(1, h));
    },
    update(timeSec: number, vignetteStrength = 0.24) {
      pass.uniforms.uTime.value = timeSec;
      pass.uniforms.uVignette.value = vignetteStrength;
    },
    dispose() {
      pass.dispose();
    },
  };
}
