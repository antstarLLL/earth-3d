import type { WebGLRenderer } from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";

// Isolated stalls (shader compilation, tab switches, decoding) shouldn't cause
// reallocations. Require sustained headroom before increasing resolution again.
export function adaptiveResolution(renderer: WebGLRenderer, composer: EffectComposer) {
  const native = renderer.getPixelRatio();
  const steps = [native, native * .82, Math.max(.66, native * .65)];
  let level = 0, previous = 0, duration = 0, frames = 0, streak = 0;
  return (now: number, active: boolean) => {
    const delta = now - previous;
    previous = now;
    if (!active || delta > 500 || delta <= 0) {
      duration = frames = streak = 0;
      return;
    }
    duration += Math.min(delta, 100);
    frames++;
    if (duration < 1200) return;
    const mean = duration / frames;
    duration = frames = 0;
    if (mean > 31 && level < steps.length - 1) streak = Math.max(0, streak) + 1;
    else if (mean < 19 && level > 0) streak = Math.min(0, streak) - 1;
    else streak = 0;
    if (streak < 2 && streak > -5) return;
    level += Math.sign(streak);
    streak = 0;
    // Keep the output canvas and its CSS dimensions stable. Scale only the
    // expensive scene, cloud and bloom buffers, then upscale in OutputPass.
    composer.setPixelRatio(steps[level]);
  };
}
