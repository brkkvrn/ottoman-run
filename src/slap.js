import { Vector3, Quaternion, Matrix4, MathUtils } from 'three';
import { SLAP } from './powers.js';
const { smoothstep, lerp } = MathUtils;
const tau = 2 * Math.PI;
// An open right palm starts wide, sweeps across the body, then relaxes.
// The legs remain on their normal stride throughout the gesture.
export function rightSlap(root) {
  const joint = (name) => root.getObjectByName(name);
  const spine = joint('Spine'),
    head = joint('Head'),
    shoulder = joint('ClavicleR'),
    arm = joint('UpperArmR'),
    elbow = joint('ForearmR'),
    hand = joint('HandR');
  const upper = elbow.position.clone().normalize(),
    lower = hand.position.clone().normalize();
  const guard = joint('ClavicleL'),
    other = joint('UpperArmL'),
    forearm = joint('ForearmL');
  const leftUpper = forearm.position.clone().normalize(),
    leftLower = joint('HandL').position.clone().normalize();
  const direction = new Vector3(),
    x = new Vector3(),
    y = new Vector3(),
    z = new Vector3();
  const parent = new Quaternion(),
    target = new Quaternion(),
    local = new Quaternion(),
    basis = new Matrix4();
  const palms = [];
  root.traverse((o) => {
    const index = o.morphTargetDictionary?.OpenPalm;
    if (index !== undefined) palms.push({ o, index });
  });
  return (sim, angle, preview) => {
    const effect = sim.powers.effects.findLast((f) => f.id === 'slap');
    const time = sim.powers.charge?.elapsed;
    const charging = time != null && preview == null;
    const live = preview == null && !charging && effect && !sim.dead;
    const age = live ? sim.time - effect.time : 0;
    const gather = charging ? smoothstep(time, 0.08, 0.99) * (1 - smoothstep(time, 1.63, 3.23)) : 0;
    // The hit sound falls inside the swing. Keep the same clock and angular
    // velocity on both sides of the switch from charge time to simulation time.
    const strike = charging ? time - SLAP.windup : age;
    const pull = charging ? smoothstep(time, 1.2, 3.16) * (1 - smoothstep(strike, -0.22, 0)) : 0;
    const t = charging || live ? 0.24 + strike : preview ?? 1;
    const w = live
      ? 1 - smoothstep(age, 0.36, 0.68)
      : charging
        ? smoothstep(time, 0, 0.51)
        : smoothstep(t, 0, 0.135) * (1 - smoothstep(t, 0.4, 0.72));
    for (const { o, index } of palms) o.morphTargetInfluences[index] = w;
    if (!w) return;
    const sweep = smoothstep(t, 0.125, 0.326);
    const follow = smoothstep(t, 0.27, 0.455);
    const twist = lerp(-0.45, 0.47, sweep) + 0.18 * follow + 0.36 * gather - 0.18 * pull;
    // Finish a held spin at a whole turn during the strike, then blend back.
    if (angle && live) {
      effect.entryTurn ??= angle;
      const entry = Math.round(effect.entryTurn / tau) * tau;
      const turn = t < 0.4 ? entry : Math.round(angle / tau) * tau;
      root.rotation.y += w * (turn - angle);
    }
    spine.rotation.y = lerp(spine.rotation.y, twist, w);
    spine.rotation.z += w * (0.09 - 0.2 * sweep);
    head.rotation.y = lerp(head.rotation.y, -twist * 0.75, w);
    shoulder.rotation.y = lerp(shoulder.rotation.y, -0.13 - 0.09 * pull + 0.37 * sweep, w);
    shoulder.rotation.z -= w * (0.16 - 0.12 * follow);
    parent.copy(shoulder.quaternion);
    function aim(bone, from, dx, dy, dz) {
      direction.set(dx, dy, dz).normalize();
      target.setFromUnitVectors(from, direction);
      local.copy(parent).invert().multiply(target);
      bone.quaternion.slerp(local, w);
      parent.copy(target);
    }
    aim(
      arm,
      upper,
      -1 + 0.68 * sweep + 0.45 * follow + 0.46 * gather,
      0.12 - 0.24 * follow - 0.47 * gather,
      -0.14 + 1.18 * sweep + 0.91 * gather - 0.23 * pull,
    );
    aim(
      elbow,
      lower,
      -0.51 + 0.88 * sweep + 0.38 * follow + 1.33 * gather,
      0.75 - 0.56 * sweep - 0.27 * follow - 0.49 * gather + 0.16 * pull,
      0.53 + 0.47 * sweep,
    );
    // Palm normal and the extended fingers define a stable wrist orientation.
    x.set(1 - 0.62 * sweep, 0, 0.26 + 0.74 * sweep).normalize();
    y.set(0.64 - 1.4 * sweep, -0.85, -0.38);
    z.crossVectors(x, y).normalize();
    y.crossVectors(z, x).normalize();
    target.setFromRotationMatrix(basis.makeBasis(x, y, z));
    local.copy(parent).invert().multiply(target);
    hand.quaternion.slerp(local, w);
    parent.copy(guard.quaternion);
    aim(other, leftUpper, 0.7 - 0.14 * gather, -0.47, 0.62 + 0.28 * gather);
    aim(forearm, leftLower, -0.65 - 0.2 * gather, 0.36 - 0.18 * gather, 0.68 + 0.21 * pull);
  };
}
