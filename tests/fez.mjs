import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { launchGraphics } from './graphics.mjs';
const bundle = await build({
  stdin: {
    resolveDir: 'src',
    contents: `
 import {T} from './shapes.js';
 import {makeHero} from './hero.js';
 import {Runner} from './runner.js';
 import {ornamentReady} from './ornament.js';
 import {tailor} from './bedesten.js';
 window.rig={T,makeHero,Runner,ornamentReady,tailor};`,
  },
  bundle: true,
  loader: { '.glb': 'binary', '.jpg': 'dataurl' },
  write: false,
});
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 810 } });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const result = await page.evaluate(async () => {
    const { T, makeHero, Runner } = window.rig;
    await window.rig.ornamentReady;
    const scene = new T.Scene(),
      s = new Runner(),
      pose = await makeHero(scene);
    const head = pose.root.getObjectByName('Head'),
      rig = head.getObjectByName('FezTassel');
    const silk = rig.getObjectByName('FezSilk'),
      vertices = silk.geometry.attributes.position;
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(1080, 810);
    renderer.setClearColor(0x473146);
    document.body.style.margin = '0';
    document.body.append(renderer.domElement);
    scene.add(new T.HemisphereLight(0xfff7f1, 0xffd5aa, 1.8));
    const sun = new T.DirectionalLight(0xffe0be, 2.7);
    scene.add(sun);
    const cam = new T.OrthographicCamera(-0.39, 0.39, 0.39, -0.39, 0.01, 10);
    const target = new T.Vector3();
    function capture(row) {
      head.updateWorldMatrix(true, false);
      head.localToWorld(target.set(0.045, 0.34, 0));
      [
        [0, 0.1, 3],
        [3, 0.13, 0],
        [0, 0.1, -3],
        [1.5, 2.4, -1.3],
      ].forEach((xyz, col) => {
        cam.position.copy(head.localToWorld(new T.Vector3(...xyz)));
        cam.up
          .copy(head.localToWorld(new T.Vector3(0, 1, 0)))
          .sub(head.getWorldPosition(new T.Vector3()))
          .normalize();
        cam.lookAt(target);
        sun.position.copy(cam.position).add(new T.Vector3(1, 2, 0));
        renderer.setScissorTest(true);
        renderer.setScissor(270 * col, 270 * (2 - row), 270, 270);
        renderer.setViewport(270 * col, 270 * (2 - row), 270, 270);
        renderer.render(scene, cam);
      });
    }
    let retired = 0;
    pose.root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const i = o.skeleton.bones.findIndex((b) => b.name === 'Tassel');
      const g = o.geometry;
      for (let j = 0; j < g.index.count; j++)
        if (g.attributes.skinIndex.getX(g.index.getX(j)) === i) retired++;
    });
    const points = [];
    const wardrobe = window.rig.tailor(pose.root, pose.fx);
    const hats = [];
    function wear(id, turban) {
      wardrobe.wear('hat', id, turban);
      wardrobe.flush();
      hats.push(rig.visible);
    }
    function tip() {
      const p = new T.Vector3();
      for (let j = 0; j < 5; j++) p.add(new T.Vector3().fromBufferAttribute(vertices, 40 + j));
      return p.multiplyScalar(0.2).toArray();
    }
    for (let k = 0; k < 300; k++) {
      const dt = 1 / 60;
      if (k === 75) s.moveTo(1);
      if (k === 125) s.holdSpin(true);
      if (k === 180) s.holdSpin(false);
      if (k >= 75 && k < 240) {
        s.objects = [];
        s.step(dt);
        s.speed = 20;
      }
      const home = k < 75 || k >= 240 ? 1 : 0;
      pose(s, dt, k * dt, home, 0, 0);
      if (!vertices.array.every(Number.isFinite)) throw Error('invalid silk vertex');
      points.push(tip());
      if (k === 65) capture(0);
      if (k === 120) capture(1);
      if (k === 156) capture(2);
    }
    // Compare against a newly hung tassel at this same head pose.
    wear(2, true);
    wear(4, true);
    pose(s, 0, 299 / 60, 1, 0, 0);
    wear(4, false);
    wear(1, false);
    wear(0, false);
    pose(s, 0, 299 / 60, 1, 0, 0);
    return { hats, rest: tip(), retired, points, skin: silk.material.map.isTexture };
  });
  mkdirSync('.checks', { recursive: true });
  await page.screenshot({ path: '.checks/fez.jpg', quality: 96 });
  console.log(
    'retired vertices',
    result.retired,
    'idle,run,spin',
    ...[65, 120, 156, 299].map((i) => result.points[i].map((v) => v.toFixed(3))),
  );
  assert.equal(result.retired, 0);
  assert(result.skin);
  assert.deepEqual(result.hats, [false, false, true, true, true]);
  assert(Math.hypot(...result.points[299].map((v, i) => v - result.rest[i])) < 0.025);
  assert(result.points[120][2] < result.points[65][2] - 0.04);
  assert(result.points[156][0] > result.points[65][0] + 0.04);
} finally {
  await browser.close();
}
