import * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { projection, type FlightRoute } from "./flightRoutes";
import type { FlightLandscape } from "./flightLandscape";
import { createFlightMarker } from "./flightMarker";

export type FlightPose = {
  world: FlightLandscape;
  heading: number;
  position: THREE.Vector3;
  scale: number;
  bank: number;
  boost: number;
};

export type FlightStatus = {
  route: FlightRoute;
  auto: boolean;
  entering: boolean;
  paused: boolean;
  boosting: boolean;
  reduced: boolean;
  exiting: boolean;
  station: number;
  altitude: number;
};

const { clamp, damp, lerp, smootherstep } = THREE.MathUtils;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

type FlightOptions = {
  world: FlightLandscape;
  controls: OrbitControls;
  canvas: HTMLCanvasElement;
  onChange: (state: FlightStatus) => void;
  onFinish: () => void;
};

export function createDragonFlight({
  world, controls, canvas, onChange, onFinish,
}: FlightOptions) {
  const { camera, scene, height } = world;
  const marker = createFlightMarker(scene);
  const { route: itinerary } = world;
  const { point } = projection(itinerary);
  const route = itinerary.coords.map(([lng, lat]) => new THREE.Vector3(...point(lng, lat), 0));
  const segments = route.slice(1).map((end, i) => new THREE.Line3(route[i], end));
  const eye = new THREE.Vector3(), focus = new THREE.Vector3(), aim = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3();
  const bearing = itinerary.id === "yangtze" ? .27 :
    Math.atan2(route[1].y - route[0].y, route[1].x - route[0].x);
  const start = route[0].clone().addScaledVector(new THREE.Vector3(Math.cos(bearing), Math.sin(bearing), 0), -.9);
  start.z = height(start.x, start.y) + 0.53;
  const pose: FlightPose = { world, position: start, heading: bearing, scale: 0.27, bank: 0, boost: 0 };
  const state: FlightStatus = {
    route: itinerary, auto: true, entering: true, paused: false, boosting: false, exiting: false, station: 0, altitude: 3,
    reduced: world.clouds.reduced,
  };
  const publish = () => onChange({ ...state });
  const keys = new Set<string>();
  let progress = 0, elapsed = 0, waypoint = 0, arrival = 0;
  let heading = pose.heading, turn = 0, speed = 0.67 * itinerary.speed, pointerTurn = 0;
  let lockedBoost = false, light = 0, lowView = 0;
  let cruiseAltitude = state.altitude;
  const abort = new AbortController();
  const signal = abort.signal;
  controls.enabled = false;

  function exit() {
    if (state.exiting) return;
    state.exiting = true;
    state.paused = state.boosting = false;
    abort.abort();
    publish();
  }

  function mode(auto: boolean) {
    if (state.exiting || state.auto === auto) return;
    state.auto = auto;
    pointerTurn = arrival = 0;
    publish();
  }

  function pause() {
    if (state.exiting || progress < 2) return;
    state.paused = !state.paused;
    pointerTurn = 0;
    publish();
  }

  function boost(toggle = false) {
    if (state.exiting) return;
    if (toggle) lockedBoost = !lockedBoost;
    state.boosting = lockedBoost || keys.has("ShiftLeft") || keys.has("ShiftRight");
    publish();
  }

  function climb(by: number) {
    if (state.exiting) return;
    if (state.altitude > 1) cruiseAltitude = state.altitude;
    state.altitude = clamp(state.altitude + by, 1, 7);
    publish();
  }

  function skim() {
    climb((state.altitude === 1 ? cruiseAltitude : 1) - state.altitude);
  }

  function quality() {
    if (state.exiting) return;
    state.reduced = !state.reduced;
    world.clouds.setReduced(state.reduced);
    publish();
  }

  function steer(event: PointerEvent) {
    if (state.auto || state.paused || !event.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    const x = 2 * (event.clientX - rect.left) / rect.width - 1;
    pointerTurn = -Math.sign(x) * clamp((Math.abs(x) - 0.1) / 0.8, 0, 1);
  }

  canvas.addEventListener("pointermove", steer, { signal });
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || state.paused || event.button !== 0) return;
    mode(false);
    steer(event);
  }, { signal });
  canvas.addEventListener("pointerleave", () => { pointerTurn = 0; }, { signal });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (event.deltaY) climb(-Math.sign(event.deltaY));
  }, { passive: false, signal });
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.code;
    if (key === "Space" || key.startsWith("Arrow")) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === "Escape") exit();
    else if (key === "Space") pause();
    else if (key.startsWith("Shift")) boost();
    else if (key === "ArrowUp" || key === "KeyW") climb(1);
    else if (key === "ArrowDown" || key === "KeyS") climb(-1);
    else if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(key)) mode(false);
  }, { signal });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
    if (event.code.startsWith("Shift")) boost();
  }, { signal });
  window.addEventListener("blur", () => {
    keys.clear();
    pointerTurn = 0;
    boost();
  }, { signal });

  function pilot(dt: number) {
    const p = pose.position;
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    let desired = left || right ? Number(left) - Number(right) : pointerTurn;
    let error = 0;
    if (state.auto && !arrival && !state.exiting) {
      const point = route[waypoint];
      const dx = point.x - p.x, dy = point.y - p.y;
      error = wrap(Math.atan2(dy, dx) - heading);
      // Short look-ahead cuts the corners of the route, keeping
      // the dragon turning smoothly as each bend passes beneath it.
      const last = waypoint === route.length - 1;
      if (Math.hypot(dx, dy) < (last ? 0.20 : 0.45 * Math.sqrt(itinerary.speed))) {
        if (last) arrival = elapsed;
        else waypoint++;
        if (waypoint > itinerary.stops[state.station].index) {
          state.station++;
          publish();
        }
      }
      desired = clamp(error * 2.3, -1, 1);
    } else if (!state.auto) {
      // The local high-resolution coverage follows the route. Steer back
      // toward its nearest segment instead of letting the pilot hit a wall.
      let nearest = Infinity;
      for (const leg of segments) {
        leg.closestPointToPoint(p, true, aim);
        const distance = Math.hypot(aim.x - p.x, aim.y - p.y);
        if (distance < nearest) {
          nearest = distance;
          error = wrap(Math.atan2(aim.y - p.y, aim.x - p.x) - heading);
        }
      }
      const edge = smootherstep(nearest, 0.55, 1.0);
      desired = lerp(desired, clamp(error * 2, -1, 1), edge);
      error *= edge;
    }
    if (arrival && elapsed - arrival > 0.85) exit();
    pose.boost = damp(pose.boost, state.boosting ? 1 : 0, 5, dt);
    const cruise = (state.auto ? 0.86 * itinerary.speed : 0.68) * (1 + pose.boost * .8);
    const target = Math.max(0.22, cruise / (1 + 1.6 * Math.abs(error)));
    speed = damp(speed, state.exiting ? 0.42 : arrival ? 0.13 : target, 5, dt);
    const yawRate = state.auto ? 1.26 : 1.42;
    turn = damp(turn, state.exiting || arrival ? 0 : yawRate * desired, 5.2, dt);
    heading += turn * dt;
    pose.bank = -turn * 0.29;
    pose.heading = heading;
    const sway = 0.23 * Math.sin(elapsed * 2.8);
    p.x += Math.cos(heading + sway) * speed * dt;
    p.y += Math.sin(heading + sway) * speed * dt;
    // Sample a short stretch ahead and either side of the nose. Climb
    // before a ridge and ease down after crossing it, even while boosting.
    let ground = height(p.x, p.y);
    for (let i = 1; i <= 5; i++) {
      const d = i * (0.06 + 0.07 * speed);
      const x = p.x + Math.cos(heading) * d, y = p.y + Math.sin(heading) * d;
      ground = Math.max(ground, height(x, y), height(x + 0.07, y), height(x - 0.07, y));
    }
    const clearance = 0.095 + 0.072 * state.altitude;
    const z = ground + clearance + 0.045 * Math.sin(2.15 * elapsed);
    p.z = Math.max(height(p.x, p.y) + 0.14, damp(p.z, z, z > p.z ? 4.2 : 2, dt));
  }

  function follow(dt: number) {
    const p = pose.position;
    forward.set(Math.cos(heading), Math.sin(heading), 0);
    right.set(forward.y, -forward.x, 0);
    // Smooth the chase camera separately from its gaze. The dragon's
    // animated eyes, jaw and mane do not steer the camera.
    // Ease sideways at the lowest setting so the body doesn't hide the
    // spray. Retain the tighter framing on portrait displays.
    lowView = damp(lowView, state.altitude === 1 ? 1 : 0, 2.5, dt);
    const side = lowView * smootherstep(camera.aspect, .6, 1.45);
    const distance = 1.32 + Math.max(0, 1 - camera.aspect) * 0.85 + 0.65 * (2 - progress) - .16 * side;
    aim.copy(p).addScaledVector(forward, -distance).addScaledVector(right, 0.39 + .35 * side);
    aim.z += 0.445 + 0.38 * (2 - progress) - .086 * lowView;
    eye.lerp(aim, elapsed === dt ? 1 : 1 - Math.exp(-4.8 * dt));
    eye.z = Math.max(eye.z, height(eye.x, eye.y) + 0.24);
    aim.copy(p).addScaledVector(forward, 0.18);
    aim.z += 0.065 - .055 * lowView;
    focus.lerp(aim, elapsed === dt ? 1 : 1 - Math.exp(-8 * dt));
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.fov = 54 + 6 * pose.boost;
    camera.updateProjectionMatrix();
    world.update(elapsed);
  }

  publish();
  return {
    mode, pause, boost, exit, skim, quality,
    get paused() { return state.paused; },
    update(dt: number) {
      // Change worlds only behind the opaque centre of the cloud passage.
      progress = clamp(progress + dt * (state.exiting ? -1.5 : 1.2), 0, 2);
      if (progress >= 1) elapsed += dt;
      world.clouds.update(progress, elapsed);
      if (state.exiting && progress === 0) return null;
      if (progress < 1) return undefined;
      if (progress === 2 && state.entering) {
        state.entering = false;
        publish();
      }
      pilot(dt);
      follow(dt);
      const stop = itinerary.stops[state.station];
      const point = route[stop.index];
      const distance = Math.hypot(point.x - pose.position.x, point.y - pose.position.y);
      light = damp(light, state.auto ? 1 : 0, 5, dt);
      marker.update(stop.name, point, height(point.x, point.y) + 0.03,
        light * smootherstep(distance, 0.4, 0.85) * (1 - smootherstep(distance, 1.3, 2.18)), canvas.clientHeight);
      return pose;
    },
    dispose() {
      abort.abort();
      marker.dispose();
      world.spray.reset();
      world.clouds.update(0, 0);
      controls.enabled = true;
      onFinish();
    },
  };
}

export type DragonFlight = ReturnType<typeof createDragonFlight>;
