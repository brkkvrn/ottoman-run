import { floorMaterial, lightActor } from './sunlight.js';
import { T, group, mesh, box, ball, cyl, bake, texture, glow } from './shapes.js';
import {
  brass,
  jade,
  ruby,
  oak,
  lapis,
  lime,
  panel,
  ceramicBand,
  mosaic,
  facing,
  textile,
} from './ornament.js';
import { elevation } from './journey.js';
import { sight } from './powers.js';
import { branchSurface } from './branches.js';

const gold = '#f4b84f',
  ivory = '#fff1af',
  ink = '#311c32';
const silks = ['#087067', '#273e6d', '#a01d36'];

function star(c, x, y, radius, color, n = 8) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n,
      r = radius * (i % 2 ? 0.56 : 1);
    c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Shield, revolving seal and three akçes. The same pictograms appear on the
// approach standards and underfoot, with no text baked into the scene.
function crest(c, lane) {
  if (lane === 0) {
    c.beginPath();
    c.moveTo(0, -64);
    c.lineTo(56, -43);
    c.quadraticCurveTo(57, 34, 0, 66);
    c.quadraticCurveTo(-57, 34, -56, -43);
    c.closePath();
    c.fillStyle = ivory;
    c.fill();
    c.strokeStyle = gold;
    c.lineWidth = 7;
    c.stroke();
    c.save();
    c.scale(0.78, 0.78);
    // Draw the central enamel as an eight-pointed boss.
    star(c, 0, -5, 49, silks[0]);
    star(c, 0, -5, 25, gold);
    c.restore();
  } else if (lane === 1) {
    c.strokeStyle = ivory;
    c.lineWidth = 13;
    c.beginPath();
    c.arc(0, 0, 51, 0.49, 5.92);
    c.stroke();
    c.fillStyle = ivory;
    c.beginPath();
    c.moveTo(23, -22);
    c.lineTo(54, 3);
    c.lineTo(76, -36);
    c.fill();
    star(c, 0, 0, 33, gold);
    star(c, 0, 0, 15, ivory);
  } else {
    for (const [x, y] of [
      [0, -34],
      [-35, 27],
      [35, 27],
    ]) {
      c.beginPath();
      c.arc(x, y, 33, 0, 2 * Math.PI);
      c.fillStyle = gold;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 5;
      c.stroke();
      star(c, x, y, 22, ivory, 4);
    }
  }
}

// Three woven runners and a fourth strip for the exposed arcade fascias.
function silk() {
  const map = texture(1024, 512, (c, w, h) => {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(i * 256 + 128, 0);
      c.fillStyle = i === 3 ? ink : silks[i];
      c.fillRect(-128, 0, 256, h);
      if (i === 3) {
        c.save();
        c.rotate(Math.PI / 2);
        for (let x = 0; x < h; x += 128) {
          c.fillStyle = '#864632';
          c.fillRect(x, -112, 128, 224);
          c.beginPath();
          c.moveTo(x + 12, 111);
          c.lineTo(x + 12, -24);
          c.quadraticCurveTo(x + 12, -60, x + 64, -92);
          c.quadraticCurveTo(x + 116, -60, x + 116, -24);
          c.lineTo(x + 116, 111);
          c.fillStyle = '#291c35';
          c.fill();
          c.strokeStyle = gold;
          c.lineWidth = 6;
          c.stroke();
          star(c, x + 64, -28, 22, gold);
        }
        c.restore();
      } else {
        for (let y = 0; y <= h; y += 64)
          for (let x = -64; x <= 64; x += 64) {
            star(c, x, y, 31, '#00000029');
            star(c, x, y, 20, '#ffd98e22');
            star(c, x, y, 8, '#00000044');
          }
        c.save();
        c.translate(0, 176);
        star(c, 0, 0, 99, ink);
        star(c, 0, 0, 94, gold);
        star(c, 0, 0, 88, silks[i]);
        c.scale(0.78, 0.78);
        crest(c, i);
        c.restore();
        for (const y of [335, 402]) {
          c.beginPath();
          c.moveTo(-69, y + 43);
          c.lineTo(0, y);
          c.lineTo(69, y + 43);
          c.lineWidth = 26;
          c.strokeStyle = ink;
          c.stroke();
          c.lineWidth = 16;
          c.strokeStyle = i === 2 ? gold : ivory;
          c.stroke();
        }
      }
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        for (const [x, width, color] of [
          [99, 29, ink],
          [99, 4, gold],
          [121, 5, ivory],
        ]) {
          c.fillStyle = color;
          c.fillRect(x, 0, width, h);
        }
        for (let y = 0; y < h; y += 32) {
          star(c, 112, y + 16, 10, gold, 4);
          star(c, 112, y + 16, 5, ivory, 4);
        }
        c.restore();
      }
      c.restore();
    }
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = '#130b2842';
      c.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 4) {
      c.fillStyle = '#ffeab423';
      c.fillRect(x, 0, 1, h);
    }
  });
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.74, emissiveMap: map, emissive: 0x565048 });
}

function standards(scene, cloth) {
  const root = group(scene);
  for (const s of [-1, 1]) {
    const p = group(root, 3.42 * s, 0, 0);
    const tint = s < 0 ? jade : ruby;
    cyl(p, oak, 0, 1.36, 0, 0.059, 0.095, 2.72, 8);
    cyl(p, lapis, 0, 0.37, 0, 0.13, 0.21, 0.74, 8);
    ceramicBand(p, 0.31, 0.2, 0.28, 8);
    for (const y of [0.1, 0.65, 1.15, 2.57]) cyl(p, brass, 0, y, 0, 0.14, 0.18, 0.09, 8);
    ball(p, brass, 0, 2.76, 0, 0.12, 0.22, 0.12, 8);
    box(p, brass, -s * 0.29, 2.55, 0, 1.28, 0.066, 0.066);
    box(p, tint, -s * 0.29, 1.87, 0.055, 1.07, 1.31, 0.065);
    panel(p, 2, -s * 0.29, 1.32, 0.098, 1.06, 0.19);
    const face = new T.PlaneGeometry(1.07, 1.07);
    const uv = face.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, (uv.getX(k) + (s < 0 ? 0 : 2)) / 4, (208 + uv.getY(k) * 256) / 512);
    mesh(p, face, cloth, -s * 0.29, 1.97, 0.1);
    for (let k = -3; k <= 3; k++)
      cyl(p, k % 2 ? brass : lime, -s * 0.29 + k * 0.15, 1.13, 0.07, 0.018, 0.048, 0.19, 6);
    mosaic(p, 0, 0.84, 0.11, 0.21);
  }
  return bake(root);
}

// A bounded strip of tessellated road. Keeping the topology, UVs and normals
// in the same buffers avoids allocating a new mesh for every straight.
const span = 224;
// Separate the cloth leaves with recessed stone, timber or İznik inlays.
// Duplicate the seam vertices so the UVs never cross atlas boundaries.
const strips = [
  [-3.38, -3.38, -3.3],
  [-3.3, -2.2, -1.92, -1.64, -1.39, -1.28],
  [-0.92, -0.76, -0.56, -0.28, 0, 0.28, 0.56, 0.76, 0.92],
  [1.28, 1.39, 1.64, 1.92, 2.2, 3.3],
  [3.3, 3.38, 3.38],
  [-1.28, -1.22, -0.98, -0.92],
  [0.92, 0.98, 1.22, 1.28],
];
const trims = [2, 8, 2, 8, 11, 9, 11, 8, 8, 2];
const swatches = new Map();
function swatch(zone) {
  const id = trims[zone];
  if (!swatches.has(id)) {
    const uv = facing(id, 1, 1, 1).attributes.uv;
    swatches.set(id, [uv.getX(0), uv.getY(0), uv.getX(2) - uv.getX(0), uv.getY(2) - uv.getY(0)]);
  }
  return swatches.get(id);
}

function bridge(scene, cloth) {
  const geo = new T.BufferGeometry();
  const width = strips.flat().length;
  const position = new T.BufferAttribute(new Float32Array((span + 1) * width * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array((span + 1) * width * 2), 2);
  const faces = [[], []];
  for (let j = 0; j < span; j++) {
    let k = j * width;
    for (const [s, xs] of strips.entries()) {
      for (let i = 1; i < xs.length; i++, k++)
        faces[s < 5 ? 0 : 1].push(k, k + 1, k + width, k + width, k + 1, k + 1 + width);
      k++;
    }
  }
  geo.setIndex(faces[0].concat(faces[1]));
  const stride = faces.map((f) => f.length / span);
  geo.addGroup(0, 0, 0);
  geo.addGroup(faces[0].length, 0, 1);
  geo.setAttribute('position', position);
  geo.setAttribute('uv', uv);
  const road = new T.Mesh(geo, [cloth, textile].map(floorMaterial));
  road.receiveShadow = true;
  scene.add(road);
  road.visible = false;
  road.frustumCulled = false;
  let last, origin, lift;
  return (sim, b, local) => {
    road.visible = !!b;
    if (!b) return;
    // Give submerged embroidery its colour back under the teal lamps.
    road.material[0].emissive.setHex(b.zone === 4 ? 0xa7a5a1 : 0x565048);
    const from = Math.max(Math.floor(b.gate) - 5, Math.floor(sim.distance / 24) * 24 - 12);
    if (last !== b || origin !== from || lift !== b.lift) {
      last = b;
      origin = from;
      lift = b.lift;
      const length = Math.min(span, b.merge - from);
      const rows = Math.ceil(length);
      const [u0, v0, du, dv] = swatch(b.zone);
      let k = 0;
      for (let j = 0; j <= rows; j++) {
        const at = from + Math.min(j, length);
        const base = elevation(sim, at);
        for (let s = 0; s < strips.length; s++) {
          const xs = strips[s];
          for (let i = 0; i < xs.length; i++, k++) {
            const x = xs[i],
              t = (x - xs[0]) / (xs.at(-1) - xs[0]);
            let h = branchSurface(b, at, x) + 0.031;
            let u,
              v = (at - b.gate) / 4.4 + 0.65625;
            if (s === 0 || s === 4) {
              const bottom = s === 0 ? i === 0 : i === 2;
              if (bottom) h = -0.08;
              else if (Math.abs(x) > 3.3) h += 0.062;
              u = bottom ? 0.998 : Math.abs(x) > 3.3 ? 0.752 : 0.768;
            } else if (s < 4) {
              u = (s - 1 + 0.002 + 0.996 * t) / 4;
            } else {
              if (i === 1 || i === 2) h = Math.max(0.024, h - 0.082);
              u = u0 + du * (0.32 + 0.36 * t);
              v = v0 + dv * Math.abs((at % 2) - 1);
            }
            position.setXYZ(k, x, base + h, from - at);
            uv.setXY(k, u, v);
          }
        }
      }
      // Make the first unused row degenerate for normal generation.
      if (rows < span) position.array.copyWithin(k * 3, (k - width) * 3, k * 3);
      for (const g of geo.groups) g.count = rows * stride[g.materialIndex];
      position.needsUpdate = uv.needsUpdate = true;
      geo.computeVertexNormals();
    }
    const p = local(from, 0);
    road.position.set(p.x, -local.floor, p.z);
    road.rotation.y = p.yaw;
  };
}

export function branchArt(scene) {
  const cloth = silk();
  const flags = standards(scene, cloth);
  lightActor(flags);
  const seal = glow(flags, 0x6bdfff, 0, 0.22, 0, 1.95);
  const draw = bridge(scene, cloth);
  flags.visible = false;
  return (sim, local, time, home = 0) => {
    const b =
      home < 0.01 &&
      sim.branches?.find(
        (item) => item.gate - 5 < sim.distance + sight(sim.speed) && item.merge > sim.distance - 10,
      );
    draw(sim, b, local);
    flags.visible = !!b && sim.distance < b.gate + 12;
    if (!flags.visible) return;
    const p = local(b.gate, 0);
    flags.position.set(p.x, elevation(sim, b.gate) - local.floor, p.z);
    flags.rotation.y = p.yaw;
    seal.material.opacity = (b.armed ? 0.8 : 0.35) + 0.18 * Math.sin(time * 6);
  };
}
