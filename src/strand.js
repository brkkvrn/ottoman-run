import { Vector3, Quaternion } from 'three';

// Coordinates relative to HandL, measured on the thumb/index profile in sculpt.js.
// The shorter arc is captive between thumb and index; the longer arc is free.
const grip = [
  [-0.042, -0.216, 0.071],
  [-0.027, -0.181, 0.082],
  [-0.012, -0.156, 0.107],
  [0.02, -0.143, 0.122],
  [0.059, -0.148, 0.119],
  [0.089, -0.166, 0.101],
  [0.095, -0.198, 0.078],
];
export const clasp = 19;
const vectors = (n) => Array.from({ length: n }, () => new Vector3());
export function strand(root, hand) {
  const pins = grip.map((p) => new Vector3(...p));
  const anchor = vectors(7),
    before = vectors(7);
  const points = vectors(35),
    prev = vectors(35),
    result = vectors(35);
  const temp = new Vector3(),
    axis = new Vector3(),
    center = new Vector3();
  const wrist = new Quaternion(),
    handCenter = new Vector3();
  let last = -1,
    scale = 1;
  // A constrained strand uses damped Verlet steps in the camera's translating
  // frame, so a wrist flick, side-step, landing or spin imparts real momentum.
  function constrain(i, j, distance, weight = 1) {
    const a = points[i],
      b = points[j];
    temp.subVectors(b, a);
    const d = temp.length();
    if (d < 1e-7) return;
    const factor = ((d - distance * scale) / d) * weight;
    if (i > 6) a.addScaledVector(temp, j > 6 ? factor * 0.5 : factor);
    if (j > 6) b.addScaledVector(temp, i > 6 ? -factor * 0.5 : -factor);
  }
  function step(dt, alpha, ground) {
    for (let i = 0; i <= 6; i++) points[i].lerpVectors(before[i], anchor[i], alpha);
    for (let i = 7; i < 35; i++) {
      const p = points[i];
      temp
        .subVectors(p, prev[i])
        .multiplyScalar(Math.exp(-(i > 32 ? 5 : 3.8) * dt))
        .clampLength(0, dt * scale * 10);
      prev[i].copy(p);
      p.add(temp);
      p.y -= dt * dt * scale * 15;
    }
    for (let pass = 0; pass < 9; pass++) {
      // Long braces transfer a pull down each side without elastic stretching.
      for (let j = 1; j <= 12; j++) {
        const i = 19 - j,
          k = 19 + j;
        const span = 0.054 + 0.133 * Math.sin((j / 13) * 2.2);
        constrain(i, k, span, 0.17);
      }
      for (let i = 6; i < 33; i++) constrain(i, (i + 1) % 33, 0.0375);
      for (let i = 32; i >= 6; i--) constrain(i, (i + 1) % 33, 0.0375);
      constrain(clasp, 33, 0.103);
      constrain(33, 34, 0.116);
      for (let i = 7; i < 35; i++) {
        const p = points[i];
        // Rounded guard around the knuckles and a body clearance cylinder.
        temp.subVectors(p, handCenter);
        if (temp.lengthSq() < 0.0096 * scale * scale)
          p.copy(handCenter).add(temp.setLength(0.098 * scale));
        temp.subVectors(p, root.position);
        const radius = (temp.y > 1.1 * scale ? 0.525 : 0.452) * scale;
        temp.y = 0;
        if (temp.lengthSq() < radius * radius) {
          temp.setLength(radius);
          p.x = root.position.x + temp.x;
          p.z = root.position.z + temp.z;
        }
        p.y = Math.max(p.y, ground + 0.021 * scale);
      }
    }
  }
  let remainder = 0;
  function solve(t, ground = 0) {
    hand.getWorldQuaternion(wrist);
    const dt = t - last;
    const fresh = last < 0 || dt < 0 || dt > 0.16 || scale !== root.scale.x;
    scale = root.scale.x;
    last = t;
    for (let i = 0; i < 7; i++) anchor[i].copy(pins[i]).applyMatrix4(hand.matrixWorld);
    handCenter.set(0.038, -0.212, 0.064).applyMatrix4(hand.matrixWorld);
    center.lerpVectors(anchor[0], anchor[6], 0.5);
    if (fresh || before[0].distanceToSquared(anchor[0]) > 1.25) {
      axis.subVectors(anchor[6], anchor[0]).normalize();
      for (let i = 0; i < 7; i++) before[i].copy(anchor[i]);
      for (let j = 1; j < 27; j++) {
        const a = j / 26;
        points[6 + j].copy(center).addScaledVector(axis, scale * 0.086 * Math.cos(Math.PI * a));
        points[6 + j].y -= scale * (0.45 - 0.45 * Math.abs(2 * a - 1));
      }
      points[33].copy(points[clasp]);
      points[33].y -= 0.103 * scale;
      points[34].copy(points[33]);
      points[34].y -= 0.116 * scale;
      for (let i = 0; i < 35; i++) prev[i].copy(points[i]);
      for (let i = 0; i < 24; i++) step(1 / 120, 1, ground);
      remainder = 0;
    } else if (dt > 0) {
      remainder += dt;
      const count = Math.min(12, Math.floor(remainder * 120));
      if (count) {
        remainder = Math.max(0, Math.min(1 / 120, remainder - count / 120));
        for (let k = 1; k <= count; k++) step(1 / 120, k / count, ground);
        for (let i = 0; i < 7; i++) before[i].copy(anchor[i]);
      }
    }
    // Convert to the unrotated hand-local render frame. The grip stays exact
    // even at refresh rates higher than the fixed simulation frequency.
    for (let i = 0; i < 35; i++)
      result[i]
        .copy(i < 7 ? anchor[i] : points[i])
        .sub(center)
        .divideScalar(scale);
    return result;
  }
  return {
    solve,
    center,
    wrist,
    reset() {
      last = -1;
    },
  };
}
