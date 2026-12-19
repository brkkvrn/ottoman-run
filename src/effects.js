import { SPIN, randomStream } from './runner.js';

// Render short mono-compatible stereo effects once. No audio files or audio
// work on the physics thread when an obstacle actually gets hit.
export function effectSamples(kind, rate = 44100) {
  const duration = { spin: SPIN, strike: 0.44, smash: 0.72 }[kind];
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
  if (kind === 'spin') {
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
    // Rapid pitch drop and a short, dry slap followed by the body flying off.
    layer(
      0,
      0.27,
      0,
      (t) => 1.32 * Math.exp(-23 * t) * Math.sin(tau * (61 * t + 4.4 * (1 - Math.exp(-58 * t)))),
    );
    air(0, 0.107, 0, 310, 6800, 1.4, (t) => [Math.exp(-60 * t), 1]);
    knock(0.012, 156, 0.032, 0.49);
    air(
      0.042,
      0.395,
      (u) => 0.76 * u,
      95,
      1230,
      0.88,
      (t, u) => [Math.sin(Math.PI * u) ** 1.5, 1.15 - 0.95 * u],
    );
  } else if (kind === 'smash') {
    // A hollow box, splitting joints, then diminishing off-centre impacts.
    knock(0, 119, 0.057, 0.78);
    knock(0.016, 244, 0.029, 0.43);
    for (let i = 0; i < 17; i++) {
      const at = 0.195 * (i / 17) ** 1.4,
        pan = rnd() - 0.5;
      const v = 0.95 - i * 0.034;
      air(at, 0.085, pan, 620, 5900, v, (t) => [Math.exp(-t * 92), 1]);
      knock(at, 380 + 720 * rnd(), 0.006 + 0.007 * rnd(), 0.36 * v, pan);
    }
    for (const [i, at] of [0.149, 0.214, 0.259, 0.331, 0.353, 0.411, 0.487, 0.565].entries()) {
      const p = (i % 2 ? 1 : -1) * (0.31 + 0.51 * rnd());
      knock(at, 235 + 455 * rnd(), 0.017 + 0.013 * rnd(), 0.39 - 0.036 * i, p);
      air(at, 0.04, p, 410, 4400, 0.29, (t) => [Math.exp(-t * 128), 1]);
    }
  } else throw Error('Unknown effect ' + kind);
  for (const channel of [left, right])
    for (let i = 0; i < length; i++) channel[i] = 0.85 * Math.tanh(1.38 * channel[i]);
  return [left, right];
}
