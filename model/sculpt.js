import {
  makeAtlas,
  coords,
  armhole,
  jacketV,
  collarGuide,
  lapelX,
  jacketHeight,
  neckDrop,
} from './atlas.js';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { applyPose } from '../src/motion.js';
import { slippers } from './slippers.js';

import { parts } from './parts.js';
import { perform } from './performance.js';

// Cross-sections traced in the 2720 x 1536 reference sheet. Front centre 552,
// back centre 2172. Depth bounds use the side elevation (1360 faces left).
const unit = 0.00204;
// Compress only the nape and the soft tissue under the jaw. The shirt stays
// at its fitted height, and the face and hat move down together.
const neckShortening = 12;
const headDrop = neckDrop + neckShortening;
function point(x, y, z) {
  return new T.Vector3(x, 1404 - y, z).multiplyScalar(unit);
}
export async function sculpt(url) {
  const source = await new T.TextureLoader().loadAsync(url);
  const { map, bake } = makeAtlas(source.image);
  bake('whisker', [
    [0, 1],
    [1, 1],
  ]);
  const root = new T.Group();
  root.name = 'PalaRiza';
  const bones = [],
    pivots = [];
  function bone(name, parent, x, y, z = 0) {
    const b = new T.Bone();
    b.name = name;
    const v = point(x, y, z);
    b.position.copy(v);
    if (parent !== null) b.position.sub(pivots[parent]);
    (parent === null ? root : bones[parent]).add(b);
    pivots.push(v);
    bones.push(b);
    return bones.length - 1;
  }
  const hip = bone('Hips', null, 0, 877),
    spine = bone('Spine', hip, 0, 816),
    neck = bone('Head', spine, 0, 447, 6),
    tassel = bone('Tassel', neck, 76, 237, -16);
  const labels = [],
    handRoots = [];
  const verts = [],
    uv = [],
    indices = [],
    joints = [],
    weights = [],
    seams = [];

  // Insert a rounded intermediate ring while keeping the original UV landmarks.
  function rounded(rows) {
    return rows.flatMap((lo, i) => {
      const hi = rows[i + 1];
      if (!hi) return [lo];
      const before = rows[i - 1] || lo,
        after = rows[i + 2] || hi;
      const mid = lo.map((v, k) =>
        T.MathUtils.clamp(
          (9 * (v + hi[k]) - before[k] - after[k]) / 16,
          Math.min(v, hi[k]),
          Math.max(v, hi[k]),
        ),
      );
      return [lo, mid];
    });
  }
  // Each section wraps a single continuous UV island around the full limb.
  function loft(rows, skin, part, steps = 24, island = part) {
    bake(island, rows);
    const mirrorHand = part === 'hand' && rows[0][4] < 0;
    if (['arm', 'face', 'ear', 'brow', 'vest'].includes(part) || (part === 'hand' && steps > 10))
      rows = rounded(rows);
    const size = 2 * steps + 1;
    for (let j = 0; j < rows.length; j++) {
      const [y0, rx, zFront, zBack, cx = 0, slope = 0] = rows[j];
      const first = verts.length / 3;
      const v =
        part === 'arm' ? j / (rows.length - 1) : (y0 - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]);
      for (let k = 0; k < size; k++) {
        const t = k / (size - 1);
        // Concentrate the face samples around the nose and the eyes.
        const u =
          part === 'face'
            ? t + 0.04 * Math.sin(4 * Math.PI * t) * (1 - T.MathUtils.smoothstep(y0, 374, 500))
            : t;
        const a = Math.PI * 2 * (u - 0.25 + (mirrorHand ? 0.5 : 0));
        let x = cx + rx * Math.sin(a);
        let y = y0 + slope * Math.sin(a);
        // The final head ring and first jacket ring coincide on the neckline.
        const d = Math.max(0, Math.cos(a));
        const rise = 16 + 48 * d * d * (2 - d);
        if (part === 'face') {
          const top = 16 + 48 * T.MathUtils.smoothstep(d, 0.05, 0.9);
          const contour = T.MathUtils.lerp(top, rise, T.MathUtils.smoothstep(y0, 425, 500));
          y -= (64 - contour) * Math.max(0, (y0 - 372) / 128);
        }
        let z = (zFront + zBack + (zFront - zBack) * Math.cos(a)) * 0.5;
        // Carry the cheeks into a broad, rounded chin. Keep the sampled
        // portrait attached to the same vertices, including its beard shadow.
        if (part === 'face' && y0 > 380) {
          const { smoothstep: smooth } = T.MathUtils;
          const width = smooth(y0, 380 + 31 * smooth(d, 0.48, 0.77), 451) * (1 - smooth(y0, 451, 500));
          const pad = smooth(y0, 411, 449) * (1 - smooth(y0, 458, 500));
          x *= 1 + width * (0.084 * smooth(Math.cos(a), -0.57, 0.48) + 0.102 * smooth(d, 0, 0.82));
          y += pad * d * (2 + 18 * (1 - d));
          z += 4 * pad * d * d;
        }
        // Build the bridge, tip and cheeks in a single grid. A separate bulb
        // cuts through the painted nose and leaves a second outline in profile.
        if (part === 'face' && Math.cos(a) > 0) {
          const bridge = Math.exp(-((x / 14) ** 2 + ((y - 310) / 21) ** 2));
          const r2 = (x / 38) ** 2 + ((y - 337) / (y < 337 ? 32 : 29)) ** 2;
          const bulb = Math.sqrt(Math.max(0, 1 - r2)) * (1 - T.MathUtils.smoothstep(r2, 0.75, 1));
          const ocular = Math.exp(-(((Math.abs(x) - 30) / 17) ** 2 + ((y - 300) / 14) ** 2));
          z += 51 * bulb + 10 * bridge + 2.6 * ocular;
        }
        // Inset only the jacket panels. The exposed shirt has no hem across the belly.
        if (part === 'vest') {
          const front = T.MathUtils.smoothstep(Math.cos(a), 0.62, 0.9);
          y = jacketHeight(y0, d);
          const inset =
            front * T.MathUtils.smoothstep(y, 760, 786) * (1 - T.MathUtils.smoothstep(y, 815, 845));
          const belly = 237 - 0.0028 * (y - 807) ** 2;
          z += inset * (belly - zFront);
          x += inset * (245 - rx) * Math.sin(a);
        }
        const neckBlend = part === 'face' ? T.MathUtils.smoothstep(y0, 397 + 56 * d * d, 500) : 0;
        labels[verts.length / 3] = part;
        if (island === 'finger' || island === 'thumb') {
          const thumb = island === 'thumb';
          const fade = 1 - T.MathUtils.smoothstep(y, thumb ? 925 : 962, thumb ? 947 : 983);
          if (fade)
            handRoots.push([
              verts.length / 3,
              (x - Math.sign(x) * (thumb ? 418 : 426)) / 35,
              z / 57,
              fade,
            ]);
        }
        verts.push(...point(x, y - neckShortening * neckBlend, z).toArray());
        uv.push(...coords(island, mirrorHand ? 1 - u : u, part === 'vest' ? jacketV(v) : v));
        const [b1, b2 = 0, w = 0] = typeof skin === 'function' ? skin(y, x, j, z) : [skin];
        joints.push(b1, b2, 0, 0);
        weights.push(1 - w, w, 0, 0);
        const i = first + k;
        if (j && k) indices.push(i - size - 1, i - 1, i - size, i - size, i - 1, i);
      }
      seams.push([first, first + size - 1]);
    }
  }
  const blend = (a, b, start, end) => (y) => [a, b, T.MathUtils.smoothstep(y, start, end)];
  const headRows = [
    [218, 0.1, 12, 11],
    [233, 49, 56, -57],
    [254, 64, 75, -74],
    [272, 73, 83, -89],
    [282, 77, 86, -99],
    [288, 78, 87, -103],
    [295, 80, 88, -108],
    [304, 82, 89, -112],
    [311, 84, 90, -113],
    [318, 86, 92, -114],
    [326, 88, 94, -115],
    [336, 92, 97, -114],
    [346, 96, 100, -112],
    [353, 97, 101, -110],
    [359, 98, 101, -108],
    [365, 99, 102, -106],
    [370, 99, 102, -104],
    [380, 100, 102, -102],
    [411, 97, 101, -107],
    [434, 94, 112, -110],
    [453, 89, 116, -111],
    [466, 85, 112, -112],
    [475, 83, 101, -113],
    [483, 81, 85, -114],
    [489, 80, 73, -116],
    [495, 79, 65, -118],
    [500, 79, 62, -121],
  ];
  loft(
    headRows,
    (y, x, j, z) => {
      const f = T.MathUtils.smoothstep(z, -20, 69);
      return blend(neck, spine, 355 + 94 * f, 435 + 65 * f)(y);
    },
    'face',
    36,
  );
  const neckline = verts.length / 3 - 73;
  // A thin curved crease clears the skin only at the end of a blink.
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 16; i++) {
      const t = i / 8 - 1,
        x = s * (30 + 16 * t),
        y = 304 - 3 * t * t;
      const z =
        89 -
        100 * (1 - Math.sqrt(1 - (x / 82) ** 2)) +
        2.6 * Math.exp(-t * t) +
        10 * Math.exp(-((x / 14) ** 2 + ((y - 310) / 21) ** 2)) -
        2.6;
      const k = verts.length / 3;
      for (const side of [-1, 1]) {
        labels[verts.length / 3] = 'crease';
        verts.push(...point(x, y + side * (0.15 + 1.05 * (1 - t * t)), z).toArray());
        uv.push(...coords('whisker', i / 16, 0.4));
        joints.push(neck, 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  // Independent hair volume wraps around the temples and the nape.
  loft(
    [
      [229, 0.1, -25, -26],
      [242, 62, 21, -87],
      [267, 81, 28, -113],
      [295, 88, 26, -127],
      [321, 91, 14, -129],
      [349, 90, 2, -121],
      [367, 74, -39, -115],
      [374, 35, -69, -101],
      [377, 1, -86, -87],
    ],
    neck,
    'hair',
    26,
  );
  function lock(x, y, z, w, h, d) {
    const rows = Array.from({ length: 9 }, (_, i) => {
      const phase = (Math.PI * i) / 8,
        r = Math.max(0.006, Math.sin(phase));
      return [y - h * Math.cos(phase), w * r, z + d * r, z - d * r, x];
    });
    loft(rows, neck, 'hair', 8);
  }
  for (let j = 0; j < 11; j++) {
    const a = (j - 5) * 0.286;
    lock(
      78 * Math.sin(a),
      339 + 13 * Math.cos(a) + 3 * Math.cos(j * 4),
      -31 - 76 * Math.cos(a),
      18,
      21,
      18,
    );
  }
  for (const sign of [-1, 1]) {
    lock(sign * 72, 279, 5, 17, 24, 36);
    lock(sign * 73, 283, -11, 20, 28, 32);
    lock(sign * 80, 305, 26, 13, 24, 20);
    lock(sign * 84, 335, 34, 11, 22, 14);
  }
  loft(
    [
      [182, 1, -20, -21, 11],
      [185, 32, 28, -76, 12],
      [196, 51, 50, -101, 13],
      [205, 55, 57, -108, 13],
      [247, 73, 82, -119, 4],
      [263, 81, 89, -125, 2, 4],
      [266, 81, 89, -125, 2, 4],
      [270, 69, 68, -106],
      [289, 0.1, -12, -13],
    ],
    neck,
    'fez',
    24,
  );
  loft(
    [
      [200, 1, -17, -19, 58],
      [216, 3, -15, -22, 71],
      [235, 4, -14, -24, 82],
      [240, 7, -12, -26, 85],
      [248, 6, -13, -25, 88],
      [252, 2, -17, -21, 90],
    ],
    tassel,
    'tassel',
    10,
  );
  // Strands flare from the same knot so the tassel stays attached on a turn.
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * Math.PI) / 9;
    const strand = Array.from({ length: 7 }, (_, j) => {
      const t = j / 6,
        width = 1 + 13 * t,
        r = 2.6 + 1.7 * t;
      const x = 87 + 36 * t ** 1.5 + Math.cos(a) * width;
      const z = -19 - 12 * t + Math.sin(a) * width;
      return [245 + 52 * t - 7 * t * Math.cos(a), r, z + r, z - r, x];
    });
    loft(strand, tassel, 'tassel', 4);
  }
  for (let s of [-1, 1]) {
    // Ears, eyebrows, cheeks and the two curled halves of the moustache.
    loft(
      [
        [301, 1, 0, -2, 91 * s],
        [306, 11, 15, -17, 95 * s],
        [313, 14, 19, -21, 96 * s],
        [326, 15, 20, -21, 96 * s],
        [337, 13, 17, -17, 96 * s],
        [345, 11, 13, -14, 95 * s],
        [351, 1, 0, -1, 92 * s],
      ],
      neck,
      'ear',
      16,
    );
    loft(
      [
        [246, 0.1, 81, 80, 23 * s],
        [251, 12, 89, 66, 24 * s],
        [261, 22, 99, 58, 29 * s],
        [269, 19, 93, 63, 32 * s],
        [275, 0.1, 72, 71, 48 * s],
      ],
      neck,
      'brow',
      12,
    );
    const whisker = rounded([
      [0, 360, 11, 116],
      [15, 363, 21, 117],
      [37, 365, 24, 116],
      [60, 370, 23, 110],
      [82, 387, 23, 100],
      [107, 398, 20, 87],
      [128, 398, 15, 75],
      [148, 387, 9, 68],
      [163, 367, 5, 68],
      [163, 344, 0.2, 73],
    ]);
    // Sweep the whiskers along a curved centreline.
    const start = verts.length / 3,
      N = 16;
    for (let i = 0; i < whisker.length; i++) {
      const [x, y, r, z] = whisker[i],
        prev = whisker[Math.max(i - 1, 0)],
        next = whisker[Math.min(i + 1, whisker.length - 1)];
      const a = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      for (let j = 0; j <= N; j++) {
        const theta = (j * 2 * Math.PI) / N,
          d = r * Math.cos(theta);
        const xx = x - d * Math.sin(a),
          yy = y + d * Math.cos(a);
        labels[verts.length / 3] = 'whisker';
        verts.push(...point(s * xx, yy, z + r * Math.sin(theta)).toArray());
        uv.push(...coords('whisker', i / (whisker.length - 1), j / N));
        joints.push(neck, 0, 0, 0);
        weights.push(1, 0, 0, 0);
        let k = start + i * (N + 1) + j;
        if (i && j) {
          let ids = [k - N - 2, k - 1, k, k - N - 2, k, k - N - 1];
          indices.push(...(s > 0 ? ids.reverse() : ids));
        }
      }
      const ring = start + i * (N + 1);
      seams.push([ring, ring + N]);
    }
  }

  // Move all of the head together without altering the shared bind pose.
  for (let i = 0; i < verts.length; i += 3) {
    verts[i + 1] += unit * (46 - headDrop);
    verts[i + 2] += unit * 13;
  }

  const jacket = [
    [390, 79, 75, -108],
    [400, 88, 76, -115],
    [414, 106, 83, -129],
    [433, 133, 95, -146],
    [454, 178, 113, -166],
    [477, 209, 139, -180],
    [530, 222, 163, -196],
    [615, 222, 182, -200],
    [706, 230, 218, -201],
    [760, 245, 232, -199],
    [787, 248, 236, -196],
    [798, 232, 228, -190],
    [826, 239, 235, -181],
    [845, 234, 230, -180],
    [854, 243, 239, -185],
    [884, 243, 241, -192],
    [912, 244, 236, -196],
    [939, 244, 224, -188],
    [950, 238, 217, -186],
    [980, 221, 200, -173],
    [995, 165, 183, -161],
    [1005, 1, 10, 9],
  ];
  const collar = verts.length / 3;
  const jacketSections = rounded(jacket.slice(0, 8)).slice(0, -1).concat(jacket.slice(7));
  loft(jacketSections, blend(spine, hip, 710, 855), 'vest', 36);
  // Sample the actual triangulated vest under the collar and the sleeve seams.
  const jacketRings = rounded(jacketSections);
  function jacketPoint(s, d, y) {
    const row = jacketRings.findIndex((r) => r[0] >= y) - 1;
    const v = (y - jacketRings[row][0]) / (jacketRings[row + 1][0] - jacketRings[row][0]);
    const u = ((90 + (s * Math.acos(d) * 180) / Math.PI + 360) % 360) / 5;
    const k = Math.floor(u),
      f = u - k;
    const i = collar + row * 73 + k;
    const p = (id) => new T.Vector3().fromArray(verts, id * 3);
    return f + v <= 1
      ? p(i)
          .multiplyScalar(1 - f - v)
          .addScaledVector(p(i + 1), f)
          .addScaledVector(p(i + 73), v)
      : p(i + 74)
          .multiplyScalar(f + v - 1)
          .addScaledVector(p(i + 1), 1 - v)
          .addScaledVector(p(i + 73), 1 - f);
  }
  function sleeveRoot(s, angle) {
    const d = armhole.offset + 0.86 * armhole.width * Math.cos(angle);
    const y = armhole.center - 0.86 * armhole.height * s * Math.sin(angle);
    return jacketPoint(s, d, y);
  }
  for (let k = 0; k < 73; k++) {
    seams.push([neckline + k, collar + k]);
    for (let j = 0; j < 4; j++) {
      joints[(neckline + k) * 4 + j] = joints[(collar + k) * 4 + j];
      weights[(neckline + k) * 4 + j] = weights[(collar + k) * 4 + j];
    }
  }

  // Inner and outer edges of the turnover, traced from the nape to each point.
  const collarPath = rounded(rounded(collarGuide));
  bake('collar', [
    [0, 1],
    [1, 1],
  ]);
  const folds = [0, 0.025, 0.065, 0.12, 0.22, 0.36, 0.5, 0.64, 0.78, 0.88, 0.935, 0.975, 1];
  const backEdge = [];
  // Invert the jacket projection at each height. A straight line in the UV
  // grid would kink where the shoulder flares out into the chest.
  function lapelPoint(s, d, y, t) {
    if (d <= 0.025) return jacketPoint(s, d, y);
    let lo = 0,
      hi = 1;
    for (let step = 0; step < 15; step++) {
      const mid = (lo + hi) / 2;
      const v = jacketPoint(s, mid, y);
      if ((s * v.x) / unit > lapelX(1404 - v.y / unit, t)) lo = mid;
      else hi = mid;
    }
    return jacketPoint(s, T.MathUtils.lerp(d, (lo + hi) / 2, T.MathUtils.smoothstep(d, 0.025, 0.34)), y);
  }
  for (const s of [-1, 1]) {
    const width = folds.length;
    for (let j = 0; j < collarPath.length + 2; j++) {
      const row = Math.min(j, collarPath.length - 1);
      const [inner, top, outer, bottom] = collarPath[row];
      const along = row / (collarPath.length - 1);
      const turn = T.MathUtils.smoothstep(along, 0.65, 1);
      folds.forEach((t, k) => {
        const d = T.MathUtils.lerp(inner, outer, t);
        const arch = Math.sin(Math.PI * t);
        const y = T.MathUtils.lerp(top, bottom, t) - 17 * arch * turn ** 3;
        const pos = lapelPoint(s, d, y, t);
        const normal = new T.Vector3(s * Math.sqrt(1 - d * d), 0.92 - 0.68 * turn, d).normalize();
        const bevel = T.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.075);
        const lift = (2.6 + turn * (2 + 3 * arch)) * bevel - 2 * (1 - bevel);
        pos.addScaledVector(normal, T.MathUtils.lerp(lift, -3, (j - row) * 0.5) * unit);
        if (j > row) pos.y -= unit * (j - row) * 1.5;
        const i = verts.length / 3;
        labels[i] = 'collar';
        verts.push(...pos.toArray());
        uv.push(...coords('collar', along, t));
        joints.push(spine, 0, 0, 0);
        weights.push(1, 0, 0, 0);
        if (!j) {
          if (s < 0) backEdge.push(i);
          else seams.push([backEdge[k], i]);
        }
        if (j && k) {
          const quad = [i - width - 1, i - width, i - 1, i - 1, i - width, i];
          indices.push(...(s > 0 ? quad.reverse() : quad));
        }
      });
    }
  }
  // Wrap the two sash ends back to the same knot, close to the abdomen.
  loft(
    [
      [874, 1, 174, 172, 146],
      [882, 27, 202, 147, 154],
      [899, 37, 214, 142, 156],
      [918, 39, 212, 140, 156],
      [943, 27, 199, 132, 157],
      [949, 2, 170, 166, 154],
    ],
    hip,
    'knot',
    16,
  );
  for (const sign of [-1, 1]) {
    const x = 151 + sign * 19,
      end = 1100 - sign * 15;
    loft(
      [
        [911, 10, 195, 172, 151],
        [933, 22, 201, 163, x],
        [979, 25, 197, 157, x + 4],
        [1031, 24, 194, 155, x + 6],
        [end - 21, 24, 183, 154, x + 8],
        [end, 26, 179, 154, x + 9],
        [end + 3, 1, 167, 166, x + 9],
      ],
      hip,
      'tail',
      12,
    );
  }
  const join = [];
  const feet = [];
  for (const s of [-1, 1]) {
    const side = s === 1 ? 'L' : 'R';
    const shoulder = bone('Clavicle' + side, spine, 96 * s, 490),
      arm = bone('UpperArm' + side, shoulder, 226 * s, 556),
      elbow = bone('Forearm' + side, arm, 329 * s, 738, 0),
      hand = bone('Hand' + side, elbow, 412 * s, 893);
    const leg = bone('Thigh' + side, hip, 124 * s, 972),
      knee = bone('Shin' + side, leg, 130 * s, 1163, 4),
      foot = bone('Foot' + side, knee, 131 * s, 1305),
      toe = bone('Toe' + side, foot, 151 * s, 1384, 104);
    feet.push({ s, foot, toe });
    // The sleeve begins under the vest seam. The cap follows the slope
    // of the shoulder before the fabric turns perpendicular at the cuff.
    const sleeve = [
      // centre height, half width, depth, offset, outer edge drop
      [561, 1, 85, 201, -86],
      [570, 5, 89, 210, -83],
      [579, 29, 92, 233, -78],
      [600, 48, 94, 251, -68],
      [629, 60, 95, 262, -49],
      [646, 72, 91, 274, -37],
      [658, 78, 85, 283, -31],
      [667, 87, 95, 288, -41],
      [684, 90, 98, 298, -46],
      [700, 88, 96, 307, -46],
      [709, 78, 86, 311, -42],
      [707, 63, 70, 309, -34],
      [699, 51, 57, 305, -27],
      [691, 0.2, 0.2, 301, 0],
    ].map(([y, w, r, x, drop]) => [y, w, r - 4, -r - 4, s * x, s * drop]);
    const cap = verts.length / 3;
    loft(
      sleeve,
      (y, x, j) =>
        j <= 3
          ? [spine, shoulder, T.MathUtils.smoothstep(j, 1, 3)]
          : [shoulder, arm, T.MathUtils.smoothstep(j, 3, 8)],
      'arm',
      20,
    );
    // Tuck the cloth under the piping and leave the sewn edge on the spine.
    for (let k = 0; k <= 40; k++) {
      const a = Math.PI * 2 * (k / 40 - 0.25);
      const start = sleeveRoot(s, a);
      const outer = (1 + s * Math.sin(a)) * 0.5;
      for (let j = 0; j <= 7; j++) {
        const idx = (cap + j * 41 + k) * 3;
        const p = new T.Vector3().fromArray(verts, idx);
        const edge = start.clone();
        edge.x += unit * s * (-4 + j * (6 + outer * 9));
        edge.y -= unit * j * (1 + outer * 3.5);
        p.lerp(edge, 1 - T.MathUtils.smoothstep(j, 1, 8)).toArray(verts, idx);
      }
    }

    // A rounded elbow underlaps the cuff. Blend at the wrist only, so the
    // elbow does not lose half its volume at the most flexed running pose.
    loft(
      [
        [669, 1, 1, -1, 292],
        [678, 43, 48, -48, 297],
        [698, 57, 63, -63, 308],
        [726, 60, 67, -67, 321],
        [752, 63, 70, -70, 335],
        [785, 63, 69, -69, 352],
        [820, 57, 63, -63, 371],
        [862, 47, 54, -54, 396],
        [891, 38, 45, -45, 411],
        [911, 39, 51, -49, 417],
        [932, 39, 58, -54, 422],
        [953, 35, 58, -55, 426],
        [967, 29, 54, -51, 428],
        [979, 16, 42, -39, 429],
        [981, 0.5, 1, -1, 429],
      ].map(([y, w, f, b, x]) => [
        y,
        w,
        f,
        b,
        x * s,
        -s * w * 0.54 * (1 - T.MathUtils.smoothstep(y, 808, 935)),
      ]),
      blend(elbow, hand, 850, 927),
      'hand',
      18,
    );
    loft(
      [
        [895, 1, 25, 24, 409 * s],
        [916, 24, 52, -4, 403 * s],
        [929, 25, 62, 7, 395 * s],
        [942, 21, 66, 18, 384 * s],
        [956, 17, 69, 32, 375 * s],
        [970, 16, 70, 37, 372 * s],
        [980, 12, 66, 40, 375 * s],
        [985, 6, 60, 47, 377 * s],
        [986, 0.4, 54, 53, 377 * s],
      ],
      hand,
      'hand',
      12,
      'thumb',
    );
    // Stagger the knuckles and curl each fingertip toward the palm.
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 26,
        x = 431 + u * 0.06;
      const tip = [1019, 1035, 1042, 1034][i];
      const w = i === 0 ? 0.85 : 1;
      const curl = [23, 20, 16, 11][i];
      loft(
        [
          [943, 1, u + 1, u, x],
          [957, 21, u + 15, u - 15, x + 2],
          [966, 22, u + 15, u - 15, x + 3],
          [980, 18, u + 13.5, u - 13.5, x + 4],
          [tip - 32, 16, u + 13, u - 13, x + 3],
          [tip - 25, 15.5, u + 12.5, u - 12.5, x + 1],
          [tip - 15, 14, u + 12, u - 12, x - curl * 0.38],
          [tip - 9, 13, u + 11.5, u - 11.5, x - curl * 0.69],
          [tip - 5, 11.6, u + 10, u - 10, x - curl * 0.82],
          [tip - 2, 8, u + 7, u - 7, x - curl * 0.91],
          [tip, 0.3, u + 0.5, u, x - curl * 0.97],
        ].map(([y, r, f, b, c]) => [y, r * w, u + (f - u) * w, u + (b - u) * w, c * s]),
        hand,
        'hand',
        10,
        'finger',
      );
    }

    // The top ring is a common waistband. The two halves share a centre
    // seam with identical weights before separating at the crotch.
    const pants = rounded([
      [919, 87, 139, -142, 116],
      [949, 104, 181, -169, 117],
      [977, 119, 200, -187, 119],
      [1003, 125, 205, -189, 124],
      [1030, 128, 202, -190, 125],
      [1060, 131, 191, -182, 125],
      [1098, 130, 169, -168, 126],
      [1130, 122, 146, -155, 129],
      [1185, 112, 124, -129, 132],
      [1211, 103, 116, -128, 133],
      [1233, 88, 98, -106, 133],
      [1250, 76, 84, -91, 133],
      [1261, 60, 67, -72, 132],
      [1270, 49, 57, -56, 132],
      [1291, 46, 51, -50, 131],
      [1297, 47, 52, -51, 131],
      [1301, 39, 44, -42, 131],
      [1316, 37, 41, -40, 131],
      [1341, 36, 41, -39, 131],
      [1350, 0.1, 1, 0, 131],
    ]);
    bake('pants', pants);
    const columns = 48;
    for (let j = 0; j < pants.length; j++) {
      const [y, r, f, b, cx] = pants[j],
        start = verts.length / 3;
      for (let i = 0; i <= columns; i++) {
        const t = i / columns,
          alpha = t * Math.PI * 2;
        const arc = Math.PI * T.MathUtils.clamp((t - 0.125) / 0.75, 0, 1);
        const spread = T.MathUtils.smoothstep(y, 1010, 1154);
        const inside = T.MathUtils.smoothstep(Math.cos(alpha), 0.25, 0.7);
        const dist = Math.min(t, 1 - t);
        const u = T.MathUtils.lerp((cx + r) * Math.sin(arc), cx - r * Math.cos(alpha), spread);
        const depth = T.MathUtils.lerp(Math.cos(arc) * Math.min(1, dist * 8), Math.sin(alpha), spread);
        const z = (f + b + (f - b) * depth) / 2;
        verts.push(...point(s * u, y, z).toArray());
        uv.push(...coords('pants', t, (y - 919) / (1350 - 919)));
        // The loose seat and waistband follow the pelvis. Delay the pull of
        // the thigh at the widest folds so they don't flip up over the sash.
        const rim = T.MathUtils.smoothstep(Math.abs(z), 70, 183);
        // Spread the compression over the cloth behind the knee.
        const rear = T.MathUtils.smoothstep(-z, 20, 128);
        const kneeW = T.MathUtils.smoothstep(y, 1080 - 17 * rear, 1246 + 10 * rear);
        const strideW =
          T.MathUtils.smoothstep(y, 960 + 32 * rim, 1116 + 85 * rim - 19 * rear) *
          T.MathUtils.lerp(1, spread, inside);
        const ankle = T.MathUtils.smoothstep(y, 1275, 1315);
        joints.push(hip, leg, knee, foot);
        weights.push(1 - strideW, strideW * (1 - kneeW), strideW * kneeW * (1 - ankle), ankle);
        if (i && j) {
          const a = start + i,
            c = a - columns - 1;
          const tri = [c - 1, a - 1, c, c, a - 1, a];
          indices.push(...(s > 0 ? tri : tri.reverse()));
        }
        if (y <= 1003 && (i === 6 || i === 42)) {
          if (s < 0) join.push(start + i);
          else seams.push([join.shift(), start + i]);
        }
      }
      seams.push([start, start + columns]);
    }
  }
  const { colors, bodyCount } = slippers({ verts, indices, uv, joints, weights, point, feet });
  const g = new T.BufferGeometry();
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));

  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  // Blend the separate digit roots into the broad plane of the palm.
  for (const [i, x, z, fade] of handRoots) {
    const normal = new T.Vector3().fromBufferAttribute(n, i);
    normal.lerp(new T.Vector3(x, 0, z).normalize(), fade * 0.92).normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }
  for (const [a, b] of seams) {
    const normal = new T.Vector3()
      .fromBufferAttribute(n, a)
      .add(new T.Vector3().fromBufferAttribute(n, b))
      .normalize();
    n.setXYZ(a, ...normal.toArray());
    n.setXYZ(b, ...normal.toArray());
  }
  const meshes = parts(g, labels, map, unit, bodyCount, headDrop);
  root.add(...meshes);
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);
  for (const mesh of meshes) mesh.bind(skeleton);
  const animations = [];
  for (const [name, duration] of [
    ['Idle', 6],
    ['Run', 0.62],
    ['Jump', 0.8],
    ['Slide', 0.82],
  ]) {
    const original = bones.map((b) => b.position.clone()),
      frames = name === 'Idle' ? 180 : name === 'Run' ? 120 : name === 'Slide' ? 96 : 48;
    const keys = bones.map(() => []),
      pos = [],
      times = [];
    const moving = meshes.filter((m) => m.morphTargetInfluences?.length);
    const shapes = moving.map(() => []);
    // Warm up the springs for two cycles before recording a seamless loop.
    for (let i = -2 * frames; i <= frames; i++) {
      const t = i < 0 ? ((i + 2 * frames) % frames) / frames : i / frames,
        w = t * Math.PI * 2,
        air = name === 'Jump' ? Math.sin(Math.PI * t) : 0;
      const slide = name === 'Slide' ? T.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.2) : 0;
      const front = name === 'Run' ? 0 : 1;
      const phase = name === 'Idle' ? 2 * w : w;
      applyPose(root, front, phase, air, slide, 0, 0, phase);
      perform(root, {
        clip: name,
        dt: duration / frames,
        t: (((i + 2 * frames) % frames) * duration) / frames,
        front,
        phase,
        air,
        slide,
      });
      if (i < 0) continue;
      moving.forEach((m, k) => shapes[k].push(...m.morphTargetInfluences));
      times.push(t * duration);
      bones.forEach((b, k) => keys[k].push(...b.quaternion.toArray()));
      pos.push(...bones[0].position.toArray());
    }
    animations.push(
      new T.AnimationClip(name, duration, [
        new T.VectorKeyframeTrack('Hips.position', times, pos),
        ...moving.map(
          (m, k) => new T.NumberKeyframeTrack(m.name + '.morphTargetInfluences', times, shapes[k]),
        ),
        ...bones.map((b, k) => new T.QuaternionKeyframeTrack(b.name + '.quaternion', times, keys[k])),
      ]),
    );
    moving.forEach((m) => m.morphTargetInfluences.fill(0));
    bones.forEach((b, k) => {
      b.position.copy(original[k]);
      b.quaternion.identity();
    });
  }
  const bytes = await new GLTFExporter().parseAsync(root, { binary: true, animations });
  const data = await new Promise((resolve) => {
    let reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(new Blob([bytes]));
  });
  const triangles = meshes.reduce((sum, m) => sum + m.geometry.index.count / 3, 0);
  return { data, triangles, bones: bones.length };
}
