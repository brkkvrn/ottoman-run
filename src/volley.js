import { T, group, cyl, box, bake, texture } from './shapes.js';
import { oak, brass, ruby } from './ornament.js';
import { elevation, GAP_HALF } from './journey.js';
import { branchSurface, branchOffset } from './branches.js';
import { RAIN } from './powers.js';
import { LANE, clamp } from './runner.js';

// A broad arrowhead, gilt bindings and four red flights. Tip at the origin.
function arrow() {
  const g = new T.Group();
  cyl(g, oak, 0, 0.94, 0, 0.038, 0.046, 1.54, 7);
  cyl(g, brass, 0, 0.19, 0, 0.165, 0, 0.38, 4);
  cyl(g, 0xffed61, 0, 0.407, 0, 0.045, 0.165, 0.064, 4);
  for (const y of [0.49, 1.25, 1.65]) cyl(g, brass, 0, y, 0, 0.057, 0.057, 0.074, 7);
  for (let i = 0; i < 4; i++) {
    const fin = group(g, 0, 1.46, 0);
    fin.rotation.y = (i * Math.PI) / 2 + 0.48;
    box(fin, ruby, 0.084, 0, 0, 0.15, 0.34, 0.035).rotation.z = -0.29;
    box(fin, brass, 0.093, 0.029, 0, 0.158, 0.034, 0.04).rotation.z = -0.29;
  }
  return bake(g).children[0];
}
function light(map) {
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
}
function flare(c, w, h) {
  c.translate(w / 2, h / 2);
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 62);
  halo.addColorStop(0, '#ffffef');
  halo.addColorStop(0.29, '#ffba25a0');
  halo.addColorStop(1, '#ff580000');
  c.fillStyle = halo;
  c.fillRect(-64, -64, 128, 128);
  c.fillStyle = '#fff3a7';
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(-4, 0);
    c.lineTo(0, i % 2 ? 29 : 60);
    c.lineTo(4, 0);
    c.fill();
    c.rotate(Math.PI / 6);
  }
}
function plume(c, w, h) {
  const grad = c.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#fffbd5');
  grad.addColorStop(0.18, '#ffbe39e0');
  grad.addColorStop(0.55, '#ff6a1b76');
  grad.addColorStop(1, '#ff471200');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
}
export function makeVolley(scene) {
  const base = arrow();
  const batches = [];
  function batch(geo, mat, name) {
    const m = new T.InstancedMesh(geo, mat, 128);
    m.name = name;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.visible = false;
    batches.push(m);
    scene.add(m);
    return m;
  }
  const shafts = batch(base.geometry, base.material, 'RainArrows');
  const trail = batch(
    new T.CylinderGeometry(0.006, 0.126, 4, 6, 1, true).translate(0, 2.08, 0),
    light(texture(16, 128, plume)),
    'RainTraces',
  );
  const stars = batch(new T.PlaneGeometry(1, 1), light(texture(128, 128, flare)), 'RainSparks');
  const crown = batch(
    new T.RingGeometry(0.91, 1, 32),
    light(
      texture(8, 8, (c) => {
        c.fillStyle = '#ffb02b';
        c.fillRect(0, 0, 8, 8);
      }),
    ),
    'RainRipples',
  );
  const dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3();
  function put(batch, size) {
    if (size <= 0 || batch.count >= batch.instanceMatrix.count) return;
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    batch.setMatrixAt(batch.count++, dummy.matrix);
  }
  const gaps = [];
  return function draw(sim, local, camera) {
    const f = sim.powers.effects.find((f) => f.id === 'arrows');
    for (const m of batches) {
      m.visible = false;
      m.count = 0;
    }
    if (!f) return;
    gaps.length = 0;
    for (const o of sim.objects) if (o.kind === 'gap') gaps.push(o.at);
    function shoot(at, x, y, age, flight, lean, size, target) {
      if (age < -flight || age > 0.51 || at < sim.distance + 0.45 || at > sim.finishAt) return;
      const p = local(at, x);
      const progress = clamp(-age / Math.max(0.01, flight));
      const drop = progress * (6.6 - 1.1 * progress);
      const tilt = 0.43;
      axis.set(
        lean * Math.cos(p.yaw) + tilt * Math.sin(p.yaw),
        1,
        tilt * Math.cos(p.yaw) - lean * Math.sin(p.yaw),
      );
      const ground = elevation(sim, at) - local.floor + y;
      dummy.position.set(p.x, ground, p.z).addScaledVector(axis, drop);
      dummy.quaternion.setFromUnitVectors(up, axis.normalize());
      const scale =
        size *
        clamp((at - sim.distance - 0.45) / 1.5) *
        clamp((0.5 - age) * 6) *
        clamp((RAIN.duration - sim.time + f.time) * 7);
      if (!target || age < 0.05) put(shafts, scale);
      if (age < 0) put(trail, scale);
      dummy.quaternion.copy(camera.quaternion);
      if (age < 0) put(stars, 0.63 * scale);
      else if (age < 0.29) {
        const life = 1 - age / 0.29;
        dummy.position.y += 0.12;
        put(stars, (target ? 2.7 : 1.45) * scale * life);
        if (!target) dummy.rotation.set(-Math.PI / 2, 0, 0);
        put(crown, (target ? 1.03 : 0.84) * scale * Math.sin(Math.PI * Math.sqrt(1 - life)));
      }
    }
    // Hit positions stay in road coordinates. The player runs past the
    // planted shafts, even on a bend, rather than dragging them along.
    for (const o of f.targets) {
      shoot(
        o.at,
        o.lane * LANE,
        1.31 + branchOffset(sim, o),
        sim.time - o.arrowAt,
        o.arrowAt - o.arrowStart,
        o.lane * 0.48 + 0.28,
        1.22,
        true,
      );
    }
    for (let k = 0; k < f.waves.length; k++) {
      const w = f.waves[k],
        age = sim.time - w.time;
      if (age > 0.99) continue;
      for (let row = 0; row < 5; row++)
        for (let lane = -1; lane <= 1; lane++) {
          const seed = k * 41 + row * 7 + lane * 17;
          const delay = row * 0.042 + 0.028 * (1 + Math.sin(seed * 3.78));
          const arrival = RAIN.flight + delay;
          let at = w.at + w.speed * arrival + 3.4 + row * 4.4 + 0.87 * Math.sin(seed * 1.713);
          const x = lane * LANE + 0.6 * Math.cos(seed * 4.18);
          for (const center of gaps) {
            if (Math.abs(center - at) < GAP_HALF + .3) {
              at = center + GAP_HALF + .4 + .16 * lane;
              break;
            }
          }
          const b = sim.branches?.find((b) => b.gate <= at && at <= b.merge);
          const y = b ? branchSurface(b, at, x) : 0;
          shoot(
            at,
            x,
            y,
            age - arrival,
            RAIN.flight,
            (k % 2 ? -1 : 1) * 0.45 + 0.16 * Math.sin(seed),
            0.94 + 0.1 * row,
            false,
          );
        }
    }
    for (const m of batches)
      if (m.count) {
        m.visible = true;
        m.instanceMatrix.needsUpdate = true;
      }
  };
}
