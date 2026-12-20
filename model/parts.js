import * as T from 'three';
import { blink, gaze } from './eyes.js';

// Partition after normal welding. Each moving panel only stores the target
// deltas it actually uses, and every primitive retains the same bind matrices.
export function parts(source, labels, map, unit, bodyCount, neckDrop) {
  const groups = { Costume: [], Portrait: [], Drape: [], Leather: [], Hands: [] };
  const portrait = new Set(['face', 'ear', 'brow', 'whisker', 'crease']);
  const drape = new Set(['vest', 'tail', 'knot']);
  const index = source.index.array;
  for (let j = 0; j < index.length; j += 3) {
    const part = labels[index[j]];
    const key =
      j >= bodyCount
        ? 'Leather'
        : part === 'hand'
          ? 'Hands'
          : drape.has(part)
            ? 'Drape'
            : portrait.has(part)
              ? 'Portrait'
              : 'Costume';
    groups[key].push(index[j], index[j + 1], index[j + 2]);
  }
  const fabric = new T.MeshStandardMaterial({
    name: 'Cloth',
    map,
    roughness: 0.94,
    side: T.DoubleSide,
  });
  const skin = new T.MeshStandardMaterial({
    name: 'Skin',
    map,
    roughness: 0.69,
    side: T.DoubleSide,
  });
  const leather = new T.MeshStandardMaterial({
    name: 'Leather',
    vertexColors: true,
    roughness: 0.47,
    side: T.DoubleSide,
  });
  function section(name, material, targets = {}, extra = []) {
    const order = groups[name].concat(extra);
    const ids = Array.from(new Set(order));
    const lookup = new Map(ids.map((id, i) => [id, i]));
    const g = new T.BufferGeometry();
    for (const [key, attr] of Object.entries(source.attributes)) {
      if (key === 'color' && !extra.length) continue;
      const size = attr.itemSize,
        data = new attr.array.constructor(ids.length * size);
      ids.forEach((id, i) => data.set(attr.array.subarray(id * size, id * size + size), i * size));
      g.setAttribute(key, new T.BufferAttribute(data, size));
    }
    g.setIndex(order.map((id) => lookup.get(id)));
    if (extra.length) {
      g.addGroup(0, groups[name].length, 0);
      g.addGroup(groups[name].length, groups.Leather.length, 1);
      g.addGroup(groups[name].length + groups.Leather.length, groups.Hands.length, 2);
    }
    const p = source.attributes.position;
    if (Object.keys(targets).length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = Object.entries(targets).map(([key, delta]) => {
        const attr = new T.Float32BufferAttribute(new Float32Array(ids.length * 3), 3);
        attr.name = key;
        ids.forEach((id, i) => {
          const [x, y, z] = delta(
            labels[id],
            p.getX(id) / unit,
            1404 - p.getY(id) / unit - (name === 'Portrait' ? neckDrop : 0),
            p.getZ(id) / unit,
          ) || [0, 0, 0];
          attr.setXYZ(i, x * unit, -y * unit, z * unit);
        });
        return attr;
      });
    }
    const mesh = new T.SkinnedMesh(g, material);
    mesh.name = name;
    return mesh;
  }
  const { smoothstep: smooth } = T.MathUtils;
  const { abs, exp } = Math;
  return [
    section(
      'Costume',
      [fabric, leather, skin],
      {
        OpenPalm: (part, x, y, z) => {
          if (part !== 'hand' || x >= 0 || y < 920) return;
          if (x > -394 && y <= 986) {
            const spread = smooth(y, 920, 977);
            return [10 * spread, -14 * spread, 19 * spread];
          }
          const s = smooth(y, 965, 1037);
          return [-s * (15 - z * 0.18), s * 2, z * s * 0.24];
        },
      },
      groups.Leather.concat(groups.Hands),
    ),
    section('Portrait', skin, {
      Blink: (part, x, y, z) => (part === 'crease' ? [0, 0, 6] : blink(part, x, y, z)),
      Gaze: gaze,
      Brows: (part, x) => part === 'brow' && [0, -10 + 0.26 * (abs(x) - 20), 2],
      Smile: (part, x, y, z) => {
        if (part !== 'face' || z < 63) return;
        const k = exp(-(((y - 355) / 23) ** 2 + (x / 50) ** 4));
        return [x * 0.075 * k, (1.6 - x * x * 0.0033) * k, 1.4 * k];
      },
      Whiskers: (part, x) => {
        if (part !== 'whisker') return;
        const k = smooth(abs(x), 26, 169);
        return [0, 17 * k, -6 * k];
      },
    }),
    section('Drape', fabric, {
      Belly: (part, x, y, z) => {
        if (part !== 'vest') return;
        const k = smooth(z, 0, 170) * smooth(y, 540, 736) * (1 - smooth(y, 762, 868));
        return [x * 0.025 * k, 10 * k, 13 * k];
      },
      Sway: (part, x, y) => {
        if (part !== 'tail') return;
        const k = smooth(y, 935, 1115);
        return [39 * k, -6 * k, 0];
      },
      Flutter: (part, x, y) => {
        if (part !== 'tail') return;
        const k = smooth(y, 940, 1115);
        return [(x - 155) * 0.26 * k, -23 * k, 76 * k];
      },
    }),
  ];
}
