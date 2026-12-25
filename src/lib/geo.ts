import * as THREE from "three";

/** 经纬度 → 球面坐标（Y 轴朝上，半径 r） */
export function latLngToVector3(
  lat: number,
  lng: number,
  radius: number,
): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

/** 相机飞至某经纬度时的轨道位置（俯视地球中心） */
export function cameraPositionForLatLng(
  lat: number,
  lng: number,
  distance: number,
  earthRotationY = 0,
): THREE.Vector3 {
  const point = latLngToVector3(lat, lng, 1);
  point.applyAxisAngle(new THREE.Vector3(0, 1, 0), earthRotationY);
  return point.normalize().multiplyScalar(distance);
}
