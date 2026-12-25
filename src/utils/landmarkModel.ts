import * as THREE from "three";

export type XYZ = [number, number, number];
export const turn = Math.PI * 2;
export const ease = (t: number, start: number, duration: number) =>
  THREE.MathUtils.smootherstep(t, start, start + duration);
export const gold = 0xe9b463, jade = 0x246762, lacquer = 0x892b20, ivory = 0xffedc4;

// A part moves as one unit. Repeated details (tiles, windows, leaves, armour)
// share a draw call per primitive and material within the part.
export function createModel() {
  const group = new THREE.Group();
  const solid = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.28,1.26,1.22), roughness: .52, metalness: .16,
  });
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
      root, place,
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
  }

  function dispose() {
    group.removeFromParent();
    const geometries = new Set(shapes.values());
    const materials = new Set<THREE.Material>([solid, ...lamps]);
    group.traverse(node => {
      if (node instanceof THREE.InstancedMesh) node.dispose();
      if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line) {
        geometries.add(node.geometry);
        materials.add(node.material);
      }
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
    group.clear();
  }

  return { group, part, lamp, tick, finish, dispose };
}

export type Model = ReturnType<typeof createModel>;
