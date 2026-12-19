import { T, texture } from './shapes.js';
import { randomStream } from './runner.js';
export function sky() {
  const rnd = randomStream(453);
  const t = texture(3072, 1536, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    [
      [0, '#192647'],
      [0.2, '#45568a'],
      [0.36, '#cb8594'],
      [0.445, '#ffa474'],
      [0.507, '#ffe2a2'],
      [0.64, '#d78362'],
      [1, '#432f52'],
    ].forEach(([k, c]) => grad.addColorStop(k, c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    function dot(x, y, r, c) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    }
    function poly(c, ps) {
      ctx.fillStyle = c;
      ctx.beginPath();
      for (const [x, y] of ps) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
    }
    const sx = w * 0.558,
      sy = h * 0.434;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 375);
    halo.addColorStop(0, '#fff4bb');
    halo.addColorStop(0.3, '#ffcd64b0');
    halo.addColorStop(1, '#ff963400');
    dot(sx, sy, 375, halo);
    dot(sx, sy, 51, '#fffbd8');
    for (let i = 0; i < 95; i++) {
      let x = rnd() * w,
        y = 260 + rnd() * 428,
        r = 23 + rnd() * 194;
      ctx.globalAlpha = 0.065 + rnd() * 0.19;
      poly(i % 5 ? '#ffddad' : '#b37891', [
        [x - r, y],
        [x - 0.13 * r, y - rnd() * 17],
        [x + 0.17 * r, y - 3],
        [x + r, y - 8],
        [x + 0.3 * r, y + 3],
      ]);
    }
    ctx.globalAlpha = 1;
    function mosque(x, y, r, c) {
      ctx.fillStyle = c;
      function tower(u, v, d) {
        ctx.fillRect(u - d * 0.035, v - d * 0.8, d * 0.07, d * 0.81);
        poly(c, [
          [u - d * 0.052, v - 0.8 * d],
          [u, v - d * 1.1],
          [u + 0.052 * d, v - 0.8 * d],
        ]);
        for (let k = 0; k < 2; k++)
          ctx.fillRect(u - 0.073 * d, v - (0.67 - k * 0.19) * d, 0.146 * d, 0.028 * d);
      }
      tower(x - r * 1.7, y, 2.96 * r);
      tower(x + r * 1.7, y, 2.96 * r);
      tower(x + r * 1.2, y, 2.37 * r);
      function dome(u, v, a) {
        ctx.fillRect(u - a, v, a * 2, y - v + 1);
        dot(u, v, a, c);
        ctx.fillRect(u - a * 0.021, v - a * 1.32, a * 0.042, a * 0.36);
        dot(u, v - a * 1.29, 0.058 * a, c);
      }
      dome(x, y - r * 0.85, r);
      dome(x - r * 0.89, y - 0.38 * r, r * 0.61);
      dome(x + r * 0.89, y - 0.38 * r, r * 0.61);
    }
    for (let l = 0; l < 3; l++) {
      const base = 825 + l * 44,
        c = ['#db8875', '#b56c69', '#784d65'][l];
      for (let x = -10; x < w; x += 11) {
        let y = base - 44 * Math.sin(x * 0.008 + l * 5) - rnd() * 31;
        ctx.fillStyle = c;
        ctx.fillRect(x, y, 21, 300);
        if (rnd() > 0.6) dot(x + 11, y, 11, c);
        if (rnd() > 0.5) {
          ctx.fillStyle = '#ffc470';
          ctx.fillRect(x + 4, y + 6, 3, 4);
        }
      }
      for (let j = 0; j < 6; j++) mosque(j * 553 + 60 + rnd() * 208, base, 26 + rnd() * 36, c);
    }
    mosque(1201, 838, 101, '#925766');
    mosque(1910, 849, 86, '#a35d61');
    for (let i = 0; i < 19; i++) {
      const x = 1450 + rnd() * 480,
        y = 478 + rnd() * 147 + Math.sin(x * 0.013) * 73,
        r = 3 + rnd() * 13;
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = '#65374a';
      ctx.beginPath();
      ctx.moveTo(x - r, y - r * 0.35);
      ctx.quadraticCurveTo(x - r * 0.35, y - r * 0.47, x, y);
      ctx.quadraticCurveTo(x + r * 0.26, y - r * 0.66, x + r, y - r * 0.46);
      ctx.stroke();
    }
  });
  return t;
}
export function cobbles() {
  const rnd = randomStream(2222);
  const map = texture(1024, 1536, (ctx, w, h) => {
    ctx.fillStyle = '#534859';
    ctx.fillRect(0, 0, w, h);
    const brick = (x, y, b, a, border) => {
      let l = 36 + rnd() * 14;
      const fill = ctx.createLinearGradient(0, y, 0, y + a);
      fill.addColorStop(0, 'hsl(26,14%,' + (l + 13) + '%)');
      fill.addColorStop(0.14, 'hsl(21,9%,' + (l + 4) + '%)');
      fill.addColorStop(1, 'hsl(250,6%,' + (l - 4) + '%)');
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, b - 3, a - 3, 4 + rnd() * 7);
      ctx.fillStyle = border ? '#b69776' : fill;
      ctx.fill();
      ctx.strokeStyle = '#211c3533';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffda9d1c';
      ctx.fillRect(x + b * 0.13, y + 5, b * 0.64, 2);
    };
    for (let j = 0; j < 34; j++) {
      let y = (j * h) / 34;
      for (let s = 0; s < 3; s++) {
        const start = 94 + s * 279;
        const n = 3 + (j % 2),
          step = 267 / n;
        let x = start;
        for (let i = 0; i < n; i++) {
          const end = start + (i + 1) * step + (i === n - 1 ? 0 : rnd() * 36 - 18);
          brick(x, y, end - x, h / 34, false);
          x = end;
        }
        if (s < 2) {
          ctx.fillStyle = j % 6 < 3 ? '#d1b38d' : '#7a6e6c';
          ctx.fillRect(start + 268, y, 9, h / 34 - 1);
        }
      }
      for (let x of [2, w - 90]) brick(x, y, 89, h / 34, true);
    }
    const data = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      const d = (rnd() + rnd() - 1) * 21;
      for (let k = 0; k < 3; k++) data.data[i + k] += d;
    }
    ctx.putImageData(data, 0, 0);
  });
  map.wrapT = T.RepeatWrapping;
    map.repeat.y = 1;
  map.anisotropy = 8;
  return map;
}
export function banner() {
  return texture(256, 460, (c, w, h) => {
    c.fillStyle = '#97102a';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f7b843';
    c.lineWidth = 5;
    c.strokeRect(10, 11, w - 20, h - 22);
    c.lineWidth = 2;
    c.strokeRect(17, 18, w - 34, h - 36);
    c.fillStyle = '#ffe59d';
    c.beginPath();
    c.arc(108, 211, 71, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#97102a';
    c.beginPath();
    c.arc(131, 203, 60, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffe59d';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      let r = i % 2 ? 14 : 33;
      c.lineTo(172 + Math.cos((i * Math.PI) / 5) * r, 209 + Math.sin((i * Math.PI) / 5) * r);
    }
    c.fill();
    for (const y of [54, 380]) {
      c.save();
      c.translate(128, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-11, -11, 22, 22);
      c.restore();
      c.fillRect(43, y, 53, 2);
      c.fillRect(160, y, 53, 2);
    }
    const g = c.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, i % 2 ? '#2b001b49' : '#f550030c');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 460);
  });
}
