import { T } from './shapes.js';
import { district, elevation, GAP_HALF } from './journey.js';
import { randomStream } from './runner.js';
import { flow } from './istanbul.js';
import { sight } from './powers.js';

// A footstep leaves its centre in road space. Use the same stride phase as
// the runner and the sound mixer, even if a frame spans several fixed ticks.
export function makeWake(scene) {
  const rand=randomStream(453);
  const marks=Array.from({length:4},()=>new T.Vector4());
  const steps=marks.map(()=>({time:-Infinity}));
  const density=14;
  const drops=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({
    color:0xaeffff,transparent:true,opacity:.84,depthWrite:false
  }),density*steps.length);
  drops.frustumCulled=false;
  drops.name='CisternSplash';
  drops.visible=false;
  scene.add(drops);
  const seeds=Array.from({length:drops.instanceMatrix.count},()=>({
    vx:rand()*2.7-.85, vz:.12+1.73*rand(), vy:1.5+2.09*rand(), radius:.013+rand()*.03
  }));
  let route,last=-1,wasUp=false,slot=0;
  const obj=new T.Object3D();
  return (s,local,time,home)=>{
    drops.visible=false;
    if(district(s,s.distance)!==4)return;
    const stride=Math.floor((s.distance*.54+s.time*6-.33)/Math.PI);
    if(route!==s.route||home){
      route=s.route;
      last=stride;
      for(const step of steps)step.time=-Infinity;
      wasUp=false;
    }
    const airborne=s.y>.03;
    if(!airborne&&!home&&!s.dead&&s.branchHeight<.29&&(wasUp||stride!==last)&&
      !s.objects.some(o=>o.kind==='gap'&&Math.abs(o.at-s.distance)<GAP_HALF)){
      const step=steps[slot];
      slot=(slot+1)%steps.length;
      step.side=stride%2?1:-1;
      step.at=s.distance+.11;
      step.x=s.x+step.side*(.25+s.powers.growth*.12);
      step.time=s.time;
      step.strength=(wasUp?1.46:1)+.43*s.powers.growth;
    }
    last=stride;
    wasUp=airborne;
    drops.count=0;
    for(let i=0;i<steps.length;i++){
      const step=steps[i],a=s.time-step.time,mark=marks[i];
      if(a<0||a>.83||s.distance-step.at>7){
        mark.set(0,0,0,0);continue;
      }
      const p=local(step.at,step.x);
      mark.set(p.x,p.z,a,Math.max(0,1-a/.83)*step.strength);
      const base=.34+elevation(s,step.at)-local.floor;
      for(let j=0;j<density;j++){
        const v=seeds[i*density+j];
        const vy=v.vy*step.strength;
        const h=a*(vy-8.5*a);
        if(h<=0)continue;
        obj.position.set(p.x+a*step.side*v.vx,base+h,p.z+v.vz*a);
        obj.rotation.z=-Math.atan2(step.side*v.vx,vy-17*a);
        obj.scale.set(v.radius*.72,v.radius*1.53,v.radius*.73);
        obj.updateMatrix();drops.setMatrixAt(drops.count++,obj.matrix);
      }
    }
    drops.visible=drops.count>0;
    if(drops.visible)drops.instanceMatrix.needsUpdate=true;
    const b = !home && s.branches?.find(item=>item.gate-5<s.distance+sight(s.speed) && item.merge>s.distance-10);
    flow(time,marks,b ? local(b.gate) : null,b ? b.merge-b.gate : 0);
  };
}
