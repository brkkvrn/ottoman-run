// Sounds of the six districts, all synthesised once while the game loads:
// a looping ambience per district, footsteps for each kind of floor, davul
// hits that join the fanfare as the run speeds up, and a mehter flourish.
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
// Value noise for slow, smooth modulation.
function drift(rnd, hz) {
  let a = rnd(),
    b = rnd(),
    phase = 0;
  return (dt) => {
    phase += dt * hz;
    while (phase >= 1) {
      phase -= 1;
      a = b;
      b = rnd();
    }
    const s = phase * phase * (3 - 2 * phase);
    return a + (b - a) * s;
  };
}
function add(out, at, rate, len, pan, voice) {
  const [L, R] = out,
    start = round(at * rate),
    n = round(len * rate);
  const gl = Math.sqrt((1 - pan) / 2),
    gr = Math.sqrt((1 + pan) / 2);
  for (let i = 0; i < n; i++) {
    // Events near the end wrap to the start: ambiences loop.
    const k = (start + i) % L.length;
    const v = voice(i / rate, i / n) * min(1, i / (rate * 0.003), (n - i) / (rate * 0.01));
    L[k] += v * gl;
    R[k] += v * gr;
  }
}
// A Schroeder reverb. For loops it is circular: the tail of the loop's end
// rings into its start.
function room(out, wet, size, rate, loop = true) {
  for (const [c, x] of out.entries()) {
    const n = x.length,
      dry = Float32Array.from(x),
      acc = new Float32Array(n);
    for (const base of [1557, 1617, 1491, 1422, 1277, 1356]) {
      const d = round((base + c * 23) * size * (rate / 44100));
      const buf = new Float32Array(d);
      let j = 0,
        store = 0;
      for (let pass = loop ? 0 : 1; pass < 2; pass++)
        for (let i = 0; i < n; i++) {
          const y = buf[j];
          store = y * 0.6 + store * 0.4;
          buf[j] = dry[i] + store * 0.83;
          j = (j + 1) % d;
          if (pass) acc[i] += y;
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

// One seamless ambience loop per district, mono-compatible stereo.
export function ambience(id, rate) {
  const seconds = 9.8;
  const out = track(seconds, rate);
  const rnd = randomStream(9001 + id * 77);
  const [L, R] = out;
  const n = L.length,
    dt = 1 / rate;
  const noise = () => rnd() * 2 - 1;
  const bed = (filters, level, mod) => {
    const fl = filters(),
      fr = filters();
    for (let i = 0; i < n; i++) {
      const m = mod(i * dt);
      L[i] += fl.reduce((v, f) => f(v), noise()) * level * m;
      R[i] += fr.reduce((v, f) => f(v), noise()) * level * m;
    }
  };
  if (id === 0) {
    // Covered bazaar: the murmur of many voices and copper being handled.
    for (const hz of [380, 720, 1150]) {
      const syllables = drift(rnd, 5 + rnd() * 2),
        swell = drift(rnd, 0.3);
      bed(() => [biquad('band', hz, 1.6, rate)], 0.33, (t) => (0.35 + 0.65 * syllables(dt) ** 2) * (0.6 + 0.4 * swell(dt)));
    }
    for (let k = 0; k < 9; k++) {
      const f = 1900 + rnd() * 1400,
        pan = rnd() * 1.6 - 0.8;
      add(out, rnd() * seconds, rate, 0.7, pan, (t) =>
        0.05 * exp(-t / 0.16) * (sin(tau * f * t) + 0.6 * sin(tau * f * 1.73 * t) + 0.4 * sin(tau * f * 2.61 * t)),
      );
    }
    room(out, 0.35, 1, rate);
  } else if (id === 1) {
    // Shipyard on the Golden Horn: waves on the slipway, gulls, timber creaks.
    const swell = drift(rnd, 0.14);
    bed(() => [biquad('low', 520, 0.7, rate)], 0.9, () => 0.25 + 0.75 * swell(dt) ** 2);
    const foam = drift(rnd, 0.14);
    bed(() => [biquad('high', 2500, 0.7, rate)], 0.08, () => foam(dt) ** 3);
    for (let k = 0; k < 3; k++) gull(out, 0.5 + k * 2.9 + rnd(), rate, rnd, rnd() * 1.4 - 0.7, 0.05);
    for (let k = 0; k < 2; k++) {
      let ph = 0;
      const f = 70 + rnd() * 40;
      add(out, rnd() * seconds, rate, 0.6, rnd() - 0.5, (t, u) => {
        ph += (tau * f * (1 + 0.3 * u + 0.04 * sin(tau * 9 * t))) / rate;
        return 0.04 * sin(Math.PI * u) * ((ph / tau) % 1 - 0.5);
      });
    }
  } else if (id === 2) {
    // Tiled courtyard: a marble fountain and sparrows.
    const splash = drift(rnd, 11);
    bed(() => [biquad('band', 2800, 1.1, rate)], 0.22, () => 0.4 + 0.6 * splash(dt));
    const bubble = drift(rnd, 7);
    bed(() => [biquad('band', 640, 2.5, rate)], 0.14, () => bubble(dt) ** 2);
    for (let k = 0; k < 7; k++) chirp(out, rnd() * seconds, rate, rnd, rnd() * 1.6 - 0.8, 0.035, 2 + Math.floor(rnd() * 3));
    room(out, 0.25, 0.8, rate);
  } else if (id === 3) {
    // Galata rooftops: wind over the tiles, far-off gulls.
    const gust = drift(rnd, 0.22);
    bed(() => [biquad('low', 700, 0.7, rate)], 0.75, () => 0.2 + 0.8 * gust(dt) ** 2);
    const whistle = drift(rnd, 0.17);
    bed(() => [biquad('band', 980, 9, rate)], 0.34, () => whistle(dt) ** 3);
    for (let k = 0; k < 2; k++) gull(out, 1 + k * 4.2 + rnd(), rate, rnd, rnd() * 1.4 - 0.7, 0.022);
  } else if (id === 4) {
    // Basilica Cistern: water dripping into the pool, a low hum, long echoes.
    const lap = drift(rnd, 0.5);
    bed(() => [biquad('low', 300, 0.7, rate)], 0.35, () => 0.3 + 0.7 * lap(dt));
    for (let i = 0; i < n; i++) {
      const t = i * dt,
        hum = 0.012 * (sin(tau * 55 * t) + 0.6 * sin(tau * 82.5 * t)) * (0.7 + 0.3 * sin(tau * 0.11 * t));
      L[i] += hum;
      R[i] += hum;
    }
    for (let k = 0; k < 14; k++) {
      const f = 900 + rnd() * 1500;
      let ph = 0;
      add(out, rnd() * seconds, rate, 0.12, rnd() * 1.6 - 0.8, (t) => {
        ph += (tau * f * (1 + 2.4 * t)) / rate;
        return 0.07 * exp(-t / 0.025) * sin(ph);
      });
    }
    room(out, 0.9, 2.2, rate);
  } else {
    // Tulip garden: birdsong and a soft breeze through the cypresses.
    const breeze = drift(rnd, 0.2);
    bed(() => [biquad('low', 900, 0.7, rate), biquad('high', 120, 0.7, rate)], 0.4, () => 0.2 + 0.6 * breeze(dt) ** 2);
    for (let k = 0; k < 12; k++) chirp(out, rnd() * seconds, rate, rnd, rnd() * 1.6 - 0.8, 0.03, 3 + Math.floor(rnd() * 5));
    room(out, 0.15, 0.7, rate);
  }
  // Fold the last 0.8 s over the first with an equal-power crossfade, so
  // the loop point has neither a click nor a dip.
  const fold = round(0.8 * rate),
    loop = n - fold;
  const seamless = out.map((x) => {
    const y = x.slice(0, loop);
    for (let i = 0; i < fold; i++) {
      const w = i / fold;
      y[i] = x[i] * sin((w * Math.PI) / 2) + x[loop + i] * Math.cos((w * Math.PI) / 2);
    }
    return y;
  });
  return normalise(seamless, 0.5);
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
  const body = (at, hz, volume, decay) => add(out, at, rate, decay * 5, 0, (t) => volume * exp(-t / decay) * sin(tau * hz * t * (1 - 0.3 * t)));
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
    add(out, at, rate, 1.4, 0, (t) => volume * exp(-t / 0.32) * (sin(tau * 48 * t * (1 + 0.35 * exp(-t / 0.04))) + 0.3 * sin(tau * 77 * t)));
  kos(0, 0.7);
  kos(0.34, 0.7);
  kos(0.68, 1);
  const bp = biquad('band', 1300, 2.5, rate);
  for (let k = 0; k < 10; k++)
    add(out, k * 0.068, rate, 0.08, k % 2 ? 0.3 : -0.3, (t) => bp(rnd() * 2 - 1) * exp(-t / 0.014) * (1 + k * 0.12));
  const hp = biquad('high', 4200, 0.7, rate);
  add(out, 0.68, rate, 1.7, 0, (t) => hp(rnd() * 2 - 1) * exp(-t / 0.45) * 0.7 * (1 + 0.4 * sin(tau * 5300 * t)));
  room(out, 0.35, 1.3, rate, false);
  return normalise(out, 0.8);
}
