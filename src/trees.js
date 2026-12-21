import { T, group, mesh, cyl, compactScenery } from './shapes.js';

// Garden trees for Lale Bahçesi: a blossoming Judas tree (erguvan) with a
// forked trunk and a lumpy crown, and a slender cypress (selvi) built from
// stacked foliage tufts. Foliage uses faceted clumps so each tuft catches
// the light on its own planes instead of reading as one smooth balloon.

const bark = 0x5b3a2c,
  barkDark = 0x3f271f;
const blossom = [0xe0679c, 0xf08cbc, 0xc9457f, 0xf6a9cb, 0xd4568d];
const leaf = [0x5f8f3a, 0x739f45, 0x4e7c33];
const needle = [0x1f5a3e, 0x2a6b47, 0x184a35, 0x23603f];

const hash = (x, y, z, seed) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.13) * 43758.5453;
  return v - Math.floor(v);
};
const clumps = new Map();
// A rough, faceted ball. Duplicated corners get the same push, so the
// surface stays closed.
function clump(seed) {
  const key = compactScenery ? seed + 5 : seed;
  if (!clumps.has(key)) {
    const g = new T.IcosahedronGeometry(1, compactScenery ? 0 : 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const r = 0.78 + 0.36 * hash(Math.round(x * 1e3), Math.round(y * 1e3), Math.round(z * 1e3), seed);
      p.setXYZ(i, x * r, y * r * 0.92, z * r);
    }
    g.computeVertexNormals();
    clumps.set(key, g);
  }
  return clumps.get(key);
}
function tuft(p, color, x, y, z, w, h = w, seed = 0) {
  const m = mesh(p, clump(seed % 5), color, x, y, z);
  m.scale.set(w, h, w);
  // Turn freely about the vertical only, so tall tufts never tip over.
  m.rotation.set(0.18 * Math.sin(seed * 2.3), seed * 1.9, 0.18 * Math.cos(seed * 1.7));
  return m;
}
// A tapered limb between two points.
const up = new T.Vector3(0, 1, 0);
function limb(p, from, to, r0, r1) {
  const dir = new T.Vector3().subVectors(to, from);
  const m = cyl(p, bark, 0, 0, 0, r1, r0, dir.length(), 7);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(up, dir.normalize());
  return m;
}

export function erguvan(g, x, z, seed = 0, size = 1) {
  const t = group(g, x, 0, z);
  t.scale.setScalar(size);
  t.rotation.y = seed * 1.7;
  const v = (a, b, c) => new T.Vector3(a, b, c);
  // Root flare and a trunk that leans a little before it forks.
  cyl(t, barkDark, 0, 0.1, 0, 0.17, 0.3, 0.2, 9);
  limb(t, v(0, 0.15, 0), v(0.12, 1.45, 0.04), 0.19, 0.14);
  const fork = v(0.12, 1.45, 0.04);
  const arms = [
    [-0.95, 2.35, 0.2],
    [0.95, 2.25, -0.35],
    [0.25, 2.6, 0.85],
    [0.1, 2.75, -0.8],
    [0.15, 2.95, 0.05],
  ];
  arms.forEach(([ax, ay, az], i) => {
    const end = v(ax, ay, az);
    limb(t, fork, end, 0.1, 0.05);
    // A twig that carries the outer blossom.
    const twig = v(ax * 1.45, ay + 0.35, az * 1.45);
    limb(t, end, twig, 0.05, 0.025);
    // Blossom clusters around each branch end; darker underneath.
    for (let j = 0; j < 4; j++) {
      const a = j * 1.9 + i,
        r = 0.42 + 0.16 * ((j + i) % 3);
      const y = ay + 0.25 + 0.3 * Math.sin(a * 1.3);
      const shade = y < 2.5 ? blossom[2] : blossom[(i + j + seed) % blossom.length];
      tuft(t, shade, ax * 1.2 + Math.cos(a) * r, y, az * 1.2 + Math.sin(a) * r, 0.5 + 0.12 * ((j + seed) % 3), 0.42, i * 4 + j + seed);
    }
    // Young leaves peek through the blossom.
    tuft(t, leaf[i % leaf.length], ax * 0.9, ay + 0.05, az * 0.9, 0.34, 0.28, i + 11);
  });
  tuft(t, blossom[1], 0.1, 3.45, 0, 0.72, 0.55, seed + 3);
  tuft(t, blossom[3], -0.3, 3.2, 0.4, 0.5, 0.42, seed + 7);
  // Scatter faceted leaves among the roots, keeping their bases just above
  // the grass even on trees of different heights.
  for (let j = 0; j < (compactScenery ? 1 : 3); j++) {
    const positions = [], uv = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + 0.67*j;
      const r = .17 + 1.39*hash(i,j,2,seed);
      const cx = Math.cos(a)*r, cz = Math.sin(a)*r*.81;
      const y = .068 / size + .003*j + .002*Math.sin(i);
      const dx = .042*Math.cos(4*a), dz = .042*Math.sin(4*a);
      positions.push(cx+dx,y,cz+dz, cx-dx,y,cz-dz, cx-2.5*dz,y+.017,cz+2.5*dx);
      uv.push(0,0, 1,0, .5,1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    mesh(t, geo, blossom[1+j]);
  }
  return t;
}

export function selvi(g, x, y, z, height = 4.2, seed = 0, width = 1) {
  const t = group(g, x, y, z);
  t.rotation.y = seed;
  cyl(t, barkDark, 0, 0.22, 0, 0.06, 0.1, 0.44, 7);
  // Dense, overlapping tufts taper to a flame-shaped point. Each row
  // sits well inside the next so the column reads as one tree.
  const rows = 12;
  for (let i = 0; i < rows; i++) {
    const u = i / (rows - 1);
    const r = width * 0.6 * Math.sin(Math.PI * Math.min(0.5, 0.12 + 0.62 * (1 - u))) * (1.08 - 0.72 * u);
    const yy = 0.5 + u * height * 0.86;
    const n = u > 0.85 ? 1 : u > 0.55 ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const a = j * 2.1 + i * 1.3;
      const off = n === 1 ? 0 : r * 0.32;
      const color = needle[(i + j + seed) % needle.length];
      tuft(t, color, Math.cos(a) * off, yy, Math.sin(a) * off, Math.max(0.1, r * 0.82), (height / rows) * (u > 0.85 ? 1.7 : 1.45), i * 3 + j + seed);
    }
  }
  return t;
}
