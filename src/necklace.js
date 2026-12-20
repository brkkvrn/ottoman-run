import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dyes, metal, stone } from './regalia.js';

const tau = 2 * Math.PI;
const ring = (radius, width) => new T.TorusGeometry(radius, width, 6, 24);
function pieces(parent, geos, mat) {
  const geometry = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));
  const mesh = new T.Mesh(geometry, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}
function plate(outline) {
  const shape = new T.ExtrudeGeometry(outline, {
    depth: 0.011,
    bevelSegments: 2,
    bevelThickness: 0.003,
    bevelSize: 0.004,
  });
  // Lay the hammered-gold grain across the small stamped face.
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) * 4, 0.5 + uv.getY(i) * 4);
  return shape;
}
function sun() {
  const outline = new T.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      r = i % 2 ? 0.069 : 0.104;
    outline[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  }
  outline.closePath();
  return plate(outline);
}
function crescent() {
  const outline = new T.Shape();
  outline.moveTo(0.063, 0.078);
  outline.bezierCurveTo(-0.025, 0.142, -0.142, 0.031, -0.084, -0.059);
  outline.bezierCurveTo(-0.042, -0.128, 0.035, -0.105, 0.063, -0.078);
  outline.bezierCurveTo(-0.066, -0.074, -0.066, 0.074, 0.063, 0.078);
  return plate(outline);
}
// Locate each contact on the bind-pose shirt once. Keep its triangle and
// weights so breathing, running and bending move the jewellery with the cloth.
function drapePins(shirt, spine) {
  const {
    index,
    attributes: { position },
  } = shirt.geometry;
  const bind = shirt.skeleton.boneInverses[shirt.skeleton.bones.indexOf(spine)].clone().invert();
  const ray = new T.Ray(),
    tri = new T.Triangle(),
    point = new T.Vector3();
  const vertices = new Map(),
    pins = [];
  function vertex(i) {
    if (!vertices.has(i)) vertices.set(i, new T.Vector3());
    return vertices.get(i);
  }
  function pin(x, y, z) {
    // Project the front from the chest, and the return over the shoulders
    // from above. A front-facing ray alone would hit the chest twice.
    const overhead = z !== undefined;
    ray.origin.set(x, overhead ? 1 : y, overhead ? z : 1).applyMatrix4(bind);
    ray.direction.set(0, overhead ? -1 : 0, overhead ? 0 : -1);
    let best = Infinity,
      ids;
    const normal = new T.Vector3();
    const weights = new T.Vector3();
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      tri.setFromAttributeAndIndices(position, a, b, c);
      if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, point)) continue;
      const dist = point.distanceToSquared(ray.origin);
      if (dist >= best) continue;
      best = dist;
      tri.getNormal(normal);
      if (normal.dot(ray.direction) > 0) normal.negate();
      ids = [a, b, c];
      tri.getBarycoord(point, weights);
    }
    if (!ids) throw Error('Kolye gömleğin dışında');
    const [a, b, c] = ids.map(vertex);
    const contact = new T.Vector3();
    pins.push({ a, b, c, weights, contact });
    return { contact, normal };
  }
  const toSpine = new T.Matrix4();
  function update() {
    spine.updateWorldMatrix(true, false);
    shirt.updateMatrixWorld(true);
    toSpine.copy(spine.matrixWorld).invert().multiply(shirt.matrixWorld);
    for (const [i, v] of vertices) shirt.getVertexPosition(i, v).applyMatrix4(toSpine);
    for (const { a, b, c, weights: w, contact } of pins) {
      contact.copy(a).multiplyScalar(w.x).addScaledVector(b, w.y).addScaledVector(c, w.z);
    }
  }
  return { pin, update };
}

export function makeNecklace(root) {
  const holder = new T.Group(),
    clasp = new T.Group();
  holder.name = 'Kolye';
  const spine = root.getObjectByName('Spine');
  const fabric = drapePins(root.getObjectByName('Drape'), spine);
  spine.add(holder);
  holder.add(clasp);
  const alloy = new T.MeshStandardMaterial({
    map: metal(),
    metalness: 0.37,
    roughness: 0.31,
    emissive: 0x64350a,
  });
  const gem = new T.MeshStandardMaterial({ roughness: 0.2, metalness: 0.14 });
  const stones = [];
  const apex = fabric.pin(0, 0.447);
  const top = apex.contact,
    bottom = fabric.pin(0, 0.235).contact;
  // Trace a single closed path from the pendant up to the shirt collar,
  // over both shoulders and across the nape. Space links by arc length.
  const curve = new T.CatmullRomCurve3(
    [
      [0, 0.447, 0.36],
      [0.1, 0.504, 0.34],
      [0.158, 0.575, 0.312],
      [0.19, 0.635, 0.26],
      [0.194, 0.669, 0.22],
      [0.199, 0.697, 0.16],
      [0.207, 0.744, 0.066],
      [0.213, 0.782, -0.027],
      [0.207, 0.782, -0.115],
      [0.18, 0.777, -0.182],
      [0.13, 0.776, -0.226],
      [0.067, 0.776, -0.253],
      [0, 0.776, -0.262],
    ].map((p) => new T.Vector3(...p)),
  );
  const count = Math.ceil(curve.getLength() / 0.033);
  const loop = [apex];
  for (let i = 1; i < 2 * count; i++) {
    const p = curve.getPointAt(Math.min(i, 2 * count - i) / count);
    loop.push(fabric.pin(i > count ? -p.x : p.x, p.y, p.z <= 0.195 ? p.z : undefined));
  }
  const chain = new T.InstancedMesh(new T.TorusGeometry(0.018, 0.0062, 6, 14), alloy, loop.length);
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chain.frustumCulled = false;
  chain.castShadow = chain.receiveShadow = true;
  holder.add(chain);
  const link = new T.Object3D(),
    basis = new T.Matrix4();
  const right = new T.Vector3(),
    tangent = new T.Vector3(),
    outward = new T.Vector3();
  function fit() {
    fabric.update();
    clasp.position.copy(top);
    clasp.position.z += 0.009;
    clasp.rotation.x = Math.atan2(top.z - bottom.z, top.y - bottom.y);
    link.position.copy(clasp.position);
    link.rotation.set(clasp.rotation.x, 0, 0);
    link.scale.setScalar(1.35);
    link.updateMatrix();
    chain.setMatrixAt(0, link.matrix);
    link.scale.set(0.85, 1.48, 1);
    for (let i = 1; i < loop.length; i++) {
      const { contact, normal } = loop[i];
      link.position.copy(contact).addScaledVector(normal, 0.008);
      tangent.subVectors(loop[(i + 1) % loop.length].contact, loop[i - 1].contact).normalize();
      right.crossVectors(tangent, normal).normalize();
      outward.crossVectors(right, tangent);
      link.quaternion.setFromRotationMatrix(basis.makeBasis(right, tangent, outward));
      link.rotateY(i % 2 ? 0.45 : -0.9);
      link.updateMatrix();
      chain.setMatrixAt(i, link.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;
  }
  const styles = [false, true].map((star) => {
    const piece = new T.Group();
    clasp.add(piece);
    piece.position.y = -0.118;
    const x = star ? 0 : 0.044,
      r = star ? 0.052 : 0.039;
    const metalwork = [star ? sun() : crescent(), ring(r, 0.009).translate(x, 0, 0.015)];
    if (star)
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        metalwork.push(
          new T.SphereGeometry(0.009, 8, 5).translate(0.079 * Math.cos(a), 0.079 * Math.sin(a), 0.015),
        );
      }
    pieces(piece, metalwork, alloy);
    const cut = new T.SphereGeometry(r, 10, 7).scale(1, 1, 0.55).translate(x, 0, 0.022);
    cut.computeVertexNormals();
    pieces(piece, [cut], gem);
    return piece;
  });
  return {
    set(id) {
      holder.visible = id > 0;
      if (!id) return;
      const i = (id - 1) % dyes.length;
      styles.forEach((style, k) => (style.visible = k === Math.floor((id - 1) / dyes.length)));
      gem.map = gem.emissiveMap = stones[i] ??= stone(dyes[i], i);
      gem.emissive.setScalar(0.34);
      gem.needsUpdate = true;
    },
    update(sim, t) {
      if (!holder.visible) return;
      fit();
      const stride = sim.time * 6 + 0.54 * sim.distance;
      const move = sim.distance > 0 && !sim.dead;
      clasp.rotation.z = move
        ? 0.095 * Math.sin(stride) - 0.008 * (sim.vx || 0)
        : 0.028 * Math.sin(2 * t);
      if (move) clasp.rotation.x -= 0.012 * (1 + Math.cos(2 * stride));
    },
  };
}
