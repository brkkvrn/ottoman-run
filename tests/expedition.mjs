import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = (file) => readFileSync('src/' + file, 'utf8');
mkdirSync('.checks', { recursive: true });
// Use the actual render path. Only suppress collisions while seeking the requested shot.
const probe = `
window.gardenTime=(full,quality)=>{
   window.fullGarden=full;
   window.resources(quality);
   window.seek(5,'road','sunset');
   const gl=renderer.getContext(),pixel=new Uint8Array(4);
   const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   for(let i=0;i<4;i++)renderer.render(scene,cam);
   flush();
   const t0=performance.now();
   const count=45;
   for(let i=0;i<count;i++)renderer.render(scene,cam);
   flush();
   return {ms:(performance.now()-t0)/count,tris:renderer.info.render.triangles};
};
window.costs=()=>{
 const groups=new Map(),saved=[];
 scene.traverseVisible(o=>{
   if(!o.isMesh)return;
   const old=o.onAfterRender;
   saved.push([o,old]);
   o.onAfterRender=function(r,scene,camera,g,material){
     if(camera===cam){
        let root=this;
        while(root.parent&&root.parent!==scene)root=root.parent;
        const tag=root.name||this.name||root.type;
        const stats=groups.get(tag)||{calls:0,tris:0};
        stats.calls++;
        stats.tris+=Math.floor((g.index||g.attributes.position).count/3)*(this.isInstancedMesh?this.count:1);
        groups.set(tag,stats);
     }
     old.apply(this,arguments);
   }
 });
 try{renderer.render(scene,cam);}
 finally{for(const [o,prev] of saved)o.onAfterRender=prev;}
 return {total:renderer.info.render.triangles,groups:[...groups].sort((a,b)=>b[1].tris-a[1].tris).slice(0,5)};
};
window.resources=(quality)=>{
  if(quality && preferences.quality!==quality){
    preferences.quality=quality;
    resize();
  }
  return {...renderer.info.memory,programs:renderer.info.programs.length};
};
window.expression=(name,seconds)=>{
  const face=pose.root.getObjectByName('Portrait');
  const s=simulation;
  for(let i=0;i<14;i++){
    pose(s,.05,.05*i,1,0,0);
    personality(s,.05,.05*i,'menu',{name,seconds,level:name?.83:0},cam);
  }
  const v=k=>face.morphTargetInfluences[face.morphTargetDictionary[k]];
  return [v('Scowl'),v('JawOpen'),v('Brows')];
};
window.shadowTest = (name) => {
  const light=scene.children.find(o=>o.isDirectionalLight && o.castShadow);
  const target = name==='hero'?pose.root:scene.getObjectByName('Obstacle_'+name);
  const gl=renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
  const cast=[], rec=[];
  target.traverse(m=>{ if(m.isMesh && m.castShadow)cast.push(m); if(m.isMesh && m.receiveShadow){rec.push(m);m.receiveShadow=false;} });
  const pixels=()=>{
    renderer.render(scene,cam);
    const buf=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    return buf;
  };
  const a=pixels();
  cast.forEach(m=>m.castShadow=false);
  const b=pixels();
  let changed=0,x=0,y=0,peak=0;
  for(let i=0;i<a.length;i+=4) {
    const diff=(b[i]+b[i+1]+b[i+2]-a[i]-a[i+1]-a[i+2])/3;
    if(diff>3){changed++;x+=i/4%w;y+=Math.floor(i/4/w);peak=Math.max(peak,diff);}
  }
  cast.forEach(m=>m.castShadow=true);
  rec.forEach(m=>m.receiveShadow=true);
  renderer.render(scene,cam);
  return [name,cast.length,changed,Math.round(x/changed),Math.round(y/changed),Math.round(peak),light.shadow.map?.width,light.position.toArray().map(Math.round)];
};
window.seek = (zone,kind,weather) => {
 const s=simulation;
 document.body.classList.remove('charging-palm');
 s.reset(2,zone);
 s.weather=weather;
 front=0;
 state('play');
 s.grace=kind==='road'?0:300;
 for(let i=0;i<15000;i++){
   const branch=s.branches[0], stage=s.moves.stages[0];
   const at=s.distance;
   if(kind==='branch' && branch && branch.gate-at<9)break;
   if(kind==='secret' && branch){
     if(!branch.kind&&branch.gate-at<s.speed*.32)s.holdSpin(true);
     if(branch.kind==='secret'){
       s.holdSpin(false);
       if(at>branch.gate+12)break;
     }
   }
   if(kind==='road'&&at>6)break;
   if(kind==='arrival'&&at>=FINISH-14)break;
   if(kind==='craft'){
     const exhibit=s.objects.find(o=>o.kind===previewKinds[zone]);
     if(exhibit){
       const side=s.objects.find(o=>o.at===exhibit.at&&o.lane!==0);
       s.moveTo(-side.lane);
       if(exhibit.at-at<5)break;
     }
   }
   if(kind==='badge'&&s.objects.some(o=>o.kind==='insignia'&&o.at-at<9))break;
   if(kind==='bend'&&at>=78)break;
   if(kind==='passed' && at>=18){
     s.objects=[{kind:'crate',at:at-weather,lane:0},{kind:'freight',at:at-weather,lane:1}];
     s.weather='sunset';
     break;
   }
   if(kind==='finish' && at>FINISH-1){
     if(typeof weather==='number'){
       s.coins=115;s.defeated=12;s.smashed=6;
       s.powers.bonus=weather-s.score-Math.ceil(FINISH-s.distance);
       s.weather='sunset';
     }
     while(!s.completed && !s.dead)s.step(STEP);
     if(s.metres!==FINISH || mode!=='end') throw Error('Finish did not settle');
     break;
   }
   if(kind==='palm' && at>6){
     s.powers.hasSlap=true;
     s.objects=[{kind:'coin',height:1,lane:1,at:at+8},{kind:'raider',lane:0,at:at+10},{kind:'crate',lane:-1,at:at+5}];
     s.powers.placePalm(s);
     if(s.objects[0].kind!=='palm')throw Error('missing hand');
     break;
   }
   if(['slap','charge','ready'].includes(kind) && at>11){
     s.powers.hasSlap=true;
     s.powers.palms=4;
     if(kind==='ready')break;
     s.input('slap');
     s.step(kind==='charge'?weather:SLAP.windup);
     if(kind==='charge')break;
     for(let n=0;n<Math.round(weather/STEP);n++) s.step(STEP);
     s.weather='sunset';
     break;
   }
   if(stage&&stage.kind===kind) {
     if(stage.at-at<1.2*s.speed) s.moveTo(stage.lane);
     if(stage.at-at<.43*s.speed&&!stage.used&&!s.y&&s.vy===0)s.input('jump');
     if(at>stage.at+.46*stage.span){
       if(!stage.used)throw Error('Missed '+kind);
       break;
     }
   }
   s.step(STEP);
   if(s.dead)throw Error('Unexpected impact at '+at);
 }
 if(kind==='passed' && weather<=8 && s.time>8)throw Error('missing crate');
 if(s.time>120&&kind!=='finish')throw Error('Missing '+kind);
 s.grace=0;
 updateHud();
 draft.frame(0,true);
 for(let i=0;i<3;i++){
 const homeX=camera();
 pose(s,.016,s.time,0,homeX,0);
 personality(s,.016,s.time,'play',audio.speechFrame(),cam);
 env.draw(s,s.time,i===0?3:.016,0,cam);
 if(kind==='charge')chargeShot.render(weather,true);
 else renderer.render(scene,cam);
 }
 const face=pose.root.getObjectByName('Portrait');
 const scowl=face.morphTargetInfluences[face.morphTargetDictionary.Scowl];
 if((kind==='charge' || (kind==='slap' && weather<.24)) && !(scowl>.9))throw Error('Missing scowl '+scowl);
 if(kind==='craft'&&!scene.getObjectByName('Obstacle_'+previewKinds[zone])?.visible)throw Error('Missing '+previewKinds[zone]);
 if(kind==='passed')for(const type of ['crate','freight']){
   const model=scene.getObjectByName('Obstacle_'+type);
   if(!model?.visible || model.position.z<weather-.25) throw Error('Early disappearance: '+type);
 }
 if(kind==='slap'){
   let open;
   pose.root.traverse(o=>{
     const j=o.morphTargetDictionary?.OpenPalm;
     if(j!==undefined)open=o.morphTargetInfluences[j];
   });
   if((weather>.14 && weather<.39 && open!==1) || (weather>.75 && open!==0))
     throw Error('Palm pose '+open+' at '+weather);
 }
 return [s.metres,s.completed,s.moveHint?.tr,s.branchHeight];
};
}
load()`;
const bundle = await build({
  stdin: {
    resolveDir: 'src',
    contents:
      "import {landmarks as previewKinds} from './journey.js';\n" +
      read('main.js').replace(/requestAnimationFrame\(draw\);\s*\}\s*load\(\)/, () => probe),
  },
  bundle: true,
  plugins: process.env.GARDEN_ONLY
    ? [
        {
          name: 'compare-garden',
          setup(builder) {
            builder.onLoad({ filter: /[\\/]world\.js$/ }, () => ({
              contents: read('world.js').replace(
                /id\s*===\s*5\s*&&\s*at\s*-\s*sim\.distance\s*>\s*32/,
                '!window.fullGarden && $&',
              ),
              loader: 'js',
              resolveDir: process.cwd() + '/src',
            }));
          },
        },
      ]
    : [],
  loader: { '.glb': 'binary', '.jpg': 'dataurl', '.mp3': 'binary' },
  write: false,
});
const browser = await launchGraphics();
try {
  const p = await browser.newPage({ hasTouch: true, viewport: { width: 960, height: 570 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(-400));
      console.log(m.text().slice(-400));
    }
  });
  // Run as a normal player with the last district still locked. Serve
  // only a blank local origin so that the test can use real localStorage.
  const url = 'http://localhost/expedition?test=0';
  await p.route('http://localhost/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await p.goto(url);
  await p.evaluate(() => localStorage.setItem('ottoman:open', '9'));
  await p.setContent(
    read('page.html').replace(
      '/*style*/',
      ['style', 'palace', 'bedesten', 'career', 'hud', 'honours', 'atlas']
        .map((k) => read(k + '.css'))
        .join('\n'),
    ),
  );
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.waitForFunction(() => window.seek || !document.getElementById('error').hidden, null, {
    timeout: 120000,
  });
  await p.waitForTimeout(900);
  await p.addStyleTag({ content: '* {transition:none !important;animation:none !important}' });
  async function check(zone, kind, weather = 'sunset') {
    const info = await p.evaluate((args) => window.seek(...args), [zone, kind, weather]);
    console.log(zone, kind, weather, info);
    if (['wall', 'rope', 'awning'].includes(kind)) assert(await p.locator('#guide').isHidden());
    await p.screenshot({
      path: '.checks/exp-' + zone + '-' + kind + '-' + weather + '.jpg',
      quality: 90,
    });
  }
  const look = (name, seconds) => p.evaluate(([a, b]) => window.expression(a, b), [name, seconds]);
  assert.equal((await look('', 0))[1], 0);
  assert((await look('menu', 3.35))[0] > 0.8);
  assert((await look('menuWait', 1.21))[0] > 0.8);
  assert((await look('menuHands', 2.7))[2] > 0.36);
  assert((await look('menuCoins', 2.17))[0] > 0.8);
  assert.equal((await look('', 0))[1], 0);
  await check(8, 'palm');
  async function shadow(target = 'hero') {
    const data = await p.evaluate((n) => window.shadowTest(n), target);
    console.log('shadow', data);
    assert(data[1] > 0 && data[2] > 30 && data[5] > 5, JSON.stringify(data));
    return data;
  }
  for (const target of ['hero', 'crate', 'raider']) await shadow(target);
  await check(8, 'road', 'dawn');
  const dawn = await shadow();
  await check(8, 'road', 'noon');
  const day = await shadow();
  assert(Math.abs(dawn[3] - day[3]) > 12);
  await check(7, 'bend');
  await shadow();
  async function win(points, stars) {
    await check(0, 'finish', points);
    assert.equal(await p.locator('#victory .earned').count(), stars);
    assert.equal(await p.locator('.hon-row').count(), 5);
    assert.equal(await p.locator('.hon-medals i').count(), 3);
    assert.match(await p.locator('.hon-row small').first().textContent(), /^2[.,]000 m$/);
    assert(
      await p.evaluate(() => {
        const value = (e) => Number(e.innerText.replace(/[^0-9]/g, ''));
        const sum = [...document.querySelectorAll('.hon-row b')].reduce((n, e) => n + value(e), 0);
        const r = document.querySelector('#result .panel').getBoundingClientRect();
        return (
          sum === value(document.querySelector('.hon-total strong')) &&
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          r.left >= 0 &&
          r.right <= innerWidth
        );
      }),
    );
  }
  if (process.env.GARDEN_ONLY) {
    for (const quality of ['high', 'eco']) {
      const modes = [[], []];
      for (let i = 0; i < 10; i++)
        for (const k of i % 2 ? [1, 0] : [0, 1]) {
          const result = await p.evaluate(([full, q]) => window.gardenTime(full, q), [!k, quality]);
          if (i > 0) modes[k].push(result);
        }
      const [near, far] = modes.map((r) => r.sort((a, b) => a.ms - b.ms)[4]);
      console.log('Garden ' + quality + ' ' + JSON.stringify({ near, far }));
      assert(far.tris < near.tris * 0.95);
    }
    assert.deepEqual(errors, []);
  } else if (process.env.COST_ONLY) {
    for (const quality of ['high', 'eco']) {
      for (let zone = 0; zone < 10; zone++) {
        const out = await p.evaluate(
          ([z, q]) => {
            window.resources(q);
            window.seek(z, 'road', 'sunset');
            return window.costs();
          },
          [zone, quality],
        );
        console.log('Cost ' + quality + ' ' + zone + ' ' + JSON.stringify(out));
      }
    }
    assert.deepEqual(errors, []);
  } else if (process.env.CYCLE_ONLY) {
    // Reuse one context. After the first tour every asset in these same
    // views should already be known, including the district-specific art.
    const history = [];
    for (let cycle = 0; cycle < 4; cycle++) {
      const samples = [];
      for (let zone = 0; zone < 10; zone++) {
        const state = await p.evaluate((z) => {
          const quality = ['high', 'eco', 'auto'][z % 3];
          window.resources(quality);
          window.seek(z, 'road', 'sunset');
          window.seek(z, 'craft', z % 2 ? 'dawn' : 'rain');
          window.seek(z, 'badge', 'night');
          return window.resources();
        }, zone);
        samples.push(state);
      }
      history.push(samples);
      console.log('Tour ' + cycle + ' ' + JSON.stringify(samples.at(-1)));
    }
    for (const field of ['textures', 'geometries', 'programs']) {
      const growth = history[3].at(-1)[field] - history[1].at(-1)[field];
      assert(growth <= 2, field + ' grew by ' + growth + ' after warmup');
    }
    assert.deepEqual(errors, []);
  } else if (process.env.CRAFT_ONLY) {
    for (let zone = 0; zone < 10; zone++) await check(zone, 'craft');
    assert.deepEqual(errors, []);
  } else if (process.env.SHADOW_ONLY) {
    for (const zone of [0, 4, 6, 7, 8]) {
      await check(zone, 'road', 'dawn');
      console.log('shadow', await p.evaluate(() => window.shadowTest('hero')));
    }
    process.exitCode = errors.length ? 1 : 0;
  } else {
    for (const point of [0.8, 1.6, 2.8, 3.4]) await check(8, 'charge', point);
    await check(8, 'ready');
    await p.keyboard.press('t');
    assert(await p.locator('body.charging-palm').count());
    for (const key of ['dawn', 'noon', 'night', 'rain', 'snow', 'fog', 'sunset'])
      await check(8, 'road', key);
    await check(4, 'road', 'rain');
    for (const point of [0.08, 0.16, 0.245, 0.32, 0.45, 0.8]) await check(8, 'slap', point);
    for (const depth of [1, 2.1, 3.5, 5.9, 8]) await check(0, 'passed', depth);
    await check(0, 'arrival');
    await check(4, 'arrival', 'night');
    await check(6, 'badge', 'noon');
    await check(0, 'branch');
    await check(6, 'secret');
    await shadow();
    for (const key of ['wall', 'rope', 'awning']) await check(2, key);
    for (let i = 0; i < 10; i++) await check(i, 'road');
    assert.equal(await p.evaluate(() => localStorage.getItem('ottoman:open')), '9');
    await check(8, 'finish', 12500);
    assert.equal(await p.evaluate(() => localStorage.getItem('ottoman:open')), '10');
    assert.equal(await p.evaluate(() => localStorage.getItem('ottoman:place')), '9');
    await p.click('#again');
    assert.match(await p.textContent('#region'), /Kız Kulesi|Maiden/i);
    await win(12500, 3);
    await p.setViewportSize({ width: 812, height: 375 });
    await win(8500, 2);
    await p.setViewportSize({ width: 390, height: 844 });
    await check(1, 'charge', 1.6);
    await check(1, 'ready');
    await p.locator('#slap').tap();
    assert(await p.locator('body.charging-palm').count());
    await check(1, 'road', 'night');
    await check(5, 'branch', 'dawn');
    await check(8, 'arrival', 'dawn');
    await check(1, 'badge', 'night');
    await win('sunset', 1);
    await p.setViewportSize({ width: 320, height: 568 });
    await win(11930, 2);
    await p.setViewportSize({ width: 568, height: 320 });
    await win(13250, 3);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#again').tap();
    assert.equal(await p.getAttribute('body', 'data-mode'), 'play');
    assert(await p.isHidden('#victory'));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
