import { T, group, box, ball, cyl, disc, ring, bake, shadow, glow, sun } from './shapes.js';
import { oak, brass, lime, lapis, jade, ruby, plank, panel, mosaic } from './ornament.js';
import { approach, GAP_HALF } from './journey.js';

// Each moving part is baked separately. No meshes or materials are built in the frame loop.
export const specials = [
  ['stall'],
  ['pontoon', 'hoist'],
  ['shutter', 'sentinel'],
  ['collapse', 'ridge'],
  ['surge', 'piston'],
  ['hedge'],
  ['ram'],
  ['barrier'],
  ['net'],
  ['hawser'],
];
const skin = 0xd7804e,
  ink = 0x331c2a,
  silk = 0xffedca,
  gilt = 0xffc340;
const sides = [-1, 1];
function figure(g, guard, coat = guard ? ruby : jade) {
  for (const s of sides) {
    ball(g, ink, s * 0.19, 0.15, 0.06, 0.175, 0.15, 0.28, 8);
    ball(g, lapis, s * 0.18, 0.43, 0, 0.19, 0.37, 0.22, 9);
    ball(g, coat, s * 0.39, 1.06, 0.07, 0.145, 0.33, 0.16, 9).rotation.x = -0.46;
    ball(g, skin, s * 0.44, 0.93, 0.29, 0.116, 0.13, 0.14, 9);
  }
  cyl(g, coat, 0, 0.92, 0, 0.34, 0.43, 0.74, 12);
  cyl(g, brass, 0, 0.81, 0, 0.41, 0.43, 0.125, 12);
  for (let i = 0; i < 3; i++) box(g, gilt, 0, 0.97 + i * 0.11, 0.358, 0.34, 0.035, 0.03);
  ball(g, skin, 0, 1.58, 0.04, 0.328, 0.39, 0.33, 12);
  ball(g, skin, 0, 1.54, 0.36, 0.095, 0.09, 0.1, 9);
  for (const s of sides) {
    ball(g, ink, s * 0.112, 1.63, 0.341, 0.035, 0.05, 0.034, 8);
    ball(g, ink, s * 0.113, 1.465, 0.358, 0.16, 0.069, 0.061, 8).rotation.z = -s * 0.3;
    ball(g, ink, s * 0.124, 1.71, 0.333, 0.11, 0.032, 0.032, 7).rotation.z = s * 0.24;
  }
  cyl(g, coat, 0, 1.978, 0, 0.22, 0.32, 0.41, 12);
  for (const s of sides) ball(g, silk, 0, 1.89, 0, 0.41, 0.16, 0.395, 13).rotation.z = 0.22 * s;
  disc(g, brass, 0, 1.94, 0.392, 0.09);
  if (guard) {
    ball(g, gilt, 0, 2.23, 0, 0.078, 0.23, 0.065, 9);
    cyl(g, oak, 0.49, 1.45, 0.33, 0.037, 0.042, 2.9, 8);
    cyl(g, gilt, 0.49, 3, 0.33, 0, 0.105, 0.39, 6);
    box(g, ruby, 0.59, 2.64, 0.32, 0.25, 0.33, 0.035);
    disc(g, lapis, -0.21, 0.94, 0.46, 0.55, 0.14, 20);
    ring(g, brass, -0.21, 0.94, 0.55, 0.51, 0.046);
    sun(g, gilt, -0.21, 0.94, 0.58, 0.42);
  }
}
export function shopkeeper(root, side, k) {
  const bay = (k + (side === 1 ? 2 : 3)) % 4;
  const trader = group(root, side * 4.53, 0.03, -6 + side * (3 * bay - 4.5));
  trader.name = 'Trader';
  trader.rotation.y = -side * 1.2;
  const body = group(trader);
  body.scale.setScalar(1.09);
  figure(body, false, [ruby, lapis, jade, 0x8e3658][(k + side + 4) % 4]);
  bake(trader);
}
function stall(root) {
  const body = group(root);
  const tray = group(body, 0, 0.45, 0);
  plank(tray, 8, 0, 0, 0, 1.7, 0.4, 0.84);
  panel(tray, 0, 0, -0.025, 0.43, 1.46, 0.38, 0, 0.86);
  for (const x of [-0.79, 0, 0.79]) box(tray, brass, x, 0, 0.44, 0.06, 0.46, 0.04);
  for (let j = -3; j <= 3; j++)
    for (let k = -1; k <= 1; k++) {
      const x = j * 0.226,
        y = 0.28 + 0.04 * Math.cos(j * 3 + k);
      ball(
        tray,
        [0xff4321, 0xffb414, 0x97509d, 0x9cc539][(j + 4) % 4],
        x,
        y,
        k * 0.23,
        0.126,
        0.14,
        0.129,
        8,
      );
      ball(tray, 0x548934, x + 0.04, y + 0.13, k * 0.23, 0.069, 0.031, 0.035, 6);
    }
  for (const s of sides) box(body, oak, s * 0.67, 0.21, 0, 0.117, 0.42, 0.66);
  bake(body);
}
function hoist(root) {
  const frame = group(root);
  plank(frame, 8, 0, 4.85, 0, 7.64, 0.32, 0.38);
  for (const s of sides) {
    plank(frame, 8, s * 3.63, 2.39, 0, 0.27, 4.82, 0.35);
    box(frame, oak, s * 3.13, 4.15, 0, 0.18, 1.62, 0.21).rotation.z = -s * 0.79;
    for (const y of [0.38, 3.74, 4.81]) box(frame, brass, s * 3.63, y, 0, 0.36, 0.15, 0.46);
    disc(frame, oak, s * 2.15, 4.75, 0.21, 0.33, 0.23, 12);
    ring(frame, brass, s * 2.15, 4.75, 0.35, 0.25, 0.043);
  }
  bake(frame);
  const load = group(root, 0, 4.75, 0);
  for (const s of sides) {
    const ropes = group(root, s * 2.15, 4.75, 0);
    for (const z of [-0.34, 0.34]) cyl(ropes, oak, 0, -1.1, z, 0.044, 0.044, 2.2, 7);
    bake(ropes);
  }
  plank(load, 8, 0, -3.12, 0, 5.9, 0.21, 1.05);
  for (let i = -2; i <= 2; i++) {
    const f = group(load, i * 1.17, -2.58, 0);
    plank(f, 5, 0, 0, 0, 1.13, 0.89, 0.97);
    for (const s of sides) box(f, brass, s * 0.43, 0, 0, 0.073, 0.94, 1.01);
    box(f, ruby, 0, -0.56, 0.541, 1.15, 0.22, 0.04);
    for (const s of sides)
      box(f, gilt, s * 0.16, -0.55, 0.568, 0.381, 0.068, 0.042).rotation.z = s * 0.42;
  }
  bake(load);
}
function door(root) {
  const border = group(root);
  for (const s of sides) {
    plank(border, 9, s * 1.048, 1.92, 0, 0.105, 3.84, 0.46);
    for (const y of [0.23, 3.04, 3.72]) box(border, brass, s * 1.048, y, 0, 0.14, 0.14, 0.54);
  }
  box(border, lapis, 0, 3.62, 0, 2.18, 0.55, 0.46);
  panel(border, 9, 0, 3.62, 0.251, 2.16, 0.48, 0, 0.68);
  for (const y of [3.35, 3.87]) box(border, brass, 0, y, 0, 2.2, 0.064, 0.56);
  bake(border);
  const hinge = group(root, 0, 3.33, 0);
  const leaf = group(hinge, 0, -3.33, 0);
  box(leaf, lapis, 0, 1.66, 0, 1.99, 3.35, 0.24);
  for (const s of sides) {
    panel(leaf, 1, s * 0.48, 1.7, 0.132, 0.9, 3.14, 0, 1.19);
    for (const x of [0.05, 0.954]) box(leaf, brass, s * x, 1.67, 0.16, 0.068, 3.3, 0.065);
  }
  for (const y of [0.19, 2.99]) box(leaf, brass, 0, y, 0.18, 1.98, 0.104, 0.09);
  disc(leaf, ruby, 0, 1.63, 0.2, 0.69);
  ring(leaf, gilt, 0, 1.63, 0.24, 0.63, 0.048);
  sun(leaf, gilt, 0, 1.63, 0.27, 0.56);
  bake(leaf);
}
function pillar(g) {
  cyl(g, lapis, 0, 1.76, 0, 0.655, 0.78, 3.54, 12);
  for (let j = 0; j < 12; j++) {
    const facet = group(g);
    facet.rotation.y = (j * Math.PI) / 6;
    cyl(facet, 0x50777b, 0, 1.8, 0.69, 0.082, 0.126, 2.68, 7);
  }
  for (const y of [0.17, 3.45]) {
    cyl(g, oak, 0, y, 0, 0.93, 0.93, 0.35, 12);
    for (const dy of [-0.16, 0.16]) cyl(g, brass, 0, y + dy, 0, 0.96, 0.96, 0.086, 12);
  }
  for (const y of [0.59, 2.96]) cyl(g, 0x54ebdb, 0, y, 0, 0.842, 0.842, 0.11, 12);
  mosaic(g, 0, 1.76, 0.84, 0.56);
}
function flood(root) {
  const wave = group(root);
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.4;
    const crest = 0.09 * Math.sin(i * 1.42);
    ball(wave, i % 2 ? 0x1399ae : 0x247c9a, x, 0.12, 0, 0.48, 0.54, 0.61, 9);
    ball(wave, 0x46dcd5, x, 0.47 + crest, 0.13, 0.43, 0.28, 0.38, 8);
    ball(wave, 0xdffff5, x, 0.65 + crest, 0.25, 0.32, 0.127, 0.275, 8);
    ball(wave, 0x83ede6, x, 0.08, 0.61 + crest, 0.37, 0.11, 0.22, 7);
  }
  bake(wave);
  const spray = group(root);
  for (let i = -16; i <= 16; i++)
    ball(
      spray,
      0xb0fff9,
      i * 0.222,
      0.93 + 0.18 * Math.cos(i * 65),
      Math.sin(i) * 0.41,
      0.047,
      0.096,
      0.048,
      6,
    );
  bake(spray);
  for (const x of [-2.5, 0, 2.5]) glow(root, 0x27eeed, x, 0.59, 0.51, 2.46, 0.56);
}
function hedge(g) {
  plank(g, 9, 0, 0.27, 0, 2.08, 0.54, 1.46);
  for (const y of [0.08, 0.51]) box(g, brass, 0, y, 0, 2.11, 0.072, 1.52);
  box(g, 0x114d3d, 0, 1.34, 0, 1.97, 1.75, 1.27);
  for (let j = -3; j <= 3; j++) {
    const x = 0.279 * j;
    const h = 2.25 + 0.14 * Math.cos(j * 2);
    for (let k = 0; k < 4; k++)
      ball(
        g,
        [0x1e6848, 0x35844f, 0x548f3e, 0x76a534][k],
        x,
        0.79 + (k * (h - 0.79)) / 3,
        0.48,
        0.27,
        0.39,
        0.275,
        7,
      );
    ball(g, 0x669436, x, h, -0.14, 0.268, 0.31, 0.54, 7);
    const flower = group(g, x, 1.21 + 0.51 * Math.cos(j * 8), 0.79);
    flower.rotation.z = 0.21 * Math.sin(j);
    cyl(flower, 0x85b32b, 0, -0.15, 0, 0.017, 0.025, 0.34, 6);
    for (let s = -1; s <= 1; s++)
      ball(flower, j % 2 ? 0xff3352 : 0xffb727, s * 0.063, 0.045, 0, 0.066, 0.156, 0.092, 7).rotation.z =
        -s * 0.29;
  }
  mosaic(g, 0, 0.34, 0.76, 0.24);
}
function roof(g, row) {
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.437;
    const c = [0xb43e2a, 0xde6132, 0x943129, 0xca5031][(i + 8 + row) % 4];
    cyl(g, c, x, 0, 0, 0.21, 0.232, 0.745, 9).rotation.x = Math.PI / 2;
    cyl(g, 0xf78848, x, 0, 0.34, 0.233, 0.235, 0.053, 9).rotation.x = Math.PI / 2;
  }
}
function broken(root, tiles) {
  const edges = group(root);
  for (const s of sides) {
    box(edges, oak, 0, -0.15, s * (GAP_HALF + 0.08), 7.78, 0.31, 0.16);
    for (let j = -8; j <= 8; j++)
      box(edges, j % 2 ? gilt : ruby, j * 0.449, 0.017, s * (GAP_HALF + 0.14), 0.441, 0.04, 0.24);
  }
  bake(edges);
  for (let i = 0; i < 4; i++) {
    const part = group(root);
    if (tiles) roof(part, i);
    else {
      plank(part, 8, 0, 0, 0, 7.54, 0.18, 0.71);
      for (const s of sides) box(part, brass, s * 3.33, 0, 0, 0.16, 0.23, 0.76);
    }
    bake(part);
  }
}
function crossing(root, kind) {
  const posts = group(root),
    moving = group(root);
  for (const s of sides) {
    const x = s * 3.59,
      h = kind === 'net' ? 3.9 : kind === 'barrier' ? 2.48 : 1.14;
    cyl(posts, oak, x, h / 2, 0, 0.132, 0.19, h, 10);
    for (const y of [0.15, h - 0.08]) cyl(posts, brass, x, y, 0, 0.21, 0.21, 0.14, 10);
    ball(posts, kind === 'barrier' ? ruby : brass, x, h + 0.1, 0, 0.15);
  }
  if (kind === 'ram') {
    cyl(moving, 0x723822, 0, 0, 0, 0.38, 0.38, 7.04, 14).rotation.z = Math.PI / 2;
    for (let i = -4; i <= 4; i++) {
      const f = group(moving, i * 0.79, 0, 0);
      cyl(f, i % 2 ? brass : ink, 0, 0, 0, 0.421, 0.421, 0.17, 12).rotation.z = Math.PI / 2;
      for (let j = 0; j < 4; j++) {
        const spike = group(f);
        spike.rotation.x = (j * Math.PI) / 2;
        cyl(spike, brass, 0, 0.48, 0, 0, 0.09, 0.22, 5);
      }
    }
  } else if (kind === 'barrier') {
    moving.position.set(-3.59, 1.87, 0);
    for (let i = 0; i < 16; i++)
      box(moving, i % 2 ? ruby : silk, 0.225 + i * 0.448, 0, 0, 0.449, 0.71, 0.24);
    disc(posts, brass, -3.59, 1.87, 0.22, 0.26, 0.17);
    disc(moving, ruby, 3.59, 0, 0.14, 0.55);
    ring(moving, silk, 3.59, 0, 0.19, 0.48, 0.043);
    box(moving, silk, 3.59, 0, 0.21, 0.56, 0.146, 0.04);
  } else if (kind === 'net') {
    for (const y of [1.54, 3.56]) box(moving, oak, 0, y, 0, 7.28, 0.09, 0.096);
    for (let j = -8; j <= 8; j++) {
      for (const s of sides)
        box(moving, lime, j * 0.395, 2.55, 0, 0.041, 2.175, 0.043).rotation.z = s * 0.382;
      ball(moving, j % 2 ? ruby : gilt, j * 0.41, 1.55, 0, 0.129, 0.148, 0.128, 8);
      if (j % 3 === 0) {
        ball(moving, 0x6bbcc9, j * 0.38, 2.28, 0, 0.42, 0.176, 0.11, 8);
        cyl(moving, lapis, j * 0.38 - 0.41, 2.28, 0, 0.02, 0.2, 0.27, 5).rotation.z = -1.57;
        ball(moving, ink, j * 0.38 + 0.23, 2.32, 0.11, 0.039);
      }
    }
  } else {
    for (let i = -9; i <= 9; i++) {
      const link = ring(moving, i % 2 ? brass : ink, i * 0.378, 0.54, 0, 0.225, 0.06);
      link.rotation.x = i % 2 ? 0.17 : 1.12;
    }
    for (const s of sides) disc(posts, brass, s * 3.59, 0.56, 0.14, 0.33, 0.23);
  }
  bake(posts);
  bake(moving);
  shadow(root, 0, 0, 8, 1.68, 0.64);
}
export function trial(kind) {
  const root = new T.Group();
  if (['ram', 'net', 'barrier', 'hawser'].includes(kind)) {
    crossing(root, kind);
    return root;
  }
  switch (kind) {
    case 'stall':
      stall(root);
      break;
    case 'shutter':
      door(root);
      door(group(root));
      break;
    case 'hoist':
      hoist(root);
      break;
    case 'pontoon':
    case 'collapse':
      broken(root, kind === 'collapse');
      return root;
    case 'surge':
      flood(root);
      return root;
    case 'ridge': {
      const g = group(root);
      box(g, oak, 0, 0.27, 0, 7.46, 0.55, 0.72);
      roof(group(g, 0, 0.6, 0), 0);
      bake(g);
      break;
    }
    case 'sentinel':
      bakePart(root, (g) => figure(g, true));
      break;
    case 'piston':
      bakePart(root, pillar);
      break;
    case 'hedge':
      bakePart(root, hedge);
      break;
    default:
      return null;
  }
  shadow(root, 0, 0, ['hoist', 'ridge'].includes(kind) ? 8 : 2.55, 2, 0.74);
  return root;
}
function bakePart(root, build) {
  const g = group(root);
  build(g);
  bake(g);
}
export function animateTrial(root, o, time, d) {
  const [body, second] = root.children;
  const a = approach(o, d);
  const sway = Math.sin(time * 4 + o.at);
  switch (o.skin ?? o.kind) {
    case 'ram':
      second.position.y = 0.39;
      second.rotation.x = time * 4.4;
      break;
    case 'barrier':
      second.rotation.z = (1 - a) * 0.84;
      break;
    case 'net':
      second.position.y = (1 - a) * 1.61;
      second.rotation.x = 0.054 * sway;
      break;
    case 'hawser':
      second.position.y = (a - 1) * 0.85 + 0.051 * sway;
      break;
    case 'stall':
      body.rotation.x = (1 - a) * -1.01;
      body.position.y = (1 - a) * 0.44;
      break;
    case 'hoist': {
      // Parallel suspension keeps the five crates level and the pulleys fixed.
      const angle = 0.242 * Math.sin(time * 2.44 + o.at * 0.37);
      root.children[2].rotation.z = root.children[3].rotation.z = angle;
      second.position.set(2.14 * Math.sin(angle), 4.75 + 2.14 * (1 - Math.cos(angle)), 0);
      break;
    }
    case 'shutter': {
      const exit = root.children[2];
      exit.visible = o.lane === 0;
      exit.position.x = o.passage * 2.2;
      // Pivot the original panel without stretching the İznik tiles.
      second.rotation.x = ((1 - a) * Math.PI) / 2;
      const raised = exit.children[1];
      raised.rotation.x = (a * Math.PI) / 2;
      break;
    }
    case 'sentinel':
      body.rotation.z = 0.035 * sway;
      break;
    case 'hedge':
      body.scale.y = 0.3 + 0.7 * a;
      break;
    case 'piston':
      body.rotation.y = o.passage * (1 - a) * Math.PI;
      break;
    case 'surge':
      body.position.y = (a - 1) * 0.84 + 0.043 * sway;
      second.position.y = body.position.y + 0.12 * Math.sin(time * 9);
      second.position.x = 0.13 * sway;
      for (let i = 2; i < root.children.length; i++) root.children[i].visible = a > 0.42;
      break;
    case 'ridge':
      body.position.y = (a - 1) * 0.87;
      break;
    case 'pontoon':
    case 'collapse':
      for (let i = 0; i < 4; i++) {
        const part = root.children[i + 1],
          roof = o.skin === 'collapse';
        const f = Math.min(1, Math.max(0, a * 1.55 - i * 0.16));
        part.visible = f < 1;
        part.position.set(0, (roof ? -0.19 : -0.08) - f * f * 4.8, (i - 1.5) * 0.757);
        part.rotation.set(
          f * (i % 2 ? 2 : -1.7),
          0,
          (roof ? 0 : 0.046 * sway) + f * (i % 2 ? -0.2 : 0.27),
        );
      }
  }
}
