import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

// Follow the toe in the real game scene. The stone UV under it must remain
// the same through stance, including when the road wraps and frames are uneven.
const js = await build({
  stdin: {
    resolveDir: '.',
    contents: `
    import * as T from 'three';
    import {world} from './src/world.js';
    import {loadHazards} from './src/hazards.js';
    import {makeHero} from './src/hero.js';
    import {CONTACT_TRAVEL} from './src/motion.js';
    import {Runner} from './src/runner.js';
    window.check=async()=>{
      await loadHazards();
      const scene=new T.Scene(),env=world(scene),pose=await makeHero(scene);
      const cam=new T.PerspectiveCamera(55,1,.1,120)
      const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
      const result=[]
      for(const speed of [8,13,19,80/3.6]){
        let maxSlip=0
        for(const side of ['L','R']){
          const toe=scene.getObjectByName('Toe'+side)
          const sim=new Runner()
          sim.speed=speed
          const start=side==='L'?2*Math.PI:3*Math.PI
          const offset=12-.3
          let v
          for(let i=0;i<=24;i++){
            const travel=CONTACT_TRAVEL*i/24
            sim.distance=offset+travel
            sim.time=(start+4*Math.PI-.54*offset)/6+travel/speed
            const dt=i%2?.023:.011
            pose(sim,dt,sim.time,0,0,0)
            env.draw(sim,sim.time,dt,0,cam)
            scene.updateMatrixWorld(true)
            ray.set(toe.getWorldPosition(new T.Vector3()),down)
            const roads=scene.getObjectsByProperty('name','Pavement')
            const hit=ray.intersectObjects(roads,false)[0]
            const road=hit.object,map=road.material.map
            map.updateMatrix()
            const y=map.transformUv(hit.uv).y
            v??=y
            const delta=Math.abs(y-v)
            maxSlip=Math.max(maxSlip,Math.min(delta,1-delta)*road.geometry.parameters.height/map.repeat.y)
          }
        }
        const probe=new Runner()
        probe.speed=speed
        pose(probe,.016,0,0,0,0)
        const pitch=scene.getObjectByName('Spine').rotation.x*180/Math.PI
        result.push({speed,maxSlip,pitch})
      }
      return result
    }
  `,
  },
  bundle: true,
  loader: { '.glb': 'binary', '.jpg': 'dataurl' },
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: js.outputFiles[0].text });
  const result = await page.evaluate(() => window.check());
  console.table(result);
  assert(Math.abs(result.at(-1).pitch - result[0].pitch - 8) < 0.01);
  for (const row of result) assert(row.maxSlip < 0.003, 'Toe slides along the road at ' + row.speed);
} finally {
  await browser.close();
}
