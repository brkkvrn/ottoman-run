import { T, group, box, cyl, ball, disc, ring, line, bake, shadow, glow } from './shapes.js';
import { plank, panel, mosaic, oak, ruby, brass, jade, lapis, lime } from './ornament.js';
import { action, approach, landmarks } from './journey.js';

const sides = [-1, 1],
  gold = 0xffd262,
  indigo = 0x28274a,
  copper = 0xc66c42;
function wheel(g, r, spokes = 8) {
  ring(g, oak, 0, 0, 0, r * 0.9, 0.085 * r);
  ring(g, brass, 0, 0, 0.025, r * 0.91, 0.036 * r);
  for (let k = 0; k < spokes; k++) {
    const spoke = group(g);
    spoke.rotation.z = (k * Math.PI * 2) / spokes;
    box(spoke, k % 2 ? brass : oak, 0, 0.5 * r, 0, 0.11 * r, 0.79 * r, 0.12 * r);
    box(spoke, copper, 0, 0.91 * r, 0, 0.25 * r, 0.1 * r, 0.3 * r);
  }
  mosaic(g, 0, 0, 0.042, 0.34 * r);
}
function arrow(g, up) {
  const tag = group(g, 0, up ? 0.51 : 1.96, 0.68);
  disc(tag, up ? lapis : ruby, 0, 0, 0, 0.312, 0.064, 12);
  ring(tag, gold, 0, 0, 0.032, 0.3, 0.022);
  for (const s of sides) {
    const mark = box(tag, 0xffedac, 0.089 * s, 0, 0.054, 0.262, 0.085, 0.045);
    mark.rotation.z = (up ? -1 : 1) * s * 0.725;
  }
}
function frame(g, kind) {
  const hue = kind === 'garland' ? jade : kind === 'rosette' ? lapis : kind === 'beacon' ? ruby : oak;
  const tile = kind === 'rosette' ? 9 : 8;
  for (const s of sides) {
    const x = 0.933 * s;
    plank(g, tile, x, 1.53, 0, 0.172, 3.06, 0.25);
    for (const y of [0.18, 1.48, 2.9]) {
      box(g, hue, x, y, 0, 0.235, 0.307, 0.3);
      box(g, brass, x, y + 0.146, 0, 0.257, 0.047, 0.314);
      box(g, brass, x, y - 0.146, 0, 0.257, 0.047, 0.314);
    }
    ball(g, gold, x, 3.25, 0, 0.089, 0.135, 0.089, 8);
  }
  plank(g, tile, 0, 3.04, 0, 2.11, 0.171, 0.3);
  box(g, brass, 0, 2.945, 0, 2, 0.044, 0.33);
}
function loom(g, part) {
  // Roll of silk with an embroidered hanging edge and brass tassels.
  plank(g, 8, 0, 2.67, 0.01, 1.9, 0.15, 0.16);
  panel(part, 0, 0, 0.17, 0, 1.7, 0.96, 0, 1.06);
  for (const s of sides)
    cyl(part, s === 1 ? ruby : brass, 0, 0.075 + s * 0.495, 0, 0.108, 0.108, 1.85, 12).rotation.z =
      Math.PI / 2;
  for (let k = -6; k <= 6; k++)
    cyl(part, k % 2 ? lime : gold, k * 0.126, -0.548, 0.004, 0.014, 0.04, 0.17, 6);
}
function capstan(g, part) {
  for (const s of sides) plank(g, 8, 0.685 * s, 0.28, 0, 0.26, 0.56, 0.67);
  cyl(part, oak, 0, 0, 0, 0.31, 0.31, 1.07, 12).rotation.z = Math.PI / 2;
  for (let k = -6; k <= 6; k++)
    ring(part, k % 4 ? lime : copper, 0.074 * k, 0, 0, 0.327, 0.038).rotation.y = Math.PI / 2;
  for (const s of sides) {
    const edge = group(part, s * 0.55, 0, 0);
    edge.rotation.y = (s * Math.PI) / 2;
    wheel(edge, 0.49, 6);
    disc(g, brass, s * 0.72, 0.44, 0.363, 0.108, 0.05, 8);
  }
}
function rosette(g, part) {
  for (const s of sides) {
    plank(g, 9, 0.74 * s, 2.35, 0, 0.285, 1.21, 0.28);
    for (let i = 0; i < 3; i++) mosaic(g, 0.734 * s, 1.97 + i * 0.36, 0.169, 0.136);
  }
  mosaic(part, 0, 0, 0.028, 0.623);
  for (let i = 0; i < 12; i++) {
    const tip = group(part);
    tip.rotation.z = (i * Math.PI) / 6;
    ball(tip, i % 2 ? jade : brass, 0, 0.625, 0, 0.075, 0.125, 0.071, 8);
  }
}
function vane(g, part) {
  for (const s of sides) {
    plank(g, 8, 0.594 * s, 0.237, 0, 0.715, 0.43, 0.78);
    for (let k = 0; k < 5; k++)
      cyl(
        g,
        k % 2 ? copper : ruby,
        0.316 * s + 0.14 * s * k,
        0.496,
        0,
        0.086,
        0.098,
        0.829,
        8,
      ).rotation.x = Math.PI * 0.5;
  }
  for (let k = 0; k < 6; k++) {
    const wing = group(part);
    wing.rotation.z = (k * Math.PI) / 3;
    box(wing, brass, 0, 0.253, 0, 0.054, 0.436, 0.076);
    box(wing, k % 2 ? jade : lime, 0.047, 0.334, 0, 0.172, 0.232, 0.059).rotation.z = 0.32;
  }
}
function sluice(g, part) {
  for (const s of sides) {
    plank(g, 9, s * 0.749, 0.31, 0, 0.377, 0.62, 0.68);
    for (let j = 0; j < 4; j++)
      ball(
        g,
        j % 2 ? 0x47cfd6 : 0x1d7896,
        s * (0.536 + 0.12 * j),
        0.31 + j * 0.056,
        0.35,
        0.15,
        0.175,
        0.066,
        8,
      );
  }
  wheel(part, 0.536, 10);
}
function garland(g, part) {
  line(g, jade, 0.061, [
    [-0.94, 2.9, 0],
    [0, 2.65, 0],
    [0.94, 2.9, 0],
  ]);
  for (let k = -5; k <= 5; k++) {
    const x = k * 0.155,
      y = 0.18 + 0.014 * k * k;
    cyl(part, 0x23562c, x, y, 0, 0.018, 0.02, 0.5, 6);
    for (const s of sides)
      ball(part, jade, x + 0.046 * s, y - 0.071, 0, 0.055, 0.142, 0.039, 7).rotation.z = -0.55 * s;
    for (let i = 0; i < 4; i++) {
      ball(
        part,
        [ruby, 0xed7990, 0xe6a136][Math.abs(k) % 3],
        x + 0.04 * Math.cos(i * 1.57),
        y - 0.26 - 0.107 * i,
        0.046,
        0.113 - 0.014 * i,
        0.115,
        0.097,
        8,
      );
    }
  }
}
function pavise(g, part) {
  for (const s of sides) {
    disc(g, ruby, s * 0.59, 0.408, 0.015, 0.383, 0.186, 12);
    ring(g, brass, s * 0.59, 0.408, 0.113, 0.359, 0.036);
    mosaic(g, s * 0.59, 0.408, 0.118, 0.223);
  }
  disc(part, lapis, 0, 0, 0, 0.504, 0.14, 16);
  ring(part, gold, 0, 0, 0.073, 0.47, 0.024);
  for (let i = 0; i < 12; i++)
    ball(
      part,
      brass,
      0.395 * Math.sin(i * 0.524),
      0.395 * Math.cos(i * 0.524),
      0.094,
      0.035,
      0.035,
      0.035,
      7,
    );
}
function pulley(g, part) {
  for (const s of sides) {
    cyl(g, oak, s * 0.656, 2.423, 0, 0.033, 0.033, 1.14, 8);
    cyl(g, brass, s * 0.656, 2.077, 0, 0.118, 0.148, 0.376, 8);
    box(g, ruby, s * 0.656, 1.833, 0, 0.357, 0.124, 0.249);
  }
  wheel(part, 0.597);
  ring(part, lapis, 0, 0, 0.02, 0.409, 0.056);
}
function fish(g, part) {
  plank(g, 8, 0, 0.307, 0, 1.883, 0.554, 0.881);
  for (const s of sides) box(g, brass, s * 0.779, 0.305, 0.46, 0.074, 0.58, 0.042);
  panel(g, 1, 0, 0.314, 0.454, 1.48, 0.32, 0, 0.67);
  for (let i = -2; i <= 2; i++) {
    const carp = group(part, 0.317 * i, i % 2 ? 0.06 : 0, 0);
    carp.rotation.y = i * 0.195;
    ball(carp, i % 2 ? 0x7ab8d4 : jade, 0, 0, 0, 0.135, 0.16, 0.42, 9);
    ball(carp, 0xf3e7bc, 0, -0.031, 0.085, 0.134, 0.089, 0.35, 8);
    for (const s of sides) {
      ball(carp, indigo, s * 0.081, 0.049, 0.31, 0.025, 0.026, 0.025, 7);
      ball(carp, 0x6196bf, s * 0.043, 0, -0.362, 0.06, 0.163, 0.094, 7).rotation.x = s * 0.48;
    }
  }
}
function beacon(g, part) {
  for (const s of sides) {
    cyl(g, oak, s * 0.561, 2.543, 0, 0.026, 0.026, 0.982, 8);
    cyl(g, brass, s * 0.56, 2.145, 0, 0.137, 0.09, 0.34, 8);
  }
  cyl(part, 0xffc759, 0, 0, 0, 0.344, 0.333, 0.727, 8);
  for (let i = 0; i < 8; i++)
    cyl(part, oak, 0.343 * Math.cos(i * 0.785), 0, 0.343 * Math.sin(i * 0.785), 0.024, 0.024, 0.728, 6);
  for (const s of sides) cyl(part, brass, 0, s * 0.364, 0, 0.41, 0.435, 0.079, 8);
  cyl(part, ruby, 0, 0.546, 0, 0.087, 0.478, 0.32, 8);
  cyl(part, ruby, 0, -0.488, 0, 0.394, 0.058, 0.24, 8);
}
const models = { loom, capstan, rosette, vane, sluice, garland, pavise, pulley, catch: fish, beacon };
export function craft(kind) {
  if (!landmarks.includes(kind)) return null;
  const up = action(kind) === 'jump';
  const root = new T.Group(),
    g = group(root);
  const part = group(root, 0, up ? 0.498 : 2.259, kind === 'vane' ? 0.303 : 0);
  if (!up) frame(g, kind);
  models[kind](g, part);
  arrow(g, up);
  bake(g);
  bake(part);
  shadow(root, 0, 0, 2.16, 1.09, 0.72);
  if (kind === 'beacon') glow(part, 0xffbb27, 0, 0.084, 0.373, 1.85, 0.82);
  return root;
}
export function animateCraft(model, o, t, d) {
  const part = model.children[1];
  const phase = o.at * 0.31 + t * 2.33;
  switch (o.kind) {
    case 'capstan':
      part.rotation.x = -t * 1.76;
      break;
    case 'sluice':
      part.rotation.z = -t * 2.06;
      break;
    case 'vane':
      part.rotation.z = t * 3.82;
      break;
    case 'rosette':
      part.rotation.z = t * 0.89;
      break;
    case 'pulley':
      part.rotation.z = -t * 2.522;
      break;
    case 'garland':
      part.rotation.z = 0.073 * Math.sin(phase);
      break;
    case 'loom':
      part.position.y = 2.266 + (1 - approach(o, d)) * 0.46;
      break;
    case 'pavise':
      part.rotation.x = -0.76 * (1 - approach(o, d));
      break;
    case 'catch':
      part.position.y = 0.662 + 0.094 * Math.max(0, Math.cos(phase * 2.3));
      break;
    case 'beacon':
      part.rotation.z = 0.135 * Math.sin(phase);
      part.rotation.y = phase * 0.46;
      break;
  }
}
