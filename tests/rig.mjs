import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { applyPose, CONTACT_TRAVEL } from '../src/motion.js';
import assert from 'node:assert/strict';

// Reuse the exported skin and clips; skip just the image decode in Node.
const bytes = readFileSync('model/PalaRiza.glb');
const length = bytes.readUInt32LE(12);
const json = JSON.parse(bytes.subarray(20, 20 + length));
for (const mat of json.materials) delete mat.pbrMetallicRoughness.baseColorTexture;
const header = Buffer.from(JSON.stringify(json).padEnd(length, ' '));
header.copy(bytes, 20);
const { scene: root, animations } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  '',
);
let shoes;
root.traverse((o) => {
  if (o.material?.name === 'Leather') shoes = o;
});
const data = shoes.geometry;
const indices = [...new Set(data.index.array)];
const skeleton = shoes.skeleton;
const vec = new T.Vector3();
assert.equal(skeleton.bones.length, 20);
for (const attr of ['position', 'normal', 'uv', 'skinWeight']) {
  assert(data.attributes[attr].array.every(Number.isFinite), attr);
}
const influences = data.attributes.skinWeight.array;
for (let i = 0; i < influences.length; i += 4) {
  const row = influences.subarray(i, i + 4);
  assert(row.every((w) => w >= 0 && w <= 1));
  assert(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-5);
}
for (const name of ['ToeL', 'ToeR', 'HandL', 'HandR', 'ClavicleL', 'ClavicleR']) {
  const i = skeleton.bones.findIndex((b) => b.name === name);
  assert(i >= 0);
  const skin = data.attributes.skinIndex,
    weight = data.attributes.skinWeight;
  assert(skin.array.some((k, n) => k === i && weight.array[n] > 0.5));
}
function bounds() {
  root.updateMatrixWorld(true);
  let min = Infinity;
  for (const i of indices) {
    shoes.getVertexPosition(i, vec);
    min = Math.min(min, vec.y);
  }
  return min;
}
const mixer = new T.AnimationMixer(root);
const stats = {};
// Measure the exported animation as well as the live, speed-dependent pose.
function checkStride() {
  for (const side of ['L', 'R']) {
    const joint = (name) => root.getObjectByName(name + side);
    const knee = joint('Shin').rotation.x;
    assert(knee > 0.2 && knee < 2.3, 'knee locks or collapses');
    const ankle = joint('Foot').rotation.x;
    assert(Math.abs(ankle) < 0.83, 'ankle overflexes');
    const elbow = joint('Forearm').rotation.x;
    assert(elbow < -0.95 && elbow > -1.9, 'elbow overextends or folds');
    const thigh = joint('Thigh').rotation.x;
    const arm = joint('UpperArm').rotation.x;
    if (Math.abs(thigh) > 0.55) assert(thigh * arm < 0, 'arm and leg swing together');
  }
}
for (const clip of animations) {
  const action = mixer.clipAction(clip).play();
  let min = Infinity,
    max = -Infinity;
  const samples = clip.name === 'Run' ? 600 : 120;
  for (let i = 0; i <= samples; i++) {
    mixer.setTime((clip.duration * i) / samples);
    if (clip.name === 'Run') checkStride();
    const y = bounds();
    min = Math.min(y, min);
    max = Math.max(y, max);
  }
  stats[clip.name] = [min, max];
  action.stop();
}
for (const speed of [8, 13, 19]) {
  const v = speed / (speed * 0.54 + 6);
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i < 120; i++) {
    const phase = (Math.PI * 2 * i) / 120;
    applyPose(root, 0, phase, 0, 0, 0, 0, phase, v);
    checkStride();
    const y = bounds();
    min = Math.min(min, y);
    if (phase % Math.PI < CONTACT_TRAVEL / v) max = Math.max(max, y);
  }
  stats['ground at ' + speed] = [min, max];
}
for (const kind of ['slide', 'jump']) {
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i <= 16; i++)
    for (let j = 1; j < 10; j++) {
      const phase = (Math.PI * i) / 16;
      const f = j / 10;
      applyPose(root, 0, phase, kind === 'jump' ? f : 0, kind === 'slide' ? f : 0, 0, 0, phase);
      const y = bounds();
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  stats[kind + ' transitions'] = [min, max];
}
console.table(stats);
for (const [name, [min, max]] of Object.entries(stats)) {
  assert(min >= 0, name + ' penetrates the floor');
  if (name.startsWith('ground') || name === 'Idle') assert(max < 0.018, name + ' floats');
}
