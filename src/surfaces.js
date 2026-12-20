import * as T from 'three';

// Keep one draw per rigid body. Each channel is an independent greyscale
// finish, so wrapping and mip filtering never mix neighbouring swatches.
const masonry = 0,
  timber = 1,
  chased = 2,
  grain = 3;
const pitch = [2.4, 1.9, 0.86, 0.64];
const stoneColours = new Set([
  0xab8165, 0xa77562, 0xc98b61, 0xbb8460, 0xd39569, 0xce8952, 0x364660, 0x202940, 0x526275, 0x536073,
  0x667384, 0xd6ad84, 0x507281, 0xb35437,
]);
const woodColours = new Set([
  0x572938, 0x693236, 0x542937, 0x5b3a2c, 0x3f271f, 0x73483b, 0x804123, 0x723822, 0xa14b23, 0xe78c40,
  0xdc8850, 0xc5835a, 0xac5332, 0x87302c, 0x976134,
]);
const coinFace = 0xffbc10,
  cannonball = 0x231629;
const metalColours = new Set([
  0xe4a443, 0xffb62f, 0xffba44, 0xffc340, 0x324359, 0x38605a, 0x50777b, 0x674e42, 0x174c69, 0x305365,
  0x108780, 0xa31532, 0xef8706, coinFace, 0xffed61, 0xffed62, cannonball, 0x375069,
  0xb53931, 0xa53a35, 0xac3930,
]);
const finishes = new T.DataTexture();
finishes.wrapS = finishes.wrapT = T.MirroredRepeatWrapping;
finishes.generateMipmaps = true;
finishes.minFilter = T.LinearMipmapLinearFilter;
finishes.magFilter = T.LinearFilter;
finishes.anisotropy = 4;
export const painted = new T.MeshStandardMaterial({
  map: finishes,
  vertexColors: true,
  roughness: 0.83,
});
painted.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'attribute float finish; varying float vFinish;\n' +
    shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vFinish = finish;
      #ifdef USE_INSTANCING_COLOR
        // Splintered planks and brass fittings share the same box and draw.
        // The bright gold tint in shatter() identifies the brass instances.
        if (finish == ${timber}.0 && instanceColor.r > 0.95 && instanceColor.g > 0.5)
          vFinish = ${chased}.0;
      #endif
    `);
  shader.fragmentShader =
    'varying float vFinish;\n' +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      int channel = int(vFinish + 0.5);
      float relief = texture2D(map, vMapUv)[channel];
      diffuseColor.rgb *= 1.6 * relief;
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      float roughnessFactor = channel == ${chased} ? min(roughness, 0.61 - 0.3 * relief) : roughness;
    `,
      );
};

export function loadFinishes(img) {
  const size = 384,
    data = new Uint8ClampedArray(size * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Source coordinates on istanbul.jpg. Normalize to neutral midtones in
  // linear space to retain the palette and the contrast of the original art.
  function sample(channel, x, y, w, h, contrast) {
    ctx.drawImage(img, x, y, w, h, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += pixels[i + 1];
    const mean = sum / (size * size);
    for (let i = 0; i < data.length; i += 4)
      data[i + channel] = Math.max(44, 159 + (pixels[i + 1] - mean) * contrast);
  }
  sample(masonry, 1548, 1035, 485, 481, 1.29);
  sample(timber, 14, 1038, 480, 481, 1.55);
  sample(chased, 646, 1669, 240, 240, 1.75);
  sample(grain, 1731, 1231, 112, 92, 2.9);
  finishes.image = { data: new Uint8Array(data.buffer), width: size, height: size };
  finishes.needsUpdate = true;
}

// Work in the primitive's own axes before the rigid transform. Preserve
// the generator's seams on curved surfaces, and map each box face in metres.
export function applyFinish(g, object, transform) {
  const { position, normal, uv } = g.attributes;
  const { type, parameters: p } = object.geometry;
  const colour = object.material.color.getHex();
  const channel = stoneColours.has(colour)
    ? masonry
    : woodColours.has(colour)
      ? timber
      : metalColours.has(colour)
        ? chased
        : grain;
  g.setAttribute('finish', new T.BufferAttribute(new Uint8Array(position.count).fill(channel), 1));
  // A single mirrored pair wraps the iron ball. The relief remains legible
  // through the glow even when the projectile is only a few pixels across.
  const unit = colour === cannonball ? Math.PI * object.scale.x : pitch[channel];
  const scale = new T.Vector3().setFromMatrixScale(transform).divideScalar(unit);
  const { x, y, z } = scale;
  if (!uv) {
    // Project unwrapped custom triangles along their dominant normal.
    const planar = new T.BufferAttribute(new Float32Array(position.count * 2), 2);
    for (let i = 0; i < position.count; i++) {
      const nx = Math.abs(normal.getX(i)),
        ny = Math.abs(normal.getY(i)),
        nz = Math.abs(normal.getZ(i));
      const depth = position.getZ(i) * z;
      planar.setXY(
        i,
        nx > Math.max(ny, nz) ? depth : position.getX(i) * x,
        ny >= Math.max(nx, nz) ? depth : position.getY(i) * y,
      );
    }
    g.setAttribute('uv', planar);
    return;
  }
  const tau = 2 * Math.PI;
  // An even number of mirrored repeats joins both ends of a closed loop.
  const closed = (n) => 2 * Math.max(1, Math.round(n / 2));
  let w = 1,
    h = 1;
  if (type === 'CylinderGeometry') {
    w = closed((Math.PI * (p.radiusTop + p.radiusBottom) * (x + z)) / 2);
    h = p.height * y;
  } else if (type === 'SphereGeometry' || type === 'IcosahedronGeometry') {
    w = closed(Math.PI * p.radius * (x + z));
    h = (p.thetaLength ?? Math.PI) * p.radius * y;
  } else if (type === 'TubeGeometry') {
    w = p.path.getLength() * x;
    h = closed(tau * p.radius * y);
  } else if (type === 'TorusGeometry') {
    w = closed(tau * p.radius * x);
    h = closed(tau * p.tube * y);
  } else if (type === 'LatheGeometry') {
    w = closed(Math.PI * Math.max(...p.points.map((pt) => pt.x)) * (x + z));
    h = p.points.reduce((total, pt, i) => total + (i ? pt.distanceTo(p.points[i - 1]) : 0), 0) * y;
  }
  for (let i = 0; i < uv.count; i++) {
    if (type === 'BoxGeometry') {
      w = normal.getX(i) ? z : x;
      h = normal.getY(i) ? z : y;
    } else if (type === 'CylinderGeometry' && Math.abs(normal.getY(i)) === 1) {
      // Cylinder cap UVs already centre the stamped rosette on both faces.
      if (colour === coinFace) continue;
      uv.setXY(i, position.getX(i) * x + 0.5, position.getZ(i) * z + 0.5);
      continue;
    }
    const u = uv.getX(i) * w,
      v = uv.getY(i) * h;
    if (channel === timber && h > w) uv.setXY(i, v, u);
    else uv.setXY(i, u, v);
  }
}
