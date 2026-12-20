// The torso, sleeve, lapel and trouser islands share Pala Rıza's original
// 2048px atlas. Tint the weave in place so folds stay registered to the skin.
const clamp = (x) => Math.max(0, Math.min(1, x));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function pigment(dye, linen) {
  if (!dye) return null;
  const tone = rgb(dye[2]),
    accent = rgb(dye[linen ? 4 : 3]);
  // Light linen catches more daylight than the deeper, gathered trousers.
  return tone.map((channel, i) =>
    linen ? channel * 0.65 + accent[i] * 0.31 + 13 : channel * 0.82 + accent[i] * 0.18,
  );
}

function tint(out, src, i, ink, light, alpha = 1) {
  for (let k = 0; k < 3; k++) out[i + k] = src[i + k] + (ink[k] * light - src[i + k]) * alpha;
}

// Double rows of gilt couching with diamond stitches. Tile whole repeats
// between the UV margins, including across the back seam.
function braid(ctx, x, center, width, repeat, half) {
  const step = (width - 32) / repeat;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, center - half - 5, width, 2 * half + 10);
  ctx.clip();
  const thread = ctx.createLinearGradient(0, center - half - 2, 0, center + half + 2);
  ['#b88138', '#ffdb85', '#f4b54e', '#ffe8ae', '#b5793a'].forEach((color, i) =>
    thread.addColorStop(i / 4, color),
  );
  ctx.beginPath();
  for (const y of [center - half, center + half]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
  }
  for (let n = -2; n <= repeat + 2; n++) {
    const cx = x + 16 + n * step;
    ctx.moveTo(cx, center - half);
    ctx.lineTo(cx + step * 0.43, center);
    ctx.lineTo(cx, center + half);
    ctx.lineTo(cx - step * 0.43, center);
    ctx.closePath();
    ctx.moveTo(cx - 1, center);
    ctx.lineTo(cx + 1, center);
  }
  ctx.strokeStyle = '#49192199';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = thread;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function shirt(ctx, dye) {
  const ink = pigment(dye, true);
  for (const [x, y, w, h] of [
    [0, 1280, 640, 640],
    [1024, 1920, 384, 128],
  ]) {
    const region = ctx.getImageData(x, y, w, h),
      data = region.data;
    for (let i = 0; i < data.length; i += 4) {
      const light = (data[i] + 2 * data[i + 1] + data[i + 2]) / 820;
      tint(data, data, i, ink, light);
    }
    ctx.putImageData(region, x, y);
  }
  braid(ctx, 0, 1280 + 393, 640, 20, 13);
  braid(ctx, 1024, 1920 + 28, 384, 22, 4);
}

function pants(ctx, dye) {
  const ink = pigment(dye, false);
  // The last rings below y=1301 in model/atlas.js are bare ankles.
  const h = Math.round(16 + (608 * (1301 - 919)) / (1350 - 919));
  const region = ctx.getImageData(640, 1280, 768, h),
    data = region.data;
  for (let i = 0; i < data.length; i += 4) {
    const light = (data[i + 1] + data[i + 2]) / 190;
    tint(data, data, i, ink, light);
  }
  ctx.putImageData(region, 640, 1280);
  braid(ctx, 640, 1280 + 522, 768, 20, 10);
}

export function createDyer(source) {
  // Sample once from the undyed image. Sampling a preview instead would
  // misclassify a honey-coloured vest or a blue sash on the next purchase.
  const top = 272,
    height = 832 - top,
    width = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const base = canvas.getContext('2d');
  base.drawImage(source, 0, top, width, height, 0, 0, width, height);
  const original = base.getImageData(0, 0, width, height).data;
  const coverage = new Int16Array(width * height);
  for (let x = 0; x < width; x++) {
    const a = 2 * Math.PI * ((x + 0.5 - 16) / 2016 - 0.25);
    const belt = 836 + 18 * Math.cos(a) + 8 * Math.sin(2 * a + 0.4);
    const start = 16 + 800 * (0.295 + (0.705 * (belt - 477)) / 528);
    const end = start + (800 * 0.705 * 114 * 1.18) / 528;
    // The exposed strip below the sash belongs to the top of the trousers.
    for (let y = Math.round(end); y < 832; y++) coverage[(y - top) * width + x] = -255;
    for (let y = x < 294 || x > 760 ? 562 : top; y < Math.round(start); y++) {
      const j = (y - top) * width + x,
        i = j * 4;
      const r = original[i],
        g = original[i + 1],
        b = original[i + 2];
      // Keep chest, gold trim and the embroidered vest out of the linen mask.
      if (y < 444 && Math.abs(x - 517) < (444 - y) * 0.76 - 5) continue;
      const linen = Math.min((g - 0.723 * r) / 19, (b - 0.53 * r) / 21, (g - 42) / 38, (b - 36) / 30);
      coverage[j] = Math.round(255 * (y >= 595 ? 1 : clamp(linen)));
    }
  }
  function body(ctx, shirtDye, pantsDye) {
    const linen = pigment(shirtDye, true),
      silk = pigment(pantsDye, false);
    const patch = ctx.getImageData(0, top, width, height),
      out = patch.data;
    for (let j = 0; j < coverage.length; j++) {
      const amount = coverage[j],
        i = j * 4;
      if (amount > 0 && linen) {
        const light = (original[i] + 2 * original[i + 1] + original[i + 2]) / 820;
        tint(out, original, i, linen, light, amount / 255);
      } else if (amount < 0 && silk) {
        tint(out, original, i, silk, (original[i + 1] + original[i + 2]) / 190);
      }
    }
    ctx.putImageData(patch, 0, top);
  }
  return { body, shirt, pants };
}
