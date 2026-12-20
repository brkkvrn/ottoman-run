import { build } from 'esbuild';
import { launchGraphics } from './graphics.mjs';
import assert from 'node:assert/strict';

// Follow the toe in the real game scene. The stone UV under it must remain
// the same through stance, including when the road wraps and frames are uneven.
const js = await build({
  stdin: {
    resolveDir: '.',
    contents: `
    import * as T from 'three';
    import {world} from './src/world.js';
    import {loadHazards,hazard,animateHazard} from './src/hazards.js';
    import {trial,animateTrial} from './src/trials.js';
    import {contactAt} from './src/journey.js';
    import {makeHero} from './src/hero.js';
    import {CONTACT_TRAVEL} from './src/motion.js';
    import {Runner} from './src/runner.js';
    import {speedAt, GAP_HALF} from './src/journey.js';
    window.check=async()=>{
      await loadHazards();
      const rack=trial('hoist'), cargo=hazard('cargo'), one={kind:'cargo',lane:0,at:57};
      const rackX=[],cargoZ=[];
      for(let i=0;i<180;i++){
        const t=i/60;
        animateTrial(rack,{kind:'hoist',at:31},t,29);
        animateHazard(cargo,one,t,55,0);
        const anchor=cargo.getObjectByName('CargoSwing');
        const center=anchor.localToWorld(new T.Vector3(0,-1.15,0));
        if(Math.abs(57-center.z-contactAt(one,t))>1e-5)throw Error('Cargo collision drift');
        if(anchor.position.y!==3.16||anchor.position.z!==0)throw Error('Detached cargo');
        for(const rope of [rack.children[2],rack.children[3]]){
          const tip=rope.localToWorld(new T.Vector3(0,-2.14,0));
          if(Math.abs(tip.x-rope.position.x-rack.children[1].position.x)>1e-5)throw Error('Detached rope');
        }
        rackX.push(rack.children[1].position.x);
        cargoZ.push(center.z);
      }
      if(Math.max(...rackX)-Math.min(...rackX)<1 || Math.max(...cargoZ)-Math.min(...cargoZ)<.7)throw Error('Swing lost');
      const scene=new T.Scene(),env=world(scene),pose=await makeHero(scene);
      const cam=new T.PerspectiveCamera(55,1,.1,120)
      const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
      const result=[]
      // Probe the actual textured triangles either side of the physics boundary.
      for(let zone=0;zone<10;zone++){
        const sim=new Runner()
        sim.reset(23,zone)
        let gap
        for(let d=0;d<=20000&&!gap;d+=48){
          sim.distance=d
          sim.speed=speedAt(d)
          sim.route.extend(d)
          sim.objects=sim.objects.filter(o=>o.at>=d)
          sim.populate()
          gap=sim.objects.find(o=>o.kind==='gap'&&o.at>=5736)
        }
        if(!gap)throw Error('No late gap in zone '+zone)
        sim.distance=gap.at-3
        sim.speed=speedAt(sim.distance)
        sim.route.extend(sim.distance)
        env.draw(sim,0,.016,0,cam)
        scene.updateMatrixWorld(true)
        const decks=scene.getObjectsByProperty('name','BrokenDeck')
        for(const x of [-2.2,0,2.2])for(const sign of [-1,1])for(const edge of [-.03,.03]){
          ray.set(new T.Vector3(x,1,-3+sign*(GAP_HALF+edge)),down)
          const hit=ray.intersectObjects(decks,true).some(h=>Math.abs(h.point.y)<.01)
          if(hit!==(edge>0))throw Error('Deck mismatch '+[zone,gap.at,x,sign,edge])
        }
      }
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
const browser = await launchGraphics();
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
