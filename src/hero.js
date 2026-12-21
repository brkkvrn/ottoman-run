import { fezTassel } from './fez-tassel.js';
import { loadModel } from './load-model.js';
import data from '../model/PalaRiza.glb';
import { T, shadow, group, mesh } from './shapes.js';
import { applyPose } from './motion.js';
import { perform } from '../model/performance.js';
import { rightSlap } from './slap.js';
import { mix, clamp, LANE, SPIN, MAX_SPEED } from './runner.js';
import { elevation, GAP_HALF } from './journey.js';
function trails(scene) {
  const fx = group(scene);
  for (let j = 0; j < 6; j++) {
    const positions = [],
      indices = [];
    const r = [1.52, 1.83, 1.97][j % 3];
    for (let k = 0; k <= 36; k++) {
      const t = k / 36,
        a = t * (j % 3 ? 2.34 : 2.97) + Math.PI * Math.floor(j / 3) + 0.16 * (j % 3);
      const y = 1.69 - (j % 3) * 0.19 + 0.28 * Math.sin(2 * a) + 0.19 * t;
      const width = 0.095 * (1 - t) ** 0.72;
      for (const s of [-1, 1])
        positions.push(Math.cos(a) * (r + s * width), y + s * width, Math.sin(a) * (r + s * width));
      const i = k * 2;
      if (k) indices.push(i - 2, i - 1, i, i - 1, i + 1, i);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    mesh(
      fx,
      geo,
      new T.MeshBasicMaterial({
        color: [0xffec90, 0xff8c22, 0x62ffff][j % 3],
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
  }
  return fx;
}
export const RUN_UP_TIME = 1.2;
export function runUp(lead) {
  const stride = clamp(1 - lead / RUN_UP_TIME);
  return { stride, behind: 4.8 * (1 - stride * stride) };
}
export async function makeHero(scene) {
  const asset = await loadModel(data);
  const root = asset.scene;
  const slap = rightSlap(root);
  const swingFez = fezTassel(root);
  const fx = trails(scene);
  scene.add(root);
  root.rotation.order = 'YXZ';
  root.traverse((skin) => {
    if (!skin.isSkinnedMesh) return;
    skin.frustumCulled = false;
    if (!skin.material.map) return;
    skin.material.color.setScalar(0.79);
    skin.material.emissiveMap = skin.material.map;
    skin.material.emissive.setScalar(0.29);
    skin.material.map.anisotropy = 4;
  });
  const shade = shadow(scene, 0, 0, 2.44, 1.34, 0.9),
    contact = shadow(scene, 0, 0, 1.6, 0.72, 0.9);
  let slide = 0,
    lean = 0;
  // `pose.yaw` is the turn the player gives Pala Rıza by dragging in the menu.
  pose.yaw = 0;
  pose.root = root;
  pose.fx = fx;
  return pose;
  function pose(sim, dt, t, front, menuX, over, lead = 0) {
    const air = sim.falling ? 1 : clamp(sim.y * 2.6);
    // Only ease at the two ends of the attack. Crossing a full turn must
    // not reset either angular speed or arm extension.
    const age = sim.spin > 0 && !sim.dead ? sim.spinAge : 0;
    const spread = clamp(Math.min(age, sim.spin) / 0.1);
    const easeEnd = (t) => t * (1 - clamp(t / 0.1)) ** 2;
    const phaseTime = age ? age - easeEnd(age) + easeEnd(sim.spin) : 0;
    const angle = (4 * Math.PI * phaseTime) / SPIN;
    fx.visible = spread > 0;
    if (fx.visible) {
      fx.position.set(sim.x, sim.y + sim.branchHeight, 0);
      fx.rotation.y = angle;
      fx.scale.set(0.58 + 0.42 * spread, 1, 0.58 + 0.42 * spread);
      for (const m of fx.children) m.material.opacity = 0.87 * spread;
    }
    const cadence = sim.speed * 0.54 + 6;
    // Integrate cadence over the same fixed simulation ticks as the road.
    // Accelerate along the runway before crossing the start. Keep the
    // same phase and velocity as the first live step at the handoff.
    const { stride, behind } = runUp(lead);
    const phase =
      (sim.distance * 0.54 + sim.time * 6 - (behind * cadence) / 8 + Math.PI * 2) % (2 * Math.PI);
    slide = mix(
      slide,
      clamp(sim.slide * 10) * (sim.powers.charge ? 0 : 1) * (1 - air),
      1 - Math.exp(-dt * 32),
    );
    const intent = (sim.lane * LANE - sim.x) * 0.028 + (sim.vx || 0) * 0.009;
    lean = mix(lean, clamp(intent, -0.139, 0.139), 1 - Math.exp(-dt * 17));
    root.position.set(mix(sim.x, menuX, front), sim.y + sim.branchHeight, behind);
    const growth = sim.powers.growth;
    root.scale.setScalar(1 + 0.54 * growth);
    pose.guards?.(growth, sim.time);
    const bank = sim.bank || 0;
    const incline = Math.atan(
      (elevation(sim, sim.distance + 0.7) - elevation(sim, sim.distance - 0.7)) / 1.4,
    );
    root.rotation.x = -incline * (1 - air);
    root.rotation.y = (1 - front) * Math.PI - front * 0.26 - lean - 0.14 * bank;
    root.rotation.y += angle + front * pose.yaw;
    if (sim.falling) root.rotation.x = -0.41 * over;
    const reach = sim.falling ? clamp(over * 3) : spread;
    applyPose(
      root,
      Math.max(front, 1 - clamp(stride * 2.3)),
      phase,
      air,
      slide,
      clamp(lean + 0.18 * bank, -0.215, 0.215),
      sim.falling ? 0 : over,
      t * 2.5,
      sim.speed / cadence,
      reach,
      clamp((sim.speed - 8) / (MAX_SPEED - 8)),
    );
    perform(root, { dt, t, front, phase, air, slide, lean, over, spread: reach, sim });
    if (!front) pose.moves?.(root, sim, dt, t, front);
    // Bedesten plays a slower, repeatable preview using the real hand rig.
    const preview = front && pose.showSlap ? (t - pose.showSlap.start) * 0.61 : undefined;
    slap(sim, angle, preview);
    swingFez(sim, dt, t, front, phase);
    const overHole = sim.objects.some(
      (o) => o.kind === 'gap' && Math.abs(o.at - (sim.distance - behind)) < GAP_HALF,
    );
    for (const m of [shade, contact]) {
      m.scale.setScalar(1 + 0.54 * growth);
      m.position.x = root.position.x;
      m.position.y =
        0.028 + sim.branchHeight + (sim.branchHeight > 0 ? 0.032 : 0) - behind * Math.tan(incline);
      m.position.z = behind;
      m.rotation.x = -Math.PI / 2 + incline;
      m.material.opacity =
        overHole || sim.falling ? 0 : (m === shade ? 0.42 : 0.76) / (1 + Math.max(0, sim.y) * 2.2);
    }
  }
}
