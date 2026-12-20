import * as T from 'three';

// Local dimensions are in the same tracing units as the costume. The last turns
// upward at the toes. Each section is perpendicular to the bend, including the sole.
const sections = [
  // forward, half-width, bottom, thickness, angle
  [-73, 10, 6, 51, 0],
  [-70, 23, 3, 57, 0],
  [-65, 34, 2, 61, 0],
  [-57, 44, 1, 65, 0],
  [-44, 51, 0, 68, 0],
  [-24, 54, 0, 68, 0],
  [-5, 54, 0, 67, 0],
  [6, 54, 4, 63, 0],
  [25, 55, 5, 65, 0],
  [40, 58, 3, 71, 0],
  [51, 61, 1, 77, 0],
  [65, 65, 0, 77, 0],
  [78, 68, 0, 73, 0],
  [100, 72, 0, 63, 0],
  [121, 70, 0, 55, 0],
  [140, 65, 1, 48, 0.04],
  [157, 57, 3, 44, 0.16],
  [174, 47, 9, 40, 0.38],
  [189, 36, 18, 34, 0.65],
  [200, 26, 32, 27, 0.96],
  [206, 18, 48, 19, 1.28],
  [206.5, 17, 50, 18, 1.31],
  [208, 10, 65, 10, 1.58],
  [206, 4, 76, 4, 1.95],
  [204, 0.2, 80, 0.3, 2.16],
];
const garnet = 0x761927,
  wine = 0x420c19,
  edge = 0x9e312e,
  sole = 0x32161b,
  heel = 0x4a2220;
const gold = 0xedac39,
  shine = 0xffda79,
  shade = 0x91521c;
const profile = [
  // width, height, colour around the cross section from sole to instep
  [0, 0, sole],
  [0.32, 0, 0x38191a],
  [0.66, 0, 0x401d1c],
  [0.75, 0, 0x502625],
  [0.8, 0, 0x271017],
  [0.89, 0.013, sole],
  [0.966, 0.043, heel],
  [0.98, 0.093, heel],
  [0.98, 0.13, sole],
  [0.993, 0.158, shade],
  [1, 0.184, shine],
  [0.988, 0.213, gold],
  [0.975, 0.224, wine],
  [0.994, 0.32, wine],
  [1, 0.5, garnet],
  [0.97, 0.66, garnet],
  [0.883, 0.79, edge],
  [0.74, 0.88, garnet],
  [0.54, 0.95, garnet],
  [0.28, 0.986, garnet],
  [0, 1, garnet],
];
const loop = profile.concat(
  profile
    .slice(1, -1)
    .reverse()
    .map(([x, h, c]) => [-x, h, c]),
);

export function slippers({ verts, indices, uv, joints, weights, point, feet }) {
  const colors = new Array(verts.length).fill(1);
  const bodyCount = indices.length;
  let base;
  for (const { s, foot, toe } of feet) {
    const yaw = s * 0.195;
    function vertex(x, y, z, tint) {
      const p = point(
        131 * s + x * Math.cos(yaw) + z * Math.sin(yaw),
        1404 - y,
        z * Math.cos(yaw) - x * Math.sin(yaw),
      );
      verts.push(...p.toArray());
      uv.push(0, 0);
      // Align the flex line with the toe joint in skeleton space. This
      // keeps both edges of the angled sole planted as the heel rises.
      const forward = z * Math.cos(yaw) - x * Math.sin(yaw);
      const w = T.MathUtils.smoothstep(forward, 78, 137);
      weights.push(1 - w, w, 0, 0);
      joints.push(foot, toe, 0, 0);
      const color = new T.Color(tint);
      if (tint === garnet || tint === edge || tint === wine) {
        const fold = Math.sin(0.19 * z + 0.06 * x + 0.13 * y);
        color.multiplyScalar(1 + 0.069 * fold + 0.028 * Math.sin(0.41 * z - 0.24 * x));
      }
      colors.push(...color.toArray());
    }
    function sweep(rows, profile, fn, reverse = false) {
      base = verts.length / 3;
      const n = profile.length;
      rows.forEach((row, j) =>
        profile.forEach((p, i) => {
          fn(row, p, j, i);
          if (!j) return;
          const a = base + j * n + i,
            b = base + j * n + ((i + 1) % n);
          const tri = [a - n, b - n, a, a, b - n, b];
          indices.push(...(reverse ? tri.reverse() : tri));
        }),
      );
    }
    sweep(sections, loop, ([z, width, bottom, height, angle], [x, h, color], j) => {
      const tip = sections.length - 1 - j;
      if (tip <= 3) color = tip === 3 ? shade : tip === 2 ? gold : shine;
      vertex(
        x * width,
        bottom + h * height * Math.cos(angle),
        z - h * height * Math.sin(angle),
        color,
      );
    });
    // Bridge the heel and toe in horizontal strips so the welt and gold
    // piping keep their thickness and colour all the way round the shoe.
    for (const j of [0, sections.length - 1]) {
      const start = base + j * loop.length;
      const end = profile.length - 1;
      const first = profile.findIndex(([, h]) => h > 0);
      const connect = (a, b, c) => {
        const at = (i) => start + ((i + loop.length) % loop.length);
        indices.push(at(a), at(j ? b : c), at(j ? c : b));
      };
      for (let i = 0; i < first - 1; i++) {
        connect(i, i + 1, first);
        connect(-i, -first, -i - 1);
      }
      connect(0, first, -first);
      for (let i = first; i < end; i++) {
        connect(i, i + 1, -i);
        if (i + 1 < end) connect(-i, i + 1, -i - 1);
      }
    }
    // A rolled leather collar with raised gold piping around the ankle.
    const circle = Array.from({ length: 44 }, (_, i) => (i * Math.PI) / 22);
    const cuff = [
      [0.94, -43, wine],
      [1.13, -28, garnet],
      [1.1, -15, garnet],
      [1.08, -10, wine],
      [1.09, -9, shade],
      [1.105, -6, gold],
      [1.095, -3, shine],
      [1.07, -1, gold],
      [1.02, 0, shine],
      [0.97, -1, shade],
      [0.94, -3, wine],
      [0.79, -24, wine],
    ];
    sweep(cuff, circle, ([r, dy, c], a) => {
      const front = Math.max(0, Math.cos(a));
      vertex(
        41 * r * Math.sin(a),
        76 + dy + 15 * front ** 5 + 5 * Math.cos(2 * a),
        47 * r * Math.cos(a) + 2,
        c,
      );
    });
    // Short saddle stitches on the leather immediately above the welt.
    for (const side of [-1, 1]) {
      for (let i = 5; i <= 15; i++) {
        const lo = sections[i],
          hi = sections[i + 1];
        const k = verts.length / 3;
        for (const f of [0.24, 0.7]) {
          const [z, width, bottom, height, angle] = lo.map((v, j) => T.MathUtils.lerp(v, hi[j], f));
          for (const h of [0.296, 0.315]) {
            vertex(
              side * width * 1.004,
              bottom + height * h * Math.cos(angle),
              z - height * h * Math.sin(angle),
              0xba6941,
            );
          }
        }
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    // Embossed tulip following the instep.
    function heightAt(x, z) {
      const k = sections.findIndex((row) => row[0] >= z);
      const [a, w, start, h] = sections[k - 1],
        [b, v, end, d] = sections[k];
      const f = (z - a) / (b - a);
      const width = T.MathUtils.lerp(w, v, f);
      const t = Math.abs(x) / width;
      const kTop = profile.findIndex(([p], i) => i > profile.length - 5 && p <= t);
      const [p0, h0] = profile[kTop - 1],
        [p1, h1] = profile[kTop];
      const surface = T.MathUtils.lerp(h0, h1, (t - p0) / (p1 - p0));
      return T.MathUtils.lerp(start + h * surface, end + d * surface, f);
    }
    function inlay(rows) {
      const start = verts.length / 3;
      rows.forEach(([z, x, w], j) => {
        for (const i of [-1, 0, 1]) {
          const a = x + i * w;
          vertex(a, heightAt(a, z) + (i === 0 ? 2.3 : 1), z, i === 0 ? shine : gold);
        }
        if (!j) return;
        const a = start + 3 * j;
        for (let k = a; k < a + 2; k++) indices.push(k - 3, k, k - 2, k - 2, k, k + 1);
      });
    }
    inlay([
      [66, 0, 0.6],
      [77, 0, 1.1],
      [87, 0, 1.3],
      [96, 0, 4],
      [104, 0, 4],
      [118, 0, 0.1],
    ]);
    for (const side of [-1, 1]) {
      inlay([
        [87, 0, 0.2],
        [90, side * 6, 2],
        [97, side * 10, 2.6],
        [105, side * 13, 1.6],
        [113, side * 15, 0.1],
      ]);
      inlay([
        [74, 0, 0.1],
        [78, side * 7, 3],
        [83, side * 12, 2.5],
        [91, side * 18, 0.1],
      ]);
    }
  }
  return { colors, bodyCount };
}
