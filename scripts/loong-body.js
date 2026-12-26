// Rest pose: +X across the spine, +Y dorsal, -Z from the head to the tail.
// All surfaces share one draw call. The only dynamic buffer is a row of
// four RGBA texels (side, up, forward, centre) per spine station.
function makeLoongBody(length, segments, radius, seed, phase, boost, seasons) {
  const frames = new THREE.DataTexture(
    new Float32Array((segments + 1) * 16), 4, segments + 1,
    THREE.RGBAFormat, THREE.FloatType,
  );
  const positions = [], colors = [], finish = [], indices = [];
  const random = rng(seed);
  const pearl = [1.06, 1.09, 1.04], jade = [0.04, 0.27, 0.30];
  const gold = [1.48, 0.72, 0.16], honey = [0.51, 0.17, 0.028];
  const blend = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

  function vertex(a, x, y, tint, shade, gilding, flutter = 0, detail = 0, across = 0) {
    positions.push(x, y, -a);
    colors.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
    finish.push(gilding, flutter, detail, across);
  }
  function skin(a, angle, lift, tint, shade, gilding, detail = 0, across = 0) {
    const r = radius(a) * (1 + lift);
    vertex(a, r * Math.cos(angle), r * Math.sin(angle) * 0.94, tint, shade, gilding, 0, detail, across);
  }
  function grid(rows, cols, sample) {
    const start = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        sample(i / rows, (j / cols) * 2 - 1, i);
        if (i === rows || j === cols) continue;
        const p = start + i * (cols + 1) + j, q = p + cols + 1;
        indices.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }

  // A continuous undercoat closes the gaps when the outside of a bend opens.
  grid(segments, 48, (t, w) => {
    const phi = Math.PI * w;
    skin(t * length, phi, -0.018, blend(jade, honey, sm(-0.4, -0.65, Math.sin(phi))), 0.68, 0);
  });

  // The back of each plate sits on top of the next staggered row. The
  // closely spaced last rings turn down to form a narrow rolled gold lip.
  const lip = [0, 0.26, 0.54, 0.78, 0.89, 0.96, 1, 1];
  const relief = [-0.022, 0.015, 0.056, 0.095, 0.114, 0.110, 0.088, -0.022];
  const belly = [0, 0.30, 0.64, 0.84, 0.94, 1, 1];
  const bellyLift = [-0.014, 0.024, 0.048, 0.066, 0.076, 0.056, -0.022];
  const pitch = TAU / 20;
  for (let a = 0, row = 0; a < length - 3; row++) {
    const step = Math.max(0.68, radius(a) * 0.315);
    const half = row % 2 ? 6.5 : 7;
    for (let k = -half; k <= half; k++) {
      const phi = Math.PI * 0.5 + k * pitch;
      const azure = 0.10 + 0.84 * sm(4.7, 0.2, Math.abs(k));
      const gilded = Math.abs(k) === half || Math.abs(k) < 0.8;
      const tint = gilded ? gold : blend(pearl, jade, azure);
      const brightness = 0.90 + 0.15 * random();
      grid(lip.length - 1, 8, (_, w, i) => {
        const edge = Math.abs(w), t = lip[i];
        const along = a + step * (t * 1.70 - 0.50 - 0.58 * Math.pow(edge, 1.72));
        const ridge = 0.036 * Math.pow(1 - edge, 1.35) * t;
        const bevel = sm(0.84, 0.985, t);
        const shade = brightness * (0.24 + 0.82 * Math.pow(t, 0.88)) * (1 - 0.32 * edge * edge);
        skin(Math.max(0, along), phi + w * pitch * 0.525, relief[i] + ridge,
          blend(tint, gold, bevel * 0.88), shade, gilded ? 1 : bevel, t, w);
      });
    }
    // One broad, bowed ventral scute for each pair of scale rows.
    if (row % 2 === 0) grid(6, 20, (_, w, i) => {
      const t = belly[i];
      const lift = bellyLift[i];
      const edge = Math.abs(w);
      const crease = -0.012 * Math.exp(-w * w * 18.0) * t;
      skin(Math.min(length, a + step * (2.22 * t + 0.38 * (1 - w * w))),
        -Math.PI / 2 + w * 1.05, lift + crease,
        blend([1.18, 0.88, 0.52], gold, Math.max(sm(0.85, 1, t), sm(0.80, 1, edge) * 0.65)),
        0.52 + 0.56 * t, 0.42 + 0.26 * sm(0.76, 1, edge), t, w);
    });
    a += step;
  }

  // Folded lanceolate fins with a raised rib. Long paired pennants fan out
  // from the tail and inherit the same bend and roll as the last vertebrae.
  function fin(a, phi, span, height, width, curl, pale, flutter) {
    const rib = random() * TAU;
    grid(span > 14 ? 36 : 14, 8, (t, w) => {
      const s = a + span * t, edge = Math.abs(w);
      const plume = Math.sin(Math.PI * Math.pow(t, 0.72));
      const flick = curl * (0.45 * Math.sin(t * TAU - 0.4) + t * t);
      const mid = height * (0.58 * t + 0.42 * Math.sin(t * 2.42) + flick);
      const r = radius(s) * 0.90 + mid + plume * width * w;
      const lateral = width * plume * (0.36 * (1 - edge) + 0.18 * Math.sin(t * 6 + rib));
      const border = sm(0.63, 1, edge) + 0.38 * (1 - sm(0, 0.34, edge));
      const base = blend(pale ? jade : honey, pale ? pearl : gold, sm(0.02, 0.74, t));
      const color = blend(base, [1.7, 1.02, 0.3], border);
      vertex(s, r * Math.cos(phi) - lateral * Math.sin(phi), r * Math.sin(phi) + lateral * Math.cos(phi),
        color, 0.7 + 0.55 * t, pale ? border : 1, flutter * t * t, -edge);
    });
  }
  for (let a = 9; a < length - 22; a += 3.1) {
    const h = (0.82 + 0.42 * Math.cos(a * 0.30) ** 2) * radius(a);
    fin(a, Math.PI / 2, 9.6 + h, 1.48 * h, 2.05, 0.46, false, 0.62);
    if (a < 44 || a > length - 54) {
      for (const side of [-1, 1]) fin(a, Math.PI / 2 + side * 0.94, 16.5, 1.05 * h, 1.24, 0.56, true, 1.22);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const fan = Math.abs(i) / 5;
    fin(length - 32 + 7 * fan, Math.PI / 2 + i * 0.50, 32 - 9 * fan,
      12 - 4 * fan, 2.4 - fan, 0.62 + 0.3 * Math.sin(i * 4), i % 2 !== 0, 2.5);
  }

  // Slim gold pinions trace the outside of the split tail.
  for (const side of [-1, 1]) {
    fin(length - 36, Math.PI / 2 + side * 1.19, 35, 14.4, 0.85, 0.82, false, 2.9);
    fin(length - 28, Math.PI / 2 + side * 1.87, 27, 10.6, 0.60, 0.57, false, 1.7);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aFinish", new THREE.Float32BufferAttribute(finish, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  patch(material, shader => {
    shader.sh.uniforms.uSpine = { value: frames };
    shader.sh.uniforms.uBeat = phase;
    shader.sh.uniforms.uBoost = boost;
    shader.sh.uniforms.uSeasons = seasons;
    shader.vHead(`
      uniform sampler2D uSpine;
      uniform float uTime, uBeat, uBoost;
      attribute vec4 aFinish;
      centroid varying float vGold, vDetail, vPulse, vAcross;
      vec3 station(int col, int row, float t) {
        return mix(texelFetch(uSpine, ivec2(col, row), 0).xyz,
                   texelFetch(uSpine, ivec2(col, row + 1), 0).xyz, t);
      }`);
    shader.v("#include <beginnormal_vertex>", `
      float s = clamp(-position.z * ${(segments / length).toFixed(8)}, 0., ${segments}.0);
      int i = min(int(s), ${segments - 1});
      float t = s - float(i);
      mat3 frame = mat3(station(0,i,t), station(1,i,t), station(2,i,t));
      vec3 objectNormal = normalize(frame * normal);
      vGold = aFinish.x;
      vDetail = aFinish.z;
      vAcross = aFinish.w;
      // One glint travels from the nape to the tail on each surge.
      vPulse = pow(0.5 + 0.5 * cos(uBeat - 2.8 * s / ${segments}.0), 48.0);
      float rush = 0.5 + 0.5 * cos(uTime * 7.0 - s * 0.045);
      vPulse += uBoost * (0.24 + 3.1 * pow(rush, 11.0));`);
    shader.v("#include <begin_vertex>", `
      float phase = 2.9 * uTime + 0.23 * position.z + position.x * 0.13;
      vec2 offset = position.xy + aFinish.y * (1.0 + 0.55 * vPulse) * vec2(sin(phase), 0.65 * cos(phase * 1.2));
      vec3 transformed = station(3,i,t) + frame * vec3(offset, 0.0);`);
    shader.fHead("uniform vec4 uSeasons; centroid varying float vGold, vDetail, vPulse, vAcross;");
    // At grazing angles a scale can cover just one MSAA sample. Centroid
    // interpolation keeps its metalness in range even on subpixel slivers.
    // Fade the engraved arcs and fin rays as they approach a pixel.
    shader.f("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = clamp(diffuseColor.rgb, vec3(0.), vec3(2.2));
      float footprint = fwidth(vDetail);
      float lines = vDetail < 0.0 ? 0.09 * sin(vDetail * 54.0) : 0.06 * cos(vDetail * 43.0);
      diffuseColor.rgb *= 1.0 + lines * (1.0 - smoothstep(0.025, 0.072, footprint));
      // Layered crevice AO under each overlapping lip, a cut line just inside
      // each rim, a keel ridge glint, and a tiny gilt lozenge inlay.
      float isScale = step(0.0, vDetail);
      float ao = mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 0.36, vDetail), isScale);
      float keel = isScale * exp(-vAcross * vAcross * 18.0) * smoothstep(0.18, 0.92, vDetail);
      float cut = abs(vDetail - 0.805);
      float lozenge = cut + 0.36 * abs(vAcross);
      float aa = clamp(0.5 * footprint, 0.006, 0.1);
      float lod = 1.0 - smoothstep(0.07, 0.23, footprint);
      float arc = 1.0 - smoothstep(0.025 - aa, 0.025 + aa, cut);
      float inlay = 1.0 - smoothstep(0.105 - aa, 0.105 + aa, lozenge);
      diffuseColor.rgb *= ao * (1.0 - 0.48 * arc * lod);
      diffuseColor.rgb += mix(vec3(0.06, 0.10, 0.10), vec3(0.24, 0.14, 0.04), vGold) * keel * lod;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.94, 1.02, 0.24), inlay * lod);
      float luma = dot(diffuseColor.rgb, vec3(.3,.58,.12));
      vec3 plate = mix(vec3(.072,.86,.62),vec3(.93,.86,.36),vGold)*uSeasons.x
        + mix(vec3(.99,1.04,1.06),vec3(1.41,.92,.37),vGold)*uSeasons.y
        + mix(vec3(1.14,.238,.052),vec3(1.53,.79,.094),vGold)*uSeasons.z
        + mix(vec3(.71,1.04,1.32),vec3(.55,.85,1.35),vGold)*uSeasons.w;
      diffuseColor.rgb = diffuseColor.rgb*(1.-dot(uSeasons,vec4(.89))) + luma*plate*.89;`);
    shader.f("#include <metalnessmap_fragment>", "float metalnessFactor = mix(0.09, 0.62, vGold);");
    shader.f("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.38, 0.25, vGold);");
    shader.f("#include <emissivemap_fragment>", `
      float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      float fresnel = pow(1.0 - ndv, 2.8);
      // Subtle pearl-jade to warm champagne iridescence on overlapping scales.
      vec3 irid = mix(vec3(0.09, 0.28, 0.30), vec3(0.34, 0.24, 0.10), smoothstep(0.2, 0.85, ndv));
      vec3 rimGlow = mix(irid + vec3(0.08, 0.14, 0.14), vec3(0.72, 0.38, 0.08), vGold);
      totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.14,0.17,0.19),vec3(0.38,0.31,0.18),vGold)
        + fresnel * rimGlow
        + vPulse * mix(vec3(0.08,0.22,0.21), vec3(1.22,0.58,0.10), vGold) * (0.48 + fresnel);`);
    // A pinprick reflection should sparkle, without flooding the bloom pass.
    shader.f("#include <opaque_fragment>", `
      outgoingLight = min(outgoingLight, vec3(4.0));
      #include <opaque_fragment>`);
  }, "loong-plates");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "loong-scales-and-fins";
  mesh.frustumCulled = false;
  return { mesh, frames };
}

// A faceted jade drop set in a double gold rim. The concentric rings are
// built in the head sculpt's coordinates so the jewel follows its pitch.
function makeBrowJewel(unit) {
  const shade = [0.32, 0.08, 0.015], gold = [2.15, 1.24, 0.24];
  const rings = [
    [1.06, -0.19, shade], [1.06, -0.005, gold], [0.97, 0.032, gold],
    [0.88, 0.00, shade], [0.80, 0.052, gold], [0.73, 0.048, gold],
    [0.72, 0.025, [0.002, 0.055, 0.04]], [0.61, 0.098, [0.006, 0.52, 0.29]],
    [0.34, 0.145, [0.024, 1.28, 0.74]], [0, 0.165, [0.48, 1.78, 1.28]],
  ];
  const positions = [], colors = [], indices = [], sides = 24;
  rings.forEach(([r, h, tint], i) => {
    for (let j = 0; j < sides; j++) {
      const angle = TAU * j / sides, z = Math.cos(angle);
      positions.push(0.265 * r * Math.sin(angle) * (1 - 0.32 * z), h, 0.54 * r * z);
      colors.push(...tint);
      if (i === 0) continue;
      const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides;
      indices.push(a, b, a + sides);
      if (i < rings.length - 1) indices.push(b, b + sides, a + sides);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const gem = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    flatShading: true, vertexColors: true, metalness: 0.37, roughness: 0.22,
  }));
  gem.name = "loong-brow-jade";
  gem.position.set(0, 0.81, 0.89).multiplyScalar(unit);
  gem.rotation.x = 0.41;
  gem.scale.setScalar(unit);
  return gem;
}
