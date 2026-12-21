import { makeAkce } from './akce.js';
import { craft, animateCraft } from './crafts.js';
import { finishGate } from './finish-art.js';
import { insignia } from './insignia-art.js';
import { touchDevice } from './graphics.js';
import {
  T,
  withSceneryDetail,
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
import { followSun, lightActor, lightTile } from './sunlight.js';
import { palmPickup } from './charge-shot.js';
import { makeContactFlashes } from './slap-impact.js';
import { LANE, randomStream, clamp } from './runner.js';
import { makeWake } from './wake.js';
import { makeBreeze } from './breeze.js';
import { landmark, waterway, stirFlags } from './istanbul.js';
import { powerFX } from './power-fx.js';
import { sight } from './powers.js';
import { createScenery, usesBackdrop } from './artwork.js';
import { cobbles, banner } from './art.js';
import { bazaar, harbor, pavement, turnSigns } from './districts.js';
import { TILE } from './route.js';
import { bendArchitecture, mountOnBend } from './curves.js';
import { slideDust } from './dust.js';
import { architecture, deck, bendDeck } from './architecture.js';
import { hazard, animateHazard } from './hazards.js';
import { takeEnemy, returnEnemy, poseEnemy, warmEnemies } from './enemies.js';
import { takeVendor, returnVendor, poseVendor, vendorTemplate } from './vendor.js';
import { specials, trial, animateTrial, shopkeeper } from './trials.js';
import { action, landmarks, laneAt, elevation, district, districts } from './journey.js';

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
function segment(flags, k, district) {
  const root = new T.Group(),
    g = group(root),
    rnd = randomStream(k + 12);
  for (let s of [-1, 1]) {
    let x = s * 4.19;
    if (district === 'market') {
      bazaar(g, s);
      // Leave the shop fronts open to the street. Return the parapet at both ends.
      for (const z of [-1.25, -10.75]) {
        box(g, stone, x, -1.1, z, 0.72, 3.82, 2.5);
        box(g, sand, x, 0.823, z, 0.76, 0.132, 2.5);
      }
      lantern(g, x, 2.79, -1.15);
      glow(root, 0xffdc65, x, 2.79, -0.88, 1.07, 0.93);
      continue;
    }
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
  return root;
}
function passage(id, k, bend = 0, far = false) {
  const root = new T.Group(),
    g = group(root);
  architecture(g, id, k, bend, far);
  if (id >= 6) landmark(root, g, id, k, bend);
  for (const s of [-1, 1]) {
    const x = 4.08 * s;
    if (id === 0) shopkeeper(root, s, k);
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
      if (!bend) harbor(g, s, k, root);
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
  if (bend) {
    bendArchitecture(g, bend);
    for (const prop of root.children) {
      if (prop === g) continue;
      mountOnBend(prop, bend);
      if (prop.name === 'Trader') prop.userData.facing = prop.rotation.y;
    }
    turnSigns(root, bend);
  }
  return root;
}
export function world(scene, extras) {
  const scenery = createScenery(scene);
  const arrival = finishGate(scene);
  const powers = powerFX(scene);
  const dust = slideDust(scene);
  const wake = makeWake(scene);
  const breeze = makeBreeze(scene);
  scene.fog = new T.FogExp2(0xffb982, 0.031);
  const hemi = new T.HemisphereLight(0xffefee, 0xb395c6, 1.55);
  scene.add(hemi);
  const key = place(scene, new T.DirectionalLight(0xffdfab, 2.16), -5, 9, 6);
  const rim = place(scene, new T.DirectionalLight(0xffa752, 3.1), 3, 5, -6);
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
  sea.material.transparent = true;
  // Let the distant painted sea fade into crossing wave trains.
  // Dampen warm highlights when the sky clouds over.
  const swellTime = {value:0}, sunlit = {value:1};
  sea.material.onBeforeCompile = (shader) => {
    shader.uniforms.swellTime=swellTime;
    shader.uniforms.sunlit=sunlit;
    shader.fragmentShader = 'uniform float swellTime, sunlit;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float range = length(vViewPosition);
      diffuseColor.a *= 1.0 - smoothstep(12.0,27.0,range);
      if(range < 27.){
        vec2 current=vMapUv*vec2(1.72,-2.45)+swellTime*vec2(.017,.066);
        vec3 crossWave=texture2D(map, current).rgb;
        float crest=smoothstep(.235,.65,crossWave.g+diffuseColor.r);
        float trough=smoothstep(.17,.41,crossWave.b);
        float spark=smoothstep(.23,.83,crossWave.r+diffuseColor.r);
        float glint=1.-smoothstep(.01,.33,abs(vViewPosition.x/range+.37+.09*(crest-.5)));
        outgoingLight *= .84+.21*trough+.18*crest;
        outgoingLight += sunlit*((.18+.83*glint)*spark*vec3(.9,.62,.28)+crest*vec3(.007,.046,.061));
      }
      #include <opaque_fragment>`,
    );
  };
  const flags = new T.MeshBasicMaterial({ map: banner(), side: T.DoubleSide });
  const extraDraw = extras?.create(scene, { hemi, key, rim, sea });
  const sunLight = followSun(scene, key);
  sea.receiveShadow = true;
  const templates = new Map();
  let compact = false;
  let preparedZone = -1;
  const bends = [-Math.PI / 2, -Math.PI / 4, Math.PI / 4, Math.PI / 2];
  // Only the suspension cables have to match a specific phase of a four-tile span.
  function turnKey(id, bend, k) {
    return ['turn', id, id === 7 ? k : 1, bend].join('_');
  }
  // Straight tiles with a broken floor use the same buildings as their
  // intact neighbours. Reuse immutable geometry, not the animated instances.
  const decks = new Map();
  const approaches = segment(flags, 3, 'open');
  function withDeck(root, id, gap = false, bend = 0) {
    const key = [id, gap, bend].join('_');
    if (!decks.has(key)) {
      const holder = new T.Group();
      const floor = deck(holder, id, gap, bend);
      if (id === 4) waterway(floor, gap);
      bake(floor);
      if (bend) bendDeck(floor, bend);
      if (!gap) {
        pavement(holder, material, bend);
        holder.getObjectByName('Pavement').position.y = -0.024;
      }
      decks.set(key, holder);
    }
    for (const part of decks.get(key).children) root.add(part.clone());
    return root;
  }
  function build(key) {
    if (!templates.has(key)) {
      withSceneryDetail(compact || key.startsWith('distant_'), () => {
        const [type, id, phase, variant] = key.split('_');
        let root;
        if (key === 'bazaar') root = withDeck(segment(flags, 0, 'market'), 0);
        else if (type === 'turn') root = withDeck(passage(+id, +phase, +variant), +id, false, +variant);
        else if (type === 'open') root = withDeck(approaches.clone(), +id);
        else if (variant === 'true') {
          const intact = build(type + '_' + id + '_' + phase + '_false');
          root = new T.Group();
          for (const part of intact.children)
            if (part.name !== 'Deck' && part.name !== 'Pavement') root.add(part.clone());
          withDeck(root, +id, true);
        } else root = withDeck(passage(+id, +phase, 0, type === 'distant'), +id);
        templates.set(key, root);
      });
    }
    return templates.get(key);
  }
  const blocks = Array.from({ length: 21 }, () => ({ cache: new Map() }));
  const gapCenters = new Set(), liveProps = new Set();
  const fogColours = districts.map(d => new T.Color(d.fog));
  function block(slot, sim, index, local, time) {
    const at = index * TILE,
      k = ((index % 4) + 4) % 4;
    const bend = sim.route.turns.find((t) => t.at === at)?.bend;
    const id = district(sim, at);
    const gap = gapCenters.has(at + TILE / 2);
    const entry = index === 0 && id === 0;
    const key = bend
      ? turnKey(id, bend, k)
      : index < 0
        ? 'open_' + id
        : entry
          ? 'bazaar'
          : (id === 5 && at - sim.distance > 32 ? 'distant_' : 'road_') + id + '_' + k + '_' + gap;
    if (key !== slot.key) {
      if (slot.mesh) scene.remove(slot.mesh);
      if (!slot.cache.has(key)) slot.cache.set(key, lightTile(build(key).clone()));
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
    if (id === 1 || id === 0 || id >= 7)
      for (const prop of slot.mesh.children) {
        const phase = time * 1.35 + index + prop.position.x;
        if (prop.name === 'Landmark') {
          prop.visible = index % 12 === 3;
          prop.position.y = -y;
          if(prop.visible && id===9)prop.getObjectByName('Beacon').rotation.y = -.45 + .86*Math.sin(time*1.18);
        } else if (prop.name === 'Crane') {
          prop.getObjectByName('QuaySwing').rotation.x = 0.245 * Math.sin(time * 1.67 + index * 1.21);
        } else if (prop.name === 'Trader') {
          const facing = prop.userData.facing ?? -Math.sign(prop.position.x) * 1.2;
          prop.rotation.y = facing + 0.26 * Math.cos(phase);
          prop.rotation.z = 0.046 * Math.sin(phase * 2);
        } else if (prop.name === 'Sailboat') {
          prop.position.y = -3.27 - y + 0.115 * Math.sin(phase);
          prop.position.z = -5 + 1.06 * Math.cos(phase * 0.42);
          prop.rotation.z = 0.065 * Math.sin(phase + 0.7);
        }
        if (prop.name === 'Sailboat' || prop.name === 'Landmark') {
          // Cancel only the deck's rise. Otherwise the hull is lifted and
          // tilted by each ramp even though the sea stays level.
          prop.matrixAutoUpdate=false;
          prop.updateMatrix();
          const e=prop.matrix.elements;
          for(let i=1;i<16;i+=4)e[i]+=slope*e[i+1];
        }
      }
  }
  // Never hide a complete crate as soon as the player passes it. Screen-door
  // only the fragments between the follow camera and the runner. Keep the
  // painted shader and share one material across all copies of a prop.
  const cameraDepth = { value: 0 },
    heroScreen = { value: new T.Vector2() },
    heroMetres = { value: new T.Vector2() };
  const passageMaterials = new WeakMap();
  function passageMaterial(base) {
    if (passageMaterials.has(base)) return passageMaterials.get(base);
    const m = base.clone();
    m.customProgramCacheKey = () => 'passage_' + base.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      base.onBeforeCompile(shader, renderer);
      shader.uniforms.runnerDepth = cameraDepth;
      shader.uniforms.runnerScreen = heroScreen;
      shader.uniforms.heroMetres = heroMetres;
      shader.vertexShader =
        'varying vec4 vPass;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vPass = gl_Position;
      `,
        );
      shader.fragmentShader =
        'varying vec4 vPass; uniform float runnerDepth; uniform vec2 runnerScreen, heroMetres;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        float behind = runnerDepth - vPass.w;
        if (runnerDepth > 0. && behind > .04) {
          // Size the aperture in the runner's plane. A portrait viewport
          // and a wide monitor should expose the same part of his body.
          vec2 rel = (vPass.xy/vPass.w-runnerScreen)*heroMetres;
          float veil = 1.-smoothstep(.77,1.44,length(rel*vec2(1.,.60)));
          float fade = max(1.-smoothstep(1.2,2.65,vPass.w),veil*smoothstep(.04,1.22,behind)*.973);
          float seed = fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
          if (seed < fade) discard;
        }
      `,
        );
    };
    passageMaterials.set(base, m);
    return m;
  }
  const models = new Map();
  function prop(kind, wide) {
    const key = kind + (wide ? '_wide' : '');
    if (!models.has(key)) {
      const model = kind === 'palm' ? palmPickup() : (craft(kind) ?? trial(kind) ?? hazard(kind, wide));
      // Low chests and carts naturally pass below the lens. Keep their
      // painted finish completely opaque, including right under the player.
      if (action(kind) !== 'jump' && kind !== 'seal' && kind !== 'palm')
        model.traverse((o) => {
          if (!o.isMesh) return;
          o.material = Array.isArray(o.material)
            ? o.material.map(passageMaterial)
            : passageMaterial(o.material);
        });
      models.set(key, model);
    }
    return models.get(key);
  }
  const pool = new Map(),
    contacts = makeContactFlashes(scene),
    { coins, quality: coinDetail } = makeAkce(),
    screenPoint = new T.Vector3(),
    dummy = new T.Object3D();
  lightActor(coins);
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
  const shardSource = new T.Group();
  box(shardSource, 0x976134, 0, 0, 0, 1, 1, 1);
  bake(shardSource);
  const shard = shardSource.children[0];
  const shards = new T.InstancedMesh(shard.geometry, shard.material, 32);
  shard.geometry.getAttribute('color').array.fill(1);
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
  // Tile clones share the baked buffers. Drop references and release each
  // buffer once, leaving shared materials, textures and obstacle pools intact.
  function releaseTiles() {
    for (const slot of blocks) {
      if (slot.mesh) scene.remove(slot.mesh);
      slot.cache.clear();
      slot.mesh = slot.key = null;
    }
    const resources = new Set();
    for (const root of templates.values())
      root.traverse((o) => {
        if (o.isMesh) resources.add(o.geometry);
        // Lamps share their texture and sprite geometry, but own their materials.
        if (o.isSprite) resources.add(o.material);
      });
    for (const resource of resources) resource.dispose();
    templates.clear();
    decks.clear();
    preparedZone = -1;
  }
  function quality(profile) {
    if (compact !== profile.compact) {
      compact = profile.compact;
      coinDetail(compact);
      // Preserve the frozen road under the pause menu until draw can replace it.
      preparedZone = -1;
    }
    const shadow = key.shadow;
    if (shadow.mapSize.x !== profile.shadow) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.set(profile.shadow, profile.shadow);
    }
  }
  function draw(sim, t, dt, home, camera) {
    camera.updateMatrixWorld();
    const origin = sim.route.sample(sim.distance);
    sea.rotation.order = 'YXZ';
    sea.rotation.y = origin.yaw;
    swellTime.value = t;
    sunlit.value = !sim.weather || sim.weather === 'sunset' || sim.weather === 'noon' ? 1 : sim.weather === 'dawn' ? .6 : .04;
    water.offset.set(((origin.x / 260) * 12) % 1, ((-origin.z / 260) * 12 + t * 0.018) % 1);
    const dist = sim.distance;
    const local = sim.route.frame(dist);
    local.floor = elevation(sim, dist);
    arrival(sim, local, t, home);
    powers(sim, local,camera);
    wake(sim, local, t, home);
    dust(sim, local, dt, camera);
    scatter(sim, local);
    sea.position.y = -3.3 - local.floor;
    const idNow = district(sim, dist);
    stirFlags(t);
    breeze(sim,local,t,idNow,compact);
    if (preparedZone !== 'all' && preparedZone !== idNow) {
      releaseTiles();
      for (const job of stock(idNow, true)) job.run();
    }
    sea.visible = idNow === 1 || idNow === 4 || idNow >= 7;
    const panorama = scenery(idNow, camera, origin.yaw - camera.rotation.y, home);
    // Never expose the purple shoreline at the far end of a vaulted hall.
    // Keep the outdoor skyline visible between the stalls at the market entrance.
    const indoors = idNow === 4 || (idNow === 0 && dist > TILE + camera.position.z);
    scene.background = indoors && !home ? scene.fog.color : panorama;
    const mist = 1 - Math.exp(-dt * 2);
    scene.fog.color.lerp(fogColours[idNow], mist);
    const visible = sight(sim.speed);
    const density = Math.min(idNow === 4 ? 0.046 : 0.026, 1.3 / Math.max(1, sim.speed));
    scene.fog.density += (density - scene.fog.density) * mist;
    hemi.intensity += ((idNow === 4 ? 1.02 : 1.63) - hemi.intensity) * mist;
    screenPoint
      .set(sim.x, sim.y + sim.branchHeight + (sim.slide ? 0.86 : 1.44), 0)
      .applyMatrix4(camera.matrixWorldInverse);
    cameraDepth.value = home ? 0 : -screenPoint.z;
    screenPoint.applyMatrix4(camera.projectionMatrix);
    heroScreen.value.set(screenPoint.x, screenPoint.y);
    const projection = camera.projectionMatrix.elements;
    const heroDistance = cameraDepth.value/(1 + sim.powers.growth*.65);
    heroMetres.value.set(heroDistance/projection[0], heroDistance/projection[5]);
    const first = Math.floor((dist - 23) / TILE);
    // Index the course once per frame, even after respawns and branch edits.
    liveProps.clear();
    gapCenters.clear();
    for (const o of sim.objects) {
      if (o.kind === 'coin') continue;
      liveProps.add(o);
      if (o.kind === 'gap') gapCenters.add(o.at);
    }
    // The menu painting at z=-2.5 masks the far road. Keep the foreground
    // and the full approach on uncovered maps and during the opening cut.
    const active = usesBackdrop(idNow, home) && dist === 0 ? 1 - first : Math.ceil(visible / TILE) + 4;
    for (let i = 0; i < blocks.length; i++) {
      const index = first + i;
      const slot = blocks[(index + blocks.length) % blocks.length];
      if (i < active) block(slot, sim, index, local, t);
      if (slot.mesh) slot.mesh.visible = i < active;
    }
    // Fork decisions turn off collisions immediately. Lower the unused
    // branch's props instead of removing an entire row on a single frame.
    const remaining = (o) =>
      o.withdrawAt === undefined ? 1 : 1 - T.MathUtils.smoothstep(sim.time - o.withdrawAt, 0, 0.36);
    const gone = (o) =>
      o.taken && !(o.slapAt > sim.time) && !(o.cannonAt !== undefined && !o.cannonHit) && (o.withdrawAt === undefined || !remaining(o));
    for (let [o, m] of pool)
      if (gone(o) || !liveProps.has(o) || o.at < dist - 24) {
        scene.remove(m);
        if (o.kind === 'vendor') returnVendor(m);
        else returnEnemy(m);
        pool.delete(o);
      }
    contacts.reset();
    let id = 0;
    // Keep the character portrait clear until the opening cut to the run.
    if (home) for (const model of pool.values()) model.visible = false;
    if (!home) for (const o of sim.objects) {
      const dz = dist - o.at;
      if (dz > 24 || dz < -visible || gone(o)) continue;
      const { x, z, yaw } = local(o.at, laneAt(o, dist) * LANE);
      const base = elevation(sim, o.at) - local.floor + (extras?.offset(sim, o) ?? 0);
      if (o.kind === 'coin') {
        const magnet = sim.powers.magnet ? clamp(1 + (dz + 1.25) / Math.max(5, sim.speed * 0.55)) : 0;
        dummy.position.set(
          x + (sim.x - x) * magnet,
          base + o.height + 0.065 * Math.cos(t * 3 + o.at) + magnet * (sim.y + 1.25 - o.height) + .86 * Math.sin(magnet * Math.PI),
          z * (1 - magnet),
        );
        // Keep a missed coin from blocking the portrait as it approaches
        // the near plane. Coins alongside the runner stay full size.
        const behindPlayer = Math.abs(sim.x-x) < .67;
        const past = T.MathUtils.smoothstep(dz, behindPlayer ? .13 : .62, behindPlayer ? 1.7 : 4.6);
        const size = remaining(o)*(1-past);
        if (size<=0) continue;
        dummy.scale.setScalar(size);
        dummy.rotation.set(0.08, 2.55 * t + 0.21 * o.at, 0.07);
        dummy.updateMatrix();
        coins.setMatrixAt(id++, dummy.matrix);
      } else {
        const enemy = o.kind === 'raider' || o.kind === 'sentinel';
        if (!pool.has(o)) {
          let actor;
          if (enemy) actor = takeEnemy(o, idNow);
          else if (o.kind === 'vendor') actor = takeVendor();
          else if (o.kind === 'insignia') actor = insignia(idNow, o.slot).clone();
          else actor = prop(o.skin ?? o.kind, o.wide).clone();
          lightActor(actor);
          actor.name = 'Obstacle_' + o.kind;
          pool.set(o, place(scene, actor));
        }
        const model = pool.get(o);
        if (action(o.kind) === 'spin') {
          screenPoint.set(x, base + 1.2, z).project(camera);
          o.onScreen =
            Math.abs(screenPoint.x) <= 1.03 &&
            Math.abs(screenPoint.y) <= 1.03 &&
            Math.abs(screenPoint.z) <= 1;
        }
        model.rotation.y = yaw;
        model.position.set(x, base, z);
        const swingTime = home > 0 ? t : sim.time;
        if (o.kind === 'insignia') {
          model.position.y = base + o.height + 0.09 * Math.sin(t * 3.1);
          model.rotation.y += 0.42 * Math.sin(t * 2.2);
          model.rotation.z = 0.1 * Math.sin(t * 2.6);
        } else if (o.kind === 'palm') {
          model.position.y = base + o.height + 0.08 * Math.sin(t * 3.6 + o.at);
          model.quaternion.copy(camera.quaternion);
          model.rotateZ(0.065 * Math.sin(t * 2.6));
        } else if (enemy) poseEnemy(model, o, swingTime, dist);
        else if (o.kind === 'vendor') poseVendor(model, o, swingTime, dist);
        else if (landmarks.includes(o.kind)) animateCraft(model, o, swingTime, dist);
        else {
          animateHazard(model, o, swingTime, dist, base);
          animateTrial(model, o, swingTime, dist);
        }
        model.visible = true;
        if (o.withdrawAt !== undefined) model.position.y -= 5.5 * (1 - remaining(o));
        if (o.launched !== undefined && sim.time >= o.launched && (o.cannonAt === undefined || o.cannonHit)) {
          const a = sim.time - o.launched;
          if (o.slapAt !== undefined) {
            contacts.at(x, base + 1.3, z, a, o.dir);
            // The wave throws the centre lane up and back, the flanks out.
            // Rotate around the waist instead of swinging from the feet.
            const side = o.dir * a * (o.lane ? 12 : 6);
            const back = a * (o.lane ? 9 : 13);
            model.position.x += side * Math.cos(yaw) - back * Math.sin(yaw);
            model.position.z -= side * Math.sin(yaw) + back * Math.cos(yaw);
            model.position.y += 1.1 + a * ((o.lane ? 14 : 17) - 15 * a);
            model.rotation.set(-a * 9, yaw + o.dir * a * 6, -o.dir * a * 5);
            model.translateY(-1.1);
          } else {
            model.position.x += o.dir * a * 11;
            model.position.z -= a * 5;
            model.position.y += a * (10 - 12 * a);
            model.rotation.z = -o.dir * a * 8;
            model.rotation.y += a * 14;
          }
          model.visible = a < 1.15;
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
    sunLight(origin.yaw, indoors, sim.weather, () => extraDraw?.(sim, local, t, home, camera, dt));
  }
  // Loading work, one job per district so the loading bar can follow it.
  function stock(zone = 0, single = touchDevice || compact) {
    const jobs = districts.map((d, id) => ({
      label: d.name,
      run() {
        if (id === 0) build('bazaar');
        for (const bend of bends) {
          if (id === 7 && Math.abs(bend) > Math.PI / 4) continue;
          for (let k = 0; k < (id === 7 ? 4 : 1); k++) build(turnKey(id, bend, k));
        }
        for (let k = 0; k < 4; k++) {
          for (const gap of [false, true]) {
            build('road_' + id + '_' + k + '_' + gap);
            if (id === 5) build('distant_5_' + k + '_' + gap);
          }
        }
        build('open_' + id);
        for (const kind of [d.low, d.high, d.solid, landmarks[id]]) prop(kind, false);
        for (const kind of specials[id] ?? [])
          prop(
            kind,
            [
              'pontoon',
              'collapse',
              'surge',
              'ridge',
              'hoist',
              'ram',
              'barrier',
              'net',
              'hawser',
            ].includes(kind),
          );
        if (d.high !== 'cargo') prop(d.high, true);
        preparedZone = single ? id : 'all';
      },
    }));
    jobs.unshift({
      label: 'Yollar',
      run() {
        for (const kind of ['cannon', 'drum', 'trolley', 'seal', 'palm']) prop(kind, false);
        for (const kind of ['gap', 'roller']) prop(kind, true);
      },
    });
    return single ? [jobs[0], jobs[zone + 1]] : jobs;
  }
  // Upload the prepared routes, actors and effects behind the loading screen.
  async function warm(renderer, camera) {
    const stage = new T.Group();
    for (const t of templates.values()) stage.add(t);
    for (const m of models.values()) stage.add(m);
    const enemies = warmEnemies();
    if (preparedZone === 'all') stage.add(...enemies);
    else stage.add(enemies[preparedZone]);
    stage.add(vendorTemplate());
    for (let k = 0; k < 3; k++) stage.add(insignia(preparedZone === 'all' ? 0 : preparedZone, k));
    scene.add(stage);
    const saved = [];
    scene.traverse((o) => {
      saved.push([o, o.visible, o.frustumCulled, o.count]);
      o.visible = true;
      o.frustumCulled = false;
      if (o.isInstancedMesh && !o.count) o.count = 1;
    });
    // Exercise every shader and upload every buffer, without painting all
    // ten districts over each other at the full display resolution.
    const clip = renderer.getScissor(new T.Vector4());
    const clipped = renderer.getScissorTest();
    try {
      renderer.setScissor(0, 0, 8, 8);
      renderer.setScissorTest(true);
      await renderer.compileAsync(scene, camera);
      renderer.render(scene, camera);
    } finally {
      renderer.setScissor(clip);
      renderer.setScissorTest(clipped);
      for (const [o, visible, culled, count] of saved) {
        o.visible = visible;
        o.frustumCulled = culled;
        if (o.isInstancedMesh) o.count = count;
      }
      stage.clear();
      scene.remove(stage);
    }
  }
  return { draw, burst, shatter, stock, warm, quality };
}
