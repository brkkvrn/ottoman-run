import {
  T,
  group,
  mesh,
  cyl,
  disc,
  ring,
  ball,
  lathe,
  line,
  bake,
  texture,
  glow,
  sun,
} from './shapes.js';
import { brass, lapis, jade, ruby, mosaic, ceramicBand } from './ornament.js';
import { clamp } from './runner.js';

const tau = Math.PI * 2,
  smooth = T.MathUtils.smoothstep,
  gilt = 0xffc340;
function shields(parent) {
  const pair = [-1, 1].map((side) => {
    const shield = group(parent);
    disc(shield, lapis, 0, 0, 0, 0.49, 0.08);
    for (const r of [0.49, 0.39, 0.23]) ring(shield, brass, 0, 0, 0.05, r, 0.023);
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      ball(shield, gilt, 0.442 * Math.cos(a), 0.442 * Math.sin(a), 0.052, 0.023, 0.023, 0.023, 6);
    }
    sun(shield, jade, 0, 0, 0.062, 0.38);
    mosaic(shield, 0, 0, 0.104, 0.22, 12);
    ball(shield, gilt, 0, 0, 0.174, 0.093, 0.093, 0.079, 10);
    bake(shield);
    const halo = glow(shield, 0x1ee5ff, 0, 0, -0.17, 2);
    return { shield, side, halo };
  });
  const pulse = ring(parent, jade, 0, 1.12, 0.37, 1, 0.034);
  pulse.material = new T.MeshBasicMaterial({
    color: 0x89ffff,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const flash = glow(parent, 0x42fffc, 0, 1.2, 0.54, 4);
  return (p, t, duck) => {
    const age = t - p.started.armor,
      hit = t - p.armorHit;
    parent.visible = p.lives > 0 || hit < 0.44;
    if (!parent.visible) return;
    const burst = Math.max(1 - smooth(hit, 0, 0.44), 1 - smooth(age, 0, 0.65));
    pulse.visible = flash.visible = burst > 0;
    if (burst) {
      pulse.scale.setScalar(0.65 + 1.41 * (1 - burst));
      pulse.material.opacity = burst;
      flash.material.opacity = burst * 0.82;
    }
    for (const { shield, side, halo } of pair) {
      const needed = side === 1 ? 1 : 2;
      const breaking = hit < 0.38 && p.lives === needed - 1;
      shield.visible = p.lives >= needed || breaking;
      if (!shield.visible) continue;
      const frac = breaking ? clamp(hit / 0.38) : 0;
      const a = age * 3 + side;
      const turn = smooth(age, 0, 0.56);
      shield.position.set(
        side * (1.12 + 0.16 * Math.cos(a) + 0.55 * (1 - turn) + frac * 0.65),
        (p.timers.march ? 0.84 : 1.33) + 0.19 * Math.sin(a) - 0.44 * duck + 0.64 * frac,
        0.23 + 0.34 * Math.cos(a),
      );
      shield.rotation.set(
        -0.23,
        side * (0.39 + Math.PI * 2 * (1 - turn) + frac * 4),
        0.11 * Math.sin(a),
      );
      shield.scale.setScalar((1 - frac) * (0.83 + 0.23 * burst) * smooth(age, 0, 0.24));
      halo.material.opacity = 0.52 + 0.14 * Math.sin(t * 6);
    }
  };
}

// Warp a subdivided silk banner from its pole outwards. The crescent,
// eight-pointed star and border travel with the cloth's UV coordinates.
function standards(parent) {
  const silk = texture(192, 256, (c, w, h) => {
    const shade = c.createLinearGradient(0, 0, w, h);
    shade.addColorStop(0, '#77122e');
    shade.addColorStop(0.42, '#e73330');
    shade.addColorStop(1, '#740924');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 256; i += 3) {
      c.fillStyle = '#ffc68715';
      c.fillRect(0, i, w, 1);
    }
    c.strokeStyle = '#ffd47a';
    for (const margin of [5, 13]) {
      c.lineWidth = margin === 5 ? 6 : 2;
      c.strokeRect(margin, margin, w - 2 * margin, h - 2 * margin);
    }
    c.translate(91, 126);
    c.fillStyle = '#ffe8aa';
    c.beginPath();
    c.arc(-10, 0, 51, 0, tau);
    c.arc(5, 0, 42, 0, tau);
    c.fill('evenodd');
    c.translate(36, 0);
    for (let i = 0; i < 2; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(-13, -13, 26, 26);
    }
  });
  const flags = [-1, 1].map((side) => {
    const rod = group(parent);
    cyl(rod, brass, 0, 0, 0, 0.027, 0.037, 2.04, 8);
    for (const y of [-0.93, 0.89, 1.01]) cyl(rod, lapis, 0, y, 0, 0.05, 0.05, 0.062, 9);
    ball(rod, gilt, 0, 1.09, 0, 0.09, 0.12, 0.09, 8);
    cyl(rod, gilt, 0, 1.24, 0, 0, 0.058, 0.16, 6);
    bake(rod);
    const cloth = mesh(
      rod,
      new T.PlaneGeometry(1, 1, 12, 6),
      new T.MeshStandardMaterial({
        map: silk,
        side: T.DoubleSide,
        roughness: 0.61,
        emissiveMap: silk,
        emissive: 0x564043,
      }),
    );
    if (side < 0) {
      const uv = cloth.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    cloth.frustumCulled = false;
    return { side, rod, geo: cloth.geometry };
  });
  const beat = glow(parent, 0xff9429, 0, 0.19, 0, 2);
  return (p, t, duck) => {
    parent.visible = !!p.timers.march;
    if (!parent.visible) return;
    const a = t - p.started.march;
    const step = a / 0.238;
    const thump = Math.exp(-5 * (step % 1));
    const amount = smooth(a, 0, 0.4) * smooth(p.timers.march, 0, 0.47);
    beat.material.opacity = 0.65 * thump;
    for (const { side, rod, geo } of flags) {
      rod.position.set(side * (1.03 + 0.48 * (1 - amount)), 1.61 + thump * 0.13 - 0.74 * duck, -0.36);
      rod.rotation.z = -side * (0.12 + 0.63 * (1 - amount));
      rod.scale.setScalar(amount);
      const { position, uv } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = side < 0 ? 1 - uv.getX(i) : uv.getX(i),
          v = uv.getY(i),
          s = Math.sin(u * 7 - a * 13 + v + side * 0.34);
        position.setXYZ(
          i,
          side * 0.74 * u,
          0.84 - 1.05 * (1 - v) + u * (s * 0.086 - 0.09),
          u * (0.49 + s * 0.169),
        );
      }
      position.needsUpdate = true;
      geo.computeVertexNormals();
    }
  };
}

function treasure(parent) {
  const sack = group(parent);
  lathe(
    sack,
    0x682654,
    [
      [0, -0.31],
      [0.21, -0.27],
      [0.32, -0.1],
      [0.29, 0.076],
      [0.165, 0.22],
      [0.24, 0.34],
      [0.08, 0.28],
      [0, 0.28],
    ],
    0.89,
    20,
  );
  ceramicBand(sack, -0.07, 0.324, 0.127);
  for (const y of [0.19, 0.24]) ring(sack, brass, 0, y, 0, 0.187, 0.024).rotation.x = Math.PI / 2;
  mosaic(sack, 0, -0.051, 0.285, 0.14, 12);
  for (const sign of [-1, 1]) {
    line(sack, gilt, 0.013, [
      [0, 0.23, 0.164],
      [sign * 0.14, 0.22, 0.21],
      [sign * 0.19, 0.25, 0.28],
      [0, 0.23, 0.164],
      [sign * 0.07, 0.07, 0.265],
    ]);
    cyl(sack, gilt, sign * 0.07, 0.033, 0.265, 0.026, 0.043, 0.098, 8);
  }
  bake(sack);
  glow(sack, 0xffba2c, 0, 0, -0.11, 1.62, 0.82);
  const coin = new T.Group();
  disc(coin, brass, 0, 0, 0, 0.121, 0.037, 12);
  ring(coin, gilt, 0, 0, 0.018, 0.099, 0.009);
  ball(coin, gilt, 0, 0, 0.022, 0.049, 0.049, 0.012, 6);
  bake(coin);
  const coins = Array.from({ length: 8 }, () => {
    const g = coin.clone();
    parent.add(g);
    return g;
  });
  const streak = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xffd870 }),
    48,
  );
  streak.frustumCulled = false;
  parent.add(streak);
  const d = new T.Object3D();
  return (p, t, duck) => {
    parent.visible = !!p.timers.purse;
    if (!parent.visible) return;
    const age = t - p.started.purse;
    const amount = smooth(age, 0, 0.29) * smooth(p.timers.purse, 0, 0.46);
    sack.scale.setScalar(amount);
    sack.position.set(
      0.77 + 0.093 * Math.sin(age * 5),
      (p.lives ? 1.92 : 1.22) + 0.098 * Math.cos(age * 6) - duck * 0.53,
      0.56,
    );
    sack.rotation.z = 0.21 * Math.sin(age * 5);
    function spiral(obj, u, i) {
      const a = i * 2.4 + u * 3.94;
      const r = 1.7 * (1 - u);
      obj.position.set(
        sack.position.x * u + Math.cos(a) * r,
        0.28 + u * sack.position.y + 0.65 * Math.sin(u * Math.PI),
        u * 0.56 + r * Math.sin(a),
      );
    }
    for (let i = 0; i < coins.length; i++) {
      const u = (age * 1.24 + i * 0.125) % 1,
        c = coins[i];
      spiral(c, u, i);
      c.rotation.set(-0.36, age * 6 + i, 0);
      const size = amount * Math.sin(u * Math.PI);
      c.scale.setScalar(size);
      for (let j = 0; j < 6; j++) {
        spiral(d, Math.max(0, u - 0.016 * j), i);
        d.scale.setScalar(0.033 * size * (1 - j / 6));
        d.updateMatrix();
        streak.setMatrixAt(i * 6 + j, d.matrix);
      }
    }
    streak.instanceMatrix.needsUpdate = true;
  };
}

// A layered shoulder guard sits on the upper arm, so it also turns with
// the real bones during a slide, spin or palm strike.
export function titanGuards(hero) {
  const guards = ['L', 'R'].map((name, i) => {
    const sign = i ? -1 : 1;
    const guard = group(hero.getObjectByName('UpperArm' + name), sign * 0.086, -0.048, 0);
    guard.rotation.z = sign * 0.45;
    for (let n = 0; n < 3; n++) {
      const r = 0.286 - n * 0.021,
        y = -n * 0.087;
      ball(guard, n ? ruby : lapis, 0, y, 0, r, n ? 0.126 : 0.219, r * 1.05, 14);
      ring(guard, brass, 0, y - 0.025, 0, r, 0.023).rotation.x = Math.PI / 2;
    }
    const face = group(guard, 0, -0.031, -0.297);
    face.rotation.y = Math.PI;
    sun(face, gilt, 0, 0, 0, 0.148);
    ball(face, ruby, 0, 0, 0.065, 0.058, 0.058, 0.041, 8);
    bake(guard);
    const aura = glow(guard, 0xff841c, 0, 0.12, 0.07, 0.93);
    guard.visible = false;
    return { guard, aura };
  });
  return (power, t) => {
    for (const { guard, aura } of guards) {
      guard.visible = power > 0.2;
      if (!guard.visible) continue;
      guard.scale.setScalar(smooth(power, 0.2, 0.92));
      aura.material.opacity = power * (0.55 + 0.12 * Math.sin(t * 9));
    }
  };
}

// Stone chips and embers radiate from the planted foot on each stride.
function titan(parent) {
  const ringMap = texture(256, 256, (c) => {
    c.translate(128, 128);
    c.strokeStyle = '#ffb83a';
    c.lineWidth = 4;
    for (const r of [78, 91, 109]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    c.fillStyle = '#ff742d';
    for (let k = 0; k < 24; k++) {
      c.rotate(tau / 24);
      c.beginPath();
      c.moveTo(-7, 94);
      c.lineTo(0, k % 2 ? 125 : 112);
      c.lineTo(7, 94);
      c.fill();
    }
  });
  const ringMesh = mesh(
    parent,
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: ringMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  const ash = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xff8632 }),
    48,
  );
  ash.frustumCulled = false;
  parent.add(ash);
  const dummy = new T.Object3D();
  const embers = [-1, 1].map((side) => glow(parent, 0xff5413, side * 0.76, 0.48, 0, 1.25));
  return (s, p, t) => {
    parent.visible = !!p.timers.giant;
    if (!parent.visible) return;
    const step = (s.distance * 0.54 + t * 6 - 0.33) / Math.PI;
    const u = step - Math.floor(step),
      side = Math.floor(step) % 2 ? 1 : -1;
    const power = p.growth * clamp(1 - s.y);
    ringMesh.position.set(side * 0.39, 0.045, 1.21 * u);
    ringMesh.scale.setScalar(1.42 + 4.3 * u);
    ringMesh.material.opacity = power * (1 - u);
    for (const [i, glow] of embers.entries())
      glow.material.opacity = power * (i === Number(side > 0) ? 0.84 : 0.26);
    for (let i = 0; i < 48; i++) {
      const angle = i * 2.4,
        v = (u + i * 0.007) % 1;
      const r = 0.44 + 1.45 * v;
      dummy.position.set(
        0.42 * side + r * Math.cos(angle),
        0.09 + Math.sin(v * Math.PI) * (0.44 + (i % 7) * 0.105),
        0.34 + Math.sin(angle) * r + v * 0.86,
      );
      dummy.rotation.z = -Math.cos(angle) * 0.57;
      dummy.scale.set(0.044, 0.12, 0.045).multiplyScalar(power * (1 - v));
      dummy.updateMatrix();
      ash.setMatrixAt(i, dummy.matrix);
    }
    ash.instanceMatrix.needsUpdate = true;
  };
}
export function boons(scene) {
  const root = group(scene);
  const armor = shields(group(root)),
    march = standards(group(root)),
    purse = treasure(group(root)),
    giant = titan(group(root));
  return (s) => {
    const p = s.powers,
      t = s.time,
      duck = clamp(s.slide * 10);
    root.position.set(s.x, s.y + s.branchHeight, 0);
    root.scale.setScalar(1 + p.growth * 0.54);
    armor(p, t, duck);
    march(p, t, duck);
    purse(p, t, duck);
    giant(s, p, t);
  };
}
