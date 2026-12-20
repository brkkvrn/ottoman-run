import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import bandit from '../model/KaraEskiya.glb';
import { T, group, box, ball, cyl, disc, ring, bake, shadow, line } from './shapes.js';
import { oak, lime, brass, lapis, jade, ruby, plank, panel, mosaic, fountain } from './ornament.js';
import { action } from './journey.js';
import { selvi } from './trees.js';
function cask(g, x, y, z, len, r) {
  const t = group(g, x, y, z);
  t.rotation.z = Math.PI / 2;
  cyl(t, 0xa14b23, 0, 0, 0, r, r, len, 14);
  for (const s of [-1, 1]) {
    cyl(t, oak, 0, s * len * 0.39, 0, r + 0.024, r + 0.024, 0.13, 14);
    cyl(t, brass, 0, s * len * 0.39, 0, r + 0.032, r + 0.032, 0.032, 14);
  }
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;
    box(t, 0xd88c41, r * Math.sin(a), 0, r * Math.cos(a), 0.019, len * 0.66, 0.019);
  }
  return t;
}
function chest(g, x, y, z, size, rare) {
  const h = group(g, x, y, z);
  h.scale.setScalar(size);
  plank(h, 8, 0, 0, 0, 1.5, 0.96, 1.1);
  panel(h, rare ? 4 : 5, 0, 0, 0.56, 1.5, 0.96);
  for (const k of [-1, 1]) {
    box(h, brass, k * 0.62, 0, 0, 0.095, 1, 1.13);
    panel(h, 5, k * 0.76, 0, 0, 1.08, 0.93, (k * Math.PI) / 2);
  }
}
function cart(g, heavy) {
  for (const s of [-1, 1]) {
    const f = group(g, 0.82 * s, 0.39, 0);
    f.rotation.y = Math.PI / 2;
    ring(f, oak, 0, 0, 0, 0.345, 0.064);
    disc(f, brass, 0, 0, 0, 0.081, 0.19, 8);
    for (let i = 0; i < 5; i++)
      box(f, 0xe78c40, 0, 0, 0, 0.67, 0.036, 0.05).rotation.z = (i * Math.PI) / 5;
  }
  plank(g, 8, 0, 0.52, 0, 1.56, 0.39, 1.26);
  for (const x of [-0.66, 0, 0.66]) box(g, brass, x, 0.54, 0.65, 0.072, 0.42, 0.05);
  if (heavy) {
    chest(g, 0, 1.17, 0, 0.92, false);
    chest(g, 0.14, 1.96, 0.03, 0.72, true);
    for (const x of [-0.55, 0.54]) cyl(g, brass, x, 1.8, -0.59, 0.036, 0.036, 2.5);
    box(g, ruby, 0, 2.72, -0.5, 1.38, 0.55, 0.07);
    panel(g, 0, 0, 2.72, -0.45, 1.37, 0.5);
  } else
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++)
        ball(
          g,
          [0xef3820, 0xffb519, 0x9db627][(j + k) % 3],
          (j - 2) * 0.276,
          0.8 + 0.07 * Math.cos(j),
          (k - 1.5) * 0.27,
          0.15,
          0.15,
          0.14,
          7,
        );
}
function overhead(g, kind, w) {
  for (const s of [-1, 1]) {
    const x = (w / 2 - 0.05) * s;
    cyl(g, oak, x, 1.63, 0, 0.065, 0.097, 3.27, 9);
    ball(g, brass, x, 3.49, 0, 0.1, 0.19, 0.1, 8);
    for (const y of [0.14, 2.94, 3.31]) cyl(g, brass, x, y, 0, 0.11, 0.11, 0.09, 9);
  }
  plank(g, 8, 0, 3.16, 0, w + 0.22, 0.23, 0.3);
  const n = w > 4 ? 3 : 1;
  for (let j = 0; j < n; j++) {
    const x = ((j - (n - 1) / 2) * w) / n,
      a = w / n - 0.09;
    const h = group(g, x, 0, 0);
    if (kind === 'cargo') {
      for (const s of [-1, 1]) cyl(h, oak, s * a * 0.33, 2.73, 0, 0.026, 0.026, 0.86, 6);
      chest(h, 0, 2.01, 0, 1, false);
      for (const s of [-1, 1]) box(h, 0xb88c58, 0.54 * s, 2, 0, 0.055, 1.06, 1.16);
    } else if (kind === 'chain') {
      for (let i = -4; i <= 4; i++) {
        const link = ring(
          h,
          i % 2 ? brass : 0x674e42,
          (i * a) / 9,
          1.77 + 0.17 * (i / 4) ** 2,
          0,
          0.148,
          0.046,
        );
        link.rotation.y = i % 2 ? 0.97 : 0;
      }
      for (const s of [-1, 1]) cyl(h, oak, s * a * 0.44, 2.5, 0, 0.041, 0.041, 1.27, 8);
    } else if (kind === 'portcullis') {
      for (let i = -3; i <= 3; i++) box(h, lapis, (i * a) / 7, 2.38, 0, 0.102, 1.5, 0.13);
      for (const y of [1.72, 2.87]) box(h, brass, 0, y, 0, a + 0.11, 0.134, 0.21);
      mosaic(h, 0, 2.32, 0.11, 0.49);
    } else {
      const textile = kind === 'laundry' ? 3 : kind === 'trellis' ? 1 : j % 2;
      box(h, j % 2 ? lapis : ruby, 0, 2.34, -0.04, a, 1.45, 0.065);
      panel(h, textile, 0, 2.34, 0, 1.45, 1.45);
      for (const side of [-1, 1]) panel(h, 2, (side * (a + 1.45)) / 4, 2.34, 0, (a - 1.45) / 2, 1.45);
      box(h, brass, 0, 1.61, 0, a, 0.066, 0.094);
      for (let i = -6; i <= 6; i++) cyl(h, brass, (i * a) / 13, 1.505, 0, 0.013, 0.041, 0.16, 6);
      if (kind === 'trellis')
        for (let i = -4; i <= 4; i++)
          ball(h, i % 2 ? 0x3c8e47 : 0xe45263, (i * a) / 9, 3, 0, 0.18, 0.21, 0.26, 7);
    }
  }
}
// Kara Eşkıya, modelled from the Higgsfield turnaround sheet
// (model/eskiya/build.py). Decoded once while the game loads.
let raiderMesh;
export async function loadHazards() {
  const { scene } = await new GLTFLoader().parseAsync(bandit.buffer, '');
  scene.traverse((m) => {
    if (!m.isMesh) return;
    // Lit like Pala Rıza so both read the same under the district light.
    m.material.color.setScalar(0.79);
    m.material.emissiveMap = m.material.map;
    m.material.emissive.setScalar(0.29);
    m.material.map.anisotropy = 4;
    m.castShadow = false;
    idle(m.material);
    raiderMesh = m;
  });
}
// The model has no skeleton, so the idle stance is a vertex shader: the
// chest and belly breathe, the arms hang from the shoulders and swing a
// little out of step, and the head turns slowly. Each raider takes its own
// phase from where it stands, so a row of them never moves in unison.
const raiderTime = { value: 0 };
function idle(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uIdle = raiderTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uIdle;
vec3 idlePose(vec3 p) {
  float phase = dot(modelMatrix[3].xz, vec2(1.7, 2.3));
  float t = uIdle + phase;
  // Breath: the torso widens and deepens, most at the belly.
  float torso = smoothstep(0.62, 0.95, p.y) * (1.0 - smoothstep(1.55, 1.8, p.y))
    * (1.0 - smoothstep(0.5, 0.66, abs(p.x)));
  float breath = sin(t * 2.1);
  p.xz *= 1.0 + torso * 0.022 * breath;
  p.y += torso * 0.012 * (breath + 1.0) * (p.y - 0.62);
  // Arms: rigid below the shoulder, swinging forward and back and a little
  // outward, each side out of step with the other.
  float side = sign(p.x);
  float arm = smoothstep(0.5, 0.66, abs(p.x)) * (1.0 - smoothstep(1.4, 1.62, p.y));
  float swing = arm * (0.07 * sin(t * 1.6 + side * 1.4) + 0.025 * sin(t * 3.3 + side));
  float spread = arm * side * 0.035 * (0.6 + 0.4 * sin(t * 2.1 + 0.6));
  vec2 yz = vec2(p.y - 1.5, p.z);
  p.y = 1.5 + yz.x * cos(swing) - yz.y * sin(swing);
  p.z = yz.x * sin(swing) + yz.y * cos(swing);
  vec2 xy = vec2(p.x - side * 0.6, p.y - 1.5);
  p.x = side * 0.6 + xy.x * cos(spread) - xy.y * sin(spread);
  p.y = 1.5 + xy.x * sin(spread) + xy.y * cos(spread);
  // Head and beard: a slow look around and a small nod.
  float head = smoothstep(1.72, 1.92, p.y);
  float look = head * 0.11 * sin(t * 0.7);
  float nod = head * 0.04 * sin(t * 1.3 + 1.0);
  p.xz = vec2(p.x * cos(look) + p.z * sin(look), -p.x * sin(look) + p.z * cos(look));
  vec2 hz = vec2(p.y - 1.85, p.z);
  p.y = mix(p.y, 1.85 + hz.x * cos(nod) - hz.y * sin(nod), head);
  p.z = mix(p.z, hz.x * sin(nod) + hz.y * cos(nod), head);
  return p;
}`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = idlePose(vec3(position));');
  };
  material.customProgramCacheKey = () => 'raider-idle';
}
function raider(g) {
  g.add(raiderMesh.clone());
}
function cannon(g) {
  for (const s of [-1, 1]) {
    const a = group(g, 0.74 * s, 0.64, 0);
    a.rotation.y = Math.PI / 2;
    ring(a, oak, 0, 0, 0, 0.56, 0.101);
    for (let i = 0; i < 6; i++) box(a, brass, 0, 0, 0, 1.1, 0.072, 0.097).rotation.z = (i * Math.PI) / 6;
    disc(a, lapis, 0, 0, 0, 0.19, 0.22, 10);
  }
  box(g, oak, 0, 0.68, 0, 1.41, 0.43, 1.54);
  const b = group(g, 0, 1.29, 0);
  b.rotation.x = 1.08;
  cyl(b, 0x38605a, 0, 0, 0, 0.38, 0.56, 2.16, 16);
  for (const y of [-0.89, -0.56, 0.58, 1.01]) {
    const radius = 0.52 - 0.084 * y;
    cyl(b, brass, 0, y, 0, radius, radius, 0.15, 16);
  }
  cyl(b, 0x1b1729, 0, 1.09, 0, 0.31, 0.31, 0.03, 16);
}
export function hazard(kind, wide = false) {
  const model = new T.Group(),
    g = group(model),
    w = wide ? 7.62 : 1.99;
  if (kind === 'raider') raider(g);
  else if (kind === 'cannon') cannon(g);
  else if (kind === 'drum') {
    cyl(g, ruby, 0, 0.5, 0, 0.79, 0.79, 0.81, 18);
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      const p = group(g, 0.786 * Math.sin(a), 0.5, 0.786 * Math.cos(a));
      p.rotation.y = a;
      box(p, lime, 0, 0, 0.012, 0.03, 0.82, 0.03).rotation.z = i % 2 ? 0.31 : -0.31;
    }
    for (const y of [0.12, 0.86]) cyl(g, brass, 0, y, 0, 0.84, 0.84, 0.098, 18);
    cyl(g, lime, 0, 0.92, 0, 0.77, 0.77, 0.032, 18);
  } else if (kind === 'gap') {
    for (const s of [-1, 1]) {
      box(g, oak, 0, -0.19, s * 1.64, 8, 0.39, 0.21);
      for (let j = -8; j <= 8; j++) {
        box(g, j % 2 ? brass : ruby, 0.46 * j, 0.026, 1.79 * s, 0.45, 0.04, 0.22);
        box(g, 0x804123, 0.46 * j, -0.065, s * 1.53, 0.38, 0.13, 0.35 + 0.12 * Math.cos(j * 18));
      }
    }
  } else if (kind === 'seal') {
    mosaic(g, 0, 0, 0, 0.47);
    ring(g, 0xffda70, 0, 0, 0, 0.59, 0.024);
    for (let i = 0; i < 8; i++)
      ball(
        g,
        0xffdb6f,
        0.59 * Math.sin((i * Math.PI) / 4),
        0.59 * Math.cos((i * Math.PI) / 4),
        0,
        0.055,
        0.055,
        0.055,
        6,
      );
  } else if (action(kind) === 'slide') overhead(g, kind, w);
  else if (kind === 'cart' || kind === 'trolley') cart(g, kind === 'trolley');
  else if (kind === 'barrel' || kind === 'roller') {
    cask(g, 0, 0, 0, wide ? 7.55 : 1.79, 0.44);
    if (wide)
      for (let j = -2; j <= 2; j++)
        cyl(g, ruby, j * 1.2, 0, 0, 0.458, 0.458, 0.21, 14).rotation.z = Math.PI / 2;
  } else if (kind === 'coffer') chest(g, 0, 0.49, 0, 1.02, true);
  else if (kind === 'freight' || kind === 'spices') {
    for (let i = 0; i < 3; i++) chest(g, 0, 0.48 + i * 0.95, 0, 1, kind === 'spices' && i !== 1);
    if (kind === 'spices')
      for (let i = -1; i <= 1; i++)
        cyl(g, [ruby, jade, 0xe69427][i + 1], i * 0.48, 3, 0, 0.23, 0.19, 0.45);
  } else if (kind === 'fountain') fountain(g);
  else if (kind === 'chimney' || kind === 'column') {
    for (let i = 0; i < 6; i++) {
      cyl(
        g,
        kind === 'chimney' ? 0xb35437 : 0x507281,
        0,
        0.29 + i * 0.56,
        0,
        0.75,
        0.74,
        0.55,
        kind === 'chimney' ? 8 : 16,
      );
      cyl(g, lime, 0, 0.54 + i * 0.56, 0, 0.78, 0.78, 0.07, 12);
    }
    plank(g, kind === 'chimney' ? 10 : 2, 0, 3.46, 0, 1.86, 0.32, 1.76);
    mosaic(g, 0, 1.64, 0.75, 0.51, 13);
  } else if (kind === 'cypress' || kind === 'planter') {
    plank(g, 2, 0, 0.32, 0, 1.78, 0.64, 1);
    box(g, brass, 0, 0.65, 0, 1.86, 0.085, 1.07);
    for (let i = -3; i <= 3; i++)
      ball(g, i % 2 ? 0xec4860 : 0xffbf2a, i * 0.24, 0.8, 0, 0.15, 0.17, 0.21, 8);
    if (kind === 'cypress') selvi(g, 0, 0.62, 0, 3.1, 0, 1.2);
  } else if (kind === 'tiles' || kind === 'rubble') {
    for (let i = 0; i < 4; i++)
      plank(
        g,
        kind === 'tiles' ? 10 : 11,
        Math.sin(i) * 0.07,
        0.13 + 0.26 * i,
        0,
        1.85 - 0.11 * i,
        0.25,
        1.15,
      ).rotation.y = Math.cos(i) * 0.09;
    for (const s of [-1, 1]) {
      box(g, ruby, s * 0.47, 0.54, 0, 0.135, 1.1, 1.34);
      box(g, brass, s * 0.47, 0.54, 0.685, 0.163, 0.19, 0.033);
    }
  } else throw Error(kind);
  if (kind !== 'raider') bake(g);
  if (kind !== 'gap' && kind !== 'seal') shadow(model, 0, 0, w + 0.45, 1.98, 0.68);
  return model;
}
export function animateHazard(model, o, time, dist, base) {
  const body = model.children[0];
  if (o.kind === 'raider') {
    // Planted on the ground, shifting his weight from foot to foot.
    raiderTime.value = time;
    body.rotation.z = 0.018 * Math.sin(time * 1.1 + o.lane * 2);
  }
  if (o.kind === 'barrel' || o.kind === 'roller') {
    body.position.y = 0.47;
    body.rotation.x = time * 4.7;
  }
  if (o.kind === 'seal') {
    body.rotation.y = 0.57 * Math.sin(time * 3);
    body.rotation.z = 0.13 * Math.cos(time * 3);
    model.position.y = base + o.height + 0.11 * Math.sin(time * 5);
  }
  if (o.kind === 'trolley') body.rotation.z = 0.038 * Math.sin(time * 12);
  if (o.kind === 'cargo' || o.kind === 'chain') body.rotation.x = 0.08 * Math.sin(time * 3);
  if (o.kind === 'portcullis') body.position.y = Math.min(2.4, Math.max(0, (o.at - dist - 16) * 0.32));
}
