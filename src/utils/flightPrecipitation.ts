import * as THREE from "three";
import type { FlightRoute } from "./flightRoutes";

// Wrap world-space particles around the moving camera. The scene clock stops
// while paused. Only the edge of the volume is faded when a particle recycles.
export function createFlightPrecipitation(id: FlightRoute["id"]) {
  const rain = id === "jiangnan", snow = id === "wall";
  const count = rain ? 8100 : snow ? 4950 : 2450;
  const geometry = new THREE.BufferGeometry();
  const points = Float32Array.from({ length: count * 3 }, () => Math.random());
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(rain ? 0xd3ebf6 : snow ? 0xf5fcff : 0xffc16a) },
      uVelocity: { value: new THREE.Vector3(...(rain ? [-.2,.08,-1.95] : snow ? [.14,.02,-.18] : [-.42,.12,.02])) },
    },
    vertexShader: `
      uniform float uTime;
      uniform vec3 uVelocity;
      varying float alpha;
      void main() {
        vec3 p = position * 4. + uTime*uVelocity*(.8+position.x*.35);
        p.x += .045*sin(uTime*2.7+position.y*50.);
        vec3 offset = mod(p-cameraPosition+2.,4.)-2.;
        vec4 mv = viewMatrix*vec4(cameraPosition+offset,1.);
        float d = length(offset);
        alpha = smoothstep(.18,.46,d)*(1.-smoothstep(1.,1.95,d))*(.3+.65*position.y);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp(${rain ? "17." : snow ? "4.5" : "2.5"}/max(.25,d),1.,24.);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying float alpha;
      void main() {
        vec2 p = gl_PointCoord-.5;
        ${rain ? "p.x=(p.x+.16*p.y)*6.;" : ""}
        float falloff = 1.-smoothstep(.08,.5,length(p));
        gl_FragColor = vec4(uColor,falloff*alpha*${rain ? ".52" : snow ? ".86" : ".55"});
      }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time: number, reduced: boolean) {
      material.uniforms.uTime.value = time;
      geometry.setDrawRange(0, reduced ? Math.floor(count * .55) : count);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
