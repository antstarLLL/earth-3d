import * as THREE from "three";

// A single screen-facing pennant, anchored at the next stop on the river.
// Its light column and lettering share a texture redrawn only at a new stop.
export function createFlightMarker(map: THREE.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, sizeAttenuation: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.center.set(0.5, 0.053);
  sprite.renderOrder = 36;
  sprite.name = "yangtze-flight-marker";
  map.add(sprite);
  let current = "";

  function draw(name: string) {
    ctx.clearRect(0, 0, 384, 512);
    ctx.save();
    ctx.translate(192, 0);
    const halo = ctx.createLinearGradient(-38, 0, 38, 0);
    halo.addColorStop(0, "#ffbe5400");
    halo.addColorStop(0.5, "#ffbe5440");
    halo.addColorStop(1, "#ffbe5400");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.moveTo(0, 144);
    ctx.lineTo(38, 484);
    ctx.lineTo(-38, 484);
    ctx.fill();
    ctx.shadowColor = "#ffab37";
    ctx.shadowBlur = 16;
    ctx.strokeStyle = "#ffdd93";
    ctx.fillStyle = "#ffe5a9";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 484, 53, 16, 0, 0, 2 * Math.PI);
    ctx.moveTo(0, 484);
    ctx.lineTo(0, 160);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 484, 21, 7, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.save();
    ctx.translate(0, 123);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-16, -16, 32, 32);
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
    ctx.font = "600 50px 'Noto Serif CJK SC', serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 6;
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#06101c";
    ctx.strokeStyle = "#04121abd";
    ctx.strokeText(name, 0, 68);
    ctx.fillText(name, 0, 68);
    ctx.restore();
    texture.needsUpdate = true;
  }

  return {
    update(name: string, point: THREE.Vector3, ground: number, strength: number, height: number) {
      sprite.visible = strength > 0.01;
      if (!sprite.visible) return;
      if (current !== name) {
        current = name;
        draw(name);
        map.worldToLocal(sprite.position.copy(point).setZ(ground));
      }
      const size = THREE.MathUtils.clamp(166 / height, 0.15, 0.27);
      sprite.scale.set(size * 0.75, size, 1);
      material.opacity = strength;
    },
    dispose() {
      sprite.removeFromParent();
      material.dispose();
      texture.dispose();
    },
  };
}
