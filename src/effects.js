import { BOMBARD } from './powers.js';
import { SPIN, randomStream } from './runner.js';

// Render short mono-compatible stereo effects once. No audio files or audio
// work on the physics thread when an obstacle actually gets hit.
export const powerLevels = {
  cannonFuse: 0.49,
  cannonFire: 0.85,
  shellHit: 0.41,
  giant: 0.64,
  stomp: 0.43,
  armor: 0.51,
  deflect: 0.48,
  purse: 0.46,
  drawCoin: 0.21,
  arrowFlight: 0.51,
  arrowLand: 0.46,
};
export function effectSamples(kind, rate = 44100) {
  const duration = {
    spin: SPIN,
    strike: 1.15,
    smash: 1.4,
    arrowFlight: 0.4,
    arrowLand: 0.28,
    cannonFuse: BOMBARD.ignite,
    cannonFire: 1.77,
    shellHit: 0.46,
    giant: 1.13,
    stomp: 0.3,
    armor: 1.03,
    deflect: 0.49,
    purse: 1.22,
    drawCoin: 0.22,
  }[kind];
  const length = Math.round(rate * duration);
  const left = new Float32Array(length),
    right = new Float32Array(length);
  const rnd = randomStream(4417);
  const tau = 2 * Math.PI;
  function layer(start, len, pan, voice) {
    const at = Math.round(start * rate),
      n = Math.min(length - at, Math.round(len * rate));
    for (let i = 0; i < n; i++) {
      const t = i / rate,
        u = i / n;
      const p = typeof pan === 'function' ? pan(u) : pan;
      const v = voice(t, u) * Math.min(1, t * 1500, (n - i) / (rate * 0.006));
      left[at + i] += v * Math.sqrt((1 - p) * 0.5);
      right[at + i] += v * Math.sqrt((1 + p) * 0.5);
    }
  }
  // Difference of two smoothing filters with a moving cutoff. The lower
  // register supplies air pressure, the upper register the cloth swish.
  function air(start, len, pan, low, high, volume, shape) {
    let a = 0,
      b = 0;
    layer(start, len, pan, (t, u) => {
      const noise = rnd() * 2 - 1,
        [gain, pitch] = shape(t, u);
      a += (noise - a) * Math.min(0.96, (tau * high * pitch) / rate);
      b += (noise - b) * Math.min(0.96, (tau * low * pitch) / rate);
      return (a - b) * gain * volume;
    });
  }
  function knock(at, hz, decay, volume, pan = 0) {
    layer(at, decay * 6, pan, (t) => {
      const a = t * tau * hz;
      return (
        volume *
        Math.exp(-t / decay) *
        (Math.sin(a) + 0.48 * Math.sin(a * 1.67) + 0.23 * Math.sin(a * 3.21))
      );
    });
  }
  // A small Schroeder room: parallel damped combs, then two allpasses. The
  // tail gives each hit a place in the street instead of a dry click.
  function reverb(wet, size) {
    const scale = (rate / 44100) * size;
    [left, right].forEach((x, c) => {
      const out = new Float32Array(length);
      for (const base of [1557, 1617, 1491, 1422, 1277, 1356]) {
        const d = Math.round((base + c * 23) * scale),
          buf = new Float32Array(d);
        let j = 0,
          store = 0;
        for (let i = 0; i < length; i++) {
          const y = buf[j];
          store = y * 0.72 + store * 0.28;
          buf[j] = x[i] + store * 0.8;
          out[i] += y / 6;
          j = (j + 1) % d;
        }
      }
      for (const base of [556, 441, 341]) {
        const d = Math.round((base + c * 23) * scale),
          buf = new Float32Array(d);
        let j = 0;
        for (let i = 0; i < length; i++) {
          const b = buf[j],
            y = -out[i] + b;
          buf[j] = out[i] + b * 0.5;
          out[i] = y;
          j = (j + 1) % d;
        }
      }
      for (let i = 0; i < length; i++) x[i] += out[i] * wet;
    });
    // Close the tail before the buffer ends so it never clicks.
    const fade = Math.round(rate * 0.12);
    for (const x of [left, right]) for (let i = 0; i < fade; i++) x[length - 1 - i] *= i / fade;
  }
  if (kind === 'cannonFuse') {
    // The ratchet catches, bronze rings, then the fuse burns toward the muzzle.
    for (let i = 0; i < 5; i++) {
      const t = i * 0.091;
      knock(t, 126 + i * 17, 0.038, 0.47);
      knock(t + 0.009, 1040 + i * 110, 0.013, 0.23);
      air(t, 0.071, -0.18, 310, 3800, 0.47, (t) => [Math.exp(-t * 55), 1]);
    }
    air(
      0.29,
      BOMBARD.ignite - 0.29,
      (u) => 0.56 - u,
      610,
      7300,
      0.49,
      (_, u) => [0.15 + 0.86 * u, 0.59 + 0.68 * u],
    );
    for (let i = 0; i < 42; i++)
      knock(0.38 + (BOMBARD.ignite - 0.42) * rnd(), 1100 + 1700 * rnd(), 0.003, 0.12, rnd() - 0.5);
    layer(0.18, BOMBARD.ignite - 0.19, 0, (t, u) => 0.26 * Math.sin(tau * t * (59 + 64 * u)) * u);
    reverb(0.16, 0.68);
  } else if (kind === 'cannonFire') {
    // Short pressure crack, a descending bass wave, then the echoes from
    // the two walls. Keep energy around 150 Hz for small phone speakers.
    air(0, 0.28, 0, 110, 13400, 2.5, (t) => [Math.exp(-t * 21), 1]);
    air(
      0.012,
      1.43,
      (u) => 0.28 * Math.sin(11 * u),
      24,
      2010,
      3.2,
      (t, u) => [Math.exp(-t * 3.7), 0.97 - 0.86 * Math.sqrt(u)],
    );
    layer(0.003, 1.39, 0, (t) => {
      const a = tau * (40 * t + 4.82 * (1 - Math.exp(-24 * t)));
      return (
        Math.exp(-t * 4.82) *
        (1.75 * Math.sin(a) + 0.71 * Math.sin(a * 2.08) + 0.51 * Math.sin(a * 3.08))
      );
    });
    for (const [t, p, v] of [
      [0.14, -0.6, 0.67],
      [0.26, 0.79, 0.52],
      [0.45, -0.43, 0.39],
      [0.64, 0.62, 0.25],
    ]) {
      air(t, 0.62, p, 35, 1410, 1.38 * v, (t) => [Math.exp(-t * 7), 0.72]);
      knock(t, 83, 0.116, v * 0.53, p);
    }
    for (let i = 0; i < 28; i++)
      knock(0.27 + 0.49 * rnd(), 180 + rnd() * 590, 0.014, rnd() * 0.21, rnd() * 1.4 - 0.7);
    reverb(0.48, 1.62);
  } else if (kind === 'shellHit' || kind === 'stomp') {
    const stone = kind === 'stomp';
    knock(0, stone ? 66 : 101, 0.047, 0.83);
    knock(0.008, stone ? 113 : 155, 0.03, 0.34);
    air(0, 0.26, 0, 50, stone ? 1106 : 4400, 1.3, (t) => [Math.exp(-t * 20), 1]);
    for (let i = 0; i < 10; i++)
      knock(0.015 + rnd() * 0.143, 243 + rnd() * 781, 0.012, 0.13, rnd() - 0.5);
    reverb(0.25, 0.65);
  } else if (kind === 'giant') {
    air(0, 0.69, 0, 47, 1040, 1.6, (_, u) => [Math.sin(Math.PI * u), 0.4 + u]);
    for (let i = 0; i < 3; i++) {
      layer(
        0.046 * i,
        0.76,
        i * 0.4 - 0.4,
        (t, u) => Math.sin(tau * t * (38 + i * 23 + 45 * u)) * 0.36 * Math.sin(u * Math.PI),
      );
    }
    knock(0.5, 58, 0.115, 1.2);
    air(0.5, 0.5, 0, 100, 4700, 0.8, (t) => [Math.exp(-t * 10), 1]);
    reverb(0.37, 1.34);
  } else if (kind === 'armor' || kind === 'deflect') {
    const equip = kind === 'armor';
    for (const side of equip ? [-1, 1] : [0]) {
      const at = side === 1 ? 0.174 : 0;
      const pan = side * 0.54;
      air(at, 0.19, pan, 700, 11200, 0.81, (t) => [Math.exp(-t * 28), 1]);
      knock(at, 151, 0.042, 0.64, pan);
      for (const [i, ratio] of [1, 1.42, 2.37, 3.9, 5.47].entries()) {
        const hz = (equip ? 590 + side * 41 : 827) * ratio;
        layer(
          at,
          0.72,
          pan,
          (t) => (0.28 / (1 + i * 0.5)) * Math.sin(tau * hz * t) * Math.exp(-t * (7 + 2 * i)),
        );
      }
    }
    reverb(0.26, 0.92);
  } else if (kind === 'purse' || kind === 'drawCoin') {
    const start = kind === 'purse';
    const notes = start ? [587, 622, 740, 784, 880, 1174, 1480] : [1230, 1760];
    if (start)
      air(
        0,
        0.68,
        (u) => 1.4 * u - 0.7,
        700,
        6800,
        0.43,
        (_, u) => [Math.sin(Math.PI * u), 0.56 + u],
      );
    notes.forEach((hz, i) => {
      const at = start ? 0.092 * i : 0.036 * i,
        pan = 0.48 * Math.sin(i * 2.4);
      knock(at, hz, start ? 0.067 : 0.032, 0.28, pan);
      knock(at + 0.01, hz * 2.67, 0.031, 0.12, pan);
    });
    reverb(0.22, 0.79);
  } else if (kind === 'arrowFlight') {
    // Bowstring snap and three passing shafts, offset across the stereo field.
    knock(0, 245, 0.041, 0.39);
    knock(0.004, 480, 0.028, 0.19);
    for (const side of [-1, 0, 1]) {
      const offset = 0.045 * (side + 1);
      const pan = (u) => side * 0.61 * (1 - 1.6 * u);
      air(offset, 0.275, pan, 950, 7400, 0.43, (_, u) => [Math.sin(Math.PI * u) ** 1.6, 1.2 - 0.78 * u]);
      layer(
        offset,
        0.275,
        pan,
        (t, u) => 0.046 * Math.sin(Math.PI * u) ** 2 * Math.sin(tau * t * (1560 + side * 140 - 485 * u)),
      );
    }
    reverb(0.18, 0.65);
  } else if (kind === 'arrowLand') {
    for (let i = 0; i < 6; i++) {
      const at = 0.019 * i,
        pan = 0.7 * Math.sin(i * 4.25);
      air(at, 0.042, pan, 450, 7200, 0.65, (t) => [Math.exp(-t * 118), 1]);
      knock(at, 138 + 31 * i, 0.026, 0.42, pan);
      knock(at, 790 + 132 * i, 0.015, 0.14, pan);
    }
    reverb(0.23, 0.63);
  } else if (kind === 'spin') {
    const sweep = (t, u) => {
      const pass = Math.sin(tau * u) ** 2;
      return [0.44 + 0.63 * pass, 0.56 + 0.51 * pass];
    };
    const pan = (u) => 0.65 * Math.sin(2 * tau * u - 1.3);
    air(0, duration, pan, 75, 630, 1.82, sweep);
    air(0, duration, (u) => -pan(u) * 0.52, 750, 3800, 0.36, sweep);
    // Bridge the wrap with an equal-power crossfade of the same wind.
    const n = Math.round(rate * 0.025);
    for (const channel of [left, right]) {
      for (let i = -n; i < n; i++) {
        const k = (length + i) % length;
        const phase = (1 - Math.abs(i) / n) * Math.PI * 0.5;
        channel[k] =
          Math.cos(phase) * channel[k] + Math.sin(phase) * channel[Math.floor(length / 2) + i];
      }
    }
  } else if (kind === 'strike') {
    // The blade arm whips in, lands a heavy blow, the raider tumbles away
    // with a falling whoosh and hits the cobbles far down the street.
    air(0, 0.075, -0.3, 260, 3200, 0.55, (t, u) => [u ** 2, 0.7 + 0.6 * u]);
    // Body blow: a pitch-dropping sub thump under a fat mid punch.
    layer(
      0.06,
      0.42,
      0,
      (t) => 1.5 * Math.exp(-t * 9.5) * Math.sin(tau * (38 * t + (70 / 26) * (1 - Math.exp(-t * 26)))),
    );
    layer(
      0.06,
      0.2,
      0,
      (t) => 0.75 * Math.exp(-t * 30) * Math.sin(tau * 118 * t + 2.2 * Math.exp(-t * 80)),
    );
    knock(0.062, 186, 0.045, 0.55);
    // Crack of contact and cloth snapping on the impact.
    air(0.06, 0.05, 0, 900, 7600, 1.55, (t) => [Math.exp(-t * 95), 1]);
    air(0.07, 0.16, 0.15, 520, 2900, 0.62, (t) => [Math.exp(-t * 24), 1.2]);
    // Flight: a whoosh that sweeps across and drops in pitch as he flies off.
    air(
      0.1,
      0.62,
      (u) => -0.2 + 0.95 * u,
      120,
      1700,
      1.05,
      (t, u) => [Math.sin(Math.PI * u ** 0.7) ** 1.4 * (1 - 0.55 * u), 1.35 - 1.05 * u],
    );
    // Distant landing: a soft thud and a short skid of grit.
    layer(
      0.66,
      0.3,
      0.55,
      (t) => 0.42 * Math.exp(-t * 18) * Math.sin(tau * (52 * t + 1.2 * Math.exp(-t * 40))),
    );
    knock(0.665, 132, 0.03, 0.2, 0.55);
    air(0.68, 0.24, 0.6, 300, 2600, 0.24, (t, u) => [Math.exp(-t * 9) * (1 - u), 1]);
    reverb(0.34, 1.05);
  } else if (kind === 'smash') {
    // A crate bursts: heavy crunch, splitting grain, then boards, slats and
    // brass fittings clatter down around the runner.
    layer(
      0,
      0.36,
      0,
      (t) => 1.25 * Math.exp(-t * 12) * Math.sin(tau * (46 * t + 1.6 * (1 - Math.exp(-t * 34)))),
    );
    knock(0, 104, 0.075, 0.95);
    knock(0.008, 212, 0.04, 0.6, -0.15);
    knock(0.014, 331, 0.026, 0.42, 0.2);
    air(0, 0.07, 0, 700, 8200, 1.65, (t) => [Math.exp(-t * 70), 1]);
    // Splintering: dense crackle that thins out.
    for (let i = 0; i < 46; i++) {
      const at = 0.006 + 0.32 * (i / 46) ** 1.7,
        pan = (rnd() - 0.5) * 1.3,
        v = 0.85 * (1 - i / 52);
      air(at, 0.03 + 0.03 * rnd(), pan, 1200, 9000, v * 0.7, (t) => [
        Math.exp(-t * (140 + 90 * rnd())),
        1,
      ]);
      if (i % 2 === 0) knock(at, 520 + 1300 * rnd(), 0.004 + 0.006 * rnd(), 0.3 * v, pan);
    }
    // Falling boards: hollow wooden knocks, each a little quieter and lower.
    const boards = [0.2, 0.27, 0.36, 0.41, 0.5, 0.58, 0.63, 0.74, 0.86, 0.97];
    for (const [i, at] of boards.entries()) {
      const pan = (i % 2 ? 1 : -1) * (0.25 + 0.6 * rnd()),
        v = 0.62 * (1 - i / 12);
      knock(at, 150 + 230 * rnd(), 0.03 + 0.03 * rnd(), v, pan);
      knock(at + 0.004, 600 + 700 * rnd(), 0.008, v * 0.45, pan);
      air(at, 0.06, pan, 380, 4200, v * 0.55, (t) => [Math.exp(-t * 70), 1]);
    }
    // Brass fittings ring briefly when they hit the stone.
    for (const [at, hz, pan] of [
      [0.31, 2380, 0.5],
      [0.55, 3120, -0.6],
      [0.79, 2710, 0.35],
    ])
      layer(at, 0.5, pan, (t) => {
        const a = tau * hz * t;
        return (
          0.11 * Math.exp(-t * 9) * (Math.sin(a) + 0.6 * Math.sin(a * 2.76) + 0.35 * Math.sin(a * 5.4))
        );
      });
    reverb(0.3, 0.95);
  } else throw Error('Unknown effect ' + kind);
  for (const channel of [left, right])
    for (let i = 0; i < length; i++) channel[i] = 0.85 * Math.tanh(1.38 * channel[i]);
  return [left, right];
}
