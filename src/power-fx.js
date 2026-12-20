import { T, group, box, cyl, ball, line, ring, bake, mesh, glow } from './shapes.js';
import { brass, oak, ruby, lapis, lime, mosaic } from './ornament.js';
import { clamp, LANE } from './runner.js';
import { elevation } from './journey.js';
const coat = 0x9a4220,
  mane = 0x381d29;
export function mount(scene) {
  const horse = group(scene),
    body = group(horse),
    legs = [];
  ball(body, coat, 0, 1.15, 0, 0.48, 0.49, 1.05);
  ball(body, coat, 0, 1.25, 0.69, 0.496, 0.49, 0.55);
  const neck = group(body, 0, 1.25, -0.67);
  neck.rotation.x = -0.46;
  cyl(neck, coat, 0, 0.48, 0, 0.22, 0.45, 1.11, 12);
  for (let i = 0; i < 7; i++) ball(neck, mane, 0, 0.25 + i * 0.14, 0.29, 0.13, 0.22, 0.16, 9);
  const head = group(neck, 0, 1.04, 0);
  ball(head, coat, 0, 0, -0.18, 0.26, 0.32, 0.48);
  ball(head, 0x65332a, 0, -0.087, -0.53, 0.21, 0.19, 0.24);
  cyl(head, brass, 0, 0, -0.4, 0.25, 0.25, 0.094, 12).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    cyl(head, coat, s * 0.15, 0.32, 0.04, 0.012, 0.076, 0.34, 7).rotation.z = -s * 0.23;
    ball(head, mane, s * 0.221, 0.06, -0.22, 0.048, 0.061, 0.064, 9);
    line(body, brass, 0.021, [
      [s * 0.21, 2.02, -1.63],
      [s * 0.43, 1.65, -1.04],
      [s * 0.35, 1.79, -0.14],
    ]);
    const rug = group(body, s * 0.461, 1.14, 0.06);
    rug.rotation.y = (s * Math.PI) / 2;
    box(rug, ruby, 0, 0, 0, 0.99, 0.69, 0.052);
    box(rug, brass, 0, -0.29, 0.03, 1, 0.047, 0.06);
    mosaic(rug, 0, 0, 0.05, 0.21);
    for (const z of [-0.64, 0.67]) {
      const leg = group(horse, s * 0.29, 1.16, z),
        upper = group(leg);
      cyl(upper, coat, 0, -0.29, 0, 0.19, 0.105, 0.6, 10);
      ball(upper, coat, 0, -0.08, 0, 0.21, 0.35, 0.245, 9);
      bake(upper);
      const shin = group(leg, 0, -0.57, 0);
      cyl(shin, coat, 0, -0.21, 0, 0.094, 0.069, 0.5, 9);
      cyl(shin, lime, 0, -0.39, 0, 0.084, 0.093, 0.16, 8);
      ball(shin, mane, 0, -0.5, -0.03, 0.114, 0.093, 0.152, 9);
      bake(shin);
      legs.push({ leg, shin, offset: (s === 1 ? 1 : 0) + (z < 0 ? 0 : Math.PI) });
    }
  }
  line(body, mane, 0.127, [
    [0, 1.48, 1],
    [0, 1.15, 1.38],
    [0, 0.6, 1.61],
  ]);
  ball(body, oak, 0, 1.56, 0.06, 0.43, 0.11, 0.49);
  bake(body);
  return (sim, root) => {
    const active = sim.powers.timers.horse;
    horse.visible = !!active;
    if (!active) return;
    const p = sim.distance * 1.4;
    const duck = clamp(sim.slide * 10);
    horse.position.set(sim.x, sim.y, 0);
    horse.scale.y = 1 - duck * 0.56;
    body.position.y = 0.075 * Math.sin(p * 2);
    for (const { leg, shin, offset } of legs) {
      leg.rotation.x = 0.57 * Math.sin(p + offset);
      shin.rotation.x = -0.62 * Math.max(0, Math.cos(p + offset));
    }
    root.position.y += 0.77 + body.position.y - duck * 0.53;
    for (const side of ['L', 'R']) {
      root.getObjectByName('Thigh' + side).rotation.set(-1.03, 0, side === 'L' ? 0.56 : -0.56);
      root.getObjectByName('Shin' + side).rotation.x = 1.33;
    }
  };
}
export function powerFX(scene) {
  const projectiles = Array.from({ length: 24 }, () => {
    const g = group(scene),
      shaft = group(g);
    cyl(shaft, brass, 0, 0.5, 0, 0.024, 0.03, 1, 6);
    cyl(shaft, lime, 0, 0, 0, 0.092, 0, 0.32, 5);
    box(shaft, ruby, 0, 1, 0, 0.16, 0.26, 0.036);
    bake(shaft);
    return g;
  });
  const shot = group(scene);
  ball(shot, 0x231629, 0, 0, 0, 0.55);
  bake(shot);
  glow(shot, 0xff8533, 0, 0, 0.6, 2.45);
  const hand = group(scene);
  // Raised Ottoman palm seal. Bevelled edges, four fingers, opposed thumb
  // and a tiled rosette, with a gilt cuff across the heel of the hand.
  const outline = new T.Shape();
  outline.moveTo(-0.41, -0.73);
  outline.bezierCurveTo(-0.5, -0.31, -0.71, -0.21, -0.71, 0.32);
  for (const [i, h] of [1.04, 1.34, 1.53, 1.29].entries()) {
    const x = -0.71 + 0.32 * i,
      spread = (i - 1.5) * 0.092;
    outline.lineTo(x + spread, h - 0.14);
    outline.bezierCurveTo(
      x + spread,
      h + 0.045,
      x + 0.25 + spread,
      h + 0.045,
      x + 0.25 + spread,
      h - 0.14,
    );
    outline.lineTo(x + 0.25, 0.39);
    if (i !== 3) outline.quadraticCurveTo(x + 0.287, 0.31, x + 0.32, 0.39);
  }
  outline.quadraticCurveTo(0.51, 0.07, 0.58, 0.06);
  outline.bezierCurveTo(0.75, 0.2, 0.96, 0.57, 1.13, 0.41);
  outline.bezierCurveTo(1.22, 0.28, 0.84, -0.06, 0.78, -0.19);
  outline.quadraticCurveTo(0.66, -0.43, 0.43, -0.73);
  outline.closePath();
  const mark = new T.ExtrudeGeometry(outline, {
    depth: 0.095,
    bevelSize: 0.026,
    bevelThickness: 0.055,
    bevelSegments: 3,
    curveSegments: 10,
  });
  mesh(hand, mark, 0xffb13c, 0, 0, -0.05);
  mosaic(hand, -0.04, -0.046, 0.123, 0.342, 12);
  box(hand, ruby, 0, -0.68, 0.11, 0.91, 0.19, 0.074);
  for (const y of [-0.77, -0.59]) box(hand, brass, 0, y, 0.16, 0.945, 0.038, 0.055);
  for (let i = -3; i <= 3; i++)
    box(hand, brass, i * 0.12, -0.68, 0.159, 0.061, 0.061, 0.032).rotation.z = Math.PI / 4;
  for (let i = 1; i < 4; i++)
    ring(hand, i === 1 ? 0xffde73 : 0xff8523, 0, 0, -0.4 * i, 1.09 + i * 0.35, 0.04);
  bake(hand);
  const aura = group(scene);
  for (let j = 0; j < 3; j++)
    ring(aura, brass, 0, 0.17 + j * 0.19, 0, 1.15 + j * 0.18, 0.023).rotation.x = Math.PI / 2;
  bake(aura);
  return (sim, local) => {
    const powers = sim.powers;
    shot.visible = hand.visible = false;
    aura.visible = !!(powers.magnet || powers.timers.giant || powers.timers.march || powers.lives);
    aura.position.set(sim.x, sim.y, 0);
    aura.rotation.z = 0.13 * Math.sin(sim.time * 6);
    let used = 0;
    for (const f of powers.effects) {
      const a = (sim.time - f.time) / 0.75;
      if (f.id === 'arrows') {
        for (const o of f.targets)
          for (let j = -1; j <= 1; j++) {
            if (used >= projectiles.length) break;
            const m = projectiles[used++],
              p = local(o.at, o.lane * LANE);
            m.position.set(p.x + j * 0.39, 1.3 + 7 * (1 - 3 * a) + j * 0.4, p.z + 2 - 6 * a);
            m.rotation.x = 0.42;
          }
      } else {
        const slap = f.id === 'slap';
        const m = slap ? hand : shot;
        const travel = slap ? clamp(a / 0.75) : a;
        const start = slap ? 1.35 : 1;
        const at = sim.distance + start + f.range * travel;
        const p = local(
          at,
          slap ? (f.lane * LANE + 1.21) * (1 - T.MathUtils.smoothstep(travel, 0, 0.33)) : f.lane * LANE,
        );
        m.visible = true;
        m.position.set(
          p.x,
          1.35 +
            elevation(sim, at) -
            local.floor +
            (slap ? (sim.branchHeight + sim.y) * (1 - travel) : 0),
          p.z,
        );
        m.rotation.set(0, p.yaw, slap ? 0.82 * T.MathUtils.smoothstep(travel, 0, 0.51) - 0.53 : 0);
        m.scale.setScalar(
          (slap ? 0.42 + .92 * T.MathUtils.smoothstep(a, 0, 0.21) : 1) * clamp((1 - a) * 5),
        );
      }
    }
    for (let i = 0; i < projectiles.length; i++) projectiles[i].visible = i < used;
  };
}
