// Deterministic art checks. The probe is only bundled into this test, never index.html.
import {launchGraphics} from './graphics.mjs';
import {build} from 'esbuild';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [label='tour',layout='wide',quality='high',zones='0123456789',set='road,turn,route',override=''] = process.argv.slice(2);
const out='.checks/'+label;
mkdirSync(out,{recursive:true});
const read=n=>readFileSync('src/'+n,'utf8');
const source=read('main.js').replaceAll('requestAnimationFrame(draw)','window.frameTour=draw').replace('function draw(now) {',`
window.tour=(zone,key,weather,quality)=>{
 if(mode!=='menu')menu();
 preferences.quality=quality;
 resize();
 const s=simulation;
 s.reset(1453,zone);
 s.weather=weather;
 showPlace(zone);
 const home=key==='home';
 front=Number(home);
 state(home?'menu':'play');
 const distance=({home:0,road:6,route:32,turn:79,late:1256,finish:1988,laurel:1980,fork:2,bridge:2,coins:16,gap:8,lip:14,leap:17,trail:8,veil:9})[key]??Number(key);
 if(!Number.isFinite(distance))throw Error('Unknown mark '+key);
 s.grace=200;
 while(s.distance<distance&&!s.dead&&!s.completed)s.step(STEP);
 if(key==='fork' || key==='bridge'){
   let fork;
   while(!s.dead && !s.completed){
     fork??=s.branches[0];
     if(fork && s.distance>=fork.gate+(key==='fork'?-7:11))break;
     s.step(STEP);
   }
 }
 s.grace=0;
 if(s.dead||s.completed)throw Error('Cannot seek '+key);
 if(key==='laurel'){
   s.badges=7;
   s.objects=[];
 }
 if(['gap','lip','leap'].includes(key)){
    const skin=zone===3?'collapse':[1,8,9].includes(zone)?'pontoon':'gap';
    s.objects=[{kind:'gap',skin,lane:0,at:18,wide:true}];
    s.y=key==='leap'?1.47:0;
 }
 if(key==='veil'){
    s.objects=[];
    for(let i=-6;i<=4;i++)s.add('coin',0,s.distance+i*1.4,1.72);
 }
 if(key==='coins'){
    s.objects=[];
    for(let i=0;i<21;i++)s.add('coin',i<6?1:0,s.distance+.8+i*1.93,1.12);
    s.time=2.67;
 }
 s.powers.rage=0;
 s.powers.offer=null;
 updateHud();
 draft.frame(0,!home);
 let t=1.93+s.time;
 let spray=0, planted=-1;
 for(let i=0;i<(key==='trail'?34:4);i++){
    if(key==='laurel'){
      s.distance=1980+i*5; s.time+=.18;
    }
    if(key==='trail'){
       s.objects=[];
       for(let j=0;j<3;j++)s.step(STEP);
    }
    t=1.93+s.time;
    const x=camera();
    pose(s,.016,t,front,x,0);
    personality(s,.016,t,mode,audio.speechFrame(),cam);
    env.draw(s,t,i===0?3:.016,front,cam);
    renderer.render(scene,cam);
    if(key==='trail' && zone===4){
       const splash=scene.getObjectByName('CisternSplash');
       if(splash.visible){
          spray=Math.max(spray,splash.count);
          if(planted<0)planted=i;
          if(i===planted+5)break;
       }
    }
 }
 if(key==='trail' && zone===4 && !spray)throw Error('Missing wake');
 const gl=renderer.getContext();
 return {spray,distance:s.distance,location:s.startDistrict,weather,key,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,...renderer.info.memory,programs:renderer.info.programs.length,lost:gl.isContextLost()};
};
function draw(now) {`);
const js=await build({stdin:{resolveDir:'src',contents:source},bundle:true,write:false,loader:{'.jpg':'dataurl','.glb':'binary','.mp3':'binary'}});
const css=['style','palace','bedesten','career','hud','honours','atlas'].map(n=>read(n+'.css')).join('\n').replace(/fontfile\((.*?)\)/g,(_,f)=>'url(data:font/woff2;base64,'+readFileSync('node_modules/@fontsource/'+f+'.woff2').toString('base64')+')');
const b=await launchGraphics();
try{
 const phone=layout==='phone';
 const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1152,height:648},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,300))}});
 await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await p.goto('http://localhost/');
 await p.setContent(read('page.html').replace('/*style*/',()=>css));
 await p.addScriptTag({content:js.outputFiles[0].text});
 await p.waitForFunction(()=>!!window.frameTour,null,{timeout:65000});
 await p.waitForSelector('#loader',{state:'detached'});
 await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
 await p.evaluate(()=>document.fonts.ready);
 const stats=[];
 for(const zone of [...zones].map(Number)){
  for(const key of set.split(',')){
   const sky=override||({home:'sunset',road:'sunset',turn:'rain',route:'night',coins:'fog',late:'snow',finish:'dawn'})[key]||'noon';
   const r=await p.evaluate(args=>window.tour(...args),[zone,key,sky,quality]);
   assert(!r.lost&&r.tris>1200&&r.location===zone);
   assert.deepEqual(errors,[]);
   stats.push(r);
   await p.screenshot({path:out+'/'+zone+'-'+key+'.jpg',scale:'css',quality:94});
  }
  console.log(label,zone,'ok');
 }
 writeFileSync(out+'/frames.json',JSON.stringify(stats));
}finally{await b.close()}
