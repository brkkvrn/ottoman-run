import { T, texture } from './shapes.js';
import { randomStream, clamp, mix, SLIDE, MAX_SPEED } from './runner.js';
import { elevation, district, districts } from './journey.js';

// Keep each puff at its emission point on the road as the camera moves
// around corners. Sprites and kicked-up grit share a single instance pool.
export function slideDust(scene) {
  const rnd = randomStream(934);
  const cloud = texture(96, 96, (ctx) => {
    for (let i = 0; i < 32; i++) {
      const x = 48 + (rnd() - 0.5) * 42,
        y = 48 + (rnd() - 0.5) * 35,
        r = 9 + 17 * rnd();
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    }
  });
  const max = 76;
  const plane = new T.PlaneGeometry();
  const mat = new T.MeshBasicMaterial({ map: cloud, transparent: true, depthWrite: false });
  const clouds = new T.InstancedMesh(plane, mat, max);
  // Per-instance alpha lets older puffs dissipate as they expand.
  const opacity = new T.InstancedBufferAttribute(new Float32Array(max), 1);
  plane.setAttribute('alpha', opacity);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float alpha; varying float fade;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfade=alpha;');
    shader.fragmentShader =
      'varying float fade;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.a*=fade;',
      );
  };
  clouds.frustumCulled = false;
  clouds.count = 0;
  scene.add(clouds);
  const puff = new T.Object3D(),
    pool = Array.from({ length: max }, () => ({ life: 0 }));
  // Districts without a custom dust tint inherit their paving material.
  const paving = { 8: 0xeab076, 9: 0xffedd6, 10: 0xfab086, 11: 0xffdda0 };
  const pigments = districts.map(({ floor, dust }) => new T.Color(dust ?? paving[floor] ?? 0xe5cfad));
  clouds.setColorAt(0, pigments[0]);
  let index = 0,
    carry = 0,
    route,
    lastX = 0;
  return (sim, local, dt, cam) => {
    if (route !== sim.route) {
      route = sim.route;
      for (const p of pool) p.life = 0;
      lastX = sim.x;
      carry = 0;
    }
    const ground =
      sim.slide > 0 &&
      sim.slide < SLIDE - 0.035 &&
      sim.y === 0 &&
      !sim.dead &&
      !sim.objects.some((o) => o.kind === 'gap' && Math.abs(sim.distance - o.at) < 1.6);
    const speed = Math.min(1.5, sim.speed / MAX_SPEED);
    carry = ground ? carry + Math.min(0.1, dt) * (80 + 65 * speed) : 0;
    const count = Math.floor(carry);
    carry -= count;
    for (let i = 0; i < count; i++) {
      const p = pool[index],
        side = index % 2 ? 1 : -1;
      index = (index + 1) % max;
      const fraction = (i + rnd()) / count;
      p.grit = rnd() < 0.38;
      p.wet = district(sim,sim.distance) === 4;
      p.age = 0;
      p.life = 0.24 + rnd() * 0.22;
      p.at = sim.distance - 0.09 - (1 - fraction) * Math.min(0.1, dt) * sim.speed;
      p.x = mix(lastX, sim.x, fraction) + side * (0.21 + 0.15 * rnd());
      p.vx = side * (0.6 + rnd() * 1.39) + sim.vx * 0.1;
      p.vy = p.grit ? 1 + rnd() * 2 : 0.48 + rnd() * 0.83;
      p.size = p.grit ? 0.045 + rnd() * 0.082 : 0.44 + 0.34 * rnd();
      p.angle = rnd() * Math.PI;
      p.color = pigments[district(sim, p.at)];
    }
    lastX = sim.x;
    clouds.count = 0;
    for (const p of pool) {
      if (p.age >= p.life || !p.life) continue;
      const a = p.age,
        progress = a / p.life;
      p.age += dt;
      const h = (p.wet ? .37 : .07) + p.vy * a - (p.grit ? 8 * a * a : 0);
      if (h < 0) continue;
      const point = local(p.at, p.x + p.vx * a);
      if (point.z > cam.position.z - 1) continue;
      const size = p.size * (p.grit ? 1 : 1 + 1.4 * progress);
      puff.position.set(point.x, elevation(sim, p.at) - local.floor + h, point.z);
      puff.quaternion.copy(cam.quaternion);
      puff.rotateZ(p.angle + a * 1.8);
      puff.scale.set(size, size * 0.79, 1);
      puff.updateMatrix();
      const k = clouds.count++;
      clouds.setMatrixAt(k, puff.matrix);
      clouds.setColorAt(k, p.color);
      opacity.setX(
        k,
        (p.grit ? 1 : 0.51) * clamp(1 - progress) ** 1.5 * clamp((cam.position.z - point.z - 1) * 0.52),
      );
    }
    if (clouds.count) {
      clouds.instanceMatrix.needsUpdate = clouds.instanceColor.needsUpdate = opacity.needsUpdate = true;
    }
  };
}
