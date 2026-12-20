import {
  T,
  place,
  group,
  mesh,
  box,
  cyl,
  ball,
  ring,
  disc,
  line,
  bake,
  shadow,
  glow,
  lathe,
  sun,
  texture,
} from './shapes.js';
import { LANE, randomStream, clamp } from './runner.js';
import { sky, cobbles, banner } from './art.js';
import { bazaar, harbor, pavement, corner } from './districts.js';
import { TILE } from './route.js';
import { slideDust } from './dust.js';
import { architecture, deck } from './architecture.js';
import { hazard, animateHazard } from './hazards.js';
import { action, laneAt, elevation, district, districts } from './journey.js';

const stone = 0xab8165,
  sand = 0xeac797,
  dark = 0x644255,
  roof = 0x305365,
  bronze = 0x542937,
  gold = 0xffb62f,
  ruby = 0xba202a;
function mosque(p, x, z, size, rnd) {
  const g = group(p, x, -2, z);
  g.scale.setScalar(size);
  box(g, stone, 0, 1, 0, 5, 4.6, 4.6);
  for (let k = -2; k <= 2; k++) box(g, 0xffc460, k, 2.2, 2.31, 0.34, 0.79, 0.03);
  for (const s of [-1, 1]) {
    const u = 3 * s;
    cyl(g, sand, u, 4, 0, 0.23, 0.35, 9, 10);
    cyl(g, roof, u, 9.51, 0, 0.012, 0.31, 2, 10);
    for (const y of [5.3, 7.3]) {
      cyl(g, stone, u, y, 0, 0.47, 0.24, 0.4, 12);
      cyl(g, sand, u, y + 0.24, 0, 0.47, 0.47, 0.18);
    }
    ball(g, gold, u, 10.6, 0, 0.078);
    ball(g, roof, 2 * s, 3, 1, 1.19, 1.19, 1.19, 14);
  }
  cyl(g, sand, 0, 3.5, 0, 2.15, 2.29, 0.8);
  ball(g, roof, 0, 3.85, 0, 2.15, 1.92, 2.15);
  cyl(g, gold, 0, 6.06, 0, 0.02, 0.098, 0.77, 8);
  ball(g, gold, 0, 6.24, 0, 0.121);
}
function arch(g, z) {
  for (let s of [-1, 1]) {
    const x = s * 4.23;
    box(g, stone, x, 2, z, 0.99, 5.2, 1.47);
    for (let y of [0.48, 3.11, 3.4, 6.87]) box(g, sand, x, y, z, 1.23, 0.22, 1.72);
    box(g, stone, x, 5.28, z, 1.15, 3.3, 1.46);
    cyl(g, roof, x, 7.1, z, 0.58, 0.96, 0.37, 8);
    ball(g, roof, x, 7.35, z, 0.61, 0.6, 0.61, 12);
    cyl(g, gold, x, 8, z, 0.02, 0.08, 0.64);
  }
  for (let k = -11; k <= 11; k++) {
    const a = (k * Math.PI) / 23;
    let u = group(g, Math.sin(a) * 4.25, 3.35 + Math.cos(a) * 4.25, z);
    u.rotation.z = -a;
    box(u, k % 2 ? stone : sand, 0, 0, 0, 0.59, 0.84, 1.4);
    box(u, dark, 0, -0.414, 0, 0.55, 0.091, 1.49);
    box(u, sand, 0, 0.4, 0, 0.65, 0.17, 1.61);
  }
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      let t = i / 12;
      pts.push([s * t * 3.85, 5.58 + t * t * 1.21, z + 0.71]);
      if (i % 2 === 0) ball(g, 0xffdb5f, ...pts[i], 0.102, 0.148, 0.102, 8);
    }
    line(g, bronze, 0.026, pts);
  }
  disc(g, ruby, 0, 7.57, z + 0.73, 0.57);
  ring(g, gold, 0, 7.57, z + 0.8, 0.55, 0.048);
  sun(g, gold, 0, 7.57, z + 0.83, 0.41);
}
function lantern(g, x, y, z) {
  cyl(g, bronze, x, y * 0.5, z, 0.051, 0.09, y, 8);
  cyl(g, bronze, x, 0.97, z, 0.17, 0.26, 0.66, 8);
  cyl(g, gold, x, 1.32, z, 0.141, 0.141, 0.1, 8);
  cyl(g, bronze, x, y - 0.33, z, 0.32, 0.12, 0.23, 6);
  cyl(g, 0xffec86, x, y, z, 0.264, 0.235, 0.56, 6);
  for (let i = 0; i < 6; i++)
    cyl(
      g,
      bronze,
      x + 0.25 * Math.sin((i * Math.PI) / 3),
      y,
      z + 0.25 * Math.cos((i * Math.PI) / 3),
      0.023,
      0.019,
      0.6,
      5,
    );
  cyl(g, bronze, x, y + 0.38, z, 0.07, 0.39, 0.28, 6);
  ball(g, gold, x, y + 0.57, z, 0.073, 0.143, 0.073, 10);
}
function segment(flags, k, district, material) {
  const root = new T.Group(),
    g = group(root),
    rnd = randomStream(k + 12);
  for (let s of [-1, 1]) {
    let x = s * 4.19;
    box(g, stone, x, -1.1, -6, 0.56, 3.82, 12);
    box(g, sand, x, 0.823, -6, 0.63, 0.132, 12);
    box(g, dark, x, 0.126, -6, 0.62, 0.12, 12);
    for (let j = 0; j < 6; j++) {
      let z = -2 * j - 0.5;
      box(g, stone, x, 0.977, z, 0.57, 0.21, 1.22);
      box(g, sand, x, 1.1, z, 0.63, 0.085, 1.23);
    }
    lantern(g, x, 2.79, -1.15);
    glow(root, 0xff891c, x, 2.79, -0.88, 2.2, 0.77);
    glow(root, 0xffdc65, x, 2.79, -0.88, 1.07, 0.93);
    if (district === 'quay' || district === 'open') continue;
    if (district === 'market') {
      bazaar(g, s);
      continue;
    }
    box(g, 0x483e4c, 10 * s, -2.27, -6, 11, 3.68, 12);
    for (let j = 0; j < 4; j++) {
      let a = (5.7 + rnd() * 4) * s,
        z = -rnd() * 12,
        h = 3.2 + rnd() * 6;
      cyl(g, bronze, a, 0, z, 0.1, 0.21, 3, 8);
      ball(g, 0x203e3b, a, -0.35, z, 1.17, 0.85, 1.28, 9);
      let tree = group(g, a, 0.5, z);
      tree.scale.set(0.64 + rnd() * 0.31, h, 0.77);
      lathe(
        tree,
        [0x173934, 0x1f4841, 0x234746, 0x183437][j],
        [
          [0, 0],
          [0.7, 0.06],
          [1, 0.23],
          [0.82, 0.51],
          [0.48, 0.76],
          [0, 1],
        ],
        1,
        9,
      );
    }
    if (k % 2 === 0) mosque(g, s * (12 + rnd() * 5), -7, 1.2 + rnd() * 0.97, rnd);
    else {
      for (let i = 0; i < 4; i++) {
        const a = s * (10 + rnd() * 3),
          z = -3 * i,
          h = rnd() * 3 + 2;
        box(g, stone, a, 0.16, z, 3, 2 * h, 3);
        cyl(g, 0x803543, a, h + 0.5, z, 0.72, 2.67, 1, 4).rotation.y = Math.PI / 4;
        for (let j = -1; j <= 1; j++) {
          box(g, 0xffbd64, a + j, h - 1, z + 1.54, 0.4, 0.79, 0.06);
          box(g, bronze, a - s * 1.51, h - 1, z + j, 0.1, 1, 0.62);
          box(g, 0xffb74c, a - s * 1.58, h - 1, z + j, 0.1, 0.85, 0.43);
        }
        box(g, bronze, a, h - 0.1, z, 3.26, 0.21, 3.26);
        box(g, bronze, a, h - 1.79, z, 3.17, 0.13, 3.17);
      }
    }
    if (k % 2 === 0) {
      const z = -4.05,
        X = s * 4.24;
      cyl(g, bronze, X, 3, z, 0.065, 0.087, 6, 8);
      ball(g, gold, X, 6.05, z, 0.121);
      box(g, gold, X - s * 0.584, 5.65, z, 1.64, 0.057, 0.057);
      mesh(root, new T.PlaneGeometry(1.17, 2.13), flags, X - s * 0.696, 4.54, z);
      for (let i = -2; i <= 2; i++)
        cyl(g, gold, X - s * 0.696 + i * 0.24, 3.39, z, 0.045, 0.015, 0.19, 6);
    }
  }
  if (district === 'quay') harbor(g, k % 2 === 0 ? 1 : -1, k);
  if (k === 2 && district !== 'open') arch(g, -1.4);
  bake(g);
  pavement(root, material, 0);
  return root;
}
function passage(id, k, material, gap) {
  const root = new T.Group(),
    g = group(root);
  architecture(g, id, k);
  for (const s of [-1, 1]) {
    const x = 4.08 * s;
    box(g, id === 3 ? roof : stone, x, -1.66, -6, 0.46, 3.3, 12);
    if (id === 1) {
      for (let j = 0; j < 4; j++) {
        cyl(g, bronze, x, 0.38, -j * 3, 0.121, 0.14, 1.76, 9);
        cyl(g, gold, x, 1.1, -j * 3, 0.14, 0.14, 0.14, 9);
        line(g, 0xa76a35, 0.05, [
          [x, 0.93, -j * 3],
          [x, 0.59, -j * 3 - 1.5],
          [x, 0.93, -j * 3 - 3],
        ]);
      }
      harbor(g, s, k);
    }
    if (id === 2 || id === 5 || id === 4) {
      box(g, id === 4 ? roof : sand, x, 0.24, -6, 0.48, 0.53, 12);
      box(g, bronze, x, 0.56, -6, 0.54, 0.08, 12);
    }
    if (id !== 0 && id !== 4) lantern(g, x, 2.86, -0.93);
    const inside = id === 0 || id === 4;
    const tint = id === 4 ? 0x56dbff : 0xffab46;
    glow(root, tint, inside ? 3.43 * s : x, inside ? 3.6 : 2.86, inside ? 0 : -0.72, 1.83, 0.8);
  }
  if ((id === 2 || id === 5) && k % 2 === 1) arch(g, -1.4);
  bake(g);
  const floor = deck(root, id, gap);
  bake(floor);
  if (!gap) {
    pavement(root, material, 0);
    root.getObjectByName('Pavement').position.y = -0.024;
  }
  return root;
}
function coin() {
  let g = new T.Group();
  disc(g, 0xef8706, 0, 0, 0, 0.324, 0.117, 20);
  for (const s of [-1, 1]) {
    disc(g, 0xffbc10, 0, 0, 0.061 * s, 0.279, 0.015, 18);
    ring(g, 0xffed61, 0, 0, 0.063 * s, 0.293, 0.031);
    box(g, 0xffed62, 0, 0, 0.087 * s, 0.22, 0.22, 0.044).rotation.z = Math.PI / 4;
  }
  bake(g);
  const m = g.children[0];
  const coins = new T.InstancedMesh(
    m.geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.3,
      metalness: 0.27,
      emissive: 0x713600,
    }),
    96,
  );
  coins.frustumCulled = false;
  return coins;
}
export function world(scene) {
  const dust = slideDust(scene);
  const skyMap = sky();
  skyMap.wrapS = T.MirroredRepeatWrapping;
  scene.background = skyMap;
  scene.fog = new T.FogExp2(0xffb982, 0.031);
  const hemi = new T.HemisphereLight(0xffefee, 0xb395c6, 1.55);
  scene.add(hemi);
  const key = place(scene, new T.DirectionalLight(0xffdfab, 2.16), -5, 9, 6);
  place(scene, new T.DirectionalLight(0xffa752, 3.1), 3, 5, -6);
  const material = new T.MeshStandardMaterial({ map: cobbles(), roughness: 0.94 });
  const water = texture(512, 512, (ctx, w, h) => {
    const rng = randomStream(127);
    ctx.fillStyle = '#226578';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1550; i++) {
      const x = rng() * w,
        y = rng() * h,
        r = 4 + rng() * 35;
      ctx.fillStyle = i % 13 === 0 ? '#ffdd9e90' : i % 2 ? '#85d1c448' : '#15365665';
      for (const dx of [-w, 0, w]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y, r, 1 + rng(), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  water.wrapS = water.wrapT = T.RepeatWrapping;
  water.repeat.set(12, 12);
  const sea = mesh(
    scene,
    new T.PlaneGeometry(260, 260),
    new T.MeshStandardMaterial({ map: water, roughness: 0.55 }),
    0,
    -2.84,
    0,
  );
  sea.rotation.x = -Math.PI / 2;
  const flags = new T.MeshBasicMaterial({ map: banner(), side: T.DoubleSide });
  const templates = new Map();
  for (const s of [-1, 1])
    for (const a of [Math.PI / 2, Math.PI / 4]) templates.set(s * a, corner(s * a, material, lantern));
  // Every road piece is built from its key, either on demand or ahead of
  // time while the loading screen is up.
  // The open pieces before the start and around the bends wear the floor of
  // the district they stand in, so the road never changes surface at a hard
  // line between them and the district's own pieces.
  function withDeck(root, id) {
    bake(deck(root, id, false));
    root.getObjectByName('Pavement').position.y = -0.024;
    return root;
  }
  function openSegment(k, id, flags, material) {
    const root = withDeck(segment(flags, k, 'open', material), id);
    root.getObjectByName('Pavement').position.y = -0.024;
    return root;
  }
  function build(key) {
    if (!templates.has(key)) {
      const [id, k, gap] = key.split('_');
      templates.set(
        key,
        key === 'bazaar'
          ? withDeck(segment(flags, 0, 'market', material), 0)
          : key.startsWith('open')
            ? openSegment(+key[4], +k, flags, material)
            : passage(+id, +k, material, gap === 'true'),
      );
    }
    return templates.get(key);
  }
  const blocks = Array.from({ length: 10 }, () => ({ cache: new Map() }));
  function block(slot, sim, index, local) {
    const at = index * TILE,
      k = ((index % 4) + 4) % 4;
    const bend = sim.route.turns.find((t) => t.at === at)?.bend;
    const near = sim.route.turns.some((t) => Math.abs(t.at - at) === TILE);
    const id = district(sim, at);
    const gap = sim.objects.some((o) => o.kind === 'gap' && o.at === at + 6);
    const entry = index === 0 && id === 0;
    const border = near || index < 0;
    const key = bend || (border ? 'open' + k + '_' + id : entry ? 'bazaar' : id + '_' + k + '_' + gap);
    if (key !== slot.key) {
      if (slot.mesh) scene.remove(slot.mesh);
      if (!slot.cache.has(key)) slot.cache.set(key, build(key).clone());
      slot.key = key;
      slot.mesh = place(scene, slot.cache.get(key));
      slot.mesh.matrixAutoUpdate = false;
    }
    const p = local(at);
    const y = elevation(sim, at),
      slope = (elevation(sim, at + TILE) - y) / TILE;
    const matrix = slot.mesh.matrix.makeRotationY(p.yaw);
    matrix.elements[9] = -slope;
    matrix.setPosition(p.x, y - local.floor, p.z);
    slot.mesh.matrixWorldNeedsUpdate = true;
  }
  const models = new Map();
  function prop(kind, wide) {
    const key = kind + (wide ? '_wide' : '');
    if (!models.has(key)) models.set(key, hazard(kind, wide));
    return models.get(key);
  }
  const pool = new Map(),
    coins = coin(),
    dummy = new T.Object3D();
  scene.add(coins);
  const sparks = Array.from({ length: 42 }, () => {
    let m = mesh(scene, new T.OctahedronGeometry(0.047), new T.MeshBasicMaterial({ color: 0xffe578 }));
    m.visible = false;
    return m;
  });
  let cur = 0;
  function burst(x, y, z, count, tint) {
    for (let i = 0; i < count; i++) {
      const s = sparks[cur++ % sparks.length];
      s.position.set(x, y, z);
      s.visible = true;
      s.life = 0.32 + Math.random() * 0.31;
      s.material.color.set(tint);
      s.velocity = new T.Vector3(
        (Math.random() - 0.5) * 3,
        Math.random() * 3.9,
        (Math.random() - 0.5) * 2,
      );
    }
  }
  // A single instanced draw for flying boards, broken slats and brass fittings.
  const shards = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.7 }),
    32,
  );
  shards.frustumCulled = false;
  shards.count = 0;
  // Create the colour attribute now so the first smash needs no new shader.
  shards.setColorAt(0, new T.Color());
  scene.add(shards);
  let pieces = [];
  function shatter(o, sim) {
    const tall = o.kind === 'freight' || o.kind === 'spices';
    const height = tall ? 1.45 : o.kind === 'cargo' ? 2.01 : 0.52;
    burst(o.lane * LANE, height, sim.distance - o.at, 16, 0xffb52f);
    pieces = Array.from({ length: tall ? 30 : 18 }, (_, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      shards.setColorAt(i, new T.Color([0xb66832, 0x764029, 0xd98a4d, 0xffcf66, 0x48222a][i % 5]));
      return {
        at: o.at,
        lane: o.lane,
        born: sim.time,
        from: sim.route,
        x: side * Math.random() * 0.62,
        y: height + (Math.random() - 0.5) * (tall ? 2.67 : 0.85),
        vx: side * (1.7 + Math.random() * 5.8),
        vy: 1.6 + Math.random() * 5.3,
        vz: -2 + Math.random() * 5,
        width: i % 5 === 3 ? 0.13 : 0.32 + Math.random() * 0.47,
        angle: Math.random() * Math.PI,
      };
    });
    shards.instanceColor.needsUpdate = true;
  }
  function scatter(sim, local) {
    shards.count = 0;
    for (const f of pieces) {
      const a = sim.time - f.born;
      if (sim.route !== f.from || a > 0.68) continue;
      const p = local(f.at, f.lane * LANE);
      const y = f.y + a * (f.vy - 12 * a);
      if (y < 0) continue;
      dummy.position.set(p.x + f.x + a * f.vx, y + elevation(sim, f.at) - local.floor, p.z + a * f.vz);
      dummy.rotation.set(f.angle + a * 9, p.yaw + a * f.vx, f.angle + 12 * a);
      dummy.scale.set(f.width, 0.105, 0.076).multiplyScalar(clamp((0.68 - a) * 5));
      dummy.updateMatrix();
      shards.setMatrixAt(shards.count++, dummy.matrix);
    }
    if (!shards.count) pieces = [];
    else shards.instanceMatrix.needsUpdate = true;
    dummy.scale.setScalar(1);
  }
  function draw(sim, t, dt, home, camera) {
    const pitch = -camera.rotation.x;
    const h = 0.76 * clamp(camera.fov / 65, 0.62, 1),
      w = Math.min(1, (h * camera.aspect) / 2);
    skyMap.repeat.set(w, h);
    const origin = sim.route.sample(sim.distance);
    sea.rotation.order = 'YXZ';
    sea.rotation.y = origin.yaw;
    water.offset.set(((origin.x / 260) * 12) % 1, ((-origin.z / 260) * 12 + t * 0.018) % 1);
    skyMap.offset.set(
      0.5 - w * 0.5 + origin.yaw / (2 * Math.PI),
      0.5 - h * (0.5 + Math.tan(pitch) / 2 / Math.tan((camera.fov * Math.PI) / 360)),
    );
    const dist = sim.distance;
    const local = sim.route.frame(dist);
    local.floor = elevation(sim, dist);
    dust(sim, local, dt, camera);
    scatter(sim, local);
    sea.position.y = -3.3 - local.floor;
    const idNow = district(sim, dist);
    const mist = 1 - Math.exp(-dt * 2);
    scene.fog.color.lerp(new T.Color(districts[idNow].fog), mist);
    scene.fog.density += ((idNow === 4 ? 0.046 : 0.026) - scene.fog.density) * mist;
    hemi.intensity += ((idNow === 4 ? 1.02 : 1.63) - hemi.intensity) * mist;
    const first = Math.floor((dist - 10) / TILE);
    for (let i = 0; i < blocks.length; i++) {
      const index = first + i;
      block(blocks[(index + blocks.length) % blocks.length], sim, index, local);
    }
    for (let [o, m] of pool)
      if (o.taken || !sim.objects.includes(o) || o.at < dist - 6) {
        scene.remove(m);
        pool.delete(o);
      }
    let id = 0;
    for (const o of sim.objects) {
      const dz = dist - o.at;
      if (dz > 6 || dz < -74 || o.taken) continue;
      const { x, z, yaw } = local(o.at, laneAt(o, dist) * LANE);
      const base = elevation(sim, o.at) - local.floor;
      if (o.kind === 'coin') {
        if (dz > 1.15 || (home > 0.01 && z > -5)) continue;
        dummy.position.set(x, base + o.height + 0.065 * Math.cos(t * 3 + o.at), z);
        dummy.rotation.set(0.08, 2.55 * t + 0.21 * o.at, 0.07);
        dummy.updateMatrix();
        coins.setMatrixAt(id++, dummy.matrix);
      } else {
        if (!pool.has(o)) pool.set(o, place(scene, prop(o.kind, o.wide).clone()));
        const model = pool.get(o);
        model.rotation.y = yaw;
        model.position.set(x, base, z);
        animateHazard(model, o, t, dist, base);
        // Clear the chase camera as soon as an overhead cover passes the runner.
        model.visible =
          dz < (action(o.kind) === 'slide' ? 1.16 : action(o.kind) === 'dodge' ? 1.82 : 5.7);
        if (o.launched !== undefined) {
          const a = sim.time - o.launched;
          model.position.x += o.dir * a * 11;
          model.position.z -= a * 5;
          model.position.y += a * (10 - 12 * a);
          model.rotation.z = -o.dir * a * 8;
          model.rotation.y += a * 14;
          model.visible = a < 0.68;
          model.children[1].visible = false;
        }
      }
    }
    coins.count = id;
    coins.instanceMatrix.needsUpdate = true;
    for (const s of sparks)
      if (s.visible) {
        s.position.addScaledVector(s.velocity, dt);
        s.velocity.y -= 6 * dt;
        s.life -= dt;
        s.scale.setScalar(Math.max(0, s.life * 2.5));
        s.visible = s.life > 0;
      }
  }
  // Loading work, one job per district so the loading bar can follow it.
  function stock() {
    const jobs = districts.map((d, id) => ({
      label: d.name,
      run() {
        for (let k = 0; k < 4; k++) {
          for (const gap of [false, true]) build(id + '_' + k + '_' + gap);
          build('open' + k + '_' + id);
        }
        for (const kind of [d.low, d.high, d.solid]) prop(kind, false);
        if (d.high !== 'cargo') prop(d.high, true);
      },
    }));
    jobs.unshift({
      label: 'Yollar',
      run() {
        build('bazaar');
        for (const kind of ['raider', 'cannon', 'drum', 'trolley', 'seal']) prop(kind, false);
        for (const kind of ['gap', 'roller']) prop(kind, true);
      },
    });
    return jobs;
  }
  // Draw every model, effect and texture once while the loading screen
  // covers the canvas. The GPU then compiles each shader variant and
  // uploads all geometry and images before the first run, not during it.
  async function warm(renderer, camera) {
    const stage = new T.Group();
    for (const t of templates.values()) stage.add(t);
    for (const m of models.values()) stage.add(m);
    scene.add(stage);
    const saved = [];
    scene.traverse((o) => {
      saved.push([o, o.visible, o.frustumCulled, o.count]);
      o.visible = true;
      o.frustumCulled = false;
      if (o.isInstancedMesh && !o.count) o.count = 1;
    });
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    // Reading a pixel waits until the GPU has finished all of that work.
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const [o, visible, culled, count] of saved) {
      o.visible = visible;
      o.frustumCulled = culled;
      if (o.isInstancedMesh) o.count = count;
    }
    stage.clear();
    scene.remove(stage);
  }
  return { draw, burst, shatter, stock, warm };
}
