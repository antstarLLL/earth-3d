import gsap from "gsap";
import type * as THREE from "three";

export function animateProvinceLift(
  group: THREE.Group,
  targetZ: number,
  duration = 0.28,
) {
  gsap.to(group.position, {
    z: targetZ,
    duration,
    ease: "power2.out",
    overwrite: "auto",
  });
}

export function animatePopupIn(target: HTMLElement) {
  gsap.fromTo(
    target,
    { opacity: 0, y: 24, scale: 0.96 },
    { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power2.out" },
  );
}

export function animatePopupOut(target: HTMLElement) {
  gsap.to(target, {
    opacity: 0,
    y: 24,
    scale: 0.96,
    duration: 0.28,
    ease: "power2.in",
  });
}
