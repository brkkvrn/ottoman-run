import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from './load-model.js';
import { roster } from './roster.js';
import { T, shadow, bake, cyl, box, disc, ring, sun } from './shapes.js';
import { oak, brass, ruby, lapis } from './ornament.js';
import { clamp } from './runner.js';

const actors = [],
  spares = [],
  bones = new WeakMap();
const spear = new T.Group(),
  shield = new T.Group();
function guardEquipment() {
  if (spear.children.length) return;
  cyl(spear, oak, 0, 0.59, 0.04, 0.037, 0.041, 2.68, 8);
  cyl(spear, brass, 0, 2.07, 0.04, 0, 0.103, 0.38, 7);
  box(spear, ruby, 0.115, 1.74, 0.04, 0.25, 0.33, 0.035);
  disc(shield, lapis, 0.14, 0.1, 0.21, 0.49, 0.12, 24);
  ring(shield, brass, 0.14, 0.1, 0.28, 0.46, 0.037);
  sun(shield, 0xffc340, 0.14, 0.1, 0.3, 0.37);
  bake(spear);
  bake(shield);
}
export async function loadHazards() {
  guardEquipment();
  await Promise.all(
    roster.map(async (bytes, i) => {
      const { scene } = await loadModel(bytes);
      scene.traverse((m) => {
        if (!m.isSkinnedMesh) return;
        m.frustumCulled = false;
        for (const mat of [].concat(m.material)) {
          mat.color.setScalar(0.83);
          if (mat.map) {
            mat.emissiveMap = mat.map;
            mat.emissive.setScalar(0.26);
            mat.map.anisotropy = 4;
          }
        }
      });
      const actor = new T.Group();
      actor.add(scene);
      shadow(actor, 0, 0, 2.44, 1.87, 0.73);
      actors[i] = actor;
      spares[i] = [];
    }),
  );
}
export function warmEnemies() {
  return actors;
}
export function takeEnemy(o, id) {
  const m = spares[id].pop() ?? clone(actors[id]);
  if (!bones.has(m)) {
    const rig = {};
    m.traverse((n) => {
      if (n.isBone) rig[n.name] = n;
    });
    bones.set(m, rig);
    m.userData.enemy = id;
  }
  const r = bones.get(m);
  const guard = o.kind === 'sentinel';
  if (guard && !r.spear) {
    r.HandL.add((r.spear = spear.clone()));
    r.HandR.add((r.shield = shield.clone()));
  }
  if (r.spear) r.spear.visible = r.shield.visible = guard;
  m.children[1].visible = true;
  m.rotation.set(0, 0, 0);
  return m;
}
export function returnEnemy(m) {
  const id = m.userData.enemy;
  if (id === undefined) return;
  if (spares[id].length < 12) spares[id].push(m);
  else m.traverse((n) => n.skeleton?.dispose());
}
export function poseEnemy(m, o, t, dist) {
  const r = bones.get(m);
  const a = t * (2.2 + 0.07 * (m.userData.enemy % 4)) + o.at * 0.7 + o.lane;
  const alert = clamp((12 - o.at + dist) / 9);
  const hit = o.launched === undefined ? 0 : clamp((t - o.launched) * 7);
  const breath = Math.sin(a);
  r.Spine.rotation.set(
    0.023 * breath + 0.06 * alert - 0.27 * hit,
    0.048 * Math.sin(0.75 * a),
    0.017 * Math.cos(a),
  );
  r.Head.rotation.set(
    0.043 * Math.cos(a) - 0.055 * alert,
    0.16 * Math.sin(0.61 * a) - 0.12 * o.lane * alert,
    0.02 * breath,
  );
  r.Tassel.rotation.z = 0.09 * Math.sin(a + 0.63);
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1,
      w = s * Math.sin(a * 0.87);
    r['Clavicle' + side].rotation.z = s * (breath * 0.024 + 0.17 * hit);
    r['UpperArm' + side].rotation.set(
      -0.08 * w - 0.13 * alert,
      0.025 * w,
      s * (0.027 + 0.02 * w + 0.32 * hit),
    );
    r['Forearm' + side].rotation.x = -0.085 - 0.095 * alert + 0.059 * w - 0.4 * hit;
    r['Hand' + side].rotation.z = 0.055 * w;
    r['Thigh' + side].rotation.x = hit * (-0.37 + s * 0.4);
    r['Shin' + side].rotation.x = 0.52 * hit;
    r['Foot' + side].rotation.x = -0.22 * hit;
    r['Toe' + side].rotation.x = 0.13 * hit;
  }
}
