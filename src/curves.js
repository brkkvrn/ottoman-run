import { T } from './shapes.js';
import { arc, TILE } from './route.js';

// The walls and vaults are built out of long flat faces. Split only the edges
// spanning the turn, carrying texture coordinates and finish attributes along.
function subdivide(geo) {
  const attributes = Object.entries(geo.attributes);
  const arrays = attributes.map(([, a]) => Array.from(a.array));
  const pos = arrays[attributes.findIndex(([key]) => key === 'position')];
  const indices = [];
  function split(a, b, c) {
    const ab = Math.abs(pos[3 * a + 2] - pos[3 * b + 2]);
    const bc = Math.abs(pos[3 * b + 2] - pos[3 * c + 2]);
    const ca = Math.abs(pos[3 * c + 2] - pos[3 * a + 2]);
    if (Math.max(ab, bc, ca) <= 0.5) {
      indices.push(a, b, c);
      return;
    }
    if (bc > ab && bc >= ca) [a, b, c] = [b, c, a];
    else if (ca > ab) [a, b, c] = [c, a, b];
    const mid = pos.length / 3;
    for (let j = 0; j < attributes.length; j++) {
      const stride = attributes[j][1].itemSize;
      const data = arrays[j];
      for (let k = 0; k < stride; k++) data.push((data[a * stride + k] + data[b * stride + k]) / 2);
    }
    split(a, mid, c);
    split(mid, b, c);
  }
  const ids = geo.index?.array;
  if (ids) {
    for (let i = 0; i < ids.length; i += 3) split(ids[i], ids[i + 1], ids[i + 2]);
  } else {
    for (let i = 0; i < geo.attributes.position.count; i += 3) split(i, i + 1, i + 2);
  }
  attributes.forEach(([name, attr], i) => {
    if (arrays[i].length !== attr.array.length)
      geo.setAttribute(
        name,
        new T.BufferAttribute(new attr.array.constructor(arrays[i]), attr.itemSize, attr.normalized),
      );
  });
  geo.setIndex(indices);
}

// Continue past the end along the tangent for overhanging eaves. On the inside
// of a tight turn keep deep building backs short of the centre of curvature.
function atCurve(d, x, bend) {
  const side = Math.sign(bend);
  const depth = side * x - 4.8;
  if (depth > 0 && Math.abs(bend) > Math.PI / 4) x = side * (4.8 + (1.3 * depth) / (1.3 + depth));
  const p = arc(d, bend, x);
  const extra = d - Math.max(0, Math.min(TILE, d));
  p.x += extra * Math.sin(p.yaw);
  p.z -= extra * Math.cos(p.yaw);
  return p;
}

export function bendArchitecture(group, bend) {
  for (const part of group.children) {
    const geo = part.geometry;
    subdivide(geo);
    const { position, normal } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const p = atCurve(-position.getZ(i), position.getX(i), bend);
      position.setXYZ(i, p.x, position.getY(i), p.z);
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      const x = normal.getX(i),
        z = normal.getZ(i);
      normal.setXYZ(i, c * x - s * z, normal.getY(i), s * x + c * z);
    }
    geo.computeBoundingSphere();
  }
}

// People and light sprites move with their anchor, keeping their shape.
export function mountOnBend(prop, bend) {
  const p = atCurve(-prop.position.z, prop.position.x, bend);
  prop.position.set(p.x, prop.position.y, p.z);
  prop.rotation.y -= p.yaw;
}
