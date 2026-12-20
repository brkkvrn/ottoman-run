// Synthesised footsteps, davul strokes and mehter flourish.
import { randomStream } from './runner.js';

const tau = 2 * Math.PI;
const { sin, exp, min, max, abs, round } = Math;

// Welcome Fanfare.mp3 keeps a steady beat: measured from its onsets, the
// period drifts less than 6 ms over the whole 174 s loop.
export const BEAT = 0.5516,
  FIRST_BEAT = 0.264;

// Kapalıçarşı, Haliç Tersanesi, Çinili Avlu, Galata Çatıları, Yerebatan
// Sarnıcı, Lale Bahçesi.
export const FLOORS = ['stone', 'wood', 'tile', 'roof', 'wet', 'gravel'];
// How each district colours the music: reverb send and lowpass cutoff.
export const ROOMS = [
  { wet: 0.06, cutoff: 17000 },
  { wet: 0.16, cutoff: 11000 },
  { wet: 0.1, cutoff: 15000 },
  { wet: 0.05, cutoff: 17000 },
  { wet: 0.48, cutoff: 3600 },
  { wet: 0.05, cutoff: 16000 },
];

function track(seconds, rate) {
  return [new Float32Array(round(seconds * rate)), new Float32Array(round(seconds * rate))];
}
// RBJ biquad, run over a signal in place.
function biquad(type, hz, q, rate) {
  const w = (tau * hz) / rate,
    a = sin(w) / (2 * q),
    c = Math.cos(w);
  let b0, b1, b2;
  if (type === 'low') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
  else if (type === 'high') [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  else [b0, b1, b2] = [a, 0, -a];
  const a0 = 1 + a,
    a1 = -2 * c,
    a2 = 1 - a;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}
function add(out, at, rate, len, pan, voice) {
  const [L, R] = out,
    start = round(at * rate),
    n = round(len * rate);
  const gl = Math.sqrt((1 - pan) / 2),
    gr = Math.sqrt((1 + pan) / 2);
  for (let i = 0; i < n; i++) {
    const k = start + i;
    if (k >= L.length) break;
    const v = voice(i / rate, i / n) * min(1, i / (rate * 0.003), (n - i) / (rate * 0.01));
    L[k] += v * gl;
    R[k] += v * gr;
  }
}
// Schroeder reverb for single sounds.
function room(out, wet, size, rate) {
  for (const [c, x] of out.entries()) {
    const n = x.length,
      dry = Float32Array.from(x),
      acc = new Float32Array(n);
    for (const base of [1557, 1617, 1491, 1422, 1277, 1356]) {
      const d = round((base + c * 23) * size * (rate / 44100));
      const buf = new Float32Array(d);
      let j = 0,
        store = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[j];
        store = y * 0.6 + store * 0.4;
        buf[j] = dry[i] + store * 0.83;
        j = (j + 1) % d;
        acc[i] += y;
      }
    }
    for (let i = 0; i < n; i++) x[i] = dry[i] * (1 - wet * 0.5) + (acc[i] / 6) * wet;
  }
}
function gull(out, at, rate, rnd, pan, volume) {
  const calls = 2 + Math.floor(rnd() * 3);
  for (let k = 0; k < calls; k++) {
    const len = 0.22 + rnd() * 0.12,
      top = 1500 + rnd() * 500;
    let ph = 0;
    add(out, at + k * (len + 0.06), rate, len, pan, (t, u) => {
      const f = top * (1 - 0.32 * u * u) * (1 + 0.025 * sin(tau * 28 * t));
      ph += (tau * f) / rate;
      const env = sin(Math.PI * min(1, u * 1.4)) ** 0.7;
      return volume * env * (sin(ph) + 0.35 * sin(2 * ph) + 0.18 * sin(3 * ph));
    });
  }
}
function chirp(out, at, rate, rnd, pan, volume, notes = 3) {
  for (let k = 0; k < notes; k++) {
    const a = 2600 + rnd() * 1800,
      b = a + (rnd() - 0.3) * 1600,
      len = 0.05 + rnd() * 0.07;
    let ph = 0;
    add(out, at + k * (len + 0.03 + rnd() * 0.05), rate, len, pan, (t, u) => {
      ph += (tau * (a + (b - a) * u) * (1 + 0.04 * sin(tau * 60 * t))) / rate;
      return volume * sin(Math.PI * u) * sin(ph);
    });
  }
}

// Short accents with no noise bed or loop. Each is cached on its first visit.
export function districtCue(kind, rate) {
  const out = track(kind === 'gull' ? 1.65 : 0.96, rate);
  const rnd = randomStream(9017);
  if (kind === 'gull') gull(out, 0, rate, rnd, -0.35, 1);
  else if (kind === 'bird') chirp(out, 0, rate, rnd, 0.28, 1, 4);
  else if (kind === 'drip') {
    for (const at of [0, 0.45]) {
      const freq = 900 + rnd() * 1500;
      add(out, at, rate, 0.14, rnd() - 0.5, (t) => exp(-t / 0.025) * sin(tau * freq * t * (1 + 1.2 * t)));
    }
    room(out, 0.65, 2.2, rate);
  } else {
    add(out, 0, rate, 0.7, -0.4, (t) => exp(-t / 0.16) * (sin(tau * 1950 * t) + 0.6 * sin(tau * 3373 * t)));
  }
  return normalise(out, 0.7);
}
function normalise(out, level) {
  let peak = 0;
  for (const x of out) for (let i = 0; i < x.length; i++) peak = max(peak, abs(x[i]));
  for (const x of out) for (let i = 0; i < x.length; i++) x[i] *= level / peak;
  return out;
}

// A footstep on the given floor. Variants differ in their random seed.
export function footstep(floor, variant, rate) {
  const out = track(0.22, rate);
  const rnd = randomStream(311 + variant * 17 + FLOORS.indexOf(floor) * 1000);
  const noise = () => rnd() * 2 - 1;
  const burst = (at, len, filters, volume, decay) => {
    const f = filters.map(([type, hz, q]) => biquad(type, hz, q, rate));
    add(out, at, rate, len, 0, (t) => f.reduce((v, g) => g(v), noise()) * volume * exp(-t / decay));
  };
  const body = (at, hz, volume, decay) =>
    add(out, at, rate, decay * 5, 0, (t) => volume * exp(-t / decay) * sin(tau * hz * t * (1 - 0.3 * t)));
  const tilt = 0.9 + 0.2 * rnd();
  if (floor === 'stone') {
    body(0, 120 * tilt, 0.5, 0.025);
    burst(0, 0.05, [['low', 1400 * tilt, 0.7]], 0.9, 0.012);
    burst(0.004, 0.03, [['high', 4500, 0.7]], 0.25, 0.006);
  } else if (floor === 'wood') {
    for (const [hz, q, v] of [
      [210, 6, 2.2],
      [470, 5, 1.4],
    ])
      burst(0, 0.18, [['band', hz * tilt, q]], v, 0.05);
    body(0, 95 * tilt, 0.35, 0.03);
  } else if (floor === 'tile') {
    burst(0, 0.04, [['band', 2600 * tilt, 3]], 2.3, 0.009);
    body(0, 160 * tilt, 0.28, 0.02);
  } else if (floor === 'roof') {
    burst(0, 0.12, [['band', 900 * tilt, 7]], 2.2, 0.03);
    burst(0.018, 0.1, [['band', 1650 * tilt, 7]], 1.2, 0.025);
    body(0, 110, 0.3, 0.025);
  } else if (floor === 'wet') {
    burst(0, 0.16, [['band', 1800 * tilt, 1.2]], 0.9, 0.045);
    burst(0, 0.05, [['low', 900, 0.7]], 0.8, 0.02);
    for (let k = 0; k < 4; k++) {
      const f = 1400 + rnd() * 1800,
        at = 0.03 + rnd() * 0.09;
      add(out, at, rate, 0.04, rnd() - 0.5, (t) => 0.12 * exp(-t / 0.01) * sin(tau * f * (1 + 3 * t) * t));
    }
  } else {
    // Gravel: a crunch of tiny grains on top of the heel.
    body(0, 105 * tilt, 0.32, 0.025);
    const hp = biquad('high', 1600, 0.7, rate);
    let grain = 0;
    add(out, 0, rate, 0.09, 0, (t, u) => {
      if (rnd() < 0.012 * (1 - u)) grain = 1;
      grain *= 0.86;
      return hp(noise() * grain) * 0.9;
    });
  }
  return out;
}

// Davul strokes: the deep düm, the rim tek, and a zil splash.
export function stroke(kind, rate) {
  const out = track(kind === 'zil' ? 0.6 : 0.4, rate);
  const rnd = randomStream(kind === 'düm' ? 71 : kind === 'tek' ? 72 : 73);
  if (kind === 'düm') {
    add(out, 0, rate, 0.4, 0, (t) => 0.9 * exp(-t / 0.09) * sin(tau * 62 * t * (1 + 0.5 * exp(-t / 0.02))));
    const lp = biquad('low', 600, 0.7, rate);
    add(out, 0, rate, 0.05, 0, (t) => lp(rnd() * 2 - 1) * exp(-t / 0.012) * 0.8);
  } else if (kind === 'tek') {
    const bp = biquad('band', 1800, 2, rate);
    add(out, 0, rate, 0.08, 0, (t) => bp(rnd() * 2 - 1) * exp(-t / 0.012) * 2.4);
    add(out, 0, rate, 0.1, 0, (t) => 0.25 * exp(-t / 0.02) * sin(tau * 330 * t));
  } else {
    const hp = biquad('high', 5200, 0.7, rate);
    add(out, 0, rate, 0.6, 0, (t) => {
      const v = hp(rnd() * 2 - 1);
      return v * exp(-t / 0.16) * 0.55 * (1 + 0.5 * sin(tau * 6100 * t));
    });
  }
  return out;
}

// Mehter flourish for a new record: three kös strokes, nakkare roll, zil.
export function mehter(rate) {
  const out = track(2.4, rate);
  const rnd = randomStream(1453);
  const kos = (at, volume) =>
    add(
      out,
      at,
      rate,
      1.4,
      0,
      (t) => volume * exp(-t / 0.32) * (sin(tau * 48 * t * (1 + 0.35 * exp(-t / 0.04))) + 0.3 * sin(tau * 77 * t)),
    );
  kos(0, 0.7);
  kos(0.34, 0.7);
  kos(0.68, 1);
  const bp = biquad('band', 1300, 2.5, rate);
  for (let k = 0; k < 10; k++)
    add(out, k * 0.068, rate, 0.08, k % 2 ? 0.3 : -0.3, (t) => bp(rnd() * 2 - 1) * exp(-t / 0.014) * (1 + k * 0.12));
  const hp = biquad('high', 4200, 0.7, rate);
  add(out, 0.68, rate, 1.7, 0, (t) => hp(rnd() * 2 - 1) * exp(-t / 0.45) * 0.7 * (1 + 0.4 * sin(tau * 5300 * t)));
  room(out, 0.35, 1.3, rate);
  return normalise(out, 0.8);
}
