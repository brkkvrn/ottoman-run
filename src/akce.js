import { T, texture } from './shapes.js';

// A radial die shared by the two faces. Both compact and high detail use
// the same artwork. The rim rolls around the edge instead of stretching it.
function die(){
 return texture(384,384,(c,w,h)=>{
  c.translate(w/2,h/2);
  const tau=Math.PI*2;
  const plate=c.createLinearGradient(-109,-176,96,182);
  ['#7a3309','#ffdc68','#ffaf11','#ffeb8b','#ad4804'].forEach((v,i)=>plate.addColorStop(i/4,v));
  c.fillStyle=plate;
  c.fillRect(-192,-192,384,384);
  const disk=(r,color)=>{
   c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  };
  disk(181,'#8b3b0a');disk(174,plate);disk(153,'#93400b');disk(147,'#ffd04c');
  disk(140,'#c2640f');disk(135,plate);
  for(let i=0;i<48;i++){
   c.rotate(tau/48);c.beginPath();c.arc(0,163,5,0,tau);
   c.fillStyle=i%2?'#fff3a7':'#ac4a07';c.fill();
  }
  c.lineJoin='round';
  function star(r,inner,shade,edge,dy){
   c.beginPath();
   for(let k=0;k<16;k++){
     const a=k*tau/16,radius=k%2?inner:r;
     c.lineTo(Math.sin(a)*radius,Math.cos(a)*radius+dy);
   }
   c.closePath();c.lineWidth=5;c.strokeStyle=edge;c.stroke();c.fillStyle=shade;c.fill();
  }
  star(126,85,'#8e3b09','#a45603',6);star(126,85,'#ffc137','#fff6b8',0);
  star(102,69,'#b25108','#894110',0);
  disk(62,'#ec8e11');
  c.save();
  c.beginPath();c.arc(-9,0,53,0,tau);c.clip();
  disk(64,'#fff3a2');
  c.beginPath();c.arc(8,-5,44,0,tau);c.fillStyle='#ec8e11';c.fill();c.restore();
  c.translate(26,-4);star(20,12,'#fffadc','#fff3ad',0);
 });
}

function mint(segments){
 const pos=[],uv=[],faces=[];
 // A bevel on each shoulder leaves a clearly readable edge on a turn.
 const rings=[[.246,.061],[.294,.076],[.325,.046],[.325,-.046],[.325,-.046],[.294,-.076],[.246,-.061]];
 for(let k=0;k<rings.length;k++){
  const [radius,z]=rings[k];
  for(let i=0;i<segments;i++){
   const a=2*Math.PI*i/segments, x=Math.cos(a),y=Math.sin(a);
   pos.push(x*radius,y*radius,z);
   // Duplicate the rear lip so the two faces never sample across the die.
   const r=k>=2 && k<=4 ? .487 : radius/.65;
   uv.push(.5+x*r*(k<4?1:-1),.5+y*r);
   if(k && k!==4){
    const j=(i+1)%segments,off=(k-1)*segments;
    faces.push(off+i,off+i+segments,off+j,off+j,off+i+segments,off+j+segments);
   }
  }
 }
 for(const [front,z,index] of [[true,.061,0],[false,-.061,(rings.length-1)*segments]]){
  const center=pos.length/3;
  pos.push(0,0,z);uv.push(.5,.5);
  for(let i=0;i<segments;i++){
   const j=(i+1)%segments;
   faces.push(center,index+(front?i:j),index+(front?j:i));
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(faces);g.computeVertexNormals();
 return g;
}

export function makeAkce(){
 const map=die();
 const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffcd54,emissiveIntensity:.62,roughness:.34,metalness:.36});
 mat.onBeforeCompile=shader=>{
  // A narrow reflection follows the die as it turns. Keep the silhouettes
  // warm beyond the first obstacle without showing hidden lanes through fog.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float glance=pow(max(0.,dot(normal,normalize(vec3(-.33,.21,1.)))),28.);
    float band=1.-smoothstep(.025,.12,abs(vMapUv.x+.45*vMapUv.y-.74-.48*normal.x));
    outgoingLight+=vec3(.99,.75,.28)*glance*band;
    #include <opaque_fragment>`);
 };
 const full=mint(32),small=mint(16);
 const coins=new T.InstancedMesh(full,mat,256);
 coins.name='Akçe';
 coins.instanceMatrix.setUsage(T.DynamicDrawUsage);
 coins.frustumCulled=false;
 return {coins,quality:compact=>{coins.geometry=compact?small:full}};
}
