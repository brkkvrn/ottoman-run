import * as T from 'three';

// Per-part cylindrical UV islands. The same periodic field is evaluated
// past both edges so that bilinear filtering and mipmaps see a continuous wrap.
const rects = {
  vest: [0, 0, 2048, 832],
  face: [0, 832, 1024, 448],
  fez: [1024, 832, 640, 256],
  nose: [1664, 832, 384, 256],
  hair: [1024, 1088, 512, 192],
  ear: [1536, 1088, 256, 192],
  tassel: [1792, 1088, 256, 192],
  arm: [0, 1280, 640, 640],
  pants: [640, 1280, 768, 640],
  knot: [1408, 1280, 640, 320],
  tail: [1408, 1600, 448, 448],
  hand: [1856, 1600, 192, 448],
  whisker: [0, 1920, 640, 128],
  brow: [640, 1920, 384, 128],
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
  violet = [73, 31, 59],
  gold = [221, 158, 67],
  teal = [14, 96, 107];
function sash(a, y) {
  const fold = y + 0.038 * sin(3 * a + 0.2) + 0.024 * sin(8 * a);
  const band = smooth(cos(18 * a + fold * 4.2 + 0.26 * sin(7 * a)), 0.23, 0.34);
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
function fabric(a, y, x, f, ref) {
  const facing = cos(a),
    z = abs(facing);
  // The sun badge, collar, chest embroidery and lapels are preserved in
  // the centre. Woven materials continue around the sides and under the arms.
  if (y >= 803) {
    const beltTop = 836 + 18 * facing + 8 * sin(a * 2 + 0.4);
    if (y > beltTop) {
      const b = (y - beltTop) / 114;
      return b > 1.18
        ? pants(a, 0)
        : tint(sash(a, b), 0.69 + 0.31 * smooth(b, 0, 0.05) * (1 - smooth(b, 1.08, 1.18)));
    }
    return tint(
      linen(a, y * 0.008),
      1 - 0.27 * (1 - smooth(y, 798, 824)) * (1 - smooth(facing, 0.67, 0.85)),
    );
  }
  let sideColor = tint(violet, 0.88 + 0.13 * cos(4 * a - 1) + 0.08 * sin(8 * a + 0.002 * y));
  const collar = blend(skin, cream, smooth(y, 404, 410));
  const braid = ref(2172 + 60 * sin(2 * a), y - 24);
  const rim = blend(collar, braid, smooth(y, 427, 435));
  sideColor = blend(rim, sideColor, smooth(y, 448, 463));
  const orig = ref(f ? 552 + x * 0.98 : 2172 - x * 0.97, y);
  const neckline = 1 - smooth(y, 437, 485);
  const back = ref(2172 - x * 0.97, y - 24 * neckline * (1 - smooth(z, 0.16, 0.95)));
  const body = blend(sideColor, f ? orig : back, smooth(z, 0.44, 0.79));
  if (y < 705) return body;
  // Keep the braid continuous around the hem, sampling inside both outlines.
  const hem = blend(ref(2172 - x * 0.924, y), ref(552 + x * 0.942, y), smooth(facing, -0.22, 0.22));
  const linenBase = tint(
    linen(a, y * 0.008),
    1 - 0.27 * (1 - smooth(y, 798, 824)) * (1 - smooth(facing, 0.67, 0.85)),
  );
  return blend(blend(body, hem, smooth(y, 705, 751)), linenBase, smooth(y, 790, 803));
}
function face(a, y, x, f, ref) {
  const d = cos(a);
  const side = tint([218, 131, 86], 0.98 + 0.09 * cos((y - 340) * 0.027) - 0.25 * smooth(y, 406, 485));
  const base = blend(side, [223, 103, 71], 0.41 * Math.exp(-(((y - 346) / 24) ** 2)));
  // Keep the original eyes, smile and chin. The physical moustache casts
  // its own silhouette on the cheek, so the painted ends stop short of it.
  const beard = smooth(y, 328, 352) * (1 - smooth(y, 394, 427));
  const amount = smooth(d, 0.33 + 0.44 * beard, 0.66 + 0.24 * beard);
  return blend(base, ref(553 + x * 0.947, y), amount);
}
function paint(name, a, t, x, y, j, ref) {
  const d = cos(a);
  switch (name) {
    case 'face':
      return face(a, y, x, d > 0, ref);
    case 'vest':
      return fabric(a, y, x, d > 0, ref);
    case 'fez':
      return tint(
        [163, 21, 31],
        0.98 +
          0.06 * cos(4 * a) +
          0.025 * sin(12 * a + t * 3) -
          0.25 * smooth(t, 0.85, 0.98) +
          0.18 * Math.exp(-(((t - 0.095) / 0.05) ** 2)),
      );
    case 'nose':
      return blend(
        tint([213, 100, 69], 0.9 + 0.1 * sin(PI * t)),
        ref(555 + x * 0.93, y),
        smooth(d, 0.17, 0.78),
      );
    case 'ear': {
      const r = Math.hypot(d * 1.28, (t - 0.48) * 2.34);
      return tint(
        [223, 123, 78],
        0.66 +
          0.39 * smooth(r, 0.38, 0.85) +
          0.18 * Math.exp(-(((r - 0.81) / 0.16) ** 2)) +
          0.17 * Math.exp(-(((r - 0.27) / 0.12) ** 2)),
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
      if (j < 9.75) {
        const folds = 0.84 + 0.15 * cos(3 * a + j * 0.42) + 0.075 * sin(1.3 * j + cos(a) * 2);
        const roll =
          1 -
          0.28 * Math.exp(-(((j - 6) / 0.32) ** 2)) +
          0.095 * Math.exp(-(((j - 7.62) / 0.58) ** 2)) -
          0.36 * smooth(j, 8, 9.72);
        return tint(linen(a, j * 0.13), folds * roll);
      }
      return tint(
        skin,
        (0.69 + 0.31 * smooth(j, 9.75, 11)) * (0.96 + 0.048 * sin(j * 1.8 + a) + 0.023 * cos(6 * a)),
      );
    }
    case 'hand':
      return tint(skin, 0.98 + 0.043 * sin(a) + 0.045 * cos(t * 7));
    case 'pants': {
      if (y > 1301) return tint(skin, 0.72 + 0.2 * smooth(y, 1301, 1328));
      if (y >= 1261) return tint(teal, 0.65 + 0.1 * sin((y - 1261) * 0.48) + 0.13 * sin(5 * a));
      const v = (y - 935) / 335;
      return tint(pants(a, v), 0.75 + 0.25 * smooth(v, 0, 0.25) - 0.22 * smooth(v, 0.86, 0.99));
    }
    case 'knot':
      return tint(sash(a / 3, t * 0.4), 0.82 + 0.16 * sin(3 * a + 4 * t));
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
    for (let r = 0; r < h; r++) {
      const v = T.MathUtils.clamp((r + 0.5 - margin) / (h - 2 * margin), 0, 1);
      const y = minY + v * range;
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
        const grain = (seed / 4294967296 - 0.5) * 7 + 1.7 * cos(q * 0.9 + r * 1.6);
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
