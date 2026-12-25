import * as THREE from "three";
import cities from "@/data/weatherCities.json";
import { windVector, type WeatherView } from "@/lib/weather";
import { lngLatToXY, type ChinaProjection } from "./geoProjection";

// Each streak represents just one sample. Leave gaps between stations.
export function createWindField() {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setIndex(quad.index);
  const vectors = new THREE.InstancedBufferAttribute(new Float32Array(cities.length * 4), 4);
  const styles = new THREE.InstancedBufferAttribute(new Float32Array(cities.length * 2), 2);
  geometry.setAttribute("vector", vectors);
  geometry.setAttribute("styleData", styles);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uTime: { value: 0 }, uGroupOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 vector;
      attribute vec2 styleData;
      uniform float uTime;
      varying vec2 vP;
      varying float focus;
      void main() {
        vec2 dir = vector.zw;
        float speed = styleData.x;
        focus = styleData.y;
        float wave = sin(uTime*(1.5+speed*2.)+vector.x*12.);
        vec2 side = vec2(-dir.y, dir.x);
        vec2 pos = vector.xy + dir*(wave*.017 + position.x*(.103+speed*.088))
                 + side*position.y*.066;
        vP = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(pos,.54,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying float focus;
      uniform float uGroupOpacity;
      void main() {
        float shaft = length(vec2(max(vP.x-.69,0.),vP.y));
        float tip = abs(vP.x + .7*abs(vP.y) - .74) + max(0.,abs(vP.y)-.59);
        float d = min(shaft,tip);
        float line = 1.-smoothstep(.07,.18,d);
        float alpha = max(line,.74*exp(-d*3.8))*smoothstep(-1.,.25,vP.x);
        vec3 tint = mix(vec3(.32,.95,1.),vec3(1.,.71,.19),focus);
        gl_FragColor = vec4(mix(vec3(.015,.045,.09),tint,line),alpha*uGroupOpacity);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "atlas-station-winds";
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 32;
  let previous: WeatherView | undefined;
  return {
    mesh,
    update(view: WeatherView | undefined, projection: ChinaProjection, time: number) {
      mesh.visible = !!view?.showWind;
      material.uniforms.uTime.value = time;
      if (previous === view) return;
      previous = view;
      if (!view?.showWind) return;
      let count = 0;
      for (const [id, point] of Object.entries(view.report.frames[view.period])) {
        const xy = lngLatToXY(projection, point.lng, point.lat);
        if (!xy || point.from === null || !point.speed) continue;
        const [x, y] = windVector(point);
        vectors.setXYZW(count, xy[0], xy[1], x, y);
        styles.setXY(count++, Math.min(point.speed / 10, 1), Number(id === view.station));
      }
      geometry.instanceCount = count;
      vectors.needsUpdate = styles.needsUpdate = true;
    },
  };
}
