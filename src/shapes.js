import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
const cube = new T.BoxGeometry(),
  balls = new Map();
export function box(p, c, x, y, z, w, h, d) {
  const m = mesh(p, cube, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function ball(p, c, x, y, z, w, h = w, d = w, n = 20) {
  if (!balls.has(n)) balls.set(n, new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.72))));
  const m = mesh(p, balls.get(n), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function cyl(p, c, x, y, z, rt, rb, h, n = 20) {
  return mesh(p, new T.CylinderGeometry(rt, rb, h, n), c, x, y, z);
}
export function lathe(p, c, points, zScale = 1, n = 32) {
  const m = mesh(
    p,
    new T.LatheGeometry(
      points.map((pt) => new T.Vector2(...pt)),
      n,
    ),
    c,
  );
  m.scale.z = zScale;
  return m;
}
export function line(p, c, r, points, n = 12) {
  return mesh(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((pt) => new T.Vector3(...pt))), n, r, 7, false),
    c,
  );
}
export function disc(p, c, x, y, z, r, thick = 0.05, n = 32) {
  let m = cyl(p, c, x, y, z, r, r, thick, n);
  m.rotation.x = Math.PI / 2;
  return m;
}
export function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 7, 36), c, x, y, z);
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
const painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 });
export function bake(root) {
  let parts = [];
  const decorated = [];
  let atlas;
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (o.material.userData.atlas) {
      decorated.push(g);
      atlas = o.material;
      return;
    }
    g.deleteAttribute('uv');
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) o.material.color.toArray(col, i);
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    parts.push(g);
  });
  if (parts.length || decorated.length) {
    root.clear();
    if (parts.length) mesh(root, mergeGeometries(parts), painted);
    if (decorated.length) mesh(root, mergeGeometries(decorated), atlas);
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
  m.scale.setScalar(size);
  return m;
}
