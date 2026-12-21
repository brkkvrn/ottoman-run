import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyFinish, painted } from './surfaces.js';
export { T };
const materials = new Map();
export function mat(c) {
  if (c.isMaterial) return c;
  if (!materials.has(c)) materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.78 }));
  return materials.get(c);
}
export function place(p, m, x = 0, y = 0, z = 0) {
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
export const group = (p, ...xyz) => place(p, new T.Group(), ...xyz);
export function mesh(p, g, c, ...pos) {
  return place(p, new T.Mesh(g, mat(c)), ...pos);
}
// Builders run synchronously. Limit subdivision only while baking scenery,
// including nested templates. Player, wardrobe and enemy rigs stay full detail.
let compact = false;
export { compact as compactScenery };
export function withSceneryDetail(low, build) {
  const previous = compact;
  compact = low;
  try {
    return build();
  } finally {
    compact = previous;
  }
}
const cube = new T.BoxGeometry(),
  balls = new Map();
export function box(p, c, x, y, z, w, h, d) {
  const m = mesh(p, cube, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function ball(p, c, x, y, z, w, h = w, d = w, n = 20) {
  if (compact) n = Math.min(n, Math.max(w, h, d) < 0.45 ? 7 : 12);
  const rows = Math.max(compact ? 3 : 6, Math.floor(n * (compact ? 0.6 : 0.72)));
  const key = n + ':' + rows;
  if (!balls.has(key)) balls.set(key, new T.SphereGeometry(1, n, rows));
  const m = mesh(p, balls.get(key), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function cyl(p, c, x, y, z, rt, rb, h, n = 20) {
  if (compact) {
    const r = Math.max(rt, rb);
    n = Math.min(n, r < 0.08 ? 4 : r < 0.2 ? 6 : r < 0.5 ? 10 : 14);
  }
  return mesh(p, new T.CylinderGeometry(rt, rb, h, n), c, x, y, z);
}
export function lathe(p, c, points, zScale = 1, n = 32) {
  const m = mesh(
    p,
    new T.LatheGeometry(
      points.map((pt) => new T.Vector2(...pt)),
      compact ? Math.min(n, 16) : n,
    ),
    c,
  );
  m.scale.z = zScale;
  return m;
}
export function line(p, c, r, points, n = 12) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((pt) => new T.Vector3(...pt))),
      n,
      r,
      compact ? 4 : 7,
      false,
    ),
    c,
  );
}
export function disc(p, c, x, y, z, r, thick = 0.05, n = 32) {
  let m = cyl(p, c, x, y, z, r, r, thick, n);
  m.rotation.x = Math.PI / 2;
  return m;
}
export function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, compact ? 5 : 7, compact ? 16 : 36), c, x, y, z);
}
export function sun(p, c, x, y, z, r) {
  const f = group(p, x, y, z);
  disc(f, c, 0, 0, 0, r * 0.48, 0.022);
  ring(f, c, 0, 0, 0, r * 0.52, r * 0.045);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      ray = cyl(
        f,
        c,
        Math.sin(a) * r * 0.73,
        Math.cos(a) * r * 0.73,
        0,
        0.001,
        0.1 * r,
        (i % 2 ? 0.34 : 0.52) * r,
        4,
      );
    ray.rotation.z = -a;
  }
  return f;
}
// Merge stationary pieces per rigid body, baking local transforms and colours.
// Keep the original shared vertices (and the UV seams they encode).
// A rigid batch can contain both indexed meshes and triangle soup. Offset
// the indices directly into one typed buffer, without a JS array per face.
function combine(parts) {
  if (parts.length === 1) return parts[0];
  let vertices = 0,
    entries = 0;
  for (const part of parts) {
    vertices += part.attributes.position.count;
    entries += part.index?.count ?? part.attributes.position.count;
  }
  const indices = vertices < 65536 ? new Uint16Array(entries) : new Uint32Array(entries);
  let start = 0,
    cursor = 0;
  for (const part of parts) {
    const ids = part.index?.array;
    const n = part.attributes.position.count;
    if (ids) {
      for (let j = 0; j < ids.length; j++) indices[cursor++] = start + ids[j];
      part.setIndex(null);
    } else {
      for (let j = 0; j < n; j++) indices[cursor++] = start + j;
    }
    start += n;
  }
  return mergeGeometries(parts).setIndex(new T.BufferAttribute(indices, 1));
}

export function bake(root) {
  const batches = new Map();
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!o.isMesh) return;
    // Copy only the attributes being baked. Geometry.clone() would also
    // reconstruct procedural primitives such as cylinders and tubes.
    const g = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(o.geometry.attributes)) g.setAttribute(name, attr.clone());
    if (o.geometry.index) g.setIndex(o.geometry.index);
    const transform = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    // Leave authored textures and previously baked parts in their own UV space.
    const material = o.material.map ? o.material : painted;
    if (!o.material.map) {
      applyFinish(g, o, transform);
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) o.material.color.toArray(col, i);
      g.setAttribute('color', new T.BufferAttribute(col, 3));
    }
    g.applyMatrix4(transform);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(g);
  });
  if (batches.size) {
    root.clear();
    for (const [material, faces] of batches) mesh(root, combine(faces), material);
  }
  return root;
}
export function texture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const soft = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'white');
  g.addColorStop(0.45, 'rgba(255,255,255,.54)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
export function shadow(p, x, z, w, d, opacity = 0.72) {
  const m = mesh(
    p,
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      color: 0x180f21,
      map: soft,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
    x,
    0.018,
    z,
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function glow(p, c, x, y, z, size, opacity = 0.7) {
  let m = place(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: c,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity,
      }),
    ),
    x,
    y,
    z,
  );
  // Fog should extinguish an additive light. Ordinary fog colours it
  // with the sky and stacks a white halo over every distant lantern.
  m.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        #ifdef FOG_EXP2
          gl_FragColor.a *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #else
          gl_FragColor.a *= 1. - smoothstep(fogNear,fogFar,vFogDepth);
        #endif
      #endif`);
  };
  m.scale.setScalar(size);
  return m;
}
