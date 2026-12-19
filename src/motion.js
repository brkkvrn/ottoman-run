import { mix, clamp } from './runner.js';

const cycle = Math.PI * 2;
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const upper = Math.hypot(191, 4) * 0.00204,
  lower = Math.hypot(142, 4) * 0.00204;
const thighOffset = Math.atan2(4, 191),
  shinOffset = Math.atan2(4, 142);
const idleHip = 1.069;

// Two-link solution in the sagittal plane. The shin rest pose is slightly angled.
function legIK(hip, z, y, pitch, toe) {
  const down = hip - 95 * 0.00204 - y;
  const b = Math.acos(
    clamp((down * down + z * z - upper ** 2 - lower ** 2) / (2 * upper * lower), -1, 1),
  );
  const a = Math.atan2(-z, down) - Math.atan2(lower * Math.sin(b), upper + lower * Math.cos(b));
  const thigh = a + thighOffset,
    calf = b - thighOffset - shinOffset;
  return [thigh, calf, pitch - thigh - calf, toe];
}

// Heel lift, thigh drive and late extension. The free leg follows joint
// arcs in degrees. The first and last poses come from the planted foot.
const recovery = [
  // phase, thigh, knee flexion, shoe pitch, toe flexion
  [0.085, 32, 43, 57, -9],
  [0.185, 36, 65, 86, -1],
  [0.29, 22, 95, 93, 0],
  [0.41, -7, 119, 86, 0],
  [0.52, -40, 121, 63, 0],
  [0.64, -64, 97, 26, 0],
  [0.73, -64, 73, 3, 0],
  [0.84, -54, 45, -7, 0],
  [0.92, -43, 30, -7, 0],
  [0.968, -35, 24, -3, 0],
];
const rad = Math.PI / 180;
export const CONTACT_TRAVEL = 0.615;
function ride(phase, stance) {
  return 1.065 - 0.041 * Math.cos(2 * (phase - 0.42 * stance));
}
function plant(t) {
  // Roll over the ball of the foot without sliding the toe on the ground.
  const roll = clamp((t - 0.32) / 0.68);
  const pitch = 0.45 * roll * roll * (2 - roll);
  const z = 0.19 - t * CONTACT_TRAVEL + 0.212 * (1 - Math.cos(pitch)) + 0.161 * Math.sin(pitch);
  const y = 0.207 + 0.212 * Math.sin(pitch) - 0.161 * (1 - Math.cos(pitch));
  return [z, y, pitch, -pitch];
}
function endpoint(push, stance) {
  const [z, y, p, toe] = plant(push);
  const [a, b] = legIK(ride(push * stance, stance), z, y, p, toe);
  return [1 - push, (a - thighOffset) / rad, (b + thighOffset + shinOffset) / rad, p / rad, toe / rad];
}
function swing(t, stance, hip) {
  const keys = [endpoint(1, stance), ...recovery, endpoint(0, stance)];
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
  const a = keys[i],
    b = keys[i + 1],
    h = b[0] - a[0],
    u = (t - a[0]) / h;
  const prev = keys[i - 1],
    next = keys[i + 2];
  const [thigh, knee, pitch, toe] = [1, 2, 3, 4].map((k) => {
    const m = prev ? (b[k] - prev[k]) / (b[0] - prev[0]) : (b[k] - a[k]) / h;
    const n = next ? (next[k] - a[k]) / (next[0] - a[0]) : (b[k] - a[k]) / h;
    return rad * (mix(a[k], b[k], smooth(u)) + h * u * (1 - u) * ((1 - u) * m - u * n));
  });
  // Return an ankle target so jumps and slides can blend in foot space.
  const z = -upper * Math.sin(thigh) - lower * Math.sin(thigh + knee);
  const y = hip - 0.1938 - upper * Math.cos(thigh) - lower * Math.cos(thigh + knee);
  return [z, y, pitch, toe];
}
function stride(phase, stance, hip) {
  const a = phase % cycle;
  return a <= stance ? plant(a / stance) : swing((a - stance) / (cycle - stance), stance, hip);
}
const rest = [0, 0.204, 0, 0];
export function applyPose(
  root,
  front,
  phase,
  air,
  slide,
  lean,
  over,
  idle,
  metresPerRadian = 0.78,
  spread = 0,
  sprint = 0,
) {
  const part = (name) => root.getObjectByName(name);
  const pivot = part('Hips'),
    torso = part('Spine'),
    head = part('Head'),
    tassel = part('Tassel');
  const run = 1 - front,
    moving = (1 - air) * (1 - over) * run * (1 - slide);
  const stance = CONTACT_TRAVEL / metresPerRadian;
  const height = ride(phase, stance);
  const standing = mix(height, idleHip, front);
  pivot.position.set(
    (0.012 * Math.cos(phase - 0.3) - 0.105 * lean) * moving,
    mix(standing, 0.535, slide) - 0.125 * over,
    slide * 0.23,
  );
  // Lean the chest independently, so lane changes don't tilt planted soles.
  pivot.rotation.set(0.17 * air - 1.31 * slide - 0.34 * over, 0, -over * 0.18);
  const counter = Math.cos(phase + 1.19);
  const pump = Math.cos(phase + 1.37);
  // Pitch through the spine only, with a counter-rotation to keep the gaze level.
  const pitchForward = 8 * rad * smooth(sprint) * moving * (1 - spread);
  torso.rotation.set(
    (0.205 + 0.017 * Math.sin(2 * phase - 0.4)) * moving + 0.018 * Math.sin(idle) * front + pitchForward,
    0.083 * pump * moving + 0.035 * front,
    lean * 0.68 + front * 0.014 * Math.sin(idle) - 0.027 * Math.cos(phase - 0.3) * moving,
  );
  head.rotation.set(
    0.046 * Math.sin(idle) * front - 0.15 * moving + 0.34 * slide - pitchForward * 0.84,
    -torso.rotation.y * 0.65 + 0.09 * front * Math.sin(idle) - 0.27 * lean * moving,
    -lean * 0.33,
  );
  tassel.rotation.set(
    0.46 * run + 0.29 * moving * Math.cos(phase * 2),
    0,
    0.21 * Math.sin(idle) + 0.17 * moving * counter,
  );
  for (const s of [-1, 1]) {
    const side = s === 1 ? 'L' : 'R';
    const shoulder = part('Clavicle' + side),
      arm = part('UpperArm' + side),
      elbow = part('Forearm' + side),
      hand = part('Hand' + side);
    const wave = counter * s;
    shoulder.rotation.set(
      0,
      0.085 * pump * moving,
      s *
        (0.11 * air +
          (0.023 * Math.cos(2 * phase) - 0.04 * wave) * moving +
          0.015 * Math.sin(idle) * front),
    );
    arm.rotation.set(
      (0.72 * wave + 0.105) * moving + 0.22 * front + air * (s * 0.88 + 0.06) - over + 0.2 * slide,
      -s * (front * 0.29 + 0.06 + (0.14 - 0.085 * wave) * moving),
      s *
        (-0.16 +
          0.23 * front +
          0.45 * air +
          0.42 * over +
          0.03 * Math.sin(idle) * (1 - moving) -
          0.045 * moving),
    );
    elbow.rotation.set(
      -0.44 * front +
        (-1.46 + 0.245 * s * Math.cos(phase + 0.9) + 0.055 * Math.sin(2 * phase)) * moving -
        0.55 * air -
        0.26 * slide,
      0,
      -s * 0.12 * front,
    );
    hand.rotation.set(
      -0.09 * front + (0.09 * s * Math.cos(phase + 0.69) + 0.03) * moving + 0.15 * slide,
      s * (0.1 + 0.09 * moving),
      -s * (0.12 + 0.11 * moving),
    );
    if (spread) {
      for (const [joint, angle] of [
        [shoulder, 0.14],
        [arm, 0.93],
        [elbow, -0.04],
        [hand, 0.04],
      ]) {
        joint.rotation.x *= 1 - spread;
        joint.rotation.y *= 1 - spread;
        joint.rotation.z = mix(joint.rotation.z, s * angle, spread);
      }
    }
    const step = stride(phase + (s === 1 ? 0 : Math.PI), stance, height);
    const jump = s > 0 ? [-0.39, 0.59, 0.85, -0.15] : [0.46, 0.59, 0.02, 0];
    const sliding = [0.573 + s * 0.016, 0.238, -0.96, 0];
    const hit = [0.18, 0.265, -0.22, 0];
    // Blend contact targets rather than joint angles. Otherwise the legs
    // cut through the ground as the hips descend into a slide.
    const target = step.map((v, i) => {
      const x = mix(mix(v, rest[i], front), jump[i], air);
      return mix(mix(x, sliding[i], slide), hit[i], over);
    });
    target[1] += 0.029 * Math.sin(Math.PI * slide);
    const pitch = pivot.rotation.x;
    const angles = legIK(pivot.position.y + 0.1938 * (1 - Math.cos(pitch)), ...target);
    // Open the outside leg for balance and reach across during recovery.
    const reach = 0.5 + 0.5 * Math.sin(phase + 1.3) * s;
    const lateral = moving * lean * (0.13 - 0.48 * reach);
    part('Thigh' + side).rotation.set(angles[0] - pitch, 0, s * (0.11 * slide + 0.13 * air) + lateral);
    part('Shin' + side).rotation.x = angles[1];
    part('Foot' + side).rotation.set(angles[2], 0, -lateral);
    part('Toe' + side).rotation.x = angles[3];
  }
}
