import * as T from 'three';
import { strand, clasp } from './strand.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Stable order: purchases are saved by garment and option index.
export const dyes = [
  ['Zümrüt', 'Emerald', '#078668', '#043932', '#61e2af'],
  ['Safir', 'Sapphire', '#2356b8', '#121944', '#76cbff'],
  ['Mercan', 'Coral', '#ca3038', '#610e28', '#ff9983'],
  ['Bal Taşı', 'Honey', '#d77c18', '#672a0d', '#ffe086'],
  ['Ametist', 'Amethyst', '#934ab8', '#381348', '#e5aaff'],
  ['Oltu', 'Jet', '#394256', '#0d0d1a', '#abbcda'],
];
export const dyeStops = ([, , tone, shadow, light]) => [shadow, tone, light, tone, shadow];
const tau = 2 * Math.PI;
const clamp = T.MathUtils.clamp;

// Match the three UV islands of the wrapped cloth, knot and fringed ends.
// Retain the baked fold shadows, the original weave and the gilt fringe.
export function dyeSash(ctx, x, y, width, height, dye) {
  const patch = ctx.getImageData(x, y, width, height),
    data = patch.data;
  const rgb = new T.Color(dye[2])
    .convertLinearToSRGB()
    .toArray()
    .map((v) => 255 * v);
  const gold = [255, 212, 127];
  for (let col = 0; col < width; col++) {
    const a = tau * ((col + 0.5 - 16) / (width - 32) - 0.25);
    const edge = 836 + 18 * Math.cos(a) + 8 * Math.sin(2 * a + 0.4);
    for (let j = 0; j < height; j++) {
      const k = (j * width + col) * 4;
      const v = (j + 0.5 - 16) / (height - 32);
      const t = x === 0 ? (477 + (((j + y + 0.5 - 16) / 800 - 0.295) * 528) / 0.705 - edge) / 114 : v;
      if (x === 0 && (t < 0 || t > 1.18)) continue;
      if (height === 448 && v > 0.816) continue;
      const r = data[k],
        g = data[k + 1],
        b = data[k + 2];
      const base = clamp((r - g - 30) / 83, 0, 1);
      const fold = clamp((r + g * 0.33) / (base * 169 + (1 - base) * 319), 0.4, 1.2);
      const wave = Math.cos(36 * a + 12 * t);
      const border = x === 0 && (Math.abs(t - 0.08) < 0.023 || Math.abs(t - 1.03) < 0.023);
      const thread = border ? 0.9 : (1 - base) * (0.34 + 0.26 * wave) + 0.04;
      for (let c = 0; c < 3; c++) {
        const tone = rgb[c] * (base * 0.86 + (1 - base) * 1.16);
        data[k + c] = fold * (tone + (gold[c] - tone) * thread) + ((b % 7) - 3);
      }
    }
  }
  ctx.putImageData(patch, x, y);
}

function surface(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  paint(c, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return map;
}
export function stone([, , tone, dark, light], index) {
  return surface(256, 128, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    [dark, tone, light, tone, dark].forEach((color, j) => grad.addColorStop(j / 4, color));
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 94; i++) {
      c.strokeStyle = (i % 3 ? dark : light) + (i % 7 ? '32' : '91');
      c.lineWidth = i % 7 ? 1 : 2.4;
      c.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const a = (tau * x) / w;
        c.lineTo(
          x,
          ((i * 29) % 154) -
            12 +
            11 * Math.sin(a * ((index % 3) + 1) + i * 0.06) +
            3 * Math.sin(5 * a + i * 0.43),
        );
      }
      c.stroke();
    }
    for (const y of [11, 16, 109, 114]) {
      c.fillStyle = '#f6c569';
      c.fillRect(0, y, w, 2);
    }
  });
}
export function metal() {
  return surface(128, 128, (c, w, h) => {
    for (let i = 0; i < h; i++) {
      const gold = ['#71371e', '#e39840', '#ffdc75', '#fff8bd', '#f7b54b', '#9e531f'];
      c.fillStyle = gold[Math.floor(((i * 6) / h) * 4) % 6];
      c.fillRect(0, i, w, 1);
    }
    for (let i = 0; i < w; i += 4) {
      c.fillStyle = '#51201644';
      c.fillRect(i, 0, 1, h);
    }
  });
}

// Close the left thumb over the strand and bring the forefinger in behind
// it. All deltas are in the hand's bind frame. The attack uses HandR.
export function bindGrip(root) {
  const targets = [];
  root.traverse((m) => {
    if (!m.isSkinnedMesh || m.material.name !== 'Skin' || m.morphTargetDictionary?.OpenPalm == null)
      return;
    const g = m.geometry;
    const p = g.attributes.position;
    const delta = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
    delta.name = 'HoldBeads';
    const smooth = T.MathUtils.smoothstep;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - 0.84048,
        y = 1.04244 - p.getY(i),
        z = p.getZ(i);
      if (x < -0.15 || x > 0.16 || y < 0.04 || y > 0.32) continue;
      const thumb = (1 - smooth(x, -0.045, -0.023)) * smooth(y, 0.04, 0.169) * smooth(z, 0.02, 0.065);
      const fingers = smooth(y, 0.158, 0.284) * smooth(z, -0.09, 0.06);
      delta.setXYZ(
        i,
        0.026 * thumb - 0.04 * fingers,
        -0.032 * thumb + 0.036 * fingers,
        0.003 * thumb + 0.014 * fingers,
      );
    }
    const slot = g.morphAttributes.position.push(delta) - 1;
    m.morphTargetDictionary.HoldBeads = slot;
    m.morphTargetInfluences[slot] = 0;
    targets.push([m, slot]);
  });
  return (held) => {
    for (const [m, slot] of targets) m.morphTargetInfluences[slot] = Number(held);
  };
}

// The model and simulation share the wrist and 33 indexed holes.
export function makeBeads(root) {
  const hand = root.getObjectByName('HandL');
  const holder = new T.Group();
  holder.name = 'Tesbih';
  const chain = strand(root, hand);
  hand.add(holder);
  const jewel = new T.MeshStandardMaterial({ roughness: 0.26, metalness: 0.11 });
  const gold = new T.MeshStandardMaterial({ map: metal(), metalness: 0.46, roughness: 0.38 });
  const thread = new T.MeshStandardMaterial({ roughness: 0.79 });
  const string = new T.InstancedMesh(new T.CylinderGeometry(0.0045, 0.0045, 1, 5), gold, 33);
  const rings = new T.InstancedMesh(
    new T.TorusGeometry(0.021, 0.0027, 6, 16).rotateX(Math.PI / 2),
    gold,
    3,
  );
  const round = new T.SphereGeometry(1, 16, 12);
  const cut = new T.SphereGeometry(1, 9, 8).toNonIndexed();
  cut.computeVertexNormals();
  const barrel = new T.LatheGeometry(
    [
      [0, -1],
      [0.65, -0.92],
      [0.92, -0.7],
      [1, -0.45],
      [1, 0.45],
      [0.92, 0.7],
      [0.65, 0.92],
      [0, 1],
    ].map(([r, h]) => new T.Vector2(r, h)),
    16,
  );
  const beads = new T.InstancedMesh(round, jewel, 33);
  beads.name = 'Tesbih33';
  const dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  for (const item of [string, rings, beads]) {
    item.castShadow = true;
    holder.add(item);
    item.frustumCulled = false;
    item.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const beadsCap = new T.LatheGeometry(
    [
      [0.003, 0],
      [0.012, 0.004],
      [0.015, 0.012],
      [0.009, 0.019],
      [0.011, 0.038],
      [0.021, 0.065],
      [0.02, 0.075],
      [0.013, 0.092],
      [0.023, 0.099],
      [0.022, 0.109],
      [0.008, 0.117],
    ].map(([r, h]) => new T.Vector2(r, h)),
    18,
  );
  const trim = new T.Mesh(beadsCap.translate(0, -0.11, 0), gold);
  trim.name = 'Imame';
  trim.castShadow = true;
  holder.add(trim);
  const fringe = [];
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    fringe.push(
      new T.CylinderGeometry(0.004, 0.005, 0.11 + 0.013 * Math.cos(5 * a), 5)
        .translate(0, -0.048, 0.01)
        .rotateX(-0.21)
        .rotateY(a),
    );
  }
  const tassel = new T.Mesh(mergeGeometries(fringe), thread);
  fringe.forEach((g) => g.dispose());
  tassel.name = 'Puskul';
  tassel.castShadow = true;
  holder.add(tassel);
  const direction = new T.Vector3(),
    down = new T.Vector3(0, -1, 0);
  const stones = new Map();
  function set(index) {
    if (!holder.visible) chain.reset();
    holder.visible = index >= 0;
    if (!holder.visible) return;
    beads.geometry = [barrel, round, round, barrel, cut, cut][index];
    if (!stones.has(index)) stones.set(index, stone(dyes[index], index));
    jewel.map = thread.map = stones.get(index);
    thread.color.setScalar(0.8);
  }
  function update(sim, t) {
    if (!holder.visible) return;
    const p = chain.solve(t, sim.branchHeight || 0);
    holder.position.copy(chain.center);
    hand.worldToLocal(holder.position);
    holder.quaternion.copy(chain.wrist).invert();
    for (let i = 0; i < 33; i++) {
      const next = p[(i + 1) % 33],
        prev = p[(i + 32) % 33];
      direction.subVectors(next, prev).normalize();
      dummy.position.copy(p[i]);
      dummy.quaternion.setFromUnitVectors(up, direction);
      dummy.rotateY(i * 2.4);
      if (i % 11 === 0) {
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        rings.setMatrixAt(i / 11, dummy.matrix);
      }
      const r = i % 11 === 0 ? 0.021 : 0.017;
      dummy.scale.set(r, 0.0176, r);
      dummy.updateMatrix();
      beads.setMatrixAt(i, dummy.matrix);
      direction.subVectors(next, p[i]);
      dummy.position.lerp(next, 0.5);
      dummy.scale.set(1, direction.length(), 1);
      dummy.quaternion.setFromUnitVectors(up, direction.normalize());
      dummy.updateMatrix();
      string.setMatrixAt(i, dummy.matrix);
    }
    for (const item of [beads, string, rings]) item.instanceMatrix.needsUpdate = true;
    trim.position.copy(p[clasp]);
    trim.quaternion.setFromUnitVectors(down, direction.subVectors(p[33], p[clasp]).normalize());
    tassel.position.copy(p[33]);
    tassel.quaternion.setFromUnitVectors(down, direction.subVectors(p[34], p[33]).normalize());
  }
  return { set, update };
}
