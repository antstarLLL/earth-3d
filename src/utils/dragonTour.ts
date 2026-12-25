import * as THREE from "three";
import { LANDMARK_PROVINCES, type LandmarkProvince } from "./landmarkStops";

type Stop = LandmarkProvince;
type Point = [number, number, number];
type Passage = [Point, Point, Point, Point, Point, Point, Point];

// Head positions relative to each landmark, in the arrival camera's axes:
// screen right, away from the viewer, height above the province. Closely
// spaced controls let the dragon linger without stopping the tail.
const passages: Record<Stop, Passage> = {
  // Bow to the altar, then carry the light from the eaves to the finial.
  北京市: [
    [-.25, 1.35, .88], [-1.25, .83, 1.46], [-1.46, -.08, 1.03],
    [-1.03, -.33, .69], [-.74, -.12, 1.32], [-.56, .5, 1.64], [.46, .96, 1.11],
  ],
  // Skim the lake from the east, curl past the bridge and rise behind the tower.
  浙江省: [
    [1.47, .63, 1.23], [1.36, -.46, .72], [.54, -.79, .46],
    [-.43, -.81, .5], [-1.31, -.25, .71], [-1.35, .53, 1.43], [-.36, 1.07, 1.08],
  ],
  // Peek through the bamboo, dipping twice to meet the panda's gaze.
  四川省: [
    [1.77, 1.02, 1.11], [1.17, .72, 1.27], [1.55, .04, .66],
    [1.22, -.54, 1.29], [.75, -.35, .91], [.49, .61, 1.28], [-.69, 1.16, .94],
  ],
  // Inspect the lines of soldiers and rear up on the flank.
  陕西省: [
    [-1.46, -.23, .97], [-1.18, .91, .61], [.08, .87, 1.1],
    [1.14, .56, .57], [1.44, -.23, .89], [1.05, -.4, 1.59], [.65, .35, 1.41],
  ],
  // Emerge from the cloud bank alongside the rising sun.
  山东省: [
    [.66, 1.22, .46], [-.68, 1.01, .37], [-1.61, .26, .69],
    [-1.12, -.23, 1.61], [-.22, .32, 1.79], [.96, .76, 1.19], [1.32, -.23, 1.04],
  ],
  // Keep the tower and the Pearl River in front of the dragon throughout.
  广东省: [
    [-1.58, 1.48, .56], [-1.14, 1.09, .9], [-.36, 1.31, .56],
    [.42, 1.57, .76], [1.26, 1.28, .41], [1.53, 1.69, .76], [.78, 2.04, .48],
  ],
  上海市: [
    [-1.38, -.32, .67], [-.87, .47, 1.28], [.19, .98, .74],
    [1.23, .56, 1.19], [1.43, -.27, .68], [.71, -.56, .37], [.12, -.83, .72],
  ],
  西藏自治区: [
    [1.59, .5, .61], [1.26, -.47, 1.26], [.59, -.28, 1.68],
    [-.17, .48, 1.48], [-1.08, .79, .91], [-1.57, .25, 1.25], [-1.18, -.47, 1.01],
  ],
  云南省: [
    [-1.19, .72, 1.04], [-1.51, -.24, .54], [-.71, -.64, 1.22],
    [-.09, .39, 1.49], [1.07, .73, .96], [1.45, -.11, 1.35], [.92, -.69, .85],
  ],
  黑龙江省: [
    [-.25, 1.25, 1.11], [.86, 1, .49], [1.59, .04, .83],
    [.97, -.56, .42], [-.32, -.79, .36], [-1.42, -.15, .66], [-1.1, .62, 1.28],
  ],
  新疆维吾尔自治区: [
    [1.46, .52, 1.16], [.87, -.46, .7], [.34, -.17, 1.32],
    [-.36, .69, .85], [-1.24, .59, .43], [-1.46, -.18, .83], [-.88, -.55, 1.47],
  ],
  // Sweep the surface of Qinghai Lake and climb above the far shore.
  青海省: [
    [-1.36,.71,1.21], [-1.28,-.11,.84], [-.82,-.73,.49], [.23,-.78,.5],
    [1.32,-.46,.68], [1.39,.28,1.32], [.38,1.13,1.17],
  ],
  // Cross the silk ribbons in a long rising S.
  甘肃省: [
    [.55,1.22,.67], [1.54,.26,.91], [.89,-.26,1.4], [-.04,.51,1.51],
    [-1.16,.72,.74], [-1.56,-.12,1.02], [-.99,-.48,1.66],
  ],
  宁夏回族自治区: [
    [1.55,-.18,1.34], [1.21,.5,.69], [.62,.87,.93], [-.28,.88,.68],
    [-1.22,.54,.59], [-1.45,-.28,1.22], [-.77,-.31,1.58],
  ],
  // Bank low past the fire before climbing over the yurts.
  内蒙古自治区: [
    [-1.51,.23,.68], [-1.07,-.35,1.03], [-.21,-.84,.43], [.83,-.72,.58],
    [1.57,-.05,1.04], [.77,.66,1.52], [-.37,1,.96],
  ],
  山西省: [
    [.47,1.23,1.05], [-.49,.98,.53], [-1.44,.25,.87], [-1.06,-.46,1.19],
    [-.65,-.37,.87], [-.42,.17,1.57], [.75,.97,1.08],
  ],
  // Lower the head at the grotto, then recede behind the cliff.
  河南省: [
    [-.73,1.14,.84], [.49,.94,1.15], [1.34,.16,1.46], [1.29,-.42,1.04],
    [.83,-.46,.6], [.69,.33,1.12], [.11,.95,1.3],
  ],
  湖北省: [
    [1.4,-.15,.72], [.89,.53,1.12], [.02,.91,1.27], [-1.02,.63,.93],
    [-1.53,-.07,.53], [-1.11,-.52,1.29], [-.31,-.16,1.77],
  ],
  // Fly up the hillside as the balconies light up.
  重庆市: [
    [-1.4,-.23,.42], [-.8,-.71,.58], [.37,-.8,.55], [1.3,-.37,.96],
    [1.38,.31,1.44], [.49,.86,1.08], [-.62,1.01,1.31],
  ],
  贵州省: [
    [.81,.93,1.31], [1.51,.25,1.19], [1.18,-.26,.54], [.57,-.81,.38],
    [-.51,-.86,.58], [-1.33,-.25,1.19], [-1.02,.52,1.33],
  ],
  广西壮族自治区: [
    [1.58,.02,.47], [1.06,.7,1.16], [.43,.94,.67], [-.58,.86,1.31],
    [-1.45,.15,.96], [-1.03,-.56,.39], [-.11,-.92,.47],
  ],
  海南省: [
    [-.92,.93,1.15], [-1.42,.13,.45], [-.67,-.66,.61], [.29,-.82,.37],
    [1.38,-.37,.63], [1.25,.39,1.17], [.29,.91,1.27],
  ],
  澳门特别行政区: [
    [-.41,1.02,1.3], [-1.38,.48,.91], [-1.23,-.22,.48], [-.78,-.41,1.11],
    [-.17,.12,1.73], [.93,.72,1.26], [1.43,-.14,.93],
  ],
  香港特别行政区: [
    [1.56,.3,1.13], [.89,.98,.58], [-.26,.93,1.29], [-1.29,.61,.78],
    [-1.48,-.24,.49], [-.67,-.72,.61], [.49,-.82,.41],
  ],
  台湾省: [
    [-1.58,-.16,.54], [-1.16,.41,1.08], [-.43,.75,.63], [.57,.97,.47],
    [1.47,.28,.91], [1.14,-.49,1.48], [.3,-.11,1.73],
  ],
  福建省: [
    [1.19,.67,.54], [1.51,-.25,.99], [.87,-.74,.65], [-.17,-.85,.4],
    [-1.14,-.52,.72], [-1.49,.19,1.28], [-.61,.77,1.04],
  ],
  江西省: [
    [-1.46,.2,.92], [-1.23,-.42,.43], [-.7,-.36,1.12], [-.29,.4,1.61],
    [.78,.98,1.03], [1.45,.23,.74], [1.1,-.48,1.27],
  ],
  湖南省: [
    [.51,1.07,.37], [-.67,.84,1.25], [-1.41,.09,.86], [-1.29,-.37,1.59],
    [-.21,.39,1.7], [.92,.86,.52], [1.57,.1,1.18],
  ],
  安徽省: [
    [-.91,.69,1.25], [-1.44,.05,.63], [-1.09,-.45,1.21], [-.45,.19,1.66],
    [.36,1.06,1.05], [1.31,.59,1.21], [1.24,-.33,.61],
  ],
  江苏省: [
    [-1.5,.13,.61], [-1.02,.7,.94], [.01,.99,.65], [1.25,.52,1.16],
    [1.34,-.25,.56], [.5,-.74,.42], [-.59,-.83,.66],
  ],
  辽宁省: [
    [-1.36,-.33,1.02], [-.84,.47,1.39], [.32,1.01,.94], [1.28,.52,.54],
    [1.46,-.18,1.13], [.62,-.77,.47], [-.38,-.84,.39],
  ],
  吉林省: [
    [-1.55,.15,.43], [-1.04,.76,1.15], [-.19,.94,1.32], [1.07,.69,1.1],
    [1.46,.05,.57], [1.11,-.53,.96], [.48,-.29,1.61],
  ],
  河北省: [
    [1.32,-.45,.64], [1.43,.39,1.29], [.51,.93,.58], [-.46,.96,1.15],
    [-1.39,.41,.74], [-1.27,-.27,1.4], [-.51,-.16,1.59],
  ],
  // Mirror the Ferris wheel with an ascending turn and a barrel roll.
  天津市: [
    [-1.31,.46,.58], [-1.48,-.22,1.02], [-.64,-.24,1.65], [.35,.44,1.52],
    [1.26,.62,1.06], [1.47,-.04,.46], [.75,-.7,.69],
  ],
};

// Focus height and expression cues are timed in path beats (3–9).
// Keep rolls and nods inside the arrival so a new leg starts in neutral.
type Gesture = {
  height: number;
  bow?: number;
  nod?: number;
  roll?: number;
  tilt?: number;
  roar?: number;
};

const gestures: Record<Stop, Gesture> = {
  北京市: { height: 1.36, bow: 5.85 },
  浙江省: { height: .42 },
  四川省: { height: .96, tilt: 5.9, nod: 6.6 },
  陕西省: { height: .96, roar: 7.47 },
  山东省: { height: .96, roll: 4.61 },
  广东省: { height: .96 },
  上海市: { height: 1.17, tilt: 5.3, nod: 6.2 },
  西藏自治区: { height: 1.08, bow: 5.1 },
  云南省: { height: .96, roll: 3.4 },
  黑龙江省: { height: .86, tilt: 6.4 },
  新疆维吾尔自治区: { height: 1.29, nod: 7.2, roar: 8.35 },
  青海省: { height: .43, bow: 5.24, nod: 6.6 },
  甘肃省: { height: 1.15, roll: 4.47 },
  宁夏回族自治区: { height: 1.04, roar: 7.69 },
  内蒙古自治区: { height: .59, tilt: 5.7, nod: 6.14 },
  山西省: { height: 1.02, bow: 6.87 },
  河南省: { height: .88, bow: 6.56, nod: 7.24 },
  湖北省: { height: 1.32, nod: 7.28, tilt: 5.51 },
  重庆市: { height: .73, roar: 6.69 },
  贵州省: { height: .5, roll: 5.6 },
  广西壮族自治区: { height: .76, tilt: 5.36, bow: 7.8 },
  海南省: { height: .53, nod: 5.96 },
  澳门特别行政区: { height: 1.18, bow: 5.07, tilt: 7.1 },
  香港特别行政区: { height: .63, tilt: 6.17, nod: 7.11 },
  台湾省: { height: 1.25, roar: 7.76 },
  福建省: { height: .69, bow: 5.85, nod: 7.05 },
  江西省: { height: 1.26, tilt: 5.72, roar: 6.17 },
  湖南省: { height: 1.1, roll: 4.25 },
  安徽省: { height: 1.08, bow: 4.14, nod: 5.55 },
  江苏省: { height: .55, tilt: 6.73, bow: 8.04 },
  辽宁省: { height: .96, roar: 5.28, nod: 7.54 },
  吉林省: { height: .78, bow: 4.92, tilt: 7.19 },
  河北省: { height: .95, roar: 5.92 },
  天津市: { height: .92, roll: 4.15 },
};

const beat = .59;
export const TOUR_STOP_SECONDS = 10 * beat;
const smooth = THREE.MathUtils.smootherstep;
const pulse = (t: number, peak: number, width: number) =>
  1 - smooth(Math.abs(t - peak), 0, width);

// Uniform cubic B-spline. Sharing three control points across legs keeps
// position, velocity and acceleration continuous at the cut between stops.
function sample(points: THREE.Vector3[], t: number, out: THREE.Vector3) {
  const i = Math.floor(t);
  const u = t - i, v = 1 - u;
  return out.copy(points[i]).multiplyScalar(v ** 3 / 6)
    .addScaledVector(points[i + 1], (4 - 6*u*u + 3*u**3) / 6)
    .addScaledVector(points[i + 2], (4 - 6*v*v + 3*v**3) / 6)
    .addScaledVector(points[i + 3], u ** 3 / 6);
}

export function createDragonTour(
  camera: THREE.PerspectiveCamera, target: THREE.Vector3,
  head: THREE.Vector3, direction: THREE.Vector3,
  anchorFor: (name: Stop) => THREE.Vector3,
  select: (name: Stop) => void,
  start: Stop,
  route: readonly Stop[] = LANDMARK_PROVINCES,
) {
  const pose = {
    position: head.clone(), forward: direction.clone(), focus: new THREE.Vector3(), attention: 0, bank: 0,
    pitch: 0, tilt: 0, roar: 0, rollAge: Infinity, nodAge: Infinity,
  };
  const points = Array.from({ length: 14 }, () => new THREE.Vector3());
  const velocity = direction.clone().multiplyScalar(.43);
  const fromTarget = target.clone(), fromCamera = camera.position.clone();
  const centre = new THREE.Vector3(), eye = new THREE.Vector3();
  const ahead = new THREE.Vector3(), behind = new THREE.Vector3();
  let index = route.indexOf(start), elapsed = 0, angle = 0, distance = 0;
  let name: Stop, anchor: THREE.Vector3;
  let selected = false;

  function depart() {
    selected = false;
    name = route[index % route.length];
    anchor = anchorFor(name);
    angle = name === "广东省" ? -Math.atan2(.85, 2.95) : index % 2 === 0 ? .22 : -.22;
    fromTarget.copy(target);
    fromCamera.copy(camera.position);
    centre.copy(anchor);
    centre.z += name === "广东省" ? .73 : .77;
    distance = fromTarget.distanceTo(centre);

    points[0].copy(pose.position).sub(velocity);
    points[1].copy(pose.position);
    points[2].copy(pose.position).add(velocity);
    const c = Math.cos(angle), s = Math.sin(angle);
    passages[name].forEach(([x, y, z], i) => {
      points[4+i].set(x*c - y*s, x*s + y*c, z).add(anchor);
    });
    // Lead the camera over the intervening provinces, avoiding a straight
    // chord through the previous landmark even on short hops.
    const path = points[3].lerpVectors(points[2], points[4], .65);
    path.z = Math.max(points[2].z, points[4].z) + .32 + .1 * distance;
    path.x += (points[4].y - points[2].y) * .17;
    path.y -= (points[4].x - points[2].x) * .17;
    // Start turning for the next destination while still in the wide part
    // of this arc. Keep the turn on one side even on a near reversal.
    const following = route[(index + 1) % route.length];
    const next = anchorFor(following).sub(points[10]);
    velocity.subVectors(points[10], points[9]);
    const heading = Math.atan2(velocity.y, velocity.x);
    const delta = Math.atan2(next.y, next.x) - heading;
    const exit = heading + .54 * Math.atan2(Math.sin(delta), Math.cos(delta));
    velocity.set(.52 * Math.cos(exit), .52 * Math.sin(exit), .17 * velocity.z);
    points[11].copy(points[10]).add(velocity);
    points[12].copy(points[11]).add(velocity);
    points[13].copy(points[12]).add(velocity);
    index++;
  }

  depart();
  return (dt: number) => {
    elapsed += dt;
    if (elapsed >= TOUR_STOP_SECONDS) {
      elapsed -= TOUR_STOP_SECONDS;
      pose.position.copy(points[11]);
      depart();
    }
    if (!selected && elapsed >= .54) {
      select(name);
      selected = true;
    }
    const t = elapsed / beat;
    sample(points, t, pose.position);
    sample(points, t + .24, ahead).sub(pose.position);
    pose.forward.copy(ahead).normalize();
    if (t > .24) behind.copy(pose.position).sub(sample(points, t - .24, eye));
    else behind.subVectors(points[2], points[0]);
    const bend = Math.atan2(behind.x*ahead.y - behind.y*ahead.x, behind.x*ahead.x + behind.y*ahead.y);
    pose.bank = THREE.MathUtils.damp(pose.bank, THREE.MathUtils.clamp(-bend * .95, -.63, .63), 6, dt);

    // Expressions follow the same clock as the path and the emerging model.
    const { height, bow, tilt, roar, nod, roll } = gestures[name];
    pose.focus.copy(anchor);
    pose.focus.z += height;
    pose.attention = smooth(t, 3.1, 4.6) * (1 - smooth(t, 7, 8.6));
    pose.pitch = bow ? .45 * pulse(t, bow, 1.16) : 0;
    pose.tilt = tilt ? .52 * (pulse(t, tilt, 1.1) - pulse(t, tilt + 1.27, .88)) : 0;
    pose.roar = roar ? pulse(t, roar, 1.3) : 0;
    pose.nodAge = nod && t >= nod ? elapsed - nod * beat : Infinity;
    pose.rollAge = roll && t >= roll ? elapsed - roll * beat : Infinity;

    // The lens sets off after the head. Widen and lift through the middle
    // of the trip, then keep orbiting gently during the close-up.
    const travel = smooth(elapsed, .27, 2.16);
    const arc = 4 * travel * (1 - travel);
    const canton = name === "广东省";
    const orbit = canton ? angle : angle * (.4 + 1.15 * smooth(elapsed, 1, TOUR_STOP_SECONDS));
    const width = Math.max(1, 1.28 / camera.aspect);
    const radius = (canton ? Math.hypot(.85, 2.95) : 3.39 + .19 * (1 - smooth(elapsed, 1.5, 4.9))) * width;
    target.lerpVectors(fromTarget, centre, travel);
    eye.set(Math.sin(orbit) * radius, -Math.cos(orbit) * radius, (canton ? 1.42 : 1.54) * width).add(centre);
    camera.position.lerpVectors(fromCamera, eye, travel);
    camera.position.z += arc * (.39 + .28 * distance);
    camera.position.y -= arc * (.17 + .18 * distance);
    return pose;
  };
}

export type DragonTourPose = ReturnType<ReturnType<typeof createDragonTour>>;
