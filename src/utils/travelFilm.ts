import * as THREE from "three";
import { createDragonTour, TOUR_STOP_SECONDS } from "./dragonTour";
import type { FilmShot, FilmStill } from "./filmShots";
import type { LandmarkProvince } from "./landmarkStops";

export const filmLength = (count: number) => count * TOUR_STOP_SECONDS + 4.3;
export type FilmCue = FilmShot & { still: FilmStill | null };
export type FilmPlayback = {
  canvas: HTMLCanvasElement;
  cues: FilmCue[];
  start: number;
  onTime: (seconds: number) => void;
  onEnd: () => void;
};

type View = {
  camera: THREE.PerspectiveCamera;
  target: THREE.Vector3;
  source: HTMLCanvasElement;
  home: THREE.Vector3;
  centre: THREE.Vector3;
  head: THREE.Vector3;
  direction: THREE.Vector3;
  anchor: (name: LandmarkProvince) => THREE.Vector3;
  select: (name: LandmarkProvince | null) => void;
};

const smooth = THREE.MathUtils.smootherstep;
const gold = "#f2ce91";
const paper = "#fff5df";

function drawStill(ctx: CanvasRenderingContext2D, still: FilmStill, age: number) {
  const { width: w, height: h } = ctx.canvas;
  const vertical = w < h;
  const opacity = smooth(age, 2.3, 3) * (1 - smooth(age, 5.1, 5.85));
  if (!opacity) return;
  const { image, illustration } = still;
  const scale = Math.min((vertical ? 350 : 318) / image.naturalWidth, (vertical ? 234 : 272) / image.naturalHeight);
  const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(w - width - 55, (vertical ? 166 : h - height - 112) + (1 - opacity) * 32);
  ctx.rotate(-.022);
  ctx.shadowColor = "#0009";
  ctx.shadowBlur = 28;
  ctx.fillStyle = "#fff1d7";
  ctx.fillRect(-6, -6, width + 12, height + 12);
  ctx.shadowBlur = 0;
  ctx.drawImage(image, 0, 0, width, height);
  ctx.fillStyle = "#071326e8";
  ctx.fillRect(-6, height + 6, 114, 32);
  ctx.fillStyle = paper;
  ctx.font = "17px sans-serif";
  ctx.fillText(illustration ? "示意插画" : "旅行照片", 14, height + 28);
  ctx.restore();
}

// Composite immediately after Three's output pass, before WebGL releases its
// drawing buffer. Preview and recording share this exact frame, without DOM UI.
export function createFilmPlayer(playback: FilmPlayback, view: View) {
  const { canvas, cues, start, onTime, onEnd } = playback;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const { width: w, height: h } = canvas;
  const { camera, target, head, direction, anchor, select } = view;
  const route = cues.map(cue => cue.province);
  const itinerary = route.join("  ·  ");
  const ending = itinerary.length <= (w < h ? 18 : 26) ? itinerary : `山河同行  ·  ${route.length} 站`;
  const path = route.map(anchor);
  const total = filmLength(route.length);
  const finale = route.length * TOUR_STOP_SECONDS;
  const home = view.home.clone().sub(view.centre).multiplyScalar(Math.max(1, 1.52 / camera.aspect)).add(view.centre);
  camera.position.copy(home);
  target.copy(view.centre);
  select(null);
  const tour = createDragonTour(camera, target, head, direction, anchor, select, route[start], route.slice(start));
  let time = start * TOUR_STOP_SECONDS;
  let lastReport = -1;
  const lastEye = new THREE.Vector3(), lastTarget = new THREE.Vector3();
  const wash = ctx.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, "#030c19d9");
  wash.addColorStop(.24, "#030c1900");
  wash.addColorStop(.6, "#030c1900");
  wash.addColorStop(.78, "#030c19bc");
  wash.addColorStop(1, "#030c19f7");

  function drawRoute(age: number) {
    const points = path.map(point => {
      const p = point.clone().project(camera);
      return [(1 + p.x) * w / 2, (1 - p.y) * h / 2];
    });
    ctx.save();
    ctx.globalAlpha = smooth(age, .95, 1.65);
    ctx.shadowBlur = 14;
    ctx.shadowColor = "#ffb148";
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.fillStyle = paper;
    points.forEach(([x, y], i) => {
      const progress = (age - 1.3) / 1.6 * Math.max(1, points.length - 1);
      if (i > progress + 1) return;
      if (i > 0) {
        const [sx, sy] = points[i - 1];
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        const t = smooth(progress, i - 1, i);
        const cx = (sx + x) / 2 + (y - sy) * .28, cy = (sy + y) / 2 - (x - sx) * .28;
        const ax = sx + (cx - sx) * t, ay = sy + (cy - sy) * t;
        ctx.quadraticCurveTo(ax, ay, ax * (1-t) + t * (cx * (1-t) + x*t), ay * (1-t) + t * (cy * (1-t) + y*t));
        ctx.stroke();
      }
      if (i > progress) return;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  return {
    paused: false,
    advance(dt: number) {
      const previous = time;
      time = Math.min(total, time + dt);
      if (time < finale) return tour(dt);
      if (previous < finale) {
        lastEye.copy(camera.position);
        lastTarget.copy(target);
        select(null);
      }
      const t = smooth(time - finale, 0, 1.85);
      camera.position.lerpVectors(lastEye, home, t);
      target.lerpVectors(lastTarget, view.centre, t);
      return undefined;
    },
    draw() {
      const index = Math.floor(time / TOUR_STOP_SECONDS);
      const cue = cues[index];
      const age = cue ? time - index * TOUR_STOP_SECONDS : time - finale;
      ctx.drawImage(view.source, 0, 0, w, h);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      if (!cue) drawRoute(age);
      if (cue?.still) drawStill(ctx, cue.still, age);
      ctx.save();
      ctx.fillStyle = gold;
      ctx.font = "600 19px serif";
      ctx.letterSpacing = "4px";
      ctx.fillText("天枢  /  山河影记", 52, 61);
      ctx.textAlign = "right";
      ctx.letterSpacing = "2px";
      ctx.font = "19px monospace";
      ctx.fillText(cue ? String(index + 1).padStart(2, "0") + "  /  " + String(route.length).padStart(2, "0") : "终 章", w - 52, 61);
      ctx.textAlign = "left";
      ctx.globalAlpha = smooth(age, .22, 1.05) * (cue ? 1 - smooth(age, 5.3, TOUR_STOP_SECONDS) : 1);
      ctx.fillStyle = gold;
      ctx.fillRect(52, h - 160, 44, 2);
      ctx.font = "22px sans-serif";
      ctx.fillText(cue ? [cue.province, cue.date].filter(Boolean).join("   ·   ") : "全国足迹   ·   示意航线", 112, h - 152);
      ctx.font = "600 52px serif";
      ctx.fillStyle = paper;
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 12;
      ctx.fillText(cue ? cue.caption || cue.province : ending, 50, h - 70, w < h ? w - 100 : w - 460);
      ctx.restore();
      if (time - lastReport >= .1 || time === total) {
        lastReport = time;
        onTime(time);
      }
      if (time === total) {
        this.paused = true;
        onEnd();
      }
    },
  };
}

export type FilmPlayer = ReturnType<typeof createFilmPlayer>;
