import { T, box, cyl, ball, group, line, lathe, mesh, bake, ring } from './shapes.js';
import { arc, TILE } from './route.js';

const gold = 0xffba44,
  cream = 0xffdf9b,
  red = 0xb12135,
  teal = 0x167575,
  wood = 0x693236,
  tile = 0x375069;
function jug(p, x, y, z, h) {
  const g = group(p, x, y, z);
  g.scale.setScalar(h);
  lathe(
    g,
    0xc96633,
    [
      [0, 0],
      [0.24, 0],
      [0.36, 0.19],
      [0.38, 0.45],
      [0.32, 0.6],
      [0.14, 0.75],
      [0.13, 0.91],
      [0.19, 0.97],
      [0.18, 1],
      [0.1, 1],
      [0.1, 0.82],
    ],
    1,
    14,
  );
  cyl(g, gold, 0, 0.48, 0, 0.38, 0.39, 0.06);
  cyl(g, gold, 0, 0.98, 0, 0.19, 0.2, 0.04);
  ring(g, 0xb05328, 0.24, 0.68, 0, 0.16, 0.038);
}
export function bazaar(g, s) {
  const f = group(g, 6.65 * s, 0, -6);
  f.rotation.y = -s * 1.15;
  box(f, wood, 0, -1, 0, 7, 2, 4.2);
  box(f, 0xc5835a, 0, 2, -1.48, 6, 4, 0.38);
  for (let x of [-2.86, 0, 2.86]) {
    cyl(f, wood, x, 1.95, 1.65, 0.075, 0.1, 4.15, 8);
    cyl(f, gold, x, 3.5, 1.65, 0.12, 0.12, 0.18, 8);
    ball(f, gold, x, 4.16, 1.65, 0.12, 0.17, 0.12, 8);
  }
  for (let j = -7; j <= 7; j++) {
    const col = j % 2 ? cream : s > 0 ? red : teal,
      x = j * 0.42;
    box(f, col, x, 4.23, 0.36, 0.426, 0.11, 4.12).rotation.x = 0.26;
    box(f, col, x, 3.55, 2.34, 0.42, 0.35, 0.08);
    ball(f, col, x, 3.39, 2.34, 0.21, 0.22, 0.045, 8);
  }
  box(f, wood, 0, 0.61, 1.19, 5.84, 1.22, 1.5);
  for (const y of [0.24, 1.06, 1.24]) box(f, 0xdc8850, 0, y, 1.19, 5.93, 0.11, 1.58);
  for (let i = -2; i <= 2; i++) {
    if (Math.abs(i) === 2) {
      jug(f, 1.12 * i, 1.29, 1.42, 1.28);
      continue;
    }
    const fruit = [0xeb421f, 0xffb416, 0x96b734][i + 1];
    cyl(f, 0xc88442, 1.1 * i, 1.49, 1.36, 0.53, 0.38, 0.44, 12);
    cyl(f, cream, 1.1 * i, 1.66, 1.36, 0.55, 0.54, 0.055, 12);
    for (let j = 0; j < 10; j++) {
      const r = j < 7 ? 0.37 : 0.14,
        a = (j * 2 * Math.PI) / (j < 7 ? 7 : 3);
      ball(
        f,
        fruit,
        i * 1.1 + Math.sin(a) * r,
        j < 7 ? 1.78 : 1.99,
        1.36 + Math.cos(a) * r,
        0.17,
        0.18,
        0.17,
        7,
      );
    }
  }
  for (let i = -2; i <= 2; i++) {
    const col = i % 2 ? red : teal;
    box(f, col, i * 1.12, 2.36, -1.18, 1.06, 2.72, 0.1);
    box(f, gold, i * 1.12, 2.64, -1.1, 0.65, 0.65, 0.035).rotation.z = Math.PI / 4;
    box(f, col, i * 1.12, 2.64, -1.07, 0.46, 0.46, 0.035).rotation.z = Math.PI / 4;
  }
}
function tower(g, x, z) {
  const f = group(g, x, -2.8, z);
  cyl(f, 0x815558, 0, 0.65, 0, 4, 4.6, 1.3, 12);
  cyl(f, 0xd39569, 0, 5.64, 0, 2.08, 2.77, 9, 12);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6,
      b = group(f);
    b.rotation.y = a;
    box(b, wood, 0, 7.7, 2.21, 0.6, 1.46, 0.15);
    box(b, 0xffb339, 0, 7.7, 2.3, 0.37, 1.24, 0.05);
    box(b, wood, 0, 11, 2.58, 0.16, 2.5, 0.19);
    box(b, cream, 0, 10.51, 2.6, 1.37, 0.16, 0.15);
  }
  for (const y of [3.6, 6.26, 9.47, 10.1, 12.13])
    cyl(f, y < 9 ? cream : wood, 0, y, 0, y < 9 ? 2.72 : 3.14, y < 9 ? 2.72 : 3.14, 0.21, 12);
  cyl(f, 0xffb148, 0, 11, 0, 1.4, 1.4, 2.4, 12);
  cyl(f, tile, 0, 14.13, 0, 0.05, 3.38, 4.1, 12);
  cyl(f, gold, 0, 16.83, 0, 0.047, 0.1, 2.24);
  box(f, red, 0.89, 17.15, 0, 1.8, 0.94, 0.07);
  ball(f, gold, 0, 17.95, 0, 0.17);
}
function boat(g, x, z, s) {
  const h = group(g, x, -2.77, z);
  h.rotation.y = s * 0.69;
  const hull = group(h);
  hull.scale.set(1.62, 1, 4.15);
  lathe(
    hull,
    wood,
    [
      [0, -0.3],
      [0.64, 0.15],
      [1, 1],
      [0.83, 1.11],
      [0, 1.11],
    ],
    1,
    18,
  );
  cyl(hull, gold, 0, 1, 0, 1, 1, 0.096, 18);
  cyl(h, wood, 0, 4.35, 0, 0.075, 0.125, 8.7, 9);
  // Curved sail panels stretched between the mast and the boom.
  for (let j = 0; j < 7; j++) {
    const p = [];
    function pt(u, v) {
      return [0.15 + Math.sin(Math.PI * u) * 0.75 * (1 - v), 1.55 + 6.4 * v, -3.55 * u * (1 - v) - 0.13];
    }
    const a = j / 7,
      b = (j + 1) / 7;
    p.push(...pt(a, 0), ...pt(b, 0), ...pt(a, 1), ...pt(a, 1), ...pt(b, 0), ...pt(a, 0));
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.computeVertexNormals();
    mesh(h, geo, j === 0 || j === 6 ? red : cream);
  }
  box(h, red, 0, 8.25, 0.88, 0.055, 0.72, 1.82);
  line(h, wood, 0.032, [
    [0, 8, 0],
    [0, 4, 1.74],
    [0, 1.15, 3.74],
  ]);
  for (let k = 0; k < 6; k++)
    box(h, 0xffdc9d, (k % 2 ? 1 : -1) * (1.5 + k * 0.19), 0.06, (k - 3) * 1.4, 0.075, 0.035, 1.25);
}
export function harbor(g, s, k) {
  if (k % 2 === 0) tower(g, -s * 16, -6);
  boat(g, s * (10 + k * 0.7), -5, s);
  for (let i = 0; i < 4; i++) {
    const z = -1 - i * 3;
    cyl(g, wood, s * 4.7, -1, z, 0.19, 0.24, 3.9, 9);
    cyl(g, cream, s * 4.7, 0.78, z, 0.24, 0.24, 0.21, 9);
  }
}
export function pavement(parent, material, bend) {
  const geo = new T.PlaneGeometry(8.06, TILE, 1, bend ? 48 : 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = arc(pos.getY(i) + TILE / 2, bend, pos.getX(i));
    pos.setXYZ(i, p.x, 0, p.z);
  }
  geo.computeVertexNormals();
  mesh(parent, geo, material).name = 'Pavement';
}
export function corner(bend, material, lantern) {
  const root = new T.Group(),
    g = group(root),
    dir = Math.sign(bend);
  pavement(root, material, bend);
  function mount(d, x) {
    const p = arc(d, bend, x),
      part = group(g, p.x, 0, p.z);
    part.rotation.y = -p.yaw;
    return part;
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 32; j++) {
      const d = (j * TILE) / 32,
        x = 4.19 * s,
        a = arc(d, bend, x),
        b = arc(d + TILE / 32, bend, x);
      const len = Math.hypot(a.x - b.x, a.z - b.z) + 0.045;
      const u = mount(d + TILE / 64, x);
      box(u, 0xa77562, 0, -1.14, 0, 0.58, 3.96, len);
      box(u, 0xf2ba84, 0, 0.88, 0, 0.69, 0.15, len);
      if (j % 4 < 2) box(u, 0xc98b61, 0, 1.08, 0, 0.57, 0.28, len);
    }
    for (const d of [1, 10]) lantern(mount(d, 4.15 * s), 0, 2.9, 0);
  }
  for (const d of [3, 6.1, 9.2]) {
    const u = mount(d, -dir * 4.14);
    u.rotation.y += dir * 1.08;
    cyl(u, wood, 0, 1.88, 0, 0.09, 0.14, 1.98);
    box(u, gold, 0, 2.51, 0, 1.56, 1.72, 0.16);
    box(u, red, 0, 2.51, 0.09, 1.42, 1.58, 0.08);
    for (let k of [-1, 1])
      box(u, 0xffe596, 0, 2.51 + k * 0.28, 0.16, 0.91, 0.27, 0.1).rotation.z = -k * dir * 0.73;
    ball(u, gold, 0, 3.51, 0, 0.12, 0.18, 0.12, 9);
  }
  const p = arc(7, bend, -dir * 19);
  tower(g, p.x, p.z);
  const q = arc(2, bend, -dir * 11);
  boat(g, q.x, q.z, dir);
  bake(g);
  return root;
}
