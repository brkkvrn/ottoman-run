import {
  T,
  bake,
  ball,
  box,
  cyl,
  disc,
  glow,
  group,
  line,
  mesh,
  ring,
  shadow,
  texture,
} from './shapes.js';
import { brass, jade, lapis, mosaic, oak, panel, plank, ruby } from './ornament.js';
import { poseEnemy, takeEnemy } from './enemies.js';
import { approach, elevation } from './journey.js';
import { clamp, LANE } from './runner.js';

const gold = 0xffc340,
  steel = 0x324359,
  pearl = 0xffefca;
const colours = [
  0xb42a46, 0x116684, 0x2459ad, 0x7a408e, 0x188979, 0xbb3148, 0xb74e24, 0x5c6db9, 0x218388,
  0x1148a1,
];
const sides = [-1, 1];
const tau = Math.PI * 2;
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// A painted enamel roundel, with a different petal count and ground for
// each district. Brass rims, rivets and the central boss stand in relief.
function roundel(root, id) {
  const map = texture(256, 256, (ctx) => {
    ctx.translate(128, 128);
    const base = ctx.createRadialGradient(0, 0, 14, 0, 0, 128);
    base.addColorStop(0, '#231737');
    base.addColorStop(0.78, '#' + colours[id].toString(16));
    base.addColorStop(1, '#28192a');
    ctx.fillStyle = base;
    ctx.fillRect(-128, -128, 256, 256);
    const count = 7 + id;
    for (let i = 0; i < count; i++) {
      ctx.rotate(tau / count);
      const w = 180 / count;
      ctx.beginPath();
      ctx.moveTo(0, -107);
      ctx.bezierCurveTo(-w, -77, -w * 1.4, -63, 0, -22);
      ctx.bezierCurveTo(w * 1.4, -63, w, -77, 0, -107);
      ctx.fillStyle = i % 2 ? '#ffd375' : '#fff3bd';
      ctx.fill();
      ctx.strokeStyle = '#862f21';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -66, w * 0.34, 22, 0, 0, tau);
      ctx.fillStyle = i % 2 ? '#9d1536' : '#0a6172';
      ctx.fill();
      ctx.rotate(Math.PI / count);
      ctx.beginPath();
      ctx.moveTo(0, -108);
      ctx.quadraticCurveTo(-w, -71, 0, -48);
      ctx.quadraticCurveTo(w, -71, 0, -108);
      ctx.strokeStyle = '#ffde74';
      ctx.stroke();
      ctx.rotate(-Math.PI / count);
    }
    for (const r of [32, 39, 110, 121]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9b31a';
    for (let y = -128; y < 128; y += 3) ctx.fillRect(-128, y, 256, 1);
  });
  const enamel = new T.MeshStandardMaterial({
    map,
    roughness: 0.42,
    emissiveMap: map,
    emissive: 0x777064,
  });
  disc(root, steel, 0, 0, 0, 0.55, 0.11);
  mesh(root, new T.CircleGeometry(0.54, 32), enamel, 0, 0, 0.06);
  ring(root, brass, 0, 0, 0.06, 0.53, 0.033);
  ball(root, gold, 0, 0, 0.07, 0.135, 0.135, 0.1, 12);
  for (let i = 0; i < 12; i++)
    ball(
      root,
      gold,
      0.5 * Math.sin((i * tau) / 12),
      0.5 * Math.cos((i * tau) / 12),
      0.088,
      0.027,
      0.027,
      0.025,
      6,
    );
  bake(root);
}

function blade(g) {
  const edge = new T.Shape();
  edge.moveTo(-0.092, 0.28);
  edge.quadraticCurveTo(-0.17, 1.12, 0.48, 1.76);
  edge.quadraticCurveTo(0.09, 1, 0.089, 0.28);
  edge.closePath();
  mesh(
    g,
    new T.ExtrudeGeometry(edge, {
      depth: 0.04,
      bevelSegments: 1,
      bevelSize: 0.014,
      bevelThickness: 0.015,
    }),
    0xd7f4ef,
  );
  line(g, brass, 0.019, [
    [0, 0.31, 0.06],
    [0.048, 0.94, 0.06],
    [0.28, 1.46, 0.06],
  ]);
  box(g, gold, 0, 0.26, 0, 0.64, 0.065, 0.11);
  disc(g, ruby, 0, 0.26, 0.07, 0.085);
}

function shell(g, r) {
  ball(g, 0x231629, 0, 0, 0, r, r, r, 16);
  ring(g, brass, 0, 0, 0, r, 0.025).rotation.x = 1.06;
  cyl(g, brass, 0, r, 0, 0.092, 0.11, 0.1, 8);
  line(
    g,
    oak,
    0.034,
    [
      [0, r, 0],
      [0.025, r + 0.18, 0],
      [0.16, r + 0.2, 0],
    ],
    6,
  );
  ball(g, gold, 0.16, r + 0.2, 0, 0.069);
}

function weapon(g, id) {
  const height = [1.12, 0.32, 0.25, 0.24, 1.41, 1.24, 1, 0.57, 1.07, 1.34][id];
  cyl(g, oak, 0, height / 2 - 0.12, 0, 0.046, 0.058, height + 0.24, 9);
  for (const y of [-0.23, 0.18, height]) cyl(g, brass, 0, y, 0, 0.075, 0.075, 0.081, 9);
  if (id === 0) {
    // A merchant's beam balance with hammered pans.
    box(g, gold, 0, 1.13, 0, 1, 0.067, 0.064);
    for (const s of sides) {
      const pan = group(g, s * 0.43, 1.15, 0);
      for (const k of sides)
        box(pan, brass, k * 0.086, -0.27, 0, 0.02, 0.57, 0.02).rotation.z = k * 0.3;
      cyl(pan, gold, 0, -0.57, 0, 0.21, 0.106, 0.09, 12);
    }
    mosaic(g, 0, 1.14, 0, 0.175);
  } else if (id === 1) shell(group(g, 0, 0.6, 0), 0.34);
  else if (id === 2 || id === 3) {
    const sword = group(g);
    blade(sword);
    if (id === 3) {
      sword.scale.set(0.84, 0.68, 1);
      ring(g, gold, 0, -0.29, 0, 0.088, 0.029);
    }
  } else if (id === 4) {
    for (const s of sides) {
      line(g, jade, 0.064, [
        [0, 0.28, 0],
        [s * 0.2, 0.69, 0],
        [-s * 0.13, 1.06, s * 0.09],
        [s * 0.25, 1.43, 0],
      ]);
      ball(g, jade, s * 0.25, 1.43, 0, 0.12, 0.14, 0.1, 9);
      ball(g, gold, s * 0.25, 1.46, 0.095, 0.045);
    }
    mosaic(g, 0, 1.55, 0, 0.203, 13);
  } else if (id === 5) {
    for (let i = -1; i <= 1; i++)
      ball(g, i ? ruby : gold, i * 0.172, 1.46, 0, 0.135, 0.38, 0.15, 10).rotation.z = -i * 0.42;
    for (const s of sides)
      ball(g, jade, s * 0.15, 0.92, 0, 0.095, 0.32, 0.08, 10).rotation.z = -s * 0.6;
  } else if (id === 6) {
    ball(g, steel, 0, 1, 0, 0.35, 0.4, 0.35, 12);
    for (let i = 0; i < 8; i++) {
      const stud = group(g, 0, 1, 0);
      stud.rotation.z = (i * tau) / 8;
      cyl(stud, brass, 0, 0.39, 0, 0, 0.097, 0.24, 6);
    }
    mosaic(g, 0, 1, 0.325, 0.2);
  } else if (id === 7) {
    for (let i = -4; i <= 4; i++) {
      const rib = group(g, 0, 0.21, 0);
      rib.rotation.z = i * 0.192;
      ball(rib, i % 2 ? lapis : jade, 0, 0.74, 0, 0.111, 0.54, 0.061, 9);
      box(rib, gold, 0, 0.57, 0.06, 0.025, 1.11, 0.022);
    }
    mosaic(g, 0, 0.62, 0.1, 0.18);
  } else if (id === 8) {
    line(g, brass, 0.075, [
      [0, 1, 0],
      [0.06, 1.39, 0],
      [0.35, 1.48, 0],
      [0.52, 1.25, 0],
    ]);
    cyl(g, pearl, 0.52, 1.14, 0, 0.093, 0, 0.32, 7);
  } else {
    for (let i = -1; i <= 1; i++) {
      line(
        g,
        gold,
        0.048,
        [
          [0, 1.01, 0],
          [0.29 * i, 1.2, 0],
          [0.33 * i, 1.5, 0],
        ],
        7,
      );
      cyl(g, brass, 0.33 * i, i ? 1.56 : 1.7, 0, 0, 0.103, i ? 0.33 : 0.56, 6);
    }
  }
  bake(g);
}

// Additions to the standard animated stalls, guns, chains, roofs, waves,
// hedges, logs, barriers and nets. They disappear with the real collider.
function attackDetail(root, id) {
  const g = group(root);
  if (id === 1) {
    shell(g, 0.44);
  } else if (id === 2) {
    for (const s of sides) {
      const h = group(g, s * 3.48, 1.98, 0.41);
      h.rotation.z = (s * Math.PI) / 2;
      h.scale.set(0.88, 2.1, 1);
      blade(h);
    }
  } else if (id === 4) {
    for (let i = -5; i <= 5; i++) {
      const h = 0.61 + 0.14 * Math.cos(i * 4);
      const rock = group(g, i * 0.64, h / 2, 0.45);
      rock.rotation.z = 0.23 * Math.sin(i * 2);
      cyl(rock, 0x507281, 0, 0, 0, 0.32, 0.41, h, 6);
      cyl(rock, jade, 0, h * 0.36, 0, 0.35, 0.36, 0.063, 6);
      if (i % 3 === 0) mosaic(rock, 0, 0, 0.36, 0.19, 13);
    }
  } else if (id === 5) {
    for (const s of sides) {
      line(g, 0x114d3d, 0.08, [
        [0, 0.46, 0.8],
        [s * 0.62, 1.36, 0.81],
        [s * 0.28, 1.97, 0.8],
        [s * 0.65, 2.51, 0.5],
      ]);
      for (let j = 0; j < 5; j++)
        cyl(
          g,
          j % 2 ? pearl : ruby,
          s * (0.51 + 0.19 * Math.sin(j * 1.62)),
          0.76 + j * 0.42,
          0.86,
          0,
          0.136,
          0.51,
          6,
        ).rotation.set(0.73, 0, -s * 0.73);
    }
  } else if (id === 7) {
    for (const s of sides) {
      line(
        g,
        0x8ee6fa,
        0.069,
        [
          [-3.41 * s, 2.5, 0],
          [0, 2.53, 0],
          [1.91 * s, 2.66, 0],
          [2.08 * s, 3.14, 0],
          [1.72 * s, 3.18, 0],
          [1.72 * s, 2.94, 0],
        ],
        28,
      );
      line(g, pearl, 0.035, [
        [-2.65 * s, 2.74, 0],
        [0, 2.78, 0],
        [1.33 * s, 2.92, 0],
      ]);
    }
  } else {
    root.remove(g);
    return null;
  }
  bake(g);
  if (id === 1) glow(g, 0xff6b16, 0.15, 0.64, 0, 1.57);
  return g;
}

function equipment(root, id) {
  // Retain one exclusive skeleton per visited district. Never put modified
  // bones or their attachments back in the ordinary enemy pool.
  const actor = takeEnemy({ kind: 'raider' }, id);
  root.add(actor);
  const bones = {};
  actor.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
  });
  const arm = group(bones.HandL, 0, 0, 0.12);
  weapon(arm, id);
  const shield = group(bones.HandR, 0.086, 0.19, 0.25);
  roundel(shield, id);
  const plume = group(bones.Head, 0, 0.53, 0.21);
  for (let i = -2; i <= 2; i++) {
    const f = group(plume);
    f.rotation.z = i * 0.32;
    const len = 0.49 - Math.abs(i) * 0.067;
    ball(f, i % 2 ? pearl : colours[id], 0, len * 0.61, 0, 0.084, len * 0.62, 0.051, 9);
    box(f, brass, 0, len / 2, 0.05, 0.016, len, 0.016);
  }
  mosaic(plume, 0, 0, 0.077, 0.15, id % 2 ? 12 : 13);
  bake(plume);
  const detail = attackDetail(root, id);
  const extras = detail ? [detail] : [];
  if (id === 1 || id === 5) {
    const twin = detail.clone();
    extras.push(twin);
    root.add(twin);
  }
  return { actor, bones, arm, shield, extras };
}

function treasure(root) {
  const chest = group(root);
  const trunk = group(chest);
  plank(trunk, 8, 0, 0.45, 0, 1.86, 0.82, 1.07);
  panel(trunk, 1, 0, 0.47, 0.546, 1.81, 0.72);
  const lid = group(chest, 0, 0.88, -0.53);
  plank(lid, 8, 0, 0.18, 0.53, 1.94, 0.33, 1.11);
  panel(lid, 2, 0, 0, 0.53, 1.76, 0.92).rotation.x = Math.PI / 2;
  for (const s of sides) {
    box(trunk, brass, 0.74 * s, 0.47, 0, 0.126, 0.92, 1.15);
    box(lid, brass, 0.74 * s, 0.17, 0.53, 0.14, 0.39, 1.16);
    box(trunk, brass, 0, 0.45 + s * 0.36, 0, 1.97, 0.099, 1.17);
    for (let i = -2; i <= 2; i++)
      ball(trunk, gold, 0.74 * s, 0.45 + i * 0.16, 0.58, 0.036, 0.036, 0.033, 7);
  }
  mosaic(trunk, 0, 0.46, 0.601, 0.33);
  for (let i = -4; i <= 4; i++)
    for (const z of [-0.23, 0, 0.23])
      cyl(trunk, 0xffbc10, i * 0.19, 0.835, z, 0.139, 0.139, 0.08, 10).rotation.z =
        Math.sin(i * 5 + z) * 0.41;
  bake(trunk);
  bake(lid);
  const spray = group(chest, 0, 0.87, 0);
  for (let i = -4; i <= 4; i++) {
    const coin = group(spray, i * 0.34, 1.64 - i * i * 0.073, Math.cos(i) * 0.4);
    coin.rotation.y = Math.sin(12 * i);
    disc(coin, 0xffbc10, 0, 0, 0, 0.173, 0.058, 12);
    ring(coin, pearl, 0, 0, 0.035, 0.129, 0.012);
  }
  bake(spray);
  glow(chest, 0xffbf39, 0, 1.08, 0.51, 3.2);
  shadow(chest, 0, 0, 2.85, 1.95);
  return { chest, lid, spray };
}

function locate(model, sim, local, at, lane) {
  const p = local(at, lane * LANE);
  model.position.set(p.x, elevation(sim, at) - local.floor, p.z);
  model.rotation.y = p.yaw;
}

function animateAttack(extras, sim, local, row, id) {
  for (let i = 0; i < extras.length; i++) {
    const model = extras[i];
    const o = row?.hazards[i];
    const dz = row ? row.at - sim.distance : Infinity;
    model.visible = !!o && !row.counter && !o.taken && dz < Math.min(80, sim.speed * 1.5);
    if (!model.visible) continue;
    const a = approach(o, sim.distance);
    locate(model, sim, local, o.at, o.lane);
    if (id === 1) {
      // The painted iron ball clears the muzzle and bounces at the front
      // of the gun. It stays inside the cannon's blocked lane.
      const shot = clamp((1.07 - dz / sim.speed) / 0.84);
      const bounce = Math.max(0, shot - 0.67) / 0.33;
      model.position.y +=
        1.86 - 1.4 * Math.min(1, (shot / 0.67) ** 2) + 1.15 * bounce * (1 - bounce);
      model.translateZ(0.89 + 0.78 * shot);
      model.rotation.x = 5.9 * shot;
    } else if (id === 2) {
      model.position.y += 0.41 * (1 - a);
      model.rotation.z = (1 - a) * 0.34 * Math.sin(sim.time * 7);
    } else if (id === 4) model.position.y += (a - 1) * 0.9;
    else if (id === 5) model.scale.y = 0.3 + a * 0.7;
    else if (id === 7) {
      model.translateX(Math.sin(sim.time * 9) * 0.33);
      model.position.y += 0.14 * Math.sin(sim.time * 7);
    }
  }
}

// Each silhouette leads the attack differently. poseEnemy resets these
// rotations before the next frame, including while the game is paused.
function gesture(id, bones, arm, cue) {
  switch (id) {
    case 0: // Overturn the balance.
      arm.rotation.z -= 1.04 * cue;
      break;
    case 1:
      bones.Spine.rotation.x -= 0.32 * cue;
      bones.UpperArmR.rotation.x -= 0.49 * cue;
      break;
    case 2:
      bones.Spine.rotation.y -= 0.71 * cue;
      arm.rotation.x += 1.12 * cue;
      break;
    case 3:
      bones.Spine.rotation.x += 0.45 * cue;
      bones.UpperArmL.rotation.z += 0.61 * cue;
      break;
    case 4:
      bones.ForearmL.rotation.x -= 0.52 * cue;
      arm.rotation.x += 0.88 * cue;
      break;
    case 5:
      bones.Spine.rotation.z -= 0.29 * cue;
      arm.rotation.z += 0.68 * cue;
      break;
    case 6:
      bones.UpperArmL.rotation.x -= 0.68 * cue;
      bones.UpperArmR.rotation.x -= 0.74 * cue;
      break;
    case 7:
      arm.rotation.z += Math.sin(cue * tau) * 0.7;
      break;
    case 8:
      bones.Spine.rotation.y += 0.57 * cue;
      arm.rotation.z -= 0.92 * cue;
      break;
    case 9:
      bones.Spine.rotation.x += 0.28 * cue;
      arm.rotation.x += 1.36 * cue;
      break;
  }
}

export function bossArt(scene) {
  const stage = group(scene);
  const kits = new Map();
  const { chest, lid, spray } = treasure(stage);
  const flash = glow(stage, 0xffc63b, 0, 0, 0, 3.2);
  const mark = group(stage);
  for (const s of sides) {
    const arc = group(mark);
    arc.rotation.z = (s * Math.PI) / 2;
    mesh(arc, new T.TorusGeometry(0.97, 0.056, 7, 24, 2.41), 0x75fff1);
    cyl(arc, pearl, 0.97, -0.04, 0, 0.165, 0, 0.38, 5);
  }
  bake(mark);
  let kit;
  return (sim, local, time, home) => {
    const id = sim.startDistrict;
    // Prebuild during the first draw after loadHazards or a district change,
    // away from the first attack. Replays only pose existing rigid parts.
    if (!kits.has(id)) kits.set(id, equipment(stage, id));
    if (kit !== kits.get(id)) {
      if (kit) {
        kit.actor.visible = false;
        for (const part of kit.extras) part.visible = false;
      }
      kit = kits.get(id);
    }
    const fight = sim.boss;
    stage.visible = !!fight && !home;
    if (!stage.visible) return;
    const { actor, bones, shield, arm, extras } = kit;
    const row = fight.rows[fight.index];
    const previous = fight.rows[fight.index - 1];
    const t = sim.time;
    const age = t - (previous?.passed ?? -Infinity);
    const hitAge = t - (fight.hit ?? -Infinity);
    const finish = t - (fight.finished ?? Infinity);
    const won = fight.hud.hp === 0;
    const eta = row ? (row.at - sim.distance) / sim.speed : Infinity;
    const counter = row?.counter;
    const retreat = previous?.counter ? smooth(age / 0.49) : 1;
    const close = counter ? smooth((0.87 - eta) / 0.86) : 0;
    const lane =
      previous && row
        ? T.MathUtils.lerp(previous.lane, row.lane, smooth((age - 0.1) / 0.48))
        : (row ?? previous).lane;
    const distance = 1.85 + (1 - close) * 12 * retreat + Math.max(0, finish) * 12;
    const at = sim.distance + distance;
    const recoil = Math.sin(Math.PI * clamp(hitAge / 0.52));
    const leap = Math.sin(Math.PI * retreat);
    const cue = !counter && row ? Math.sin(Math.PI * clamp((1.33 - eta) / 0.97)) : 0;
    const phase = t * 11;
    const stride = (1 - close) * retreat;
    const step = Math.sin(phase) * stride;
    const scale =
      1.28 *
      smooth((sim.distance - fight.start) / (sim.speed * 0.23)) *
      (1 - smooth(finish / (won ? 0.53 : 0.95)));
    actor.visible = scale > 0.01;
    actor.scale.setScalar(scale);
    locate(actor, sim, local, at, lane);
    // Keep the idle phase tied to the fixed row instead of the rapidly
    // changing camera distance. poseEnemy restores the base pose each frame.
    poseEnemy(actor, row ?? previous, t, sim.distance);
    actor.position.y += 0.075 * Math.abs(step) + 1.12 * leap + 0.52 * recoil;
    actor.rotation.y += 0.13 * step + (won ? tau * smooth(finish / 0.52) : 0);
    actor.rotation.x = -0.42 * recoil;
    actor.rotation.z = -0.19 * fight.side * recoil;
    bones.Spine.rotation.x += 0.14 * close - 0.13 * cue;
    bones.Spine.rotation.y += 0.23 * cue * (id % 2 ? -1 : 1);
    bones.UpperArmL.rotation.x -= 0.27 + 0.78 * cue;
    bones.UpperArmL.rotation.z += 0.17 + 0.34 * cue;
    bones.UpperArmR.rotation.x -= 0.36 + 0.28 * close;
    arm.rotation.set(0.61 + 0.95 * cue, 0, -0.36 - 0.3 * cue);
    shield.rotation.x = 0.54 + 0.31 * close;
    gesture(id, bones, arm, cue);
    for (const side of ['L', 'R']) {
      const k = side === 'L' ? 1 : -1;
      bones['Thigh' + side].rotation.x += 0.41 * k * step - 0.35 * leap;
      bones['Shin' + side].rotation.x +=
        0.6 * Math.max(0, k * Math.cos(phase)) * stride + 0.73 * leap;
    }
    animateAttack(extras, sim, local, row, id);
    mark.visible = !!counter && eta <= 0.57;
    if (mark.visible) {
      mark.position.copy(actor.position);
      mark.position.y += 1.71;
      mark.rotation.set(0, actor.rotation.y, -t * 4);
      mark.scale.setScalar(1.23 + 0.11 * Math.sin(t * 11));
    }
    flash.visible = hitAge < 0.35;
    if (flash.visible) {
      flash.position.copy(actor.position);
      flash.position.y += 1.5;
      flash.position.z += 0.72;
      flash.material.opacity = 1 - hitAge / 0.35;
    }
    chest.visible = won && finish > 0.13;
    if (chest.visible) {
      const open = smooth((finish - 0.25) / 0.34);
      locate(chest, sim, local, sim.distance + 6.6 - 3.4 * finish, lane);
      chest.scale.setScalar(
        1.29 * smooth((finish - 0.13) / 0.19) * (1 - smooth((finish - 0.82) / 0.21)),
      );
      chest.position.y += 0.34 * Math.sin(open * Math.PI);
      lid.rotation.x = -1.52 * open;
      spray.visible = open > 0.01;
      spray.scale.setScalar(open);
      spray.position.y = 0.87 + 0.45 * Math.sin(open * Math.PI);
      spray.rotation.y = finish * 5;
    }
  };
}
