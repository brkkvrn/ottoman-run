// Bind the static four-view reconstructions without changing their UV seams,
// materials, vertex positions or triangle order. Run from the project root.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
function read(path) {
  const b = readFileSync(path),
    end = 20 + b.readUInt32LE(12);
  const gltf = JSON.parse(b.subarray(20, end));
  return [gltf, b.subarray(end + 8, end + 8 + gltf.buffers[0].byteLength)];
}
const [hero] = read('model/PalaRiza.glb');
const ref = hero.skins[0].joints.map((i) => hero.nodes[i]);
const names = ref.map((n) => n.name);
assert.equal(names.length, 20);
const smooth = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, k) => a + (b - a) * k;
function fit(points) {
  const profile = Array.from({ length: 25 }, (_, i) => {
    const row = points
      .filter(([, y]) => Math.floor(y * 10) === i)
      .map(([x]) => Math.abs(x))
      .sort((a, b) => a - b);
    return row[Math.floor(row.length * 0.97)] || 0.52;
  });
  const ankleX = Math.max(0.16, Math.min(0.37, profile[2] - 0.142));
  const shoulder = Math.min(0.59, Math.max(0.32, profile[15] - 0.17));
  const wrist = Math.min(1.06, Math.max(shoulder + 0.09, Math.max(...profile.slice(8, 11)) - 0.116));
  const hip = 1.04;
  const bounds = {
    Hips: [0, hip, 0],
    Spine: [0, hip + 0.13, 0],
    Head: [0, 1.81, 0.015],
    Tassel: [0.13, 2.25, -0.03],
  };
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    for (const [name, x, y, z] of [
      ['Clavicle', shoulder * 0.45, 1.7, 0],
      ['UpperArm', shoulder, 1.59, 0],
      ['Forearm', mix(shoulder, wrist, 0.56), 1.19, 0.02],
      ['Hand', wrist, 0.86, 0.07],
      ['Thigh', ankleX * 0.82, 0.88, 0],
      ['Shin', ankleX, 0.51, 0.039],
      ['Foot', ankleX, 0.203, 0],
      ['Toe', ankleX + 0.032, 0.073, 0.19],
    ])
      bounds[name + side] = [x * s, y, z];
  }
  return { bounds, shoulder, wrist };
}
// Weld UV duplicates for the search only. Below the armpits the hands and
// the baggy trousers can overlap in X, but belong to different surfaces.
function separateSleeves(points, indices) {
  const keys = points.map((p) => p.join(','));
  const parent = new Map(keys.map((key, i) => [key, i]));
  const roots = keys.map((k) => parent.get(k));
  function find(i) {
    while (roots[i] !== i) i = roots[i];
    return i;
  }
  for (let j = 0; j < indices.length; j += 3)
    for (let k = 0; k < 3; k++) {
      const a = indices[j + k],
        b = indices[j + ((k + 1) % 3)];
      if (Math.max(points[a][1], points[b][1]) < 1.08) roots[find(a)] = find(b);
    }
  const low = new Map();
  points.forEach(([, y], i) => low.set(find(i), Math.min(y, low.get(find(i)) ?? Infinity)));
  const separate = new Set(
    points.filter(([x, y], i) => y < 0.94 && low.get(find(i)) > 0.39).map(([x]) => Math.sign(x)),
  );
  return points.map(([x, y], i) =>
    y >= 1.08 || !separate.has(Math.sign(x)) ? null : low.get(find(i)) > 0.39 ? 1 : 0,
  );
}
function weights([x, y, z], { shoulder, wrist }, sleeve) {
  const side = x >= 0 ? 'L' : 'R';
  const width = mix(wrist, shoulder, smooth(0.84, 1.6, y));
  const lateral = smooth(width - 0.16, width + 0.01, Math.abs(x));
  const arm =
    mix(sleeve ?? lateral, lateral, smooth(0.91, 1.08, y)) *
    smooth(0.49, 0.68, y) *
    (1 - smooth(1.56, 1.79, y));
  const leg = (1 - arm) * (1 - smooth(0.76, 1.045, y));
  const torso = 1 - arm - leg;
  const w = [];
  function chain(sum, labels, edges) {
    for (let i = 0; i < labels.length; i++) {
      const rest = i < edges.length ? sum * smooth(...edges[i], y) : 0;
      if (sum - rest > 0) w.push([names.indexOf(labels[i]), sum - rest]);
      sum = rest;
    }
  }
  const toe = leg * smooth(0.11, 0.25, z) * (1 - smooth(0.11, 0.19, y));
  if (toe) w.push([names.indexOf('Toe' + side), toe]);
  chain(
    leg - toe,
    ['Foot', 'Shin', 'Thigh'].map((n) => n + side),
    [
      [0.15, 0.26],
      [0.39, 0.61],
    ],
  );
  chain(
    arm,
    ['Hand', 'Forearm', 'UpperArm', 'Clavicle'].map((n) => n + side),
    [
      [0.78, 0.94],
      [1.06, 1.3],
      [1.48, 1.66],
    ],
  );
  chain(
    torso,
    ['Hips', 'Spine', 'Head', 'Tassel'],
    [
      [0.96, 1.22],
      [1.69, 1.91],
      [2.32, 2.5],
    ],
  );
  const best = w.sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = best.reduce((s, p) => s + p[1], 0);
  let available = 255;
  return best.map(([i, v], k) => {
    const n = k === best.length - 1 ? available : Math.min(available, Math.round((255 * v) / total));
    available -= n;
    return [i, n];
  });
}
// The seller has a sculpted pushing pose. Each section names its own
// anatomical region, so the jaw can't inherit the waistcoat's weights.
function vendorWeights([, y, z], region) {
  function mixBones(a, b, t) {
    const k = Math.round(255 * t);
    return [[names.indexOf(a), 255 - k], [names.indexOf(b), k]];
  }
  if (region === 'Head') return [[names.indexOf('Head'), 255]];
  if (region === 'Neck') return mixBones('Spine', 'Head', smooth(1.65, 1.91, y));
  if (region === 'Body') return mixBones('Hips', 'Spine', smooth(1, 1.42, y));
  const side = region.slice(-1);
  if (region.startsWith('Grip')) return [[names.indexOf('Hand' + side), 255]];
  if (region.startsWith('Arm')) {
    if (z < .31) return mixBones('UpperArm' + side, 'Forearm' + side, smooth(.075, .29, z));
    return mixBones('Forearm' + side, 'Hand' + side, smooth(.31, .433, z));
  }
  if (y > .62) return mixBones('Thigh' + side, 'Hips', smooth(.67, .965, y));
  if (y > .31) return mixBones('Shin' + side, 'Thigh' + side, smooth(.32, .62, y));
  if (y > .12) return mixBones('Foot' + side, 'Shin' + side, smooth(.12, .31, y));
  return mixBones('Foot' + side, 'Toe' + side, smooth(.06, .23, z));
}
function bind(src, out) {
  const [g, bin] = read(src);
  assert(!g.skins?.length);
  const chunks = [bin];
  let offset = bin.length;
  const align = () => {
    if (offset % 4) {
      const pad = Buffer.alloc(4 - (offset % 4));
      chunks.push(pad);
      offset += pad.length;
    }
  };
  function add(data, type, count, componentType, normalized = false) {
    align();
    const bufferView =
      g.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length }) - 1;
    chunks.push(data);
    offset += data.length;
    return g.accessors.push({ bufferView, componentType, count, type, normalized }) - 1;
  }
  const parts = g.meshes
    .flatMap((m) => m.primitives)
    .map((p) => {
      const a = g.accessors[p.attributes.POSITION],
        v = g.bufferViews[a.bufferView];
      assert.equal(a.componentType, 5126);
      const pts = Array.from({ length: a.count }, (_, i) =>
        [0, 1, 2].map((k) =>
          bin.readFloatLE((v.byteOffset || 0) + (a.byteOffset || 0) + i * (v.byteStride || 12) + k * 4),
        ),
      );
      const aIdx = g.accessors[p.indices],
        iv = g.bufferViews[aIdx.bufferView];
      const ArrayType = aIdx.componentType === 5123 ? Uint16Array : Uint32Array;
      const indices = new ArrayType(
        bin.buffer,
        bin.byteOffset + (iv.byteOffset || 0) + (aIdx.byteOffset || 0),
        aIdx.count,
      );
      const regions = p.extras?.regions;
      return { p, pts, regions, sleeves: regions ? null : separateSleeves(pts, indices) };
    });
  const rig = fit(parts.flatMap((q) => q.pts));
  if (parts[0].regions) {
    rig.bounds.Head = [0, 1.83, -.06];
    for (const side of ['L','R']) {
      const s = side === 'L' ? 1 : -1;
      rig.bounds['UpperArm'+side] = [s*.32,1.57,-.07];
      rig.bounds['Forearm'+side] = [s*.52,1.32,.17];
      rig.bounds['Hand'+side] = [s*.67,1.045,.48];
    }
  }
  for (const { p, pts, sleeves, regions } of parts) {
    const js = Buffer.alloc(pts.length * 4),
      ws = Buffer.alloc(js.length);
    let section = 0;
    pts.forEach((v, i) => {
      if (regions?.[section + 1]?.[0] === i) section++;
      const influences = regions ? vendorWeights(v, regions[section][1]) : weights(v, rig, sleeves[i]);
      influences.forEach(([j, w], k) => {
        js[i * 4 + k] = j;
        ws[i * 4 + k] = w;
      });
    });
    p.attributes.JOINTS_0 = add(js, 'VEC4', pts.length, 5121);
    p.attributes.WEIGHTS_0 = add(ws, 'VEC4', pts.length, 5121, true);
  }
  const start = g.nodes.length;
  const inv = Buffer.alloc(names.length * 64);
  const joints = ref.map((bone, i) => {
    const parent = ref.find((n) => n.children?.includes(hero.skins[0].joints[i]));
    const pos = rig.bounds[bone.name],
      origin = parent ? rig.bounds[parent.name] : [0, 0, 0];
    const children = bone.children?.map((j) => start + names.indexOf(hero.nodes[j].name));
    const translation = pos.map((x, k) => x - origin[k]);
    for (let k = 0; k < 16; k++)
      inv.writeFloatLE(k % 5 === 0 ? 1 : k >= 12 ? -pos[k - 12] : 0, i * 64 + 4 * k);
    return g.nodes.push({ name: bone.name, translation, children }) - 1;
  });
  for (const node of g.nodes) if (node.mesh !== undefined) node.skin = 0;
  g.scenes[g.scene ?? 0].nodes.push(start);
  g.skins = [
    { name: 'PalaRig', joints, skeleton: start, inverseBindMatrices: add(inv, 'MAT4', 20, 5126) },
  ];
  align();
  g.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(g)),
    len = Math.ceil(json.length / 4) * 4;
  const header = Buffer.alloc(20 + len + 8, 32);
  [0x46546c67, 2, header.length + offset, len, 0x4e4f534a].forEach((n, i) =>
    header.writeUInt32LE(n, i * 4),
  );
  json.copy(header, 20);
  header.writeUInt32LE(offset, 20 + len);
  header.writeUInt32LE(0x004e4942, 24 + len);
  writeFileSync(out, Buffer.concat([header, ...chunks]));
  console.log(
    out,
    parts.reduce((n, q) => n + q.pts.length, 0),
    'vertices',
  );
}
mkdirSync('model/rigged', { recursive: true });
for (const i of process.argv.length > 2 ? process.argv.slice(2) : [...Array(10).keys(), 'satici']) {
  assert(/^(?:[0-9]|satici)$/.test(i));
  const file = 'model/dusmanlar/' + i + '.glb';
  if (existsSync(file)) bind(file, 'model/rigged/' + i + '.glb');
}
