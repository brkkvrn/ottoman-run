import { T, group, box, cyl, ball, disc, line, mesh, bake } from './shapes.js';
import { brass, oak, lapis, ruby, lime, panel } from './ornament.js';
import { boat } from './districts.js';
import { waterMap, mural } from './artwork.js';
const stone = 0xbb8460,
  tile = 0xa74432,
  cream = 0xffda98,
  iron = 0x324359;
const sides = [-1, 1];
const pool = new T.MeshStandardMaterial({
  map: waterMap,
  color: 0x72e7ee,
  emissiveMap: waterMap,
  emissive: 0x319ba2,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
  roughness: 0.24,
});
export function waterway(root, gap) {
  for (const z of gap ? [-2.23, -9.77] : [-6]) {
    const len = gap ? 4.46 : 12;
    const plane = mesh(root, new T.PlaneGeometry(7.68, len, 20, 22), pool, 0, 0.32, z);
    plane.rotation.x = -Math.PI / 2;
    const pos = plane.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.021 * Math.sin(pos.getX(i) * 3) * Math.cos((z - pos.getY(i)) * Math.PI));
    plane.geometry.computeVertexNormals();
  }
}
export function flow(t) {
  pool.opacity = 0.48 + 0.06 * Math.sin(t * 2);
  if (pool.map) pool.map.offset.set(0.029 * t, 0.044 * t);
}
function flag(g, x, y, z) {
  cyl(g, iron, x, y, z, 0.035, 0.052, 3.7, 7);
  ball(g, brass, x, y + 1.94, z, 0.09);
  for (let j = 0; j < 8; j++)
    box(g, ruby, x + 0.125 + j * 0.24, y + 1.21, z + 0.11 * Math.sin(j), 0.25, 1, 0.055);
  disc(g, 0xffefce, x + 0.71, y + 1.24, z + 0.19, 0.31);
  disc(g, ruby, x + 0.79, y + 1.27, z + 0.23, 0.257);
  box(g, cream, x + 1.13, y + 1.25, z + 0.24, 0.18, 0.18, 0.04).rotation.z = 0.73;
}
function walls(g, s, k) {
  const x = s * 5.1;
  box(g, stone, x, -2.13, -6, 2.6, 6.64, 12);
  for (let i = 0; i < 8; i++) {
    const z = -0.75 - 1.5 * i;
    box(g, stone, s * 4.48, 1.68, z, 1.3, 1, 1);
    box(g, cream, s * 4.48, 2.21, z, 1.39, 0.12, 1.1);
  }
  for (const y of [0.2, 0.34, 1.14]) box(g, y > 1 ? cream : tile, x, y, -6, 2.69, 0.093, 12);
  if (k % 2 === (s + 1) / 2) {
    const f = group(g, s * 7.6, 0, -6);
    cyl(f, stone, 0, 1.12, 0, 3.68, 3.86, 9.16, 10);
    for (const y of [1.05, 1.3, 2.93, 3.14, 4.86, 5.64])
      cyl(f, y > 4 ? cream : tile, 0, y, 0, 3.87, 3.87, 0.145, 10);
    for (let i = 0; i < 10; i++) {
      const bay = group(f);
      bay.rotation.y = ((i + 0.5) * Math.PI) / 5;
      box(bay, stone, 0, 6.14, 3.19, 1.42, 1.1, 0.64);
      box(bay, cream, 0, 6.74, 3.19, 1.47, 0.12, 0.76);
      box(bay, iron, 0, 4, 3.6, 0.24, 1.07, 0.1);
    }
    flag(f, 0, 7, 0);
    const banner = group(f);
    banner.rotation.y = (-s * Math.PI) / 2;
    mural(banner, 7, 0, 3.35, 3.89, 1.69, 3.36);
  }
}
function suspension(g, s, k) {
  const x = s * 4.65;
  for (const h of [0.29, 1.14]) box(g, iron, x, h, -6, 0.13, 0.14, 12);
  for (let i = 0; i < 12; i++) box(g, iron, x, 0.62, -i, 0.06, 1.23, 0.06);
  const height = (t) => 5 + 9 * ((t - 24) / 24) ** 2;
  const points = [];
  for (let i = 0; i <= 12; i += 2) {
    const h = height(k * 12 + i);
    points.push([x, h, -i]);
    if (i < 12) cyl(g, cream, x, h / 2, -i, 0.041, 0.052, h, 6);
  }
  line(g, 0xb53931, 0.19, points);
  if (k === 0) {
    box(g, 0xa53a35, x, 5.5, 0, 1.02, 21, 1.19);
    box(g, cream, x, 7.8, 0.64, 0.19, 16.5, 0.086);
    for (const h of [10.34, 15.1]) box(g, 0xac3930, x / 2, h, 0, 4.7, 0.95, 1.06);
    ball(g, 0xff3411, x, 16.15, 0, 0.15);
  }
  for (const y of [0.03, 0.94]) box(g, cream, s * 3.68, y, -6, 0.08, 0.04, 12);
}
function galata(g, x, z) {
  const t = group(g, x, 0, z);
  cyl(t, stone, 0, 1, 0, 2.46, 2.74, 10, 18);
  for (const y of [3.96, 4.22, 5.96]) cyl(t, cream, 0, y, 0, 2.86, 2.86, 0.19, 18);
  for (let i = 0; i < 16; i++) {
    const a = group(t);
    a.rotation.y = (i * Math.PI) / 8;
    box(a, iron, 0, 5.08, 2.49, 0.55, 1.24, 0.09);
    box(a, 0xffbe56, 0, 5.05, 2.55, 0.39, 0.85, 0.06);
    panel(a, 15, 0, 5.05, 2.585, 0.37, 0.83);
  }
  cyl(t, lapis, 0, 8.44, 0, 0.05, 2.89, 4.95, 18);
  cyl(t, brass, 0, 11.16, 0, 0.024, 0.13, 1.1);
}
function pavilionRoof(f) {
  // Clip the four sloping faces at the hips without squeezing the top row.
  const base = 5.31 / Math.SQRT2, top = 0.57 / Math.SQRT2;
  const rise = 1.29, run = base - top;
  for (let i = 0; i < 4; i++) {
    const side = group(f, 0, 3.12, 0);
    side.rotation.y = i * Math.PI / 2;
    const face = panel(side, 10, 0, 0, (base + top) / 2, 2 * base, Math.hypot(run, rise));
    face.rotation.x = -Math.atan2(run, rise);
    const { position, uv } = face.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      if (position.getY(j) < 0) continue;
      const x = Math.sign(position.getX(j)) * top;
      position.setX(j, x);
      uv.setX(j, (base + x) / 2.56);
    }
  }
  box(f, oak, 0, 2.45, 0, 2 * base, 0.1, 2 * base);
}
function maiden(g, x, z) {
  const f = group(g, x, -2.94, z);
  cyl(f, stone, 0, 0, 0, 5.32, 5.58, 1.5, 12);
  box(f, lime, 0, 1.64, 0, 6.59, 2.13, 4.86);
  pavilionRoof(f);
  box(f, cream, 0, 5.04, 0, 2.83, 5, 2.83);
  for (const s of sides) {
    for (const h of [4.53, 5.86]) {
      box(f, iron, s * 0.57, h, 1.43, 0.55, 0.87, 0.1);
      box(f, iron, s * 1.43, h, 0, 0.1, 0.87, 0.54);
      panel(f, 15, s * 0.57, h, 1.487, 0.46, 0.78);
      panel(f, 15, s * 1.487, h, 0, 0.46, 0.78, (s * Math.PI) / 2);
    }
    for (let i = -2; i <= 2; i++) {
      box(f, iron, i * 1.1, 1.69, s * 2.46, 0.6, 1.19, 0.12);
      panel(f, 15, i * 1.1, 1.69, s * 2.53, 0.5, 1.09, s > 0 ? 0 : Math.PI);
    }
  }
  for (const y of [6.62, 7.18]) box(f, oak, 0, y, 0, 3.6, 0.19, 3.6);
  ball(f, lapis, 0, 7.28, 0, 1.67, 1.2, 1.65, 12);
  cyl(f, lapis, 0, 8.34, 0, 0.17, 0.71, 1.74, 12);
  flag(f, 0, 10.1, 0);
}
export function landmark(root, g, id, k, bend) {
  if ((id === 8 || id === 9) && k === 2) {
    const sight = group(root);
    sight.name = 'Landmark';
    if (id === 8) galata(sight, -12, -6);
    else maiden(sight, -12, -6);
    bake(sight);
  }
  if (!bend && id >= 7 && k === 3) boat(g, 13, -5, 1);
  for (const s of sides) {
    if (id === 6) walls(g, s, bend ? -1 : k);
    if (id === 7) suspension(g, s, k);
    if (id === 8 || id === 9) {
      const x = s * 4.15;
      for (let j = 0; j < 8; j++) {
        const z = -1.5 * j;
        box(g, lapis, x, 0.47, z, 0.13, 1.1, 0.12);
        box(g, brass, x, 0.48, z - 0.75, 0.84, 0.84, 0.08).rotation.y = Math.PI / 2;
        const f = group(g, x, 0.49, z - 0.76);
        f.rotation.y = Math.PI / 2;
        box(f, lapis, 0, 0, 0, 0.59, 0.59, 0.13).rotation.z = Math.PI / 4;
        panel(f, id === 8 ? 13 : 2, 0, 0, -s * 0.072, 0.5, 0.5).rotation.z = Math.PI / 4;
      }
      box(g, lapis, x, 1, -6, 0.25, 0.14, 12);
      if (id === 8) {
        const rod = group(g, x, 0.8, -4);
        rod.rotation.z = -s * 1.03;
        cyl(rod, oak, 0, 2, 0, 0.025, 0.062, 4.35, 6);
        cyl(rod, brass, 0, 1.1, 0, 0.07, 0.07, 0.12, 6);
        cyl(g, cream, s * 7.7, 0.04, -4, 0.01, 0.01, 5.9, 4);
      }
    }
  }
}
