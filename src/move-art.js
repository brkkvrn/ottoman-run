import { lightActor } from './sunlight.js';
import { T, group, mesh, box, ball, cyl, ring, bake, texture, shadow } from './shapes.js';
import { elevation } from './journey.js';
import { ROPE_LENGTH, ROLL_TIME, swingAngle } from './moves.js';

const { PI, cos, sin, ceil, max, min } = Math;
const { lerp, smoothstep } = T.MathUtils;
const oak = 0x572938,
  copper = 0xac5332,
  brass = 0xe4a443,
  gold = 0xffc340;
const jade = 0x108780,
  blue = 0x174c69,
  ruby = 0xa31532;
const grip = 2.46,
  rail = grip + 1.46 + ROPE_LENGTH;

// One seamless repeat. Mirror the tulips about the eight-pointed star,
// then lay down warp threads (canvas) or a fine grout bevel (glazed tiles).
function motif(cloth) {
  const map = texture(256, 256, (c) => {
    const ink = '#103858',
      gilt = '#ffca60',
      bone = '#fff0bf';
    c.fillStyle = cloth ? '#a61439' : '#056e80';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 32) {
      c.fillStyle = cloth ? '#da3541' : '#118d94';
      c.fillRect(i, 0, 16, 256);
      c.fillStyle = '#ffffff22';
      c.fillRect(i, 0, 2, 256);
    }
    c.translate(128, 128);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      c.fillStyle = ink;
      c.fillRect(-128, -128, 256, 19);
      c.fillStyle = gilt;
      for (const y of [-126, -113]) c.fillRect(-128, y, 256, 2);
      for (let j = -112; j <= 112; j += 32) {
        c.beginPath();
        c.ellipse(j, -119, 9, 3, 0, 0, 2 * PI);
        c.fill();
      }
      c.save();
      c.translate(76, -76);
      c.rotate(PI / 4);
      c.fillStyle = bone;
      c.beginPath();
      c.moveTo(0, 48);
      c.bezierCurveTo(-5, 13, -34, 18, -22, -12);
      c.lineTo(-7, 1);
      c.lineTo(0, -30);
      c.lineTo(7, 1);
      c.lineTo(22, -12);
      c.bezierCurveTo(34, 18, 5, 13, 0, 48);
      c.fill();
      c.fillStyle = cloth ? '#009696' : '#cf2737';
      c.beginPath();
      c.ellipse(0, 7, 4, 12, 0, 0, 2 * PI);
      c.fill();
      c.restore();
    }
    for (const [r, color] of [
      [108, gilt],
      [98, ink],
      [78, bone],
      [62, '#03948c'],
      [35, gilt],
      [23, '#b82637'],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * PI) / 8,
          d = i % 2 ? r * 0.52 : r;
        c.lineTo(d * cos(a), d * sin(a));
      }
      c.fill();
    }
    for (let i = -128; i < 128; i += cloth ? 3 : 8) {
      c.fillStyle = '#35142b22';
      c.fillRect(-128, i, 256, 1);
      c.fillStyle = '#ffffff17';
      c.fillRect(i, -128, 1, 256);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: cloth ? 0.85 : 0.42,
    emissiveMap: map,
    emissive: 0x565047,
  });
}

function tiledWall(parent, tile) {
  const panel = new T.Group();
  box(panel, 0x364660, 0.14, 1.94, 0, 0.28, 3.88, 3);
  const face = new T.PlaneGeometry(3, 3.6);
  face.attributes.uv.array.forEach((x, i, uv) => {
    uv[i] = x * (i % 2 ? 4 : 3);
  });
  mesh(panel, face, tile, -0.008, 1.94, 0).rotation.y = -PI / 2;
  for (const y of [0.18, 1.68, 2.24, 3.78]) {
    box(panel, oak, -0.035, y, 0, 0.09, 0.14, 3);
    box(panel, brass, -0.086, y, 0, 0.025, 0.06, 3);
  }
  box(panel, blue, -0.024, 1.96, 0, 0.04, 0.45, 3);
  for (const z of [-1, 0, 1]) {
    for (const s of [-1, 1])
      box(panel, gold, -0.072, 1.96 + s * 0.11, z, 0.084, 0.08, 0.41).rotation.x = s * 0.53;
    ball(panel, jade, -0.08, 1.96, z + 0.35, 0.05, 0.108, 0.108, 8);
  }
  box(panel, copper, -0.03, 2, 1.43, 0.15, 4, 0.14);
  for (const y of [0.16, 1.68, 2.24, 3.78, 3.97])
    box(panel, brass, -0.03, y, 1.43, 0.2, 0.11, 0.18);
  bake(panel);
  const parts = panel.children.map(({ geometry, material }) => {
    const strip = new T.InstancedMesh(geometry, material, 64);
    strip.frustumCulled = false;
    parent.add(strip);
    return strip;
  });
  const matrix = new T.Matrix4();
  return (stage, d) => {
    parent.scale.x = stage.lane;
    // A moving window also bounds the draw cost on very long straights.
    const first = max(0, Math.floor((d - stage.at - 7) / 3));
    const count = min(64, ceil((stage.span + 4) / 3) - first);
    for (const strip of parts) {
      strip.count = max(0, count);
      for (let i = 0; i < count; i++) {
        matrix.setPosition(3.35, 0, 0.5 - (first + i) * 3);
        strip.setMatrixAt(i, matrix);
      }
      strip.instanceMatrix.needsUpdate = true;
    }
  };
}

function hoist(parent) {
  const bridge = group(parent);
  for (const s of [-1, 1]) {
    const x = s * 3.58;
    cyl(bridge, oak, x, rail / 2, 0, 0.14, 0.19, rail, 10);
    for (const y of [0.2, 0.54, rail - 1.1, rail - 0.32, rail + 0.28])
      cyl(bridge, brass, x, y, 0, 0.215, 0.215, 0.14, 10);
    box(bridge, copper, s * 3, rail - 0.39, 0, 0.19, 1.66, 0.19).rotation.z = s * 0.78;
    ball(bridge, jade, x, rail + 0.54, 0, 0.18, 0.31, 0.18, 10);
  }
  box(bridge, oak, 0, rail + 0.12, 0, 7.62, 0.35, 0.31);
  box(bridge, gold, 0, rail + 0.05, 0.16, 7.48, 0.065, 0.04);
  bake(bridge);
  const back = bridge.clone();
  parent.add(back);
  const track = group(parent, 0, rail + 0.1, 0);
  box(track, copper, 0, 0, 0, 0.24, 0.17, 1);
  for (const s of [-1, 1]) box(track, brass, s * 0.12, -0.04, 0, 0.05, 0.07, 1);
  bake(track);
  const pulley = group(parent, 0, rail, 0);
  ring(pulley, brass, 0, 0, 0, 0.235, 0.068).rotation.y = PI / 2;
  cyl(pulley, blue, 0, 0, 0, 0.21, 0.21, 0.31, 16).rotation.z = PI / 2;
  bake(pulley);
  const rope = group(pulley);
  // Three twisted strands and a bound wooden trapeze.
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let j = 0; j <= 80; j++) {
      const a = (i * 2 * PI) / 3 + (j * PI) / 4;
      pts.push(new T.Vector3(0.035 * cos(a), (-ROPE_LENGTH * j) / 80, 0.035 * sin(a)));
    }
    mesh(
      rope,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.036, 5),
      [brass, copper, gold][i],
    );
  }
  cyl(rope, oak, 0, -ROPE_LENGTH, 0, 0.061, 0.061, 1.22, 12).rotation.z = PI / 2;
  for (const x of [-0.56, -0.26, 0, 0.26, 0.56])
    cyl(rope, x ? gold : ruby, x, -ROPE_LENGTH, 0, 0.088, 0.088, 0.09, 12).rotation.z = PI / 2;
  bake(rope);
  return (stage, sim, t) => {
    const dz = sim.distance - stage.at;
    const p = min(1, max(0, dz / stage.span));
    const riding = sim.moves.ride === stage;
    const a = stage.used ? swingAngle(p) : swingAngle(0) + 0.07 * sin(3 * t);
    const travel = riding ? dz : stage.used ? stage.p * stage.span : 0;
    pulley.position.z = -travel + ROPE_LENGTH * sin(a) - 0.36;
    rope.rotation.x = a;
    pulley.visible = riding || dz < travel + 1.1;
    bridge.position.z = -1.7;
    back.position.z = -stage.span + 1.45;
    track.scale.z = stage.span - 2.68;
    track.position.z = -stage.span * 0.5;
  };
}

function canopy(parent, cloth) {
  const frame = group(parent);
  for (const x of [-0.97, 0.97])
    for (const z of [-1.32, 1.32]) {
      cyl(frame, oak, x, 0.73, z, 0.046, 0.077, 1.46, 8);
      for (const y of [0.12, 1.28]) cyl(frame, gold, x, y, z, 0.084, 0.084, 0.11, 8);
    }
  bake(frame);
  shadow(parent, 0, 0, 2.72, 4, 0.82);
  const top = group(parent, 0, 0.99, 0);
  const fabric = new T.PlaneGeometry(2.12, 2.96, 24, 8);
  const { position, uv } = fabric.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = -position.getY(i);
    position.setXYZ(i, x, 0.53 - 0.15 * x * x + 0.031 * cos(x * 18) + 0.022 * z * z, z);
    uv.setXY(i, 2 * uv.getX(i), 3 * uv.getY(i));
  }
  fabric.computeVertexNormals();
  mesh(top, fabric, cloth);
  for (const s of [-1, 1]) {
    box(top, brass, s * 1.035, 0.398, 0, 0.062, 0.07, 3.05);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.3,
        h = 0.55 - 0.15 * x * x;
      ball(top, i % 2 ? ruby : blue, x, h - 0.071, s * 1.46, 0.169, 0.188, 0.049, 10);
      ball(top, gold, x, h - 0.21, s * 1.46, 0.051, 0.09, 0.051, 8);
    }
  }
  bake(top);
  return (stage, sim, t) => {
    const age = stage.used ? sim.time - stage.start : 0;
    top.scale.y = 1 - 0.63 * sin(28 * age) * Math.exp(-7 * age) + 0.024 * sin(4 * t);
  };
}

function accents(scene, tile) {
  const wave = group(scene);
  const band = new T.RingGeometry(0.84, 1, 64);
  const uv = band.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % 65) / 4, Math.floor(i / 65));
  const glaze = tile.clone();
  glaze.transparent = true;
  glaze.depthWrite = false;
  mesh(wave, band, glaze).rotation.x = -PI / 2;
  const burst = group(scene);
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    const shard = group(burst, cos(a), 0, sin(a));
    shard.rotation.y = -a;
    box(shard, i % 2 ? brass : jade, 0, 0, 0, 0.13, 0.13, 0.13).rotation.z = PI / 4;
    cyl(shard, gold, 0, 0.16, 0, 0.01, 0.06, 0.21, 5);
  }
  bake(burst);
  wave.visible = burst.visible = false;
  return (s, local) => {
    const m = s.moves;
    wave.visible = !!m.shock;
    burst.visible = false;
    if (m.shock) {
      const { at, x, start } = m.shock;
      const p = local(at, x),
        h = elevation(s, at) - local.floor + m.shock.height;
      const u = (s.time - start) / 0.44;
      wave.position.set(p.x, h + 0.055, p.z);
      wave.rotation.set(
        Math.atan((elevation(s, at + 1) - elevation(s, at - 1)) / 2),
        p.yaw,
        0,
        'YXZ',
      );
      wave.scale.setScalar(0.47 + 2.68 * (1 - (1 - u) ** 3));
      glaze.opacity = 1 - u * u;
      burst.visible = true;
      burst.position.set(p.x, h + 2.35 * u * (1 - u), p.z);
      burst.scale.set(0.6 + 2.5 * u, 1 - u, 0.6 + 2.5 * u);
    } else if (m.airSpin || m.diving || m.roll || m.shoulder?.hit) {
      burst.visible = true;
      const r = m.airSpin ? 1.56 : m.shoulder ? 0.34 : 0.72;
      burst.position.set(
        s.x + (m.shoulder?.dir || 0) * 0.68,
        s.y + s.branchHeight + (m.shoulder ? 1.49 : 0.25),
        0,
      );
      burst.rotation.y = s.time * 8;
      burst.scale.set(r, m.diving ? 2.6 : 0.83, r);
    }
  };
}

export function moveArt(scene) {
  const tile = motif(false),
    cloth = motif(true);
  const wall = group(scene),
    rope = group(scene),
    awning = group(scene);
  const strip = tiledWall(wall, tile),
    swing = hoist(rope),
    bounce = canopy(awning, cloth);
  const fx = accents(scene, tile);
  for(const prop of [wall,rope,awning])lightActor(prop);
  wall.visible = rope.visible = awning.visible = false;
  return (s, local, time, home) => {
    wall.visible = rope.visible = awning.visible = false;
    if (!s.moves) return;
    fx(s, local);
    const stage = s.moves.stages[0];
    if (home || !stage || stage.at - s.distance > min(180, max(78, s.speed * 1.6))) return;
    const { at, kind, lane } = stage;
    const model = kind === 'wall' ? wall : kind === 'rope' ? rope : awning;
    if (model === awning && s.distance > at + 5.5) return;
    const p = local(at, model === awning ? lane * 2.2 : 0);
    model.position.set(p.x, elevation(s, at) - local.floor, p.z);
    model.rotation.y = p.yaw;
    model.visible = true;
    if (model === wall) strip(stage, s.distance);
    else if (model === rope) swing(stage, s, time);
    else bounce(stage, s, time);
  };
}

// Blend only bones reset by applyPose. Leave root travel, heading, head,
// face, cloth and spring animation to hero.js and perform().
const rigs = new WeakMap();
function rig(root) {
  if (!rigs.has(root)) {
    const bones = {};
    root.traverse((node) => {
      if (node.isBone) bones[node.name] = node;
    });
    rigs.set(root, bones);
  }
  return rigs.get(root);
}
function aim(bone, w, x, y = 0, z = 0) {
  const r = bone.rotation;
  r.set(lerp(r.x, x, w), lerp(r.y, y, w), lerp(r.z, z, w));
}
function tuck(b, side, w, thigh, knee, spread = 0) {
  aim(b['Thigh' + side], w, thigh, 0, spread);
  const shin = b['Shin' + side];
  shin.rotation.x = lerp(shin.rotation.x, knee, w);
  aim(b['Foot' + side], w, 0.28 - 0.56 * (thigh + knee));
}

// Support height sampled from Pala's skinned silhouette as contact travels
// from shoes to shoulders, back and heels. Units are metres, not bone angles.
const rollSupport = [
  1.075, 1.04, 0.83, 0.71, 0.79, 0.85, 0.88, 1.01, 1.18, 1.37, 1.4, 1.21, 0.8, 0.56, 0.44, 0.38,
  0.43, 0.48, 0.49, 0.47, 0.6, 0.75, 0.87, 0.95, 1.065,
];

export function poseMoves(root, sim, dt, t, front) {
  const m = sim.moves;
  if (!m || front || sim.dead || sim.powers.timers.giant) return;
  const stage = m.stages[0];
  const bounce = stage?.kind === 'awning' && stage.used && sim.time - stage.start < 1 && sim.y > 0;
  if (!(m.ride || m.roll || m.diving || m.airSpin || m.shoulder || bounce)) return;
  const b = rig(root),
    hip = b.Hips;
  if (!hip) return;
  const phase = sim.distance * 0.54 + sim.time * 6;
  const ride = m.ride;
  const p = ride?.p ?? 0;
  const weight = ride
    ? smoothstep(sim.time - ride.start, 0, 0.14) * (1 - smoothstep(p, 0.88, 1))
    : 0;
  const swing = ride?.kind === 'rope';
  const roll = 1 - m.roll / ROLL_TIME;
  const curl = smoothstep(roll, 0, 0.13) * (1 - smoothstep(roll, 0.76, 1));
  const shove = m.shoulder ? sin(PI * min(1, sim.shift.elapsed / sim.shift.duration)) : 0;
  const lift = bounce ? sin(PI * (sim.time - stage.start)) : 0;
  if (ride) {
    aim(hip, weight, swing ? 0 : 0.17, 0, swing ? 0 : -ride.lane * 1.12);
    hip.position.y = lerp(hip.position.y, 1.065, weight);
    aim(b.Spine, weight, swing ? 0 : 0.25, 0, swing ? 0 : ride.lane * 0.38);
  } else if (m.roll) {
    const angle = 2 * PI * smoothstep(roll, 0.04, 0.94);
    const frame = roll * (rollSupport.length - 1);
    const i = min(rollSupport.length - 2, Math.floor(frame));
    hip.position.set(0, lerp(rollSupport[i], rollSupport[i + 1], frame - i), 0);
    hip.rotation.set(angle, 0, sin(angle) * 0.17);
    aim(b.Spine, curl, 0.94);
  } else if (m.diving) {
    aim(hip, 1, 0.49);
    aim(b.Spine, 1, 0.36);
  } else if (m.airSpin) {
    aim(hip, 1, -0.12, 0, 0.24 * cos(sim.spinAge * 18));
    aim(b.Spine, 1, 0.18, -0.41);
  } else if (m.shoulder) {
    const dir = m.shoulder.dir;
    aim(b.Spine, shove, 0.31, dir * 0.34, dir * 0.15);
  } else aim(b.Spine, lift, -0.38);

  for (const sign of [-1, 1]) {
    const side = sign > 0 ? 'L' : 'R';
    const arm = b['UpperArm' + side],
      elbow = b['Forearm' + side];
    const beat = sign * cos(phase);
    if (swing) {
      aim(b['Clavicle' + side], weight, 0, 0, 0.14 * sign);
      aim(arm, weight, -2.53, -0.02 * sign, -0.56 * sign);
      aim(elbow, weight, -0.46, 0, -0.17 * sign);
      aim(b['Hand' + side], weight, -0.75, 0, -sign * 0.24);
      tuck(b, side, weight, -0.59 - 0.9 * swingAngle(p) + sign * 0.26, 1.09 + sign * 0.3);
    } else if (ride) {
      const near = sign === -ride.lane;
      aim(arm, weight, near ? -0.62 : 0.88 * beat, 0, sign * (near ? -0.23 : 0.8));
      aim(elbow, weight, near ? -0.58 : -1.12);
      tuck(b, side, weight, -0.44 - 0.84 * beat, 0.74 + 0.63 * sin(phase) * sign, 0.13 * ride.lane);
    } else if (m.roll) {
      aim(arm, curl, -0.78, -sign * 0.22, -sign * 0.43);
      aim(elbow, curl, -1.73);
      tuck(b, side, curl, -1.97, 2.24, sign * 0.18);
    } else if (m.diving) {
      aim(arm, 1, sign > 0 ? -0.78 : 0.3, 0, -0.26 * sign);
      aim(elbow, 1, sign > 0 ? -0.27 : -1.5);
      tuck(b, side, 1, -1.36 + sign * 0.62, 1.65 - sign * 0.54);
    } else if (m.airSpin) {
      tuck(b, side, 1, sign > 0 ? -1.32 : -0.68, sign > 0 ? 0.19 : 1.92, 0.33 * sign);
    } else if (m.shoulder && sign === -m.shoulder.dir) {
      aim(arm, shove, -0.12, -sign * 0.24, -sign * 0.28);
      aim(elbow, shove, -1.91, 0, -sign * 0.45);
    } else if (bounce) {
      aim(arm, lift, -0.41, 0, sign * 1.45);
      aim(elbow, lift, -0.42);
      tuck(b, side, lift, -0.67 + sign * 0.22, 1.92, sign * 0.27);
    }
  }
}
