import { build } from 'esbuild';
import { launchGraphics } from './graphics.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

function skeleton(file) {
  const b = readFileSync('model/' + file + '.glb');
  const { nodes, skins } = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  const bones = skins[0].joints.map((i) => nodes[i]);
  return skins[0].joints.map((i) => [nodes[i].name, bones.find((p) => p.children?.includes(i))?.name]);
}
const ref = skeleton('PalaRiza');
assert.equal(ref.length, 20);
for (let file = 0; file < 10; file++)
  assert.deepEqual(skeleton('rigged/' + file), ref);
const js = await build({
  stdin: {
    resolveDir: '.',
    contents: `
import * as T from 'three';
import {loadHazards,warmEnemies,takeEnemy,poseEnemy,returnEnemy} from './src/enemies.js';
import {districts} from './src/journey.js';
window.check=async()=>{
 await loadHazards();
 if(warmEnemies().length!==districts.length)throw Error('Roster');
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.31,1.31,1.4,-1.4,.1,20);
 camera.position.set(0,1.25,6);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setSize(468,500);
 const key=new T.DirectionalLight(0xffedda,2);
 key.position.set(-3,5,4);
 scene.add(key,new T.HemisphereLight(0xfff6fb,0xffdac0,1.55));
 const sheets=[0,1,2,3].map(()=>{
   const canvas=document.createElement('canvas');
   canvas.width=1170;canvas.height=568;
   return canvas.getContext('2d');
 });
 for(let i=0;i<districts.length;i++){
   const o={kind:'raider',lane:0,at:14};
   const actor=takeEnemy(o,i),other=takeEnemy(o,i);
   if(actor.userData.enemy!==i||actor.getObjectByName('Spine')===other.getObjectByName('Spine'))throw Error('Bad clone '+i);
   scene.add(actor);
   scene.updateMatrixWorld(true);
   function validate(bind){
    actor.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      const {position,skinWeight:w}=n.geometry.attributes;
      n.skeleton.update();
      for(let j=0;j<position.count;j++){
        const v=new T.Vector3().fromBufferAttribute(position,j);
        const p=n.applyBoneTransform(j,v.clone());
        if(!Number.isFinite(p.length()) || (bind&&p.distanceTo(v)>.001)||Math.abs(w.getX(j)+w.getY(j)+w.getZ(j)+w.getW(j)-1)>.00001)throw Error('Skin '+i);
      }
    });
   }
   validate(true);
   poseEnemy(actor,o,1,9);
   actor.updateMatrixWorld(true);
   validate(false);
   sheets.forEach((ctx,k)=>{
     const x=i%5*234,y=Math.floor(i/5)*284;
     actor.rotation.y=[0,Math.PI/2,Math.PI,-.37][k];
     if(k===3)poseEnemy(actor,{...o,launched:.8},1,14);
     renderer.render(scene,camera);
     const g=ctx.createRadialGradient(x+117,y+110,4,x+117,y+110,170);
     g.addColorStop(0,'#684954');g.addColorStop(1,'#211825');
     ctx.fillStyle=g;ctx.fillRect(x,y,234,284);
     ctx.drawImage(renderer.domElement,x,y,234,250);
     ctx.textAlign='center';ctx.font='bold 17px Georgia';ctx.fillStyle='#ffda91';
     ctx.fillText(districts[i].name,x+117,y+268);
   });
   scene.remove(actor);
   returnEnemy(actor);returnEnemy(other);
   for(const lane of [-1,0,1])for(const at of [14,60,61,250]){
     const guard=takeEnemy({kind:'sentinel',lane,at},i);
     if(guard.userData.enemy!==i)throw Error('Wrong guard '+i);
     const shield=guard.getObjectByName('HandR').children.at(-1);
     if(!shield?.visible)throw Error('Missing shield');
     returnEnemy(guard);
     const recycled=takeEnemy({...o,lane,at},i);
     if(recycled.userData.enemy!==i)throw Error('Wrong raider '+i);
     if(recycled!==guard||shield.visible)throw Error('Guard equipment leaked');
     returnEnemy(recycled);
   }
 }
 return sheets.map(ctx=>ctx.canvas.toDataURL('image/jpeg',.93).split(',')[1]);
}`,
  },
  bundle: true,
  loader: { '.glb': 'binary', '.jpg': 'dataurl' },
  write: false,
});
const browser = await launchGraphics();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: js.outputFiles[0].text });
  const sheets = await page.evaluate(() => window.check());
  mkdirSync('.checks', { recursive: true });
  sheets.forEach((data, i) =>
    writeFileSync(
      '.checks/dusmanlar' + ['', '-yan', '-arka', '-vurus'][i] + '.jpg',
      Buffer.from(data, 'base64'),
    ),
  );
  console.log('10 districts, lane and distance selection, independent skeletons, bind poses and skin weights passed.');
} finally {
  await browser.close();
}
