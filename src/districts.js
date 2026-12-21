import { T, box, cyl, ball, group, line, lathe, mesh, bake, ring, texture } from './shapes.js';
import { arc, TILE } from './route.js';
import { fabric, panel } from './ornament.js';

const gold = 0xffba44,
  cream = 0xffdf9b,
  red = 0xb12135,
  teal = 0x167575,
  wood = 0x693236,
  tile = 0x375069;
function jug(p, x, y, z, h) {
  const g = group(p, x, y, z);
  g.scale.setScalar(h);
  lathe(
    g,
    0xc96633,
    [
      [0, 0],
      [0.24, 0],
      [0.36, 0.19],
      [0.38, 0.45],
      [0.32, 0.6],
      [0.14, 0.75],
      [0.13, 0.91],
      [0.19, 0.97],
      [0.18, 1],
      [0.1, 1],
      [0.1, 0.82],
    ],
    1,
    14,
  );
  cyl(g, gold, 0, 0.48, 0, 0.38, 0.39, 0.06);
  cyl(g, gold, 0, 0.98, 0, 0.19, 0.2, 0.04);
  ring(g, 0xb05328, 0.24, 0.68, 0, 0.16, 0.038);
}
export function bazaar(g, s) {
  // The counters sit on the road margin at |x|=3.22, outside the running lanes.
  const f = group(g, 5.2 * s, 0, -6);
  f.rotation.y = -s * Math.PI / 2;
  box(f, wood, 0, -1.02, -0.32, 7, 2, 3.44);
  box(f, 0xc5835a, 0, 2, -1.48, 6, 4, 0.38);
  for (let x of [-2.86, 0, 2.86]) {
    cyl(f, wood, x, 1.95, 1.65, 0.075, 0.1, 4.15, 8);
    cyl(f, gold, x, 3.5, 1.65, 0.12, 0.12, 0.18, 8);
    ball(f, gold, x, 4.16, 1.65, 0.12, 0.17, 0.12, 8);
  }
  for (let j = -7; j <= 7; j++) {
    const col = j % 2 ? cream : s > 0 ? red : teal,
      x = j * 0.42;
    box(f, col, x, 4.23, 0.36, 0.426, 0.11, 4.12).rotation.x = 0.26;
    box(f, col, x, 3.55, 2.34, 0.42, 0.35, 0.08);
    ball(f, col, x, 3.39, 2.34, 0.21, 0.22, 0.045, 8);
  }
  box(f, wood, 0, 0.61, 1.19, 5.84, 1.22, 1.5);
  for (const y of [0.24, 1.06, 1.24]) box(f, 0xdc8850, 0, y, 1.19, 5.93, 0.11, 1.58);
  for (let i = -2; i <= 2; i++) {
    if (Math.abs(i) === 2) {
      jug(f, 1.12 * i, 1.29, 1.42, 1.28);
      continue;
    }
    const fruit = [0xeb421f, 0xffb416, 0x96b734][i + 1];
    cyl(f, 0xc88442, 1.1 * i, 1.49, 1.36, 0.53, 0.38, 0.44, 12);
    cyl(f, cream, 1.1 * i, 1.66, 1.36, 0.55, 0.54, 0.055, 12);
    for (let j = 0; j < 10; j++) {
      const r = j < 7 ? 0.37 : 0.14,
        a = (j * 2 * Math.PI) / (j < 7 ? 7 : 3);
      ball(
        f,
        fruit,
        i * 1.1 + Math.sin(a) * r,
        j < 7 ? 1.78 : 1.99,
        1.36 + Math.cos(a) * r,
        0.17,
        0.18,
        0.17,
        7,
      );
    }
  }
  for (let i = -2; i <= 2; i++) {
    const col = i % 2 ? red : teal;
    box(f, col, i * 1.12, 2.36, -1.18, 1.06, 2.72, 0.1);
    box(f, gold, i * 1.12, 2.64, -1.1, 0.65, 0.65, 0.035).rotation.z = Math.PI / 4;
    box(f, col, i * 1.12, 2.64, -1.07, 0.46, 0.46, 0.035).rotation.z = Math.PI / 4;
  }
}
function tower(g, x, z) {
  const f = group(g, x, -2.8, z);
  cyl(f, 0x815558, 0, 0.65, 0, 4, 4.6, 1.3, 12);
  cyl(f, 0xd39569, 0, 5.64, 0, 2.08, 2.77, 9, 12);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6,
      b = group(f);
    b.rotation.y = a;
    box(b, wood, 0, 7.7, 2.21, 0.6, 1.46, 0.15);
    box(b, 0xffb339, 0, 7.7, 2.3, 0.37, 1.24, 0.05);
    panel(b, 15, 0, 7.7, 2.33, 0.35, 1.21);
    box(b, wood, 0, 11, 2.58, 0.16, 2.5, 0.19);
    box(b, cream, 0, 10.51, 2.6, 1.37, 0.16, 0.15);
  }
  for (const y of [3.6, 6.26, 9.47, 10.1, 12.13])
    cyl(f, y < 9 ? cream : wood, 0, y, 0, y < 9 ? 2.72 : 3.14, y < 9 ? 2.72 : 3.14, 0.21, 12);
  cyl(f, 0xffb148, 0, 11, 0, 1.4, 1.4, 2.4, 12);
  cyl(f, tile, 0, 14.13, 0, 0.05, 3.38, 4.1, 12);
  cyl(f, gold, 0, 16.83, 0, 0.047, 0.1, 2.24);
  box(f, red, 0.89, 17.15, 0, 1.8, 0.94, 0.07);
  ball(f, gold, 0, 17.95, 0, 0.17);
}
export function boat(g, x, z, s) {
  const h = group(g, x, -2.77, z);
  h.rotation.y = s * 0.69;
  const hull = group(h);
  hull.scale.set(1.62, 1, 4.15);
  lathe(
    hull,
    wood,
    [
      [0, -0.3],
      [0.64, 0.15],
      [1, 1],
      [0.83, 1.11],
      [0, 1.11],
    ],
    1,
    18,
  );
  cyl(hull, gold, 0, 1, 0, 1, 1, 0.096, 18);
  cyl(h, wood, 0, 4.35, 0, 0.075, 0.125, 8.7, 9);
  // One continuous cloth pattern, tapered by cropping the outer stripes.
  // Shared edges and the apex get identical UVs on every panel.
  const positions = [],
    uv = [];
  for (let j = 0; j < 7; j++) {
    for (const u of [j / 7, (j + 1) / 7]) {
      positions.push(0.15 + Math.sin(Math.PI * u) * 0.75, 1.55, -3.55 * u - 0.13);
      uv.push(0.03 + 0.5 * u, 0.115);
    }
    positions.push(0.15, 7.95, -0.13);
    uv.push(0.03, 0.99);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  fabric(h, geo, 3);
  box(h, red, 0, 8.25, 0.88, 0.055, 0.72, 1.82);
  line(h, wood, 0.032, [
    [0, 8, 0],
    [0, 4, 1.74],
    [0, 1.15, 3.74],
  ]);
  for (let k = 0; k < 6; k++)
    box(h, 0xffdc9d, (k % 2 ? 1 : -1) * (1.5 + k * 0.19), 0.06, (k - 3) * 1.4, 0.075, 0.035, 1.25);
  return h;
}
export function harbor(g, s, k, floating) {
  if (k % 2 === 0) tower(g, -s * 16, -6);
  const vessel = boat(floating || g, s * (10 + k * 0.7), -5, s);
  if (floating) {
    vessel.name = 'Sailboat';
    bake(vessel);
  }
  for (let i = 0; i < 4; i++) {
    const z = -1 - i * 3;
    cyl(g, wood, s * 4.7, -1, z, 0.19, 0.24, 3.9, 9);
    cyl(g, cream, s * 4.7, 0.78, z, 0.24, 0.24, 0.21, 9);
  }
}
export function pavement(parent, material, bend) {
  const geo = new T.PlaneGeometry(8.06, TILE, 1, bend ? 48 : 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = arc(pos.getY(i) + TILE / 2, bend, pos.getX(i));
    pos.setXYZ(i, p.x, 0, p.z);
  }
  geo.computeVertexNormals();
  mesh(parent, geo, material).name = 'Pavement';
}
// Enamel waymark. The gilt open chevron is the brightest part in every
// light. Mirror the front UVs for left bends, keeping one material per tile.
const enamel = texture(320, 352, (c,w,h) => {
  const varnish=c.createLinearGradient(0,0,0,h);
  for(const [at,tint] of [[0,'#b83631'],[.46,'#8c121f'],[1,'#480d24']])varnish.addColorStop(at,tint);
  c.fillStyle=varnish;
  c.fillRect(0,0,w,h);
  c.lineWidth=2;
  c.strokeStyle='#ffc37224';
  for(let row=-1;row<10;row++){
    for(let col=0;col<8;col++){
      const x=col*48+row%2*24,y=row*42;
      c.beginPath();
      c.moveTo(x,y-22); c.quadraticCurveTo(x+33,y,x,y+22);
      c.quadraticCurveTo(x-33,y,x,y-22); c.stroke();
    }
  }
  c.fillStyle='#faca69';
  c.strokeStyle='#ffd88a';
  c.strokeRect(8,8,w-16,h-16);
  for(const x of [15,w-15])for(const y of [15,h-15]){
    c.save(); c.translate(x,y); c.rotate(Math.PI/4);
    c.fillRect(-9,-9,18,18); c.rotate(Math.PI/4);
    c.fillRect(-9,-9,18,18);
    c.fillStyle='#762335'; c.fillRect(-4,-4,8,8); c.restore();
  }
  const yellow=c.createLinearGradient(0,62,0,306);
  yellow.addColorStop(0,'#ffde79');
  yellow.addColorStop(.4,'#fff9ce');
  yellow.addColorStop(1,'#ffb733');
  c.fillStyle=yellow;
  c.lineWidth=8; c.lineJoin='round'; c.strokeStyle='#55221e';
  c.shadowBlur=18; c.shadowColor='#400a20'; c.shadowOffsetY=9;
  c.beginPath();
  for(const [x,y] of [[108,38],[259,176],[108,314],[56,262],[153,176],[56,90]])c.lineTo(x,y);
  c.closePath();
  c.stroke(); c.fill();
  c.shadowBlur=0; c.shadowOffsetY=0;
  c.strokeStyle='#ffe893'; c.lineWidth=3; c.stroke();
});
const sign = new T.MeshStandardMaterial({
  map:enamel, emissiveMap:enamel, emissive:0xffebc8, emissiveIntensity:.69, roughness:.53,
});

export function turnSigns(root, bend) {
  const g = group(root), dir = Math.sign(bend);
  function mount(d, x) {
    const p = arc(d, bend, x);
    const part = group(g, p.x, 0, p.z);
    part.rotation.y = -p.yaw;
    return part;
  }
  for (const d of [3, 6.1, 9.2]) {
    const u = mount(d, -dir * 3.33);
    u.rotation.y += dir * 1.08;
    cyl(u, wood, 0, 1.25, 0, .082, .12, 2.5, 8);
    for(const y of [.32,1.46,1.6]) cyl(u,gold,0,y,0,.142,.142,.095,8);
    box(u, wood, 0, 2.51, 0, 1.55, 1.7, .16);
    box(u, gold, 0, 2.51, .091, 1.57, 1.72, .056);
    const face = new T.PlaneGeometry(1.49,1.64);
    const uv=face.attributes.uv;
    if(dir<0) for(let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
    mesh(u,face,sign,0,2.51,.123);
    box(u, gold, 0, 3.39, 0, 1.68,.087,.28);
    cyl(u, gold, 0,3.57,0,.012,.16,.29,7);
    ball(u, gold, 0,3.51,0,.141,.13,.141,8);
  }
  bake(g);
}
