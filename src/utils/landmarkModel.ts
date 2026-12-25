import * as THREE from "three";

export type XYZ = [number, number, number];
export const turn = Math.PI * 2;
export const ease = (t: number, start: number, duration: number) =>
  THREE.MathUtils.smootherstep(t, start, start + duration);
export const gold = 0xe9b463, jade = 0x246762, lacquer = 0x892b20, ivory = 0xffedc4;

// Light the miniature consistently as the illumination of the map changes.
// Part-space marks stay attached to pieces as they unfold or sway.
function finishSurface(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMiniaturePosition;")
      .replace("#include <project_vertex>", `
        vec4 miniaturePosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          miniaturePosition = instanceMatrix * miniaturePosition;
        #endif
        vMiniaturePosition = miniaturePosition.xyz;
        #include <project_vertex>
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMiniaturePosition;")
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        vec3 p = vMiniaturePosition;
        float clouding = sin(dot(p,vec3(61.,-43.,37.))) *
          sin(dot(p,vec3(25.,79.,-51.)));
        float grainPhase = dot(p, vec3(271.,-119.,187.));
        float grain = sin(grainPhase) * (1. - smoothstep(.5,3.14,fwidth(grainPhase)));
        float layerPhase = p.z*156. + 1.2*clouding;
        float strata = cos(layerPhase) * (1. - smoothstep(.6,3.14,fwidth(layerPhase)));
        float porous = smoothstep(.56,.88,roughnessFactor);
        diffuseColor.rgb *= 1. + .12*clouding + .061*grain + .092*porous*strata;
        roughnessFactor = clamp(roughnessFactor + .09*clouding + .037*grain, .16, 1.);
      `)
      .replace("#include <opaque_fragment>", `
        vec3 miniatureView = normalize(vViewPosition);
        float facing = clamp(dot(normal, miniatureView), 0., 1.);
        float silverRim = pow(1. - facing, 2.8);
        float key = max(0., dot(normal, normalize(vec3(-.48,.78,.51))));
        float kick = max(0., dot(normal, normalize(vec3(.78,.24,.59))));
        float polished = 1. - smoothstep(.27,.48,roughnessFactor);
        float glint = pow(max(0., dot(reflect(-normalize(vec3(-.51,.65,.68)),normal),miniatureView)),16.);
        vec3 baseBounce = vec3(.135,.173,.217);
        vec3 studio = baseBounce + key*vec3(.21,.16,.105) + kick*vec3(.056,.10,.18);
        outgoingLight += diffuseColor.rgb * studio;
        outgoingLight += polished*glint*mix(vec3(.49,.59,.75), diffuseColor.rgb, .6)*.38;
        outgoingLight += silverRim * (.025 + .075*metalnessFactor) *
          mix(vec3(.39,.57,.75),diffuseColor.rgb,.65);
        #include <opaque_fragment>
      `);
  };
}

// A part moves as one unit. Repeated details (tiles, windows, leaves, armour)
// share a draw call per primitive and material within the part.
export function createModel() {
  const group = new THREE.Group();
  const solid = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.19,1.17,1.14), roughness: .54, metalness: .14,
  });
  const surfaces = {
    stone: new THREE.MeshStandardMaterial({ roughness: .89, metalness: .02 }),
    glaze: new THREE.MeshStandardMaterial({ roughness: .29, metalness: .2 }),
    metal: new THREE.MeshStandardMaterial({ roughness: .34, metalness: .52 }),
    glass: new THREE.MeshStandardMaterial({ roughness: .23, metalness: .29 }),
    cloth: new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }),
  };
  const shapes = new Map<string, THREE.BufferGeometry>();
  const batches = new Map<string, {
    parent: THREE.Group; geometry: THREE.BufferGeometry; material: THREE.Material;
    instances: { matrix: THREE.Matrix4; color: number }[];
  }>();
  const tick: ((t: number, reveal: number) => void)[] = [];
  const object = new THREE.Object3D();
  const north = new THREE.Vector3(0,0,1);
  const direction = new THREE.Vector3();
  const lamps: THREE.Material[] = [];
  function shape(id: string, make: () => THREE.BufferGeometry) {
    if (!shapes.has(id)) shapes.set(id, make());
    return shapes.get(id)!;
  }
  const box = shape("box", () => new THREE.BoxGeometry());
  const ball = shape("ball", () => new THREE.SphereGeometry(1, 24, 16));
  const hoop = shape("hoop", () => new THREE.TorusGeometry(1, .012, 6, 80));

  function lamp(start: number, strength = 2, pulse = 0) {
    const mat = new THREE.MeshBasicMaterial();
    lamps.push(mat);
    tick.push(t => {
      const on = ease(t, start, .45);
      mat.color.setScalar(.045 + on * strength * (1 + pulse*Math.sin(t*3-start*6)));
    });
    return mat;
  }

  function part(parent = group) {
    const root = new THREE.Group();
    parent.add(root);
    function place(geometry: THREE.BufferGeometry, color: number, at: XYZ, size: XYZ,
      material: THREE.Material = solid, rotation: XYZ = [0,0,0], axis?: THREE.Vector3) {
      const id = root.id + ":" + geometry.id + ":" + material.uuid;
      if (!batches.has(id)) batches.set(id, { parent: root, geometry, material, instances: [] });
      object.position.set(...at);
      object.scale.set(...size);
      if (axis) object.quaternion.setFromUnitVectors(north, axis);
      else object.rotation.set(...rotation, "ZYX");
      object.updateMatrix();
      batches.get(id)!.instances.push({ matrix: object.matrix.clone(), color });
    }
    function drum(bottom: number, top: number, sides: number) {
      const ratio = top / bottom;
      return shape("drum:" + ratio.toFixed(4) + ":" + sides, () =>
        new THREE.CylinderGeometry(ratio, 1, 1, sides).rotateX(Math.PI/2));
    }
    return {
      root, place, surfaces,
      box: (at: XYZ, dims: XYZ, color: number, mat?: THREE.Material, rot?: XYZ) =>
        place(box, color, at, dims, mat, rot),
      orb: (at: XYZ, radii: XYZ, color: number, mat?: THREE.Material, rot?: XYZ) =>
        place(ball, color, at, radii, mat, rot),
      ring: (z: number, radius: number, color: number, mat?: THREE.Material) =>
        place(hoop, color, [0,0,z], [radius,radius,radius], mat),
      cylinder: (at: XYZ, bottom: number, top: number, height: number, color: number,
        sides = 48, mat?: THREE.Material) =>
        place(drum(bottom,top,sides), color, at, [bottom,bottom,height], mat),
      rod(a: XYZ, b: XYZ, radius: number, color: number, mat?: THREE.Material) {
        direction.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
        const length = direction.length();
        place(drum(1,1,8), color, [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],
          [radius,radius,length], mat, undefined, direction.normalize());
      },
    };
  }

  function finish() {
    const tint = new THREE.Color();
    for (const { parent, geometry, material, instances } of batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
      instances.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint.set(color));
      });
      parent.add(mesh);
    }
    batches.clear();
    const finished = new Set<THREE.Material>();
    group.traverse(node => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial &&
          !finished.has(node.material) &&
          node.material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) {
        finishSurface(node.material);
        finished.add(node.material);
      }
    });
  }

  function dispose() {
    group.removeFromParent();
    const geometries = new Set(shapes.values());
    const materials = new Set<THREE.Material>([solid, ...Object.values(surfaces), ...lamps]);
    group.traverse(node => {
      if (node instanceof THREE.InstancedMesh) node.dispose();
      if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line) {
        geometries.add(node.geometry);
        const used = Array.isArray(node.material) ? node.material : [node.material];
        used.forEach(material => materials.add(material));
      }
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
    group.clear();
  }

  return { group, part, lamp, tick, finish, dispose };
}

export type Model = ReturnType<typeof createModel>;
