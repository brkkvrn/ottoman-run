import { T, group, box, ball, mesh, cyl, ring, lathe, line, glow, bake } from './shapes.js';
import { plank, panel, mosaic, ceramicBand, oak, brass, ruby, lapis, lime, jade } from './ornament.js';
import { districts, GAP_HALF } from './journey.js';
import { arc, TILE } from './route.js';
import { erguvan, selvi } from './trees.js';
import { mural } from './artwork.js';

function light(g, x, y, z, size, tint) {
  const f = group(g, x, y, z);
  f.scale.setScalar(size);
  cyl(f, oak, 0, 0.98, 0, 0.028, 0.028, 1.56, 6);
  cyl(f, tint, 0, 0, 0, 0.29, 0.25, 0.52, 8);
  for (const s of [-1, 1]) {
    cyl(f, brass, 0, 0.28 * s, 0, 0.31, 0.31, 0.09, 8);
    cyl(f, oak, 0, 0.42 * s, 0, s > 0 ? 0.05 : 0.32, s > 0 ? 0.32 : 0.05, 0.24, 8);
  }
  for (let i = 0; i < 6; i++)
    cyl(
      f,
      brass,
      0.27 * Math.sin((i * Math.PI) / 3),
      0,
      0.27 * Math.cos((i * Math.PI) / 3),
      0.016,
      0.016,
      0.5,
      5,
    );
  ball(f, brass, 0, -0.61, 0, 0.056, 0.1, 0.056, 7);
}
function vault(g, zone, k) {
  const dark = zone === 4,
    r = 4.28;
  const wall = dark ? 0x364660 : 0xce8952;
  for (const s of [-1, 1]) {
    const u = group(g, s * 4.94, 0, -6);
    u.rotation.y = (-s * Math.PI) / 2;
    box(u, wall, 0, 2, -0.41, 12, 7.2, 0.55);
    for (let i = 0; i < 4; i++) {
      const x = -4.5 + 3 * i;
      if ((i + k) % 2 === 0) mural(u, dark ? 4 : 0, x, 2.97, 0, 2.75, 3.06);
      else panel(u, dark ? 15 : i % 2 ? 7 : 6, x, 2.97, 0, 2.75, dark ? 2.75 : 3.06);
      panel(u, 2, x, 0.89, 0, 2.75, 1.03);
      panel(u, 2, x, 4.98, 0.02, 2.92, 0.73);
      if (!dark) {
        plank(u, 8, x, 1.13, 0.54, 2.8, 0.4, 0.94);
        // A hanging kilim closes the front of the counter below the shelf.
        panel(u, (i + k) % 2, x, 0.47, 1, 2.68, 0.94, 0, 1.34);
        for (const end of [-1, 1]) box(u, oak, x + end * 1.35, 0.47, 0.94, 0.1, 0.94, 0.16);
        for (let j = -2; j <= 2; j++) {
          if (i === (k + (s === 1 ? 2 : 3)) % 4 && Math.abs(j) < 2) continue;
          const b = group(u, x + j * 0.48, 1.62, 0.65);
          const h = 0.52 + 0.21 * Math.cos(i * 12 + j);
          cyl(b, [jade, brass, ruby, lapis, 0x9c4a25][j + 2], 0, 0, 0, 0.2, 0.2, h, 10);
          ceramicBand(b, 0, 0.204, 0.14, 10);
          cyl(b, brass, 0, h / 2, 0, 0.22, 0.22, 0.065, 10);
        }
      }
    }
  }
  // Barrel vault: individual wooden or stone ribs over a continuous soffit.
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * (i + 0.5)) / 18;
    const piece = group(g, r * Math.cos(a), 4.34 + r * Math.sin(a), -6);
    piece.rotation.z = a - Math.PI / 2;
    box(piece, dark ? 0x202940 : i % 3 ? 0xac5332 : 0x87302c, 0, 0.22, 0, 0.8, 0.55, 12.02);
    if (i % 4 === 1) box(piece, dark ? 0x566b73 : brass, 0, -0.09, 0, 0.12, 0.1, 12);
  }
  for (const z of [-0.55, -6.55]) {
    for (let i = 0; i < 19; i++) {
      const a = (Math.PI * (i + 0.5)) / 19,
        f = group(g, 4.17 * Math.cos(a), 4.32 + 4.17 * Math.sin(a), z);
      f.rotation.z = a - Math.PI / 2;
      box(f, dark ? (i % 2 ? 0x667384 : 0x536073) : i % 2 ? lime : 0xac573b, 0, 0, 0, 0.75, 0.56, 0.67);
      box(f, dark ? lapis : brass, 0, -0.34, 0, 0.74, 0.12, 0.81);
    }
    for (const s of [-1, 1]) {
      const x = s * 4.22;
      cyl(g, dark ? 0x526275 : 0xd6ad84, x, 1.84, z, 0.34, 0.46, 5, 12);
      for (const y of [0.33, 3.83, 4.25]) cyl(g, dark ? 0x86959a : brass, x, y, z, 0.55, 0.5, 0.22, 10);
      light(g, s * 3.44, 3.64, z + 0.3, 0.96, dark ? 0x69ffee : 0xffd76e);
      if (!dark) panel(g, (s + k + 2) % 2, s * 3.39, 4.95, z + 0.48, 1.1, 1.1);
    }
    if (!dark) {
      // Keep the lowest pendant above the banked chase camera.
      line(g, oak, 0.025, [
        [-3.46, 6.34, z],
        [0, 6.02, z],
        [3.46, 6.34, z],
      ]);
      for (let i = -2; i <= 2; i++)
        light(g, i * 1.25, 5.65 + i * i * 0.064, z, i === 0 ? 1.12 : 0.76, i % 2 ? 0xff7040 : 0xffd177);
    }
  }
}
function palace(g, k) {
  for (const s of [-1, 1]) {
    const b = group(g, 6.72 * s, 0, -6);
    b.rotation.y = (-s * Math.PI) / 2;
    box(b, lime, 0, 2, -1.8, 12, 9, 4);
    for (let j = -1; j <= 1; j++) {
      if (j === 0) mural(b, 2, 0, 2.93, 0.22, 3.45, 3.83);
      else panel(b, 7, 3.8 * j, 2.93, 0.22, 3.45, 3.83);
      panel(b, 2, 3.8 * j, 5.6, 0.25, 3.78, 0.86);
      const x = 3.8 * j - 1.78;
      cyl(b, lime, x, 2.88, 1.44, 0.21, 0.3, 5.79, 12);
      for (const y of [0.46, 4.8, 5.1]) cyl(b, brass, x, y, 1.44, 0.33, 0.38, 0.16, 10);
    }
    box(b, lapis, 0, 6, 1.04, 12.08, 0.31, 3.33);
    box(b, brass, 0, 5.87, 2.63, 12.08, 0.12, 0.12);
    const dome = new T.SphereGeometry(1, 18, 9, 0, 2 * Math.PI, 0, Math.PI / 2);
    mesh(b, dome, k % 2 ? jade : lapis, 0, 6.13, -1.2).scale.set(4.1, 2.72, 3.4);
    cyl(b, brass, 0, 9.14, -1.2, 0.015, 0.13, 1.1);
    for (let j = -2; j <= 2; j++) panel(b, 2, j * 2.3, 0.55, 2.34, 2.28, 1.14);
    mosaic(b, 0, 4.73, 2.4, 0.7);
  }
}
function roofSlope(parent, x, y, z, span, run, angle, yaw, pitch) {
  const slope = group(parent, x, y, z);
  slope.rotation.set(angle, yaw, 0, 'YXZ');
  box(slope, oak, 0, 0, 0, span, 0.19, run);
  panel(slope, 10, 0, 0.096, 0, span, run, 0, pitch).rotation.x = -Math.PI / 2;
  box(slope, 0xb35437, 0, 0.041, run / 2, span, 0.1, 0.045);
}
function roofs(g, k) {
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const u = group(g, s * (7.48 + 0.56 * i), 0, -2 - i * 4);
      u.rotation.y = (-s * Math.PI) / 2;
      const h = ((i + k) % 3) * 1.1 + 1.8;
      box(u, [0xcf7b54, 0xedbc81, 0xa24235][(i + k) % 3], 0, h - 3, 0, 3.98, 6, 4.3);
      box(u, oak, 0, h - 1.32, 2.25, 3.59, 2.33, 0.68);
      // Timber framing around the projecting window and exposed party walls.
      for (const corner of [-1, 1]) {
        box(u, oak, 1.91 * corner, h - 3, 2.15, 0.13, 6, 0.13);
        box(u, oak, 1.997 * corner, h - 2.51, 0, 0.054, 0.14, 4.31);
        box(u, oak, 1.39 * corner, h - 2.73, 2.31, 0.14, 0.78, 0.14).rotation.x = 0.73;
      }
      box(u, oak, 0, h - 2.51, 2.36, 3.74, 0.16, 0.66);
      if ((i + k) % 2 === 0) mural(u, 3, 0, h - 1.32, 2.606, 3.55, 2.28);
      else for (let j = -1; j <= 1; j++) panel(u, 15, 1.1 * j, h - 1.23, 2.61, 0.98, 1.68);
      for (const side of [-1, 1])
        roofSlope(u, 0, h + 0.51, 1.45 * side, 4.1, 3.17, 0.42, side > 0 ? 0 : Math.PI);
      if (i === 1) {
        plank(u, 11, 0.74, h + 1.29, 0, 0.71, 2.21, 0.7);
        box(u, oak, 0.74, h + 2.36, 0, 0.87, 0.16, 0.84);
      }
    }
  // Exactly five full repeats along the 12 m side of the running surface.
  for (const s of [-1, 1]) roofSlope(g, 4.46 * s, -0.46, -6, 12, 2, 0.55, (s * Math.PI) / 2, 2.4);
  line(g, oak, 0.03, [
    [-5, 5.6, -6],
    [0, 4.8, -6],
    [5, 5.6, -6],
  ]);
  for (let j = -4; j <= 4; j++) panel(g, (j + k + 6) % 2, j, 4.3 + 0.03 * j * j, -6, 0.8, 1.12);
}
function garden(g, k) {
  for (const s of [-1, 1]) {
    box(g, 0x356638, s * 7, -1.14, -6, 6.4, 2.4, 12);
    // A blossoming Judas tree and a cypress on each side, staggered per
    // segment so the rows never line up like fence posts.
    const seed = k * 2 + (s > 0 ? 1 : 0);
    erguvan(g, s * (7.3 + 0.5 * (seed % 2)), -2.6 - 1.6 * (k % 2), seed, 0.95 + 0.1 * (seed % 3));
    selvi(g, s * 6.05, 0.06, -8.4 + 0.8 * (k % 2), 4.4 + 0.5 * (seed % 2), seed);
    if ((k % 2 === 1) === s > 0) erguvan(g, s * 10.2, -9.5, seed + 5, 1.2);
    for (let i = 0; i < 30; i++) {
      const x = s * (4.16 + (i % 2) * 0.31),
        z = -0.41 * i,
        h = 0.75 + 0.35 * Math.sin(i * 23);
      cyl(g, 0x3a6725, x, h / 2, z, 0.025, 0.04, h, 5);
      const bud = group(g, x, h, z);
      bud.rotation.z = 0.26 * Math.sin(i * 7);
      const tint = [0xffb122, 0xf2374c, 0xff89a1][i % 3];
      for (let j = 0; j < 4; j++) {
        const petal = group(bud);
        petal.rotation.y = (j * Math.PI) / 2 + i;
        ball(petal, tint, 0, 0.04, 0.063, 0.092, 0.17, 0.048, 6).rotation.x = 0.23;
      }
      for (const side of [-1, 1]) {
        ball(
          g,
          side > 0 ? 0x659429 : 0x447c32,
          x + side * 0.094,
          h * 0.6,
          z,
          0.054,
          h * 0.4,
          0.096,
          6,
        ).rotation.z = -side * 0.46;
      }
    }
  }
}
function dock(g, k, bend) {
  const side = bend ? -Math.sign(bend) : k % 2 ? -1 : 1;
  const rig = group(g.parent, side * 4.94, 0, -6);
  const f = group(rig);
  f.rotation.y = side < 0 ? Math.PI : 0;
  plank(f, 8, 0, 2.5, 0, 0.42, 8.7, 0.49);
  plank(f, 8, 2.14, 6.56, 0, 6.2, 0.43, 0.49);
  box(f, oak, 1.5, 5.02, 0, 0.26, 4.48, 0.26).rotation.z = -0.79;
  for (const y of [1, 3.7, 5.6, 6.63]) cyl(f, brass, 0, y, 0, 0.41, 0.41, 0.14, 8);
  const swing = group(rig, side * 4.74, 6.27, 0);
  rig.name = 'Crane';
  swing.name = 'QuaySwing';
  for (const j of [-1, 1]) {
    line(f, oak, 0.048, [
      [0, 6.29, 0],
      [4.74, 6.27, 0.31 * j],
    ]);
    line(swing, oak, 0.048, [
      [0, 0, 0.31 * j],
      [0, -4.27, 0.67 * j],
    ]);
  }
  plank(swing, 5, 0, -4.96, 0, 1.91, 1.62, 1.69);
  bake(swing);
  for (let i = 0; i < 3; i++) plank(f, 8, -0.7, -0.1, -4 + i * 4, 0.39, 0.19, 3.97);
  bake(f);
}
export function architecture(g, id, k, bend) {
  if (id === 0 || id === 4) vault(g, id, k);
  if (id === 1) dock(g, k, bend);
  if (id === 2) palace(g, k);
  if (id === 3) roofs(g, k);
  if (id === 5) garden(g, k);
  if (id === 5)
    for (const s of [-1, 1]) {
      const x = 6.56 * s;
      box(g, oak, x, 1.38, -6, 0.32, 3.32, 3.08);
      mural(g, 5, x - 0.175 * s, 1.45, -6, 2.98, 3.18, (-s * Math.PI) / 2);
      for (const end of [-1, 1]) {
        box(g, oak, x, 1.53, -6 + 1.53 * end, 0.52, 3.1, 0.18);
        box(g, brass, x, 2.88, -6 + 1.53 * end, 0.54, 0.1, 0.21);
      }
      box(g, oak, x, 3.1, -6, 0.74, 0.18, 3.58);
    }
  if (id === 1)
    for (const s of [-1, 1]) {
      const x = 5.32 * s;
      box(g, oak, x, 0.64, -9, 0.21, 2.18, 2.07);
      mural(g, 1, x - 0.12 * s, 0.64, -9, 2, 2.15, (-s * Math.PI) / 2);
    }
}
export function deck(root, id, gap, bend = 0) {
  const tile = districts[id].floor;
  const g = group(root);
  g.name = gap ? 'BrokenDeck' : 'Deck';
  // Carry the same tile coordinates through the curve. Split lengthwise
  // before bending so even a long carpet follows the centre line.
  function cover(texture, x, y, start, width, length, offsetX) {
    const rows = bend ? Math.ceil(length / (TILE / 48)) : 1;
    const step = length / rows;
    for (let row = 0; row < rows; row++) {
      const d = start + row * step;
      const piece = panel(g, texture, x, y, -d - step / 2, width, step, 0, width, offsetX, d);
      piece.rotation.x = -Math.PI / 2;
    }
  }
  for (const lane of [-1, 0, 1]) {
    const x = lane * 2.56;
    for (let i = 0; i < 4; i++) {
      const z = -1.5 - i * 3;
      let len = 3;
      if (gap && (i === 1 || i === 2)) len = 3 - GAP_HALF;
      const at = z + ((i === 1 ? 1 : -1) * (3 - len)) / 2;
      cover(tile, x, 0, -at - len / 2, 2.56, len, (lane + 1) * 2.56);
    }
  }
  for (let i = 0; i < 12; i++) {
    if (gap && i >= 4 && i < 8) continue;
    const z = -i - 0.5;
    for (const s of [-1, 1]) {
      box(g, oak, 3.91 * s, -0.119, z, 0.2, 0.222, 1);
      box(g, i % 3 === 0 ? brass : 0x73483b, 1.28 * s, 0.006, z, 0.046, 0.012, 0.995);
    }
  }
  if (!gap && (id === 0 || id === 2)) {
    cover(id === 0 ? 0 : 1, 0, 0.012, 0, 2.4, TILE, 0);
  }
  return g;
}

// Bake first so the floor, lane dividers and water share local coordinates
// and no shared box geometry is modified.
export function bendDeck(floor, bend) {
  for (const part of floor.children) {
    const geo = part.geometry;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const p = arc(-pos.getZ(i), bend, pos.getX(i));
      pos.setXYZ(i, p.x, pos.getY(i), p.z);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
}
