import { clone } from 'three/addons/utils/SkeletonUtils.js';
import bytes from '../model/rigged/satici.glb';
import { loadModel } from './load-model.js';
import { T, group, box, cyl, ball, disc, ring, shadow, bake } from './shapes.js';
import { oak, brass, ruby, lime, jade, plank, panel } from './ornament.js';
import { approach } from './journey.js';
import { LANE } from './runner.js';

const radius = 0.421;
const spare = [];
const poses = new WeakMap();
let template;

function wheel(axle, side) {
  const hub = group(axle, side * 0.825, 0, 0);
  hub.rotation.y = side * Math.PI / 2;
  ring(hub, oak, 0, 0, 0, 0.362, 0.059);
  ring(hub, brass, 0, 0, 0.045, 0.366, 0.014);
  for (let i = 0; i < 6; i++)
    box(hub, 0xc5835a, 0, 0, 0, 0.7, 0.038, 0.052).rotation.z = (i * Math.PI) / 6;
  disc(hub, ruby, 0, 0, 0, 0.106, 0.148, 12);
  disc(hub, brass, 0, 0, 0.086, 0.071, 0.055, 12);
}

function produce(tray) {
  // Small, staggered pyramids of apples, oranges and pomegranates.
  const colors = [0x94bf38, 0xff9b10, 0xc61533];
  for (let bin = -1; bin <= 1; bin++) {
    for (let row = 0; row < 3; row++) {
      for (let level = 0; level <= 1; level++) {
        const x = bin * 0.48 + level * 0.07;
        const y = 0.18 + level * 0.183 + (2 - row) * 0.034;
        const z = (row - 1) * 0.245;
        for (let n = 0; n < 2 - level; n++) {
          const f = group(tray, x + (n - 0.5) * (level ? 0.13 : 0.229), y, z);
          f.rotation.z = 0.38 * Math.cos(4 * bin + 2 * row + level + n);
          ball(f, colors[bin + 1], 0, 0, 0, 0.119, bin === 1 ? 0.123 : 0.111, 0.118, 10);
          if (bin === 1) cyl(f, 0x8a1921, 0, 0.125, 0, 0.042, 0.019, 0.04, 6);
          else cyl(f, oak, 0, 0.116, 0, 0.009, 0.014, 0.05, 5);
          ball(f, 0x41813d, 0.043, 0.13, 0, 0.065, 0.021, 0.04, 7).rotation.z = 0.44;
        }
      }
    }
  }
}

function handcart(frame) {
  const axle = group(frame, 0, radius, 0.45);
  axle.name = 'Axle';
  cyl(axle, oak, 0, 0, 0, 0.068, 0.068, 1.7, 10).rotation.z = Math.PI / 2;
  const tray = group(frame, 0, 0.777, 0.45);
  plank(tray, 8, 0, -0.042, 0, 1.53, 0.376, 0.893);
  for (const side of [-1, 1]) {
    wheel(axle, side);
    const x = side * 0.586;
    box(tray, oak, x, -0.29, 0, 0.13, 0.22, 0.14);
    box(tray, brass, x, 0, 0, 0.048, 0.352, 0.918);
    box(tray, jade, side * 0.76, -0.018, 0, 0.036, 0.264, 0.89);
    panel(tray, 0, side * 0.782, -0.012, 0, 0.79, 0.22, side * Math.PI / 2);
    box(tray, 0xc5835a, side * 0.24, 0.188, 0, 0.029, 0.131, 0.823);
    box(tray, brass, side * 0.75, 0.156, 0, 0.052, 0.061, 0.955);
    const support = box(tray, oak, x, 0.07, -0.46, 0.058, 0.424, 0.064);
    support.rotation.x = -0.34;
    ball(tray, brass, x, 0.268, -0.53, 0.052, 0.052, 0.052, 10);
    ball(tray, brass, side * 0.794, 0.268, -0.53, 0.044, 0.044, 0.044, 10);
  }
  cyl(tray, 0x804123, 0, 0.268, -0.53, 0.037, 0.037, 1.59, 12).rotation.z = Math.PI / 2;
  for (const y of [-0.194, 0.15]) {
    box(tray, brass, 0, y, 0.46, 1.55, 0.047, 0.068);
    box(tray, brass, 0, y, -0.45, 1.55, 0.047, 0.068);
  }
  // A painted fruit emblem and scalloped valance match the merchant's vest.
  panel(tray, 0, 0, -0.02, 0.46, 1.46, 0.29);
  for (let i = -4; i <= 4; i++) {
    const cloth = i % 2 ? lime : ruby;
    box(tray, cloth, i * 0.164, -0.245, 0.465, 0.165, 0.088, 0.035);
    ball(tray, cloth, i * 0.164, -0.285, 0.465, 0.082, 0.062, 0.02, 10);
  }
  disc(tray, jade, 0, -0.028, 0.499, 0.209);
  ring(tray, brass, 0, -0.028, 0.524, 0.201, 0.018);
  disc(tray, ruby, 0, -0.054, 0.535, 0.122, 0.029, 16);
  for (const i of [-1, 0, 1])
    box(tray, ruby, 0.034 * i, 0.069, 0.542, 0.034, 0.085, 0.026).rotation.z = -0.49 * i;
  ball(tray, lime, -0.076, -0.019, 0.55, 0.019, 0.034, 0.007, 8).rotation.z = -0.52;
  produce(tray);
  bake(axle);
  bake(tray);
}

export async function loadVendor() {
  const { scene } = await loadModel(bytes);
  scene.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    node.frustumCulled = false;
    node.material.color.setScalar(0.86);
    node.material.emissiveMap = node.material.map;
    node.material.emissive.setScalar(0.24);
    node.material.map.anisotropy = 4;
  });
  template = new T.Group();
  template.name = 'Vendor';
  const frame = group(template);
  frame.add(scene);
  scene.position.z = -0.56;
  handcart(frame);
  shadow(frame, 0, 0.42, 2.52, 1.92, 0.8);
  shadow(frame, 0, -0.59, 1.75, 1.47, 0.74);
}

export function vendorTemplate() {
  return template;
}

export function takeVendor() {
  if (spare.length) return spare.pop();
  const actor = clone(template);
  const rig = {};
  actor.traverse((node) => {
    if (node.isBone || node.name === 'Axle') rig[node.name] = node;
  });
  poses.set(actor, rig);
  rig.target = new T.Vector3();
  return actor;
}

export function returnVendor(actor) {
  if (spare.length < 4) spare.push(actor);
  else actor.traverse((node) => node.skeleton?.dispose());
}

export function poseVendor(actor, o, time, distance) {
  const rig = poses.get(actor);
  const a = approach(o, distance);
  const travel = 2 * LANE * a;
  const moving = Math.sin(Math.PI * a);
  const phase = travel * Math.PI / 0.88;
  const stride = Math.sin(phase);
  const breath = Math.sin(time * 2.9 + o.at);
  // The simulation owns translation. Wheel and leg motion follow the actual
  // distance across the road, including slow motion, pauses and both turns.
  const yaw = o.lane * (1.38 - 1.38 * T.MathUtils.smoothstep(a, 0.72, 1));
  const frame = actor.children[0];
  frame.rotation.y = yaw;
  // The centre lane may have a stationary guard at the same distance.
  // Pass on the runner's side and return to the collision line before impact.
  frame.position.z = 1.06 * moving * moving;
  rig.Axle.rotation.x = travel / radius;
  const drop = 0.085 * (moving * stride) ** 2;
  rig.Hips.position.y = 1.04 - drop;
  rig.Spine.rotation.x = 0.034 * moving + 0.012 * breath;
  rig.Head.rotation.set(-0.035 + 0.022 * breath, -0.46 * yaw - 0.13 * o.lane * a, 0.026 * breath);
  rig.Hips.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const lift = Math.max(0, s * Math.cos(phase)) * moving;
    // Hold both palms on the bar. The weighted forearms absorb the stride.
    const forearm = rig['Forearm' + side], hand = rig['Hand' + side];
    const target = rig.target.set(s * .67, 1.045, .48);
    rig.Hips.parent.localToWorld(target);
    hand.position.copy(forearm.worldToLocal(target));
    hand.rotation.x = -rig.Spine.rotation.x;
    rig['Thigh' + side].rotation.x = -0.58 * s * stride * moving - 0.41 * lift;
    rig['Shin' + side].rotation.x = 0.84 * lift;
    rig['Foot' + side].rotation.x = 0.55 * s * stride * moving - 0.33 * lift;
    rig['Toe' + side].rotation.x = -0.1 * lift;
  }
}
