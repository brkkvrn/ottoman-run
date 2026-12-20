import { Quaternion, Vector3, MathUtils } from 'three';

const { sin, cos, PI, min, max, abs } = Math;
const tau = 2 * PI,
  smooth = MathUtils.smoothstep;
const cache = new WeakMap();
const turn = (x, y, z, a, b, c) =>
  new Quaternion().setFromUnitVectors(
    new Vector3(x, y, z).normalize(),
    new Vector3(a, b, c).normalize(),
  );
const upper = turn(103, -182, 0, 68, -135, 144);
const fore = turn(83, -155, 0, -135, -38, 108);
const bent = upper.clone().invert().multiply(fore);
const palm = fore
  .clone()
  .invert()
  .multiply(new Quaternion(-0.5, -0.5, -0.5, 0.5));

function bind(root) {
  const get = (name) => root.getObjectByName(name);
  const state = {
    head: get('Head'),
    tassel: get('Tassel'),
    arm: get('UpperArmL'),
    elbow: get('ForearmL'),
    hand: get('HandL'),
    portrait: get('Portrait'),
    drape: get('Drape'),
    springs: {},
    reward: 0,
    coins: null,
  };
  cache.set(root, state);
  return state;
}
function set(mesh, key, value) {
  mesh.morphTargetInfluences[mesh.morphTargetDictionary[key]] = value;
}
// Integrate a damped spring in small steps, including on low frame rates.
function follow(state, key, target, stiffness, dt) {
  const p = (state.springs[key] ??= { x: target, v: 0 });
  const n = Math.ceil(dt * 120);
  if (!n) return p.x;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    p.v += ((target - p.x) * stiffness ** 2 - 1.27 * stiffness * p.v) * h;
    p.x += p.v * h;
  }
  return p.x;
}
function pulse(t, start, end, ramp) {
  return smooth(t, start, start + ramp) * (1 - smooth(t, end - ramp, end));
}

// Called directly after applyPose, both for live play and the exported clips.
export function perform(
  root,
  { dt, t, front, phase, air, slide, lean = 0, over = 0, spread = 0, sim, clip },
) {
  const state = cache.get(root) || bind(root);
  const { head, tassel, portrait, drape, arm, elbow, hand } = state;
  if (!portrait || !drape) return;
  const running = (1 - front) * (1 - air) * (1 - slide) * (1 - over);
  const idle = front * (1 - air) * (1 - slide) * (1 - over) * (1 - spread);
  const time = t % 6;
  const surprised = max(air, over, sim?.falling ? 1 : 0);
  const pat = idle * pulse(time, 1.48, 3.95, 0.65);
  const glance = idle * (pulse(time, 0.32, 1.72, 0.36) - pulse(time, 4.02, 5.69, 0.42));
  const blink =
    clip === 'Run' ? 0 : max(pulse(time, 0.88, 1.09, 0.083), pulse(time, 3.69, 3.89, 0.08));
  if (sim) {
    if (state.coins != null && sim.coins > state.coins) state.reward = 1;
    state.coins = sim.coins;
    state.reward = max(0, state.reward - dt * 2.4);
  }
  const joy = max(pat, state.reward);
  const squint = min(1, max(blink, 0.22 * slide, 0.06 * running, 0.08 * joy));
  set(portrait, 'Blink', squint - 0.09 * surprised);
  set(portrait, 'Gaze', MathUtils.clamp(glance * 0.9 - lean * 1.6, -1, 1) * (1 - squint));
  set(
    portrait,
    'Brows',
    surprised * 0.95 + joy * 0.42 - 0.54 * slide - 0.31 * running + 0.23 * abs(glance),
  );
  set(portrait, 'Smile', joy - 0.7 * surprised - 0.35 * slide);
  head.rotation.y += glance * 0.25;
  head.rotation.x += pat * 0.115 - surprised * 0.105;
  head.rotation.z += 0.066 * glance;
  if (pat > 0) {
    arm.quaternion.slerp(upper, pat);
    elbow.quaternion.slerp(bent, pat);
    hand.quaternion.slerp(palm, pat);
    arm.rotation.x += 0.03 * pat * sin(t * tau * 1.65);
    arm.rotation.z += 0.05 * pat * cos(t * tau * 1.65);
  }
  const bounce = cos(2 * phase - 0.45) * running;
  const wind = running + spread;
  const breath = sin((time * tau) / 3);
  const drive = (key, v, k) => follow(state, key, v, k, min(0.08, dt));
  const belly = drive(
    'belly',
    bounce * 0.95 + 0.34 * breath * idle + 0.45 * air - 0.46 * slide,
    26,
  );
  set(drape, 'Belly', belly);
  set(
    portrait,
    'Whiskers',
    drive('whiskers', 0.89 * bounce - 0.67 * surprised - 0.54 * joy + 0.13 * breath * idle, 29),
  );
  set(
    drape,
    'Sway',
    drive('sway', 0.82 * running * sin(phase) + 0.12 * idle * breath + 1.4 * lean + spread, 14),
  );
  set(
    drape,
    'Flutter',
    max(
      0,
      drive('flutter', 0.48 * wind + 0.37 * bounce + 0.9 * air + 0.67 * slide + 0.06 * idle, 18),
    ),
  );
  tassel.rotation.z += drive(
    'thread',
    -0.21 * bounce + 0.15 * breath * idle - 0.37 * lean - 0.28 * air,
    17,
  );
}
