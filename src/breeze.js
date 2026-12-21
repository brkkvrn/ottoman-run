import { T, texture } from './shapes.js';
import { randomStream } from './runner.js';
import { elevation } from './journey.js';

// A single strip for both wings, with the elbows leading the flexible
// primaries. UVs also locate the shoulder and the feather tips in the shader.
function makeGulls(time) {
  const g = new T.PlaneGeometry(2, 1, 24, 4);
  const {position, uv} = g.attributes;
  for(let i=0;i<position.count;i++){
    const r = Math.abs(position.getX(i)), v = uv.getY(i);
    const body = Math.max(0,1-r*9);
    const bow = .15*Math.sin(r*Math.PI*1.45);
    const chord = .17 + .11*Math.sin(r*Math.PI) - .16*r**3 + .46*body;
    position.setY(i, bow + .12*body + .044*Math.sin(v*Math.PI));
    position.setZ(i, (v-.5)*chord + .31*r*r - .5*bow);
  }
  g.computeVertexNormals();
  const mat = new T.MeshBasicMaterial({
    side:T.DoubleSide,
    map:texture(256,64,(c,w,h)=>{
      const plumage=c.createLinearGradient(0,0,w,0);
      for(const [at,color] of [[0,'#273349'],[.09,'#36415a'],[.12,'#d7dfeb'],[.39,'#aabaca'],[.46,'#fff5df'],[.54,'#fff5df'],[.61,'#aabaca'],[.88,'#d7dfeb'],[.91,'#36415a'],[1,'#273349']])
        plumage.addColorStop(at,color);
      c.fillStyle=plumage;
      c.fillRect(0,0,w,h);
      c.fillStyle='#34466a55';
      for(let x=0;x<w;x+=6) c.fillRect(x,0,1,h/2);
      c.fillStyle='#e39041';
      c.fillRect(w/2-6,h-10,12,10);
    }),
  });
  mat.onBeforeCompile=shader=>{
    shader.uniforms.flight=time;
    shader.vertexShader='uniform float flight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase = flight*5.6 + float(gl_InstanceID)*2.31;
      float glide = smoothstep(-.25,.69,sin(phase*.25));
      float r=abs(position.x);
      float a = mix(.15,.16+.59*sin(phase-r*.85),glide);
      transformed.y += r*sin(a);
      transformed.x *= cos(a);
    `);
  };
  return new T.InstancedMesh(g,mat,10);
}

function makePetals() {
  const g = new T.SphereGeometry(1, 8, 5);
  const p = g.attributes.position;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i);
    p.setXYZ(i, p.getX(i)*(.58+.2*z), p.getY(i)*.08 + .26*z*z, z);
  }
  g.computeVertexNormals();
  const map=texture(96,64,(c,w,h)=>{
    const paint=c.createLinearGradient(0,0,0,h);
    paint.addColorStop(0,'#fff3db');
    paint.addColorStop(.43,'#ffaebe');
    paint.addColorStop(1,'#db3b6a');
    c.fillStyle=paint;
    c.fillRect(0,0,w,h);
    c.strokeStyle='#ad182822';
    for(let i=0;i<w;i+=7){
      c.beginPath();
      c.moveTo(i,h);
      c.quadraticCurveTo(i+4,h*.6,i,4);
      c.stroke();
    }
  });
  return new T.InstancedMesh(g,new T.MeshLambertMaterial({map,emissive:0x571524}),144);
}

export function makeBreeze(scene) {
  const clock = {value:0}, obj = new T.Object3D(), rand=randomStream(1463);
  const seeds=Array.from({length:48},()=>({
    shift:rand(), drift:rand(), speed:.68+rand()*.73,
    phase:rand()*Math.PI*2, size:.045+rand()*.08,
  }));
  let flock, petals, crossing, previous, flightStart;
  function attach(mesh,name) {
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  function add(mesh) {
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count++,obj.matrix);
  }
  function show(mesh) {
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
  }
  return (s,local,time,id,compact)=>{
    if(flock)flock.visible=false;
    if(petals)petals.visible=false;
    clock.value=time;
    if(id===5 && s.weather!=='snow'){
      petals??=attach(makePetals(),'Erguvan');
      petals.count=0;
      const start=Math.floor((s.distance-6)/16);
      for(let k=start;k<start+3;k++){
        for(let j=0;j<(compact?20:48);j++){
          const v=seeds[j], side=j%2?1:-1;
          const age=(v.shift+time*v.speed*.16)%1;
          const at=(k+v.drift)*16+.69*Math.cos(time+v.phase);
          const x=side*(5.6-Math.sin(age*2.3)*(.3+v.shift*5.2))+.45*Math.sin(v.phase+time*2);
          const point=local(at,x);
          const fade=Math.min(1,age*8,(1-age)*10,(at-s.distance+4)*.8,(30+s.distance-at)*.2);
          if(fade<=0)continue;
          obj.position.set(point.x,elevation(s,at)-local.floor+.18+5.67*(1-age),point.z);
          obj.rotation.set(time*v.speed*3+v.phase,v.phase,Math.sin(time*1.8+v.phase)*1.3);
          obj.scale.setScalar(fade*v.size);
          add(petals);
        }
      }
      show(petals);
    }
    if((id!==1 && id!==3 && id<7) || s.weather==='night' || s.weather==='rain')return;
    flock??=attach(makeGulls(clock),'Martılar');
    flock.count=0;
    const index=Math.floor((s.distance+50)/72);
    const at=22+72*index, ahead=at-s.distance;
    if(ahead<3||ahead>54)return;
    const point=local(at), dir=index%2?-1:1;
    if(index!==crossing || previous!==s.route){
      previous=s.route;
      crossing=index;
      // Place each group on its own course so accelerating or swapping
      // lanes never reverses the wing beats or the direction of travel.
      flightStart=time-(47-ahead)/Math.max(8,s.speed);
    }
    const phase=time*.33+index*2.45;
    const mid=dir*(-5+4.2*(time-flightStart));
    const fade=Math.min(1,(ahead-3)/5,(54-ahead)/12);
    for(let i=0;i<(compact?5:8);i++){
      const v=seeds[i];
      const x=mid-dir*i*1.82;
      const z=(i%2?-1:1)*i*.78+v.drift+.92*Math.sin(phase*2.1);
      const h=6.8+v.shift*1.85+.64*Math.sin(phase+v.phase*.21);
      obj.position.set(point.x+x*Math.cos(point.yaw)+z*Math.sin(point.yaw),
        elevation(s,at)-local.floor+h,point.z+z*Math.cos(point.yaw)-x*Math.sin(point.yaw));
      obj.rotation.set(.03,point.yaw-dir*(1.57+.15*Math.cos(phase*2.1)),.32*Math.sin(phase+v.phase*.25),'YXZ');
      obj.scale.setScalar((.62+v.drift*.58)*fade);
      add(flock);
    }
    show(flock);
  };
}
