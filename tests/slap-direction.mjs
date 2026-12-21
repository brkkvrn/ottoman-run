import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { launchGraphics } from './graphics.mjs';

const { outputFiles } = await build({
  stdin: {
    resolveDir: 'src',
    contents: `
      import { T } from './shapes.js';
      import { Runner, STEP } from './runner.js';
      import { SLAP } from './powers.js';
      import { makeHero } from './hero.js';
      import { makeChargeShot } from './charge-shot.js';
      window.rig = { T, Runner, STEP, SLAP, makeHero, makeChargeShot };
    `,
  },
  bundle: true,
  loader: { '.glb': 'binary' },
  write: false,
});

const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 } });
  await page.addScriptTag({ content: outputFiles[0].text });
  const poses = await page.evaluate(async () => {
    const { T, Runner, STEP, SLAP, makeHero, makeChargeShot } = window.rig;
    const scene = new T.Scene();
    const pose = await makeHero(scene);
    const joint = (name) => pose.root.getObjectByName(name);
    const sim = new Runner();
    sim.reset(2);
    sim.powers.hasSlap = true;
    sim.powers.palms = SLAP.needed;
    sim.input('slap');
    const chase = new T.PerspectiveCamera(57, 16 / 9, 1.2, 135);
    chase.position.set(0, 3.68, 5.59);
    chase.rotation.x = -0.255;
    // Capture the camera used for the character pass, independent of lighting.
    let view;
    const shot = makeChargeShot(
      scene,
      {
        clearDepth() {},
        render(_, camera) {
          view = camera;
        },
      },
      chase,
      pose.root,
    );

    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(1440, 720);
    renderer.setClearColor(0x293249);
    document.body.style.margin = '0';
    document.body.append(renderer.domElement);
    scene.add(new T.HemisphereLight(0xfff5ed, 0xffdeba, 2));
    const sun = new T.DirectionalLight(0xffefda, 1.8);
    sun.position.set(3, 5, -3);
    scene.add(sun);
    const fixed = new T.OrthographicCamera(-1.52, 1.52, 1.52, -1.52, 0.1, 20);
    const frames = [-30, -9, -5, 0, 6, 22];
    const views = [
      [0, 2, -6],
      [6, 2, 0],
      [0, 8, 0.01],
    ];
    renderer.setScissorTest(true);

    const poses = [];
    sim.step(SLAP.windup - 43 * STEP);
    for (let tick = -42; tick <= 22; tick++) {
      sim.step(STEP);
      const time = SLAP.windup + tick * STEP;
      pose(sim, STEP, time, 0, 0, 0);
      pose.root.updateMatrixWorld(true);
      view = chase;
      if (sim.powers.charge) shot.render(time, false);
      if (view !== chase) throw Error('Rear shot changed the gameplay camera');
      view.updateMatrixWorld();
      const palm = joint('HandR').localToWorld(new T.Vector3(0.012, -0.14, 0));
      const shoulder = joint('UpperArmR').getWorldPosition(new T.Vector3());
      const arm = palm.clone().sub(shoulder);
      poses.push({
        tick,
        screen: palm.clone().project(view).x,
        swing: Math.atan2(-arm.z, arm.x),
        torso: joint('Spine').rotation.y,
        clavicle: joint('ClavicleR').rotation.y,
        depth: palm.z,
      });
      const col = frames.indexOf(tick);
      if (col < 0) continue;
      views.forEach((position, row) => {
        fixed.position.set(...position);
        fixed.lookAt(0, 1.56, 0);
        renderer.setViewport(col * 240, (2 - row) * 240, 240, 240);
        renderer.setScissor(col * 240, (2 - row) * 240, 240, 240);
        renderer.render(scene, fixed);
      });
    }
    return poses;
  });
  mkdirSync('.checks', { recursive: true });
  await page.screenshot({ path: '.checks/slap-direction.jpg', quality: 95 });
  const hit = poses.findIndex((p) => !p.tick);
  assert(poses[0].depth > 0.25 && poses[hit].depth < -0.7, 'Right hand must drive forward');
  assert(poses.at(-1).screen < 0, 'Follow through across the body');
  for (const [i, p] of poses.entries()) {
    if (p.tick <= 0) assert(p.screen > 0, 'Camera crossed the loaded hand at ' + p.tick);
    if (p.tick < -25 || p.tick > 10) continue;
    for (const key of ['swing', 'torso', 'clavicle']) {
      assert(p[key] >= poses[i - 1][key] - 0.001, key + ' reversed at ' + p.tick);
    }
  }
  for (const key of ['swing', 'torso', 'clavicle']) {
    const before = poses[hit][key] - poses[hit - 1][key];
    const after = poses[hit + 1][key] - poses[hit][key];
    assert(before > 0 && Math.abs(after / before - 1) < 0.2, key + ' stalled at impact');
  }
  console.log('Slap direction OK across', poses.length, 'poses');
} finally {
  await browser.close();
}
