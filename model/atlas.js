import * as T from 'three';

// Per-part cylindrical UV islands. The same periodic field is evaluated
// past both edges so that bilinear filtering and mipmaps see a continuous wrap.
const rects = {
  vest: [0, 0, 2048, 832],
  face: [0, 832, 1024, 448],
  fez: [1024, 832, 1024, 256],

  hair: [1024, 1088, 512, 192],
  ear: [1536, 1088, 256, 192],
  tassel: [1792, 1088, 256, 192],
  arm: [0, 1280, 640, 640],
  pants: [640, 1280, 768, 640],
  knot: [1408, 1280, 640, 320],
  tail: [1408, 1600, 448, 448],
  hand: [1856, 1600, 192, 224],
  thumb: [1856, 1824, 192, 112],
  finger: [1856, 1936, 192, 112],
  whisker: [0, 1920, 640, 128],
  brow: [640, 1920, 384, 128],
  collar: [1024, 1920, 384, 128],
};
const size = 2048,
  margin = 16;
export function coords(name, u, v) {
  const [x, y, w, h] = rects[name];
  return [(x + margin + u * (w - 2 * margin)) / size, (y + margin + v * (h - 2 * margin)) / size];
}
const { sin, cos, abs, PI, min, max } = Math;
const tau = 2 * PI;
const smooth = (v, l, h) => T.MathUtils.smoothstep(v, l, h);
const blend = (a, b, k) => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const tint = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const skin = [201, 113, 76],
  cream = [234, 210, 177],
  hair = [39, 22, 23],
  gold = [221, 158, 67],
  teal = [14, 96, 107];
function sash(a, y, stripes = 18) {
  const fold = y + 0.038 * sin(3 * a + 0.2) + 0.024 * sin(8 * a);
  const band = smooth(cos(stripes * a + fold * 4.2 + 0.26 * sin(7 * a)), 0.23, 0.34);
  const fabric = blend([157, 36, 32], [247, 215, 163], band);
  return tint(
    fabric,
    0.82 + 0.13 * cos(17 * fold - 1.8) + 0.08 * sin(7 * a + fold * 2) + 0.065 * cos(5 * a - 1),
  );
}
function linen(a, y) {
  const crease = sin(11 * a + 3 * y + 0.45 * sin(3 * a + 3 * y));
  return tint(
    cream,
    0.974 + 0.026 * crease + 0.046 * sin(6 * a - y * 4) - 0.065 * Math.pow(0.5 + 0.5 * crease, 8),
  );
}
function pants(a, y) {
  const crease = sin(12 * a + 0.65 * sin(4 * a + 3 * y) + 2 * y);
  const value =
    0.91 +
    0.089 * cos(6 * a - y * 3) +
    0.05 * sin(18 * a + 0.68 * cos(3 * y)) +
    0.1 * crease -
    0.14 * ((1 - crease) * 0.5) ** 5;
  return tint(teal, value * (0.88 + 0.12 * sin(y * 3)));
}
// Fold a short, undistorted piece of the back braid over the underarm.
// Sample by arc length. Projecting x here would stop at the silhouette.
function mirror(t) {
  return Math.abs(t - 2 * Math.floor((t + 1) / 2));
}
function trim(distance, along) {
  const thread = cos(along * 0.83 + 0.7 * abs(distance));
  const ridge = 0.82 + 0.12 * thread + 0.18 * cos(distance * 0.95);
  return tint(gold, ridge * (1.12 - 0.48 * smooth(abs(distance), 5, 8)));
}
export const armhole = { center: 560, height: 103, offset: 0.055, width: 0.56 };
// The shoulder spans more surface area per vertical unit than the torso.
// Give it extra texels up to the ring at y=477, in both bake and UV lookup.
const shoulderEnd = (477 - 390) / (1005 - 390);
const shoulderUV = 0.295;
function remap(v, cut, target) {
  return v <= cut ? (v * target) / cut : target + ((v - cut) * (1 - target)) / (1 - cut);
}
export const jacketV = (v) => remap(v, shoulderEnd, shoulderUV);
// Straight lapel edges in the front elevation, independent of the underlying
// chest circumference. The braid and the turned cloth follow the same cut.
export const lapelX = (height, t) =>
  (1 - t) * (89.5 - 0.11 * (height - 440)) + t * (122 + 0.25 * (height - 450));
export const neckDrop = 12;
export function jacketHeight(y, d) {
  d = max(0, d);
  return (
    y + (16 + 48 * d * d * (2 - d)) * max(0, 1 - (y - 390) / 162) + neckDrop * (1 - smooth(y, 390, 465))
  );
}
// Cosine of the azimuth and shirt height at the inside and outside of the fold.
export const collarGuide = [
  [-1, 397, -1, 416],
  [-0.94, 397, -0.94, 417],
  [-0.77, 398, -0.77, 419],
  [-0.5, 399, -0.5, 421],
  [-0.25, 400, -0.25, 423],
  [0, 402, 0, 425],
  [0.23, 405, 0.2, 427],
  [0.45, 412, 0.39, 432],
  [0.61, 423, 0.529, 441],
  [0.736, 436, 0.648, 452],
  [0.836, 452, 0.713, 466],
  [0.89, 470, 0.753, 483],
  [0.912, 490, 0.763, 501],
  [0.931, 520, 0.761, 527],
];
// Measure along and across the neckline to keep the braid a uniform width.
const edging = collarGuide.slice(1).map((row, i) => {
  const x = 167 * Math.asin(collarGuide[i][2]),
    y = collarGuide[i][3];
  const dx = 167 * Math.asin(row[2]) - x,
    dy = row[3] - y,
    len = Math.hypot(dx, dy);
  return { x, y, dx: dx / len, dy: dy / len, len };
});
function neckline(d, y, xFront, height, side, shadow) {
  const x = 167 * Math.asin(d);
  let best = Infinity,
    offset = 0,
    dist = 0,
    start = 0;
  for (const e of edging) {
    const u = x - e.x,
      v = y - e.y;
    const t = max(0, min(e.len, u * e.dx + v * e.dy));
    const error = (u - t * e.dx) ** 2 + (v - t * e.dy) ** 2;
    if (error < best) {
      best = error;
      offset = v * e.dx - u * e.dy;
      dist = start + t;
    }
    start += e.len;
  }
  const across = abs(xFront) - lapelX(height, 1);
  const h = T.MathUtils.lerp(Math.sign(offset) * Math.sqrt(best), across, smooth(d, 0.07, 0.34));
  // As the lapel rolls over, the trim runs beneath the tip and meets the vest.
  const gap = h - 5 + 6 * smooth(y, 489, 528) * smooth(d, 0.45, 0.7);
  const band = blend(side, trim(gap, dist), 1 - smooth(abs(gap), 4, 6));
  return tint(blend(shadow, band, smooth(h, -12, -4)), 0.73 + 0.27 * smooth(abs(h + 6), 1, 16));
}
function fabric(a, y, x, f, ref) {
  const facing = cos(a),
    z = abs(facing);
  const beltTop = 836 + 18 * facing + 8 * sin(a * 2 + 0.4);
  if (y > beltTop) {
    const b = (y - beltTop) / 114;
    return b > 1.18
      ? pants(a, 0)
      : tint(sash(a, b), 0.69 + 0.31 * smooth(b, 0, 0.05) * (1 - smooth(b, 1.08, 1.18)));
  }
  const shirt = tint(
    linen(a, y * 0.008),
    1 - 0.27 * (1 - smooth(y, 798, 824)) * (1 - smooth(facing, 0.67, 0.85)),
  );
  if (y >= 818) return shirt;

  const side = tint([67, 29, 52], 0.96 + 0.08 * cos(4 * a - 1) + 0.06 * sin(8 * a + 0.002 * y));
  const front = ref(552 + x * 0.98, y);
  const back = ref(2172 - x * 0.97, y);
  // Stop inside the armholes to exclude the photographed sleeve edge.
  let body = blend(side, f ? front : back, smooth(z, f ? 0.5 : 0.7, f ? 0.76 : 0.82));

  if (y < 546) {
    const shadow = blend(throat(facing, 500), [203, 111, 72], smooth(y + 36 * (1 - facing), 390, 480));
    const height = jacketHeight(y, facing);
    const neck = neckline(facing, y, x, height, side, shadow);
    const frontY =
      516 + 9 * smooth(abs(x), 80, 144) - 17 * sin(PI * Math.min(1, Math.max(0, (abs(x) - 80) / 64)));
    const cut = 432 + (frontY - 432) * smooth(facing, -0.22, 0.68);
    const overlap = 1 - smooth(y, 520, 546);
    const under = ref(552 + x * (0.98 + 0.028 * overlap), y + 13 * overlap);
    const base = blend(body, under, smooth(facing, 0.63, 0.7));
    const chest = blend(shadow, front, smooth(y, 511, 546));
    body = blend(blend(neck, base, smooth(y, cut - 6, cut)), chest, smooth(facing, 0.923, 0.953));
    const contact = Math.exp(-(((abs(x) - lapelX(height, 0)) / 9) ** 2));
    body = tint(body, 1 - 0.32 * contact * smooth(facing, 0.16, 0.5) * (1 - smooth(y, 500, 525)));
    body = blend(throat(facing, 500), body, smooth(y, 390, 402));
  }
  // An unbroken embroidered armhole follows the shoulder around the side.
  const u = (facing - armhole.offset) / armhole.width,
    v = (y - armhole.center) / armhole.height;
  const edge = (Math.hypot(u, v) - 1) * 115;
  if (edge < 19) {
    const angle = Math.atan2(u, v);
    body = tint(body, 0.65 + 0.35 * smooth(edge, 5, 18));
    body = blend(body, trim(edge, (angle * 108) / 0.83), 1 - smooth(abs(edge), 6, 8));
  }
  if (y < 702) return body;

  const offset = 55 + 79 * mirror((Math.asin(facing) * 222) / 79 + 0.3);
  const top = 754 - 2 * max(0, -facing);
  const braid = ref(2172 + offset, y - top + 748 + 0.00032 * offset ** 2);
  const hem = blend(braid, f ? front : back, smooth(z, f ? 0.49 : 0.65, f ? 0.64 : 0.82));
  const panel = blend(body, hem, smooth(y, 702, 740));
  return blend(panel, shirt, smooth(y, 788 + 9 * facing, 808 + 9 * facing));
}
function throat(d, y) {
  // The soft shadow under the chin follows its curved underside.
  const shade = smooth(d, -0.12, 1) * (1 - smooth(y + 48 * (1 - d), 479, 532));
  return blend([202, 113, 77], [132, 69, 45], shade);
}
function face(a, y, x, ref) {
  const d = cos(a);
  const side = tint(
    [218, 131, 86],
    0.98 + 0.09 * cos((y - 340) * 0.027) - 0.24 * smooth(y, 406, 485) * smooth(d, 0, 0.8),
  );
  const rosy = blend(side, [223, 103, 71], 0.46 * Math.exp(-(((y - 346) / 24) ** 2)));
  const jaw = smooth(y, 344, 408) * smooth(d, -0.2, 0.76);
  const base = blend(rosy, [129, 79, 61], jaw * 0.74);
  // Keep the original eyes, smile and chin. The physical moustache casts
  // its own silhouette on the cheek, so the painted ends stop short of it.
  const beard = smooth(y, 328, 352) * (1 - smooth(y, 394, 427));
  const amount = smooth(d, 0.33 + 0.44 * beard, 0.66 + 0.24 * beard);
  // Fade out the photographed sideburns, hat rim and duplicate eyebrow tips.
  const temple = 1 - (1 - smooth(y, 295, 333)) * smooth(abs(x), 38 + 8 * smooth(y, 272, 288), 57);
  const cheek = smooth(abs(x), 36, 54) * smooth(y, 334, 349) * (1 - smooth(y, 379, 405));
  const portrait = blend(base, ref(553 + x * 0.947, y), amount * temple * (1 - cheek));
  const chin = blend(
    portrait,
    [126, 65, 44],
    smooth(y + 18 * (1 - d), 461, 489) * smooth(d, 0.14, 0.86),
  );
  const color = blend(chin, throat(d, y), smooth(y, 399 + 72 * smooth(d, 0.05, 0.85), 499));
  // The side of the nose turns almost perpendicular to the source photograph.
  // Replace its baked rim light with a soft blush continuous into the cheeks.
  const r = Math.hypot(x / 39, (y - 337) / 29);
  const nose = tint([221, 106, 74], 1 - 0.22 * smooth(y, 337, 365) + 0.08 * cos(x * 0.06));
  const tip = blend(nose, color, (1 - smooth(r, 0.32, 0.7)) * 0.84);
  return blend(color, tip, smooth(d, 0.74, 0.87) * (1 - smooth(r, 0.91, 1.25)) * smooth(y, 303, 318));
}
function paint(name, a, t, x, y, j, ref) {
  const d = cos(a);
  switch (name) {
    case 'face':
      return face(a, y, x, ref);
    case 'vest':
      return fabric(a, y, x, d > 0, ref);
    case 'collar': {
      const u = a / tau + 0.25;
      const edge = min(t, 1 - t);
      const thread = 1 - smooth(abs(edge - 0.111), 0.006, 0.019);
      const seam = thread * (0.08 + 0.12 * cos(u * tau * 72));
      const roll = 0.71 + 0.31 * smooth(edge, 0, 0.082) + 0.03 * cos(t * PI) - seam;
      return tint(cream, roll + 0.018 * sin(330 * u + t * 4) + 0.014 * sin(t * 220));
    }
    case 'fez':
      return tint(
        [163, 21, 31],
        0.98 +
          0.06 * cos(4 * a) +
          0.025 * sin(12 * a + t * 3) -
          0.25 * smooth(t, 0.85, 0.98) +
          0.18 * Math.exp(-(((t - 0.095) / 0.05) ** 2)),
      );

    case 'ear': {
      const h = (t - 0.45) * 2.3;
      const r = Math.hypot(d * 1.17 + 0.14 * h, h);
      const bowl = 1 - smooth(r, 0.4, 0.81);
      return tint(
        [222, 121, 77],
        0.96 - 0.32 * bowl + 0.13 * Math.exp(-(((r - 0.78) / 0.2) ** 2)) + 0.14 * h,
      );
    }
    case 'hair':
      return tint(
        hair,
        1.02 +
          0.25 * sin(17 * a + 4 * t) +
          0.14 * sin(51 * a + sin(9 * t)) +
          0.27 * sin(23 * a + 4 * sin(t * 6)),
      );
    case 'tassel':
      return tint([38, 20, 25], 0.89 + 0.19 * sin(17 * a));
    case 'whisker':
      return tint(
        [36, 22, 22],
        1 + 0.23 * sin(tau * 15 * t + 0.55 * sin(a * 2)) + 0.11 * cos(tau * 45 * t + sin(a)),
      );
    case 'brow':
      return tint([44, 24, 23], 0.91 + 0.19 * sin(25 * a + t));
    case 'arm': {
      const folds = 0.91 + 0.07 * cos(4 * a + j * 0.36) + 0.055 * sin(1.32 * j + cos(a) * 2);
      const roll =
        1 -
        0.28 * Math.exp(-(((j - 6) / 0.35) ** 2)) +
        0.12 * Math.exp(-(((j - 7.62) / 0.58) ** 2)) -
        0.43 * smooth(j, 8.5, 11);
      return tint(linen(a, j * 0.13), folds * roll);
    }
    case 'hand': {
      const palm = smooth(-sin(a), -0.4, 0.6);
      const across = cos(a);
      const soft = (d, w) => Math.exp(-((d / w) ** 2));
      const wrist = soft(y - 897 - 3 * across, 2.4) + 0.6 * soft(y - 891 - 4 * across, 2.2);
      const line =
        soft(y - 944 - 11 * across + 7 * across * across, 2.5) + soft(y - 955 + 6 * across, 2);
      const pad = soft(y - 931, 27) * soft(across - 0.42, 0.38);
      const knuckles = soft(y - 960, 14) * (0.55 + 0.45 * cos(13 * across + PI));
      const light =
        1 -
        0.15 * (1 - smooth(t, 0, 0.19)) +
        0.045 * sin(a) +
        0.065 * pad -
        0.14 * palm * line -
        0.08 * wrist -
        0.12 * smooth(y, 966, 980) +
        (1 - palm) * 0.043 * sin(13 * across) * soft(y - 941, 25);
      return tint(
        blend(skin, [232, 125, 92], 0.65 * knuckles + 0.42 * palm * smooth(y, 890, 945)),
        light,
      );
    }
    case 'thumb':
    case 'finger': {
      const thumb = name === 'thumb';
      const outer = thumb ? cos(a) : sin(a);
      const across = thumb ? sin(a) : cos(a);
      const soft = (d, w) => Math.exp(-((d / w) ** 2));
      const crease =
        soft(t - 0.68 - 0.024 * across, 0.016) + 0.6 * soft(t - 0.46 + 0.023 * across, 0.021);
      const warm = 0.42 * soft(t - 0.54, 0.12) + 0.56 * smooth(t, 0.72, 0.94);
      const finger = tint(
        blend(skin, [233, 115, 88], warm),
        1 - 0.035 * (1 - smooth(t, 0.22, 0.47)) + 0.047 * outer - 0.13 * crease * (0.7 - 0.3 * outer),
      );
      if (outer < 0) return finger;
      const edge = (abs(across) / 0.62) ** 3 + (abs(t - 0.847) / 0.105) ** 3;
      const nail = blend(
        [208, 122, 101],
        [255, 202, 163],
        0.27 + 0.58 * soft(t - 0.86, 0.08) + 0.14 * soft(across + 0.25, 0.19),
      );
      return blend(tint(finger, 1 - 0.18 * soft(edge - 1.15, 0.36)), nail, 1 - smooth(edge, 0.68, 1.03));
    }
    case 'pants': {
      if (y > 1301) return tint(skin, 0.72 + 0.2 * smooth(y, 1301, 1328));
      if (y >= 1261) return tint(teal, 0.65 + 0.1 * sin((y - 1261) * 0.48) + 0.13 * sin(5 * a));
      const v = (y - 935) / 335;
      return tint(pants(a, v), 0.75 + 0.25 * smooth(v, 0, 0.25) - 0.22 * smooth(v, 0.86, 0.99));
    }
    case 'knot':
      return tint(sash(a, t * 0.4, 6), 0.82 + 0.16 * sin(3 * a + 4 * t));
    case 'tail': {
      const fold = t + 0.032 * sin(a) + 0.014 * sin(3 * a + t);
      const value = 0.88 + 0.12 * cos(2 * a) + 0.06 * sin(6 * a + t * 3);
      if (t > 0.86) return tint(gold, value * (0.74 + 0.25 * sin(26 * a) + 0.16 * cos(t * 52)));
      if (t > 0.816) return tint(gold, value * (1 + 0.21 * cos(t * 274)));
      return tint(blend([143, 28, 30], [245, 210, 168], smooth(cos(5 * tau * fold), 0.16, 0.36)), value);
    }
    default:
      throw Error(name);
  }
}
export function makeAtlas(source) {
  const img = document.createElement('canvas');
  img.width = source.width;
  img.height = source.height;
  const read = img.getContext('2d');
  read.drawImage(source, 0, 0);
  const pixels = read.getImageData(0, 0, img.width, img.height).data;
  function ref(x, y) {
    const k = (Math.floor(x) + Math.floor(y) * img.width) * 4;
    const tx = x % 1,
      ty = y % 1;
    const color = [];
    for (let j = 0; j < 3; j++) {
      const i = k + j,
        b = i + img.width * 4;
      color.push(
        (pixels[i] * (1 - tx) + pixels[i + 1 * 4] * tx) * (1 - ty) +
          (pixels[b] * (1 - tx) + pixels[b + 4] * tx) * ty,
      );
    }
    return color;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const baked = new Set();
  function bake(name, rows) {
    if (baked.has(name)) return;
    baked.add(name);
    const [left, top, w, h] = rects[name];
    const tile = ctx.createImageData(w, h);
    const minY = rows[0][0],
      range = rows.at(-1)[0] - minY;
    let k = 0,
      seed = 414;
    const even = name === 'arm';
    const woven = ['arm', 'vest', 'tail', 'knot', 'pants', 'collar'].includes(name);
    for (let r = 0; r < h; r++) {
      const v = T.MathUtils.clamp((r + 0.5 - margin) / (h - 2 * margin), 0, 1);
      const y = minY + (name === 'vest' ? remap(v, shoulderUV, shoulderEnd) : v) * range;
      if (even) k = Math.min(rows.length - 2, Math.floor(v * (rows.length - 1)));
      else while (k < rows.length - 2 && rows[k + 1][0] <= y) k++;
      const lo = rows[k],
        hi = rows[k + 1];
      const fraction = even ? v * (rows.length - 1) - k : (y - lo[0]) / Math.max(0.0001, hi[0] - lo[0]);
      const radius = lo[1] + (hi[1] - lo[1]) * fraction;
      for (let q = 0; q < w; q++) {
        const u = (q + 0.5 - margin) / (w - 2 * margin),
          a = tau * (u - 0.25);
        const rgb = paint(name, a, v, radius * sin(a), y, k + fraction, ref);
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;

        const cloth =
          woven && !(name === 'vest' && y < 560 && cos(a) > 0.55 && abs(radius * sin(a)) < 100);
        const weave = cloth ? 3.2 * cos(q * 1.8 + r * 0.57) + 2.8 * cos(r * 1.79 - q * 0.6) : 0;
        const grain = (seed / 4294967296 - 0.5) * (cloth ? 11 : 7) + weave;
        const dest = 4 * (r * w + q);
        for (let i = 0; i < 3; i++) tile.data[dest + i] = rgb[i] + grain;
        tile.data[dest + 3] = 255;
      }
    }
    ctx.putImageData(tile, left, top);
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  map.userData.mimeType = 'image/jpeg';
  return { map, bake };
}
