import {
  T,
  group,
  box,
  ball,
  cyl,
  disc,
  ring,
  lathe,
  bake,
  glow,
  shadow,
  texture,
  mesh,
  sun,
} from './shapes.js';
import { brass, ruby, lapis, mosaic, ceramicBand } from './ornament.js';
import { BOMBARD, shotDistance } from './powers.js';
import { clamp, LANE, randomStream } from './runner.js';
import { elevation } from './journey.js';
import { branchSurface } from './branches.js';

const bronze = 0x966336,
  patina = 0x34504a,
  iron = 0x242132,
  cedar = 0x75352b,
  gold = 0xffc340;
const tau = Math.PI * 2,
  smooth = T.MathUtils.smoothstep;

// The tube points down local +Z. Return the bronze lip to the inside of
// the bore so the muzzle keeps its depth as the camera comes around.
function gun(parent) {
  const cradle = group(parent);
  const barrel = group(cradle, 0, 1.19, 0);
  barrel.rotation.x = -0.13;
  const casting = group(barrel);
  casting.rotation.x = Math.PI / 2;
  lathe(
    casting,
    bronze,
    [
      [0, -1.96],
      [0.28, -1.92],
      [0.46, -1.75],
      [0.52, -1.56],
      [0.57, -0.16],
      [0.62, 0.14],
      [0.62, 1.28],
      [0.69, 1.6],
      [0.7, 1.79],
      [0.65, 1.87],
      [0.49, 1.87],
      [0.47, 1.79],
      [0.44, 0.8],
      [0, 0.79],
    ],
    1,
    48,
  );
  cyl(casting, iron, 0, 0.85, 0, 0.45, 0.45, 0.06, 40);
  for (const [z, r, w] of [
    [-1.59, 0.55, 0.12],
    [-1.25, 0.56, 0.08],
    [-0.43, 0.592, 0.09],
    [-0.07, 0.63, 0.21],
    [0.3, 0.651, 0.11],
    [1.09, 0.646, 0.08],
    [1.43, 0.68, 0.09],
    [1.67, 0.736, 0.21],
  ]) {
    cyl(casting, patina, 0, z, 0, r, r, w, 40);
    for (const s of [-1, 1])
      cyl(casting, brass, 0, z + w * s * 0.46, 0, r + 0.021, r + 0.021, 0.036, 40);
  }
  for (const z of [-0.98, 0.87]) ceramicBand(casting, z, z < 0 ? 0.563 : 0.634, 0.27, 40);
  for (let i = 0; i < 24; i++) {
    const rail = group(casting);
    rail.rotation.y = (tau * i) / 24;
    for (const [y, r] of [
      [-0.08, 0.641],
      [1.67, 0.735],
    ])
      ball(rail, gold, 0, y, r, 0.039, 0.039, 0.026, 6);
    box(rail, brass, 0, 0.55, 0.625, 0.119, 0.119, 0.026).rotation.z = Math.PI / 4;
    box(rail, ruby, 0, 0.55, 0.641, 0.073, 0.073, 0.019).rotation.z = Math.PI / 4;
    box(rail, brass, 0, -0.65, 0.559, 0.034, 0.29, 0.037);
  }
  for (const s of [-1, 1]) {
    const pivot = group(barrel, s * 0.575, 0, -0.14);
    pivot.rotation.y = (s * Math.PI) / 2;
    disc(pivot, patina, 0, 0, 0, 0.32, 0.29);
    sun(pivot, brass, 0, 0, 0.16, 0.25);
    box(cradle, cedar, s * 0.54, 0.61, -0.35, 0.29, 0.36, 2.99);
    box(cradle, brass, s * 0.54, 0.77, -0.39, 0.32, 0.05, 3);
    for (const z of [-1.48, -0.84, 0.93]) box(cradle, iron, s * 0.54, 0.608, z, 0.32, 0.38, 0.139);
  }
  box(cradle, cedar, 0, 0.56, -0.33, 1.68, 0.17, 2.7);
  for (const [z, r] of [
    [-1.23, 0.46],
    [0.42, 0.65],
  ]) {
    box(cradle, iron, 0, r, z, 2, 0.15, 0.15);
    for (const s of [-1, 1]) {
      const w = group(cradle, s * 0.924, r, z);
      w.rotation.y = (s * Math.PI) / 2;
      ring(w, iron, 0, 0, 0, r - 0.071, 0.083);
      ring(w, brass, 0, 0, 0.061, r - 0.081, 0.025);
      ring(w, cedar, 0, 0, 0, r - 0.16, 0.084);
      for (let i = 0; i < 10; i++) {
        const spoke = group(w);
        spoke.rotation.z = (tau * i) / 10;
        box(spoke, cedar, 0, r * 0.43, 0, 0.073, r * 0.75, 0.109);
        ball(spoke, brass, 0, r - 0.13, 0.081, 0.028, 0.028, 0.028, 6);
      }
      disc(w, lapis, 0, 0, 0.04, r * 0.32, 0.23);
      mosaic(w, 0, 0, 0.17, 0.16);
    }
  }
  bake(cradle);
  return cradle;
}

let smokeMap;
function powder() {
  return (smokeMap ??= texture(192, 192, (c) => {
    const rand = randomStream(1461);
    for (let j = 0; j < 120; j++) {
      const a = rand() * tau,
        r = rand() * 57,
        x = 96 + Math.sin(a) * r,
        y = 96 + Math.cos(a) * r;
      const g = c.createRadialGradient(x, y, 0, x, y, 13 + rand() * 25);
      g.addColorStop(0, 'rgba(255,242,203,.24)');
      g.addColorStop(1, 'rgba(206,161,133,0)');
      c.fillStyle = g;
      c.fillRect(x - 40, y - 40, 80, 80);
    }
  }));
}
function blast(parent, n) {
  const root = group(parent);
  const light = glow(root, 0xff942c, 0, 0, 0, 4);
  const core = glow(root, 0xfff3a8, 0, 0, 0, 2);
  const smoke = new T.Sprite(
    new T.SpriteMaterial({ map: powder(), transparent: true, depthWrite: false }),
  );
  root.add(smoke);
  const unit = new T.Vector3(),
    soot = new T.Color(0x59444a);
  const burst = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xffce59, toneMapped: false }),
    n,
  );
  burst.frustumCulled = false;
  root.add(burst);
  const rand = randomStream(194),
    dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  const seeds = Array.from({ length: n }, () =>
    new T.Vector3(rand() - 0.5, rand() - 0.24, rand() - 0.5)
      .normalize()
      .multiplyScalar(1 + rand() * 2.2),
  );
  return (x, y, z, age, size = 1) => {
    root.visible = age >= 0 && age < 0.61;
    if (!root.visible) return;
    root.position.set(x, y, z);
    root.scale.setScalar(size);
    const t = age / 0.61,
      flash = 1 - smooth(t, 0, 0.43);
    light.scale.setScalar(3 + 6 * t);
    light.material.opacity = flash;
    core.scale.setScalar(3 * flash);
    core.material.opacity = flash;
    smoke.position.y = t * 0.84;
    smoke.scale.setScalar(1.2 + 3.7 * Math.sqrt(t));
    smoke.material.opacity = 0.82 * (1 - t);
    smoke.material.rotation = t * 0.68;
    smoke.material.color.setRGB(1, 0.53, 0.13).lerp(soot, smooth(t, 0, 0.5));
    for (let i = 0; i < n; i++) {
      const v = seeds[i];
      dummy.position.copy(v).multiplyScalar(Math.sqrt(t));
      dummy.position.y -= 1.58 * t * t;
      dummy.quaternion.setFromUnitVectors(up, unit.copy(dummy.position).normalize());
      dummy.scale.set(0.033, 0.28 * (1 - t) + 0.025, 0.033).multiplyScalar(1 - t);
      dummy.updateMatrix();
      burst.setMatrixAt(i, dummy.matrix);
    }
    burst.instanceMatrix.needsUpdate = true;
  };
}

// An isolated, depth-cleared stage avoids driving the chase camera through
// a nearby wall or an obstacle. The level is left visible under the vignette.
export function bombardScene(renderer) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(39, 1, 0.08, 65);
  const bg = new T.Scene(),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const veil = new T.MeshBasicMaterial({
    map: texture(512, 512, (c) => {
      const g = c.createRadialGradient(242, 221, 10, 242, 221, 322);
      for (const [n, col] of [
        [0, '#ffb34c'],
        [0.38, '#af4022'],
        [0.72, '#471424'],
        [1, '#100b20'],
      ])
        g.addColorStop(n, col);
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
      c.translate(242, 221);
      for (let i = 0; i < 64; i++) {
        c.rotate(tau / 64);
        c.fillStyle = i % 2 ? '#ffbd5530' : '#18092c23';
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(420, -9);
        c.lineTo(420, 8);
        c.fill();
      }
    }),
    transparent: true,
    depthWrite: false,
  });
  mesh(bg, new T.PlaneGeometry(2, 2), veil, 0, 0, -1);
  const stage = group(scene),
    body = gun(stage);
  shadow(stage, 0, -0.12, 4.5, 6.2, 0.97);
  const key = new T.DirectionalLight(0xffe2aa, 3.6);
  key.position.set(-3, 6, 4);
  const rim = new T.DirectionalLight(0xff8a32, 4.2);
  rim.position.set(2, 1, -4);
  const fire = new T.PointLight(0xff9227, 0, 6);
  fire.position.set(0, 1.54, 2.64);
  stage.add(fire);
  scene.add(key, rim, new T.HemisphereLight(0xfff6e6, 0x846693, 1.53));
  const blastAt = blast(stage, 72),
    fuse = glow(stage, 0xffac30, 0, 1.44, 1.94, 1.2);
  const rimGlow = ring(stage, 0xffac30, 0, 1.44, 1.87, 0.463, 0.028);
  rimGlow.material = new T.MeshBasicMaterial({
    transparent: true,
    color: 0xffd659,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  rimGlow.rotation.x = -0.13;
  const ballMesh = group(stage);
  ball(ballMesh, iron, 0, 0, 0, 0.435);
  bake(ballMesh);
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xffcc68 }),
    78,
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const d = new T.Object3D();
  return (t, aspect, shake) => {
    const shot = t - BOMBARD.ignite,
      wind = smooth(t, 0.04, BOMBARD.ignite);
    const exit = smooth(t, BOMBARD.ignite + 0.22, BOMBARD.reveal);
    const show = smooth(t, 0, 0.23) * (1 - exit);
    veil.opacity = 0.89 * show;
    stage.rotation.y = -1.31 + 0.74 * wind - 0.13 * exit;
    stage.position.y = -1.12 * (1 - show);
    stage.scale.setScalar(0.54 + 0.46 * show);
    const recoil = shot < 0 ? 0 : Math.sin(Math.min(1, shot / 0.36) * Math.PI) ** 0.6;
    body.position.z = -recoil * 0.52;
    body.rotation.x = 0.043 * recoil;
    rimGlow.position.z = 1.87 + body.position.z;
    rimGlow.material.opacity = shot < 0 ? wind : 0;
    fuse.material.opacity = shot < 0 ? wind * 0.85 : 0;
    fuse.scale.setScalar(0.36 + wind * (1.53 + 0.17 * Math.sin(t * 58)));
    fire.intensity = shot < 0 ? wind * 6 : 47 * (1 - smooth(shot, 0, 0.29));
    blastAt(0, 1.47, 2.07, shot, 1.39);
    ballMesh.visible = shot >= 0 && shot < 0.19;
    ballMesh.position.set(0, 1.46 + shot * 2.7, 1.9 + shot * 15);
    for (let i = 0; i < sparks.count; i++) {
      const a = i * 2.4,
        u = (i * 0.618 + t * 0.69) % 1;
      d.position.set(Math.cos(a) * (2 + (i % 6) * 0.41) + 0.36 * u, 6 * u - 1, -1 + Math.sin(a) * 2);
      d.rotation.z = -0.38;
      d.scale.set(0.012, 0.046, 0.012).multiplyScalar(Math.sin(u * Math.PI) * show);
      d.updateMatrix();
      sparks.setMatrixAt(i, d.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
    cam.aspect = aspect;
    const kick = shake ? 0.125 * recoil * Math.cos(shot * 77) : 0;
    cam.position.set(
      kick,
      2.34 - 1.15 * wind + kick,
      (6.3 - 0.91 * wind + recoil * 0.54) * Math.max(1, 1.13 / aspect),
    );
    cam.lookAt(0, 1.13, 0);
    cam.updateProjectionMatrix();
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(bg, flat);
      renderer.render(scene, cam);
    } finally {
      renderer.autoClear = auto;
    }
  };
}

export function cannonFlight(scene) {
  const root = group(scene),
    orb = group(root);
  ball(orb, iron, 0, 0, 0, 0.59);
  ring(orb, brass, 0, 0, 0, 0.578, 0.047);
  ring(orb, ruby, 0, 0, 0, 0.586, 0.041).rotation.y = Math.PI / 2;
  bake(orb);
  glow(orb, 0xff730a, 0, 0, 0, 2.7, 0.85);
  const trail = Array.from({ length: 11 }, (_, i) =>
    glow(root, i < 3 ? 0xffcf40 : 0xff5712, 0, 0, 0, 1.62),
  );
  const flares = Array.from({ length: 6 }, () => blast(root, 31));
  const wave = ring(root, gold, 0, 0, 0, 1, 0.042);
  wave.material = new T.MeshBasicMaterial({
    color: 0xffcc49,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  return (s, local) => {
    const f = s.powers.effects.find((e) => e.id === 'cannon');
    root.visible = !!f && !s.powers.firing;
    if (!root.visible) return;
    const age = s.time - f.time,
      x = f.lane * LANE;
    function locate(obj, at) {
      const p = local(at, x);
      const fork = s.branches?.find((b) => at >= b.gate && at <= b.merge);
      const y = elevation(s, at) - local.floor + (fork ? branchSurface(fork, at, x) : 0);
      obj.position.set(p.x, 1.29 + y, p.z);
      return p.yaw;
    }
    const at = f.at + shotDistance(f, age);
    const yaw = locate(orb, at);
    orb.position.y += 0.89 * (1 - smooth(age, 0.04, 0.33));
    orb.rotation.set(age * 18, yaw + age * 6, age * 11);
    orb.visible = age < BOMBARD.flight;
    wave.visible = orb.visible;
    wave.position.copy(orb.position);
    wave.rotation.y = yaw;
    wave.material.opacity = 0.74 + 0.21 * Math.cos(34 * age);
    wave.scale.setScalar(1 + 0.13 * Math.sin(age * 25));
    for (const [i, t] of trail.entries()) {
      const past = age - 0.014 * (i + 1);
      t.visible = past > 0 && past < BOMBARD.flight;
      if (!t.visible) continue;
      locate(t, f.at + shotDistance(f, past));
      t.position.y += 0.89 * (1 - smooth(past, 0.04, 0.33));
      t.scale.setScalar(1.19 - 0.073 * i);
      t.material.opacity = 0.44 - i * 0.038;
    }
    let n = 0;
    for (const o of f.targets) {
      if (!o.cannonHit || s.time - o.cannonAt > 0.6 || o.at < s.distance - 2 || n >= 5) continue;
      const p = local(o.at, x);
      const fork = s.branches?.find((b) => o.at >= b.gate && o.at <= b.merge);
      const floor = elevation(s, o.at) - local.floor + (fork ? branchSurface(fork, o.at, x) : 0);
      flares[n++](p.x, 1 + floor, p.z, s.time - o.cannonAt, 1.06);
    }
    if (age >= BOMBARD.flight)
      flares[n++](orb.position.x, orb.position.y, orb.position.z, age - BOMBARD.flight, 2.1);
    while (n < flares.length) flares[n++](0, 0, 0, -1);
  };
}
