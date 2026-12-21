import { T, group, bake, line, cyl, ball, texture } from './shapes.js';

const tau = 2 * Math.PI;
const pin = new T.Vector3(0.168, 0.555, -0.118);
const down = new T.Vector3(0, -1, 0);
const count = 7,
  cord = 0.091,
  step = 0.027;
const clamp = T.MathUtils.clamp;

// The GLB's old brush is a rigid extension of one joint. Keep the joint,
// the bind pose and every other triangle, including the hat's UV seam.
function removeRigidBrush(root) {
  root.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const id = m.skeleton.bones.findIndex((b) => b.name === 'Tassel');
    if (id < 0) return;
    const g = m.geometry,
      ids = g.index,
      joints = g.attributes.skinIndex;
    if (!ids || !joints) return;
    let kept;
    for (let i = 0; i < ids.count; i += 3) {
      if (
        joints.getX(ids.getX(i)) === id &&
        joints.getX(ids.getX(i + 1)) === id &&
        joints.getX(ids.getX(i + 2)) === id
      ) {
        kept ??= Array.from(ids.array.subarray(0, i));
      } else if (kept) kept.push(ids.getX(i), ids.getX(i + 1), ids.getX(i + 2));
    }
    if (kept) g.setIndex(kept);
  });
}

function silkGeometry(parent) {
  const loops = 18,
    sides = 5,
    rows = count + 2;
  const length = loops * rows * sides;
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(length * 3), 3).setUsage(T.DynamicDrawUsage);
  const normals = new T.BufferAttribute(new Float32Array(length * 3), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(length * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(length * 2), 2),
    faces = [];
  const shades = [0x171629, 0x312542, 0x221936, 0x514067, 0x151228, 0x28304d].map((c) => new T.Color(c));
  const gold = new T.Color(0xf4b451);
  const threads = [];
  for (let k = 0; k < loops; k++) {
    const a = k * 2.39996;
    threads.push({ x: Math.cos(a), z: Math.sin(a), r: Math.sqrt(k / (loops - 1)) });
    for (let j = 0; j < rows; j++)
      for (let h = 0; h < sides; h++) {
        const i = (k * rows + j) * sides + h;
        const color = k === 12 || k === 16 ? gold : shades[k % shades.length];
        tint.setXYZ(i, color.r, color.g, color.b);
        uv.setXY(i, h / (sides - 1), j / (rows - 1));
        if (j < rows - 1) {
          const n = i - h + ((h + 1) % sides);
          faces.push(i, n, i + sides, n, n + sides, i + sides);
        }
      }
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', normals);
  geo.setAttribute('color', tint);
  geo.setAttribute('uv', uv);
  geo.setIndex(faces);
  const map = texture(64, 128, (c) => {
    for (let x = 0; x < 64; x++) {
      const v = Math.round(207 + 32 * Math.cos((tau * x) / 11) + 12 * Math.sin(71 * x));
      c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      c.fillRect(x, 0, 1, 128);
    }
  });
  const model = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.49, side: T.DoubleSide }),
  );
  model.name = 'FezSilk';
  model.frustumCulled = false;
  parent.add(model);
  const radial = new T.Vector3(),
    cross = new T.Vector3(),
    dir = new T.Vector3(),
    center = new T.Vector3(),
    n = new T.Vector3();
  const circle = Array.from({ length: sides }, (_, i) => [
    Math.cos((tau * i) / sides),
    Math.sin((tau * i) / sides),
  ]);
  return (points, t, swing) => {
    for (let j = 0; j < rows; j++) {
      const u = j / (rows - 1),
        p = points[j];
      dir.subVectors(points[Math.min(j + 1, rows - 1)], points[Math.max(0, j - 1)]).normalize();
      radial.set(-dir.y, dir.x, 0).normalize();
      cross.crossVectors(dir, radial);
      for (let k = 0; k < loops; k++) {
        const strand = threads[k];
        const radius = j === 0 ? 0.011 : 0.013 + 0.022 * u ** 1.45;
        const offset = radius * strand.r * (1 + swing * 0.18 * u * u * Math.sin(10 * t + k));
        center
          .copy(p)
          .addScaledVector(radial, offset * strand.x)
          .addScaledVector(cross, offset * strand.z);
        if (j === rows - 1) center.addScaledVector(dir, 0.012 * Math.sin(85 * k));
        for (let h = 0; h < sides; h++) {
          const i = (k * rows + j) * sides + h;
          n.copy(radial).multiplyScalar(circle[h][0]).addScaledVector(cross, circle[h][1]);
          const r = j === 0 ? 0.0044 : 0.0064 - 0.0008 * u;
          pos.setXYZ(i, center.x + r * n.x, center.y + r * n.y, center.z + r * n.z);
          normals.setXYZ(i, n.x, n.y, n.z);
        }
      }
    }
    normals.needsUpdate = pos.needsUpdate = true;
  };
}
export function fezTassel(root) {
  const head = root.getObjectByName('Head');
  if (!head || !root.getObjectByName('Tassel')) return () => {};
  removeRigidBrush(root);
  const rig = group(head);
  rig.name = 'FezTassel';
  const crown = group(rig),
    cap = group(rig);
  const brass = 0xe4a443,
    navy = 0x191225;
  cyl(crown, brass, 0.022, 0.584, -0.028, 0.03, 0.034, 0.015, 12);
  ball(crown, navy, 0.022, 0.594, -0.028, 0.025, 0.016, 0.025, 10);
  const braid = [
    [0.022, 0.598, -0.028],
    [0.071, 0.591, -0.049],
    [0.12, 0.573, -0.085],
    [0.15, 0.559, -0.105],
    pin.toArray(),
  ];
  line(crown, navy, 0.0105, braid);
  line(
    crown,
    brass,
    0.0025,
    braid.map(([x, y, z]) => [x, y + 0.008, z + 0.004]),
  );
  ball(crown, brass, pin.x, pin.y, pin.z, 0.014, 0.014, 0.014, 9);
  bake(crown);
  cyl(cap, navy, 0, 0, 0, 0.017, 0.026, 0.05, 12);
  for (const y of [-0.021, -0.011, 0.018])
    cyl(cap, brass, 0, y, 0, 0.023 - y * 0.16, 0.023 - y * 0.16, 0.007, 12);
  ball(cap, brass, 0, 0.026, 0, 0.018, 0.015, 0.018, 10);
  bake(cap);
  const silk = silkGeometry(rig);
  rig.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const p = Array.from({ length: count + 1 }, () => new T.Vector3());
  const direction = new T.Vector3(),
    gravity = new T.Vector3(),
    q = new T.Quaternion();
  const path = [pin, ...p];
  const links = p.map((_, i) => ({ x: i ? 0 : 0.41, z: 0, vx: 0, vz: 0 }));
  let yaw = 0,
    previous = -1,
    wasVisible = false;
  return function update(s, dt, t, front, phase) {
    if (!rig.visible) {
      wasVisible = false;
      return;
    }
    const reset = !wasVisible || dt > 0.15 || t < previous || t - previous > 0.18;
    const speed = (1 - front) * clamp(s.speed / 22, 0, 1.5);
    const delta = root.rotation.y - yaw;
    const spin =
      reset || dt <= 0 ? 0 : clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / (18 * dt), -1, 1);
    yaw = root.rotation.y;
    wasVisible = true;
    previous = t;
    gravity.copy(down).applyQuaternion(head.getWorldQuaternion(q).invert());
    const drag = clamp((s.vx || 0) * 0.022, -0.35, 0.35) * (1 - front);
    const air = clamp(-(s.vy || 0) / 12, -1, 1);
    const bounce = Math.sin(phase * 2 - 0.7) * speed;
    const side =
      gravity.x * 0.65 +
      drag +
      Math.abs(spin) * 0.73 +
      0.14 * air +
      0.104 * bounce +
      0.045 * Math.sin(t * 2.9);
    const back = gravity.z * 0.6 - speed * 0.41 + spin * 0.67 + 0.064 * Math.sin(t * 2.1);
    const sub = Math.max(1, Math.ceil(dt * 120)),
      h = Math.min(0.1, dt) / sub;
    // Damped angular springs. A rigid first link holds the brass ferrule,
    // lighter links lag progressively. All lengths remain constant.
    for (let n = 0; n < sub; n++)
      for (let i = 0; i <= count; i++) {
        const l = links[i],
          prev = links[i - 1],
          frequency = i === 0 ? 18 : 24;
        const x = i === 0 ? 0.445 + side * 0.52 : (i === 1 ? 0.095 : 0) + 0.39 * side + 0.61 * prev.x;
        const z = i === 0 ? -0.21 + back * 0.59 : 0.4 * back + 0.6 * prev.z;
        if (reset) {
          l.x = x;
          l.z = z;
          l.vx = l.vz = 0;
        } else {
          l.vx += ((x - l.x) * frequency * frequency - 1.16 * frequency * l.vx) * h;
          l.vz += ((z - l.z) * frequency * frequency - 1.16 * frequency * l.vz) * h;
          l.x += h * l.vx;
          l.z += h * l.vz;
        }
      }
    for (let i = 0; i <= count; i++) {
      const l = links[i],
        prev = i ? p[i - 1] : pin;
      // Keep the braid outside the tapered felt and the side of the head.
      direction
        .set(clamp(l.x, i ? -0.14 : 0.36, 1.4), -1, clamp(l.z, -1.5, i ? 0.43 : 0.08))
        .normalize();
      if (i && prev.x < 0.215) direction.x = Math.max(0.12, direction.x);
      p[i].copy(prev).addScaledVector(direction.normalize(), i ? step : cord);
      if (i === 0) {
        cap.position.copy(p[i]);
        cap.quaternion.setFromUnitVectors(down, direction);
      }
    }
    silk(path, t, Math.min(1, speed + Math.abs(spin)));
  };
}
