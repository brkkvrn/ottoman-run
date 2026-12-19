import { makeAtlas, coords } from './atlas.js';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { applyPose } from '../src/motion.js';
import { slippers } from './slippers.js';

// Cross-sections traced in the 2720 x 1536 reference sheet. Front centre 552,
// back centre 2172. Depth bounds use the side elevation (1360 faces left).
const unit = 0.00204;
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
  function loft(rows, skin, part, steps = 24) {
    bake(part, rows);
    if (['arm', 'face', 'ear', 'nose', 'hand', 'brow'].includes(part)) rows = rounded(rows);
    const size = 2 * steps + 1;
    for (let j = 0; j < rows.length; j++) {
      const [y0, rx, zFront, zBack, cx = 0, slope = 0] = rows[j];
      const first = verts.length / 3;
      const v =
        part === 'arm' ? j / (rows.length - 1) : (y0 - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]);
      for (let k = 0; k < size; k++) {
        const u = k / (size - 1),
          a = Math.PI * 2 * (u - 0.25);
        const x = cx + rx * Math.sin(a),
          y = y0 + slope * Math.sin(a);
        const z = (zFront + zBack + (zFront - zBack) * Math.cos(a)) * 0.5;
        verts.push(...point(x, y, z).toArray());
        uv.push(...coords(part, u, v));
        const [b1, b2 = 0, w = 0] = typeof skin === 'function' ? skin(y, x, j) : [skin];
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
    [282, 77, 86, -99],
    [304, 82, 89, -112],
    [326, 88, 94, -115],
    [346, 96, 100, -112],
    [380, 100, 102, -102],
    [411, 101, 101, -112],
    [434, 96, 108, -125],
    [453, 90, 110, -117],
    [470, 76, 99, -65],
    [488, 44, 72, 2],
    [495, 0.1, 42, 41],
  ];
  loft(headRows, neck, 'face', 32);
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
      [202, 1, -17, -19, 60],
      [216, 3, -15, -22, 71],
      [239, 6, -13, -25, 84],
      [254, 6, -14, -28, 89],
      [278, 14, -12, -38, 106],
      [295, 18, -18, -48, 118],
      [301, 0.1, -32, -33, 120],
    ],
    tassel,
    'tassel',
    10,
  );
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
    const whisker = [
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
    ];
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
  loft(
    [
      [308, 1, 103, 102],
      [311, 14, 123, 88],
      [321, 26, 139, 81],
      [336, 36, 148, 82],
      [351, 29, 141, 88],
      [362, 14, 126, 98],
      [365, 1, 110, 109],
    ],
    neck,
    'nose',
    18,
  );
  const jacket = [
    [390, 1, 0, -2],
    [408, 101, 76, -122],
    [433, 124, 95, -144],
    [454, 169, 123, -166],
    [477, 205, 139, -180],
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
  loft(jacket, blend(spine, hip, 710, 855), 'vest', 36);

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
    const sleeve = [
      [472, 0.1, 2, 0, 162],
      [484, 46, 55, -62, 203],
      [518, 86, 90, -97, 218],
      [565, 98, 100, -106, 239],
      [621, 94, 101, -107, 268],
      [664, 86, 93, -97, 292, -23],
      [687, 94, 99, -104, 304, -43],
      [707, 96, 100, -103, 310, -47],
      [726, 92, 92, -93, 320, -48],
      [735, 70, 71, -72, 324, -35],
      [751, 68, 69, -72, 333, -31],
      [781, 72, 75, -74, 348, -25],
      [820, 66, 71, -68, 372, -15],
      [860, 53, 56, -58, 396, -9],
      [893, 48, 55, -58, 412],
      [931, 59, 53, -56, 418],
      [964, 58, 50, -53, 419],
      [998, 25, 38, -42, 439],
      [1003, 0.1, 1, 0, 439],
    ];
    loft(
      sleeve.map(([y, w, f, b, x, d = 0]) => [y, w, f, b, x * s, d * s]),
      (y) =>
        y < 575
          ? blend(shoulder, arm, 462, 575)(y)
          : y < 847
            ? blend(arm, elbow, 658, 811)(y)
            : blend(elbow, hand, 853, 930)(y),
      'arm',
      24,
    );
    loft(
      [
        [907, 1, 25, 24, 397 * s],
        [925, 24, 48, -3, 390 * s],
        [954, 21, 54, 8, 373 * s],
        [979, 18, 54, 17, 368 * s],
        [992, 0.1, 38, 37, 370 * s],
      ],
      hand,
      'hand',
      12,
    );
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 20,
        x = (438 + u * 0.33) * s;
      loft(
        [
          [949, 0.1, u + 1, u, x],
          [977, 21, u + 15, u - 15, x],
          [1011, 19, u + 13, u - 13, x + 3 * s],
          [1036 - i * 4, 14, u + 11, u - 11, x - 6 * s],
          [1046 - i * 4, 0.1, u + 1, u, x - 12 * s],
        ],
        hand,
        'hand',
        10,
      );
    }

    // The top ring is a common waistband. The two halves share a centre
    // seam with identical weights before separating at the crotch.
    const pants = rounded([
      [919, 87, 139, -142, 116],
      [949, 104, 181, -169, 117],
      [977, 119, 202, -190, 119],
      [1003, 125, 207, -199, 124],
      [1030, 128, 202, -195, 125],
      [1060, 131, 195, -187, 125],
      [1098, 130, 175, -174, 126],
      [1130, 122, 151, -158, 129],
      [1185, 112, 128, -138, 132],
      [1211, 103, 116, -128, 133],
      [1233, 88, 98, -106, 133],
      [1250, 76, 84, -91, 133],
      [1261, 60, 67, -72, 132],
      [1270, 49, 57, -56, 132],
      [1296, 43, 49, -48, 131],
      [1302, 40, 47, -45, 131],
      [1314, 39, 47, -45, 131],
      [1339, 38, 45, -43, 131],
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
        const kneeW = T.MathUtils.smoothstep(y, 1080, 1246);
        const strideW =
          T.MathUtils.smoothstep(y, 960 + 26 * rim, 1116 + 67 * rim) *
          T.MathUtils.lerp(1, spread, inside);
        const ankle = T.MathUtils.smoothstep(y, 1275, 1324);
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
  g.addGroup(0, bodyCount, 0);
  g.addGroup(bodyCount, indices.length - bodyCount, 1);
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (const [a, b] of seams) {
    const normal = new T.Vector3()
      .fromBufferAttribute(n, a)
      .add(new T.Vector3().fromBufferAttribute(n, b))
      .normalize();
    n.setXYZ(a, ...normal.toArray());
    n.setXYZ(b, ...normal.toArray());
  }
  const mesh = new T.SkinnedMesh(g, [
    new T.MeshStandardMaterial({ name: 'Cloth', map, roughness: 0.92, side: T.DoubleSide }),
    new T.MeshStandardMaterial({
      name: 'Leather',
      vertexColors: true,
      roughness: 0.53,
      side: T.DoubleSide,
    }),
  ]);
  mesh.name = 'Costume';
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  const animations = [];
  for (const [name, duration] of [
    ['Idle', 3],
    ['Run', 0.62],
    ['Jump', 0.8],
    ['Slide', 0.82],
  ]) {
    const original = bones.map((b) => b.position.clone()),
      frames = name === 'Run' ? 120 : name === 'Slide' ? 96 : 48;
    const keys = bones.map(() => []),
      pos = [],
      times = [];
    for (let i = 0; i <= frames; i++) {
      const t = i / frames,
        w = t * Math.PI * 2,
        air = name === 'Jump' ? Math.sin(Math.PI * t) : 0;
      const slide = name === 'Slide' ? T.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.2) : 0;
      const front = name === 'Run' ? 0 : 1;
      applyPose(root, front, w, air, slide, 0, 0, w);
      times.push(t * duration);
      bones.forEach((b, k) => keys[k].push(...b.quaternion.toArray()));
      pos.push(...bones[0].position.toArray());
    }
    animations.push(
      new T.AnimationClip(name, duration, [
        new T.VectorKeyframeTrack('Hips.position', times, pos),
        ...bones.map((b, k) => new T.QuaternionKeyframeTrack(b.name + '.quaternion', times, keys[k])),
      ]),
    );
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
  return { data, triangles: indices.length / 3, bones: bones.length };
}
