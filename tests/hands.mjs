import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const { outputFiles } = await build({
  stdin: {
    resolveDir: 'src',
    contents: `
import * as T from 'three';
import data from '../model/PalaRiza.glb';
import {loadModel} from './load-model.js';
window.ready=(async()=>{
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(450,540);
document.body.style.margin='0';
document.body.appendChild(renderer.domElement);
const scene=new T.Scene();
scene.background=new T.Color(0x392033);
const root=(await loadModel(data)).scene;
scene.add(root);
const sun=new T.DirectionalLight(0xffefd2,2);
sun.position.set(3,6,4);
scene.add(sun,new T.HemisphereLight(0xffffff,0xffdfcc,1.65));
const cam=new T.OrthographicCamera(-.22,.22,.264,-.264,.01,10);
const hand=root.getObjectByName('HandL');
const center=hand.getWorldPosition(new T.Vector3()).add(new T.Vector3(.015,-.142,0));
root.traverse(o=>{if(o.isMesh)o.visible=o.material.name==='Skin'});
cam.far=2.2;
cam.near=1.5;
cam.updateProjectionMatrix();
window.shot=(side)=>{
 cam.position.copy(center).add(new T.Vector3(...side).normalize().multiplyScalar(1.8));
 cam.lookAt(center); renderer.render(scene,cam);
 return renderer.info.render.triangles;
};
})()`,
  },
  bundle: true,
  loader: { '.glb': 'binary' },
  write: false,
});
const b = await launchGraphics();
try {
  const p = await b.newPage({ viewport: { width: 450, height: 540 } });
  await p.addScriptTag({ content: outputFiles[0].text });
  await p.evaluate(() => window.ready);
  for (const [name, side] of Object.entries({
    back: [1, -0.1, 0.27],
    palm: [-1, -0.1, 0.1],
    side: [0.2, 0, 1],
  })) {
    const n = await p.evaluate((s) => window.shot(s), side);
    assert(n > 0);
    await p.screenshot({
      path: '.checks/' + (process.argv[2] || 'hand') + '-' + name + '.jpg',
      quality: 95,
    });
  }
} finally {
  await b.close();
}
