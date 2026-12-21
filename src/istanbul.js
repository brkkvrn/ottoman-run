import { T, group, box, cyl, ball, texture, line, mesh, bake, glow } from './shapes.js';
import { brass, oak, lapis, lime, panel } from './ornament.js';
import { boat } from './districts.js';
import { selvi } from './trees.js';
import { waterMap, mural } from './artwork.js';
const stone = 0xbb8460,
  tile = 0xa74432,
  cream = 0xffda98,
  iron = 0x324359;
const sides = [-1, 1];
const pool = new T.MeshStandardMaterial({
  map: waterMap,
  color: 0x72e7ee,
  emissiveMap: waterMap,
  emissive: 0x319ba2,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
  roughness: 0.24,
});
// Per-tile UVs are in running metres, including both sides of a gap.
const clock = {value:0};
const crossing = {value:new T.Vector4()};
const crossingLength = {value:0};
const contacts = Array.from({length:4},()=>new T.Vector4(0,0,0,0));
pool.onBeforeCompile = shader => {
  shader.uniforms.poolTime=clock;
  shader.uniforms.crossing=crossing;
  shader.uniforms.crossingLength=crossingLength;
  shader.uniforms.footfalls={value:contacts};
  const varying='varying vec2 poolUV, poolXZ;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    poolUV = vec2((uv.x-.5)*7.68,uv.y*12.);
    poolXZ=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=varying+'uniform float poolTime,crossingLength; uniform vec4 footfalls[4], crossing;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    // Sway the reflected columns and split each turquoise lantern into
    // narrow strokes. Keep the underwater pavement visible between them.
    float wave=texture2D(map, vMapUv*vec2(-.83,1.5)+poolTime*vec2(.024,-.035)).g;
    float swell=texture2D(map,vMapUv).r;
    vec2 point=poolUV+vec2(wave-.33,swell-.24)*vec2(.75,.42);
    float side=abs(point.x);
    float band=abs(fract(point.y/6.+.5)-.5)*6.;
    float caustic=smoothstep(.19,.68,wave+.6*swell);
    float pillar=1.-smoothstep(.04,.44,band);
    float pier=smoothstep(1.32,3.58,side);
    float shaft=1.-smoothstep(.05,.69,abs(side-2.46+.19*band));
    float edge=1.-smoothstep(.05,.23,abs(side-2.87));
    outgoingLight*=1.-.44*pillar*pier;
    outgoingLight+=vec3(.035,.54,.76)*(shaft+.48*edge)*(.08+.92*caustic)*(.38+.62*pillar);
    outgoingLight+=vec3(.19,.62,.56)*pow(caustic,3.)*.28;
    // One wet apron at each end of the drawbridge. Keep the three
    // coloured lane symbols visible on the approach under the water.
    vec2 bank=poolXZ-crossing.xy;
    float at=dot(bank,crossing.zw);
    float inward=dot(bank,vec2(crossing.w,-crossing.z));
    float clearWater = (1.-smoothstep(6.,9.,min(abs(at),abs(at-crossingLength)))) *
      (1.-smoothstep(3.1,3.53,abs(inward)));
    diffuseColor.a *= 1.-clearWater*.79;
    if(vViewPosition.z<15.) {
      float foam=0.;
      for(int i=0;i<4;i++){
        vec4 mark=footfalls[i];
        float dist=length(poolXZ-mark.xy)+.036*wave;
        float a=mark.z;
        float crest=1.-smoothstep(.002,.052,abs(dist-a*1.04-.08));
        float wake=1.-smoothstep(.002,.033,abs(dist-a*.69-.02));
        foam+=(crest+.6*wake)*mark.w;
      }
      outgoingLight+=vec3(.72,1.45,1.7)*foam;
      diffuseColor.a+=min(.28,foam*.17);
    }
    #include <opaque_fragment>
  `);
};
export function waterway(root, gap) {
  for (const z of gap ? [-2.23, -9.77] : [-6]) {
    const len = gap ? 4.46 : 12;
    const plane = mesh(root, new T.PlaneGeometry(7.68, len, 20, 22), pool, 0, 0.32, z);
    plane.rotation.x = -Math.PI / 2;
    const {position:pos,uv}=plane.geometry.attributes;
    for(let i=0;i<uv.count;i++) uv.setY(i,(pos.getY(i)-z)/12);
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.021 * Math.sin(pos.getX(i) * 3) * Math.cos((z - pos.getY(i)) * Math.PI));
    plane.geometry.computeVertexNormals();
  }
}
export function flow(t,marks,gate,span) {
  crossingLength.value=span;
  clock.value=t;
  if(gate)crossing.value.set(gate.x,gate.z,-Math.sin(gate.yaw),-Math.cos(gate.yaw));
  else crossing.value.set(0,1000,0,-1);
  for(let i=0;i<contacts.length;i++)contacts[i].copy(marks[i]);
  pool.opacity = 0.48 + 0.06 * Math.sin(t * 2);
  if (pool.map) pool.map.offset.set(0.029 * t, 0.044 * t);
}
// Hang the cloth by the hoist. Both faces share the same stitched emblem.
const breeze = { value: 0 };
const silk = new T.MeshStandardMaterial({
  map: texture(384, 256, (c, w, h) => {
    const field = '#c0182c', silk = '#fff5dc';
    c.fillStyle = field;
    c.fillRect(0, 0, w, h);
    c.fillStyle = silk;
    c.beginPath();
    c.arc(127, 128, 68, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = field;
    c.beginPath();
    c.arc(152, 128, 54, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = silk;
    c.beginPath();
    for (let n = 0; n < 10; n++) {
      const a = n * Math.PI / 5, r = n % 2 ? 14 : 36;
      c.lineTo(220 - r * Math.cos(a), 128 + r * Math.sin(a));
    }
    c.fill();
    c.fillStyle = '#ffffff0b';
    for (let j = 0; j < h; j += 3) c.fillRect(0, j, w, 1);
    c.strokeStyle = '#ffecb744';
    c.lineWidth = 2;
    c.setLineDash([4, 3]);
    c.strokeRect(5, 5, w-10, h-10);
    c.fillStyle = '#f1cf98';
    c.fillRect(0, 0, 6, h);
  }),
  side: T.DoubleSide, roughness: .74, emissive: 0x501016, emissiveIntensity: .38,
});
silk.onBeforeCompile = shader => {
  shader.uniforms.breeze = breeze;
  shader.vertexShader = 'uniform float breeze;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float u = uv.x;
    float p = u*8.7 - breeze*4.1 + position.x*.25 + uv.y*.46;
    transformed.z += u*(.21*sin(p) + .09*cos(p*1.72) + .13*sin(breeze*2.5));
    transformed.y += u*(.055*cos(p) + .05*cos(p*.73) - .14*u);
    transformed.x -= u*.034*cos(p);
  `);
  shader.fragmentShader = 'uniform float breeze;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    diffuseColor.rgb *= .91+.17*cos(9.2*vMapUv.x-breeze*4.1+.46*vMapUv.y);
  `);
};
function flag(g, x, y, z) {
  cyl(g, iron, x, y, z, 0.035, 0.052, 3.7, 7);
  ball(g, brass, x, y + 1.94, z, 0.09);
  mesh(g, new T.PlaneGeometry(1.98, 1.32, 16, 4), silk, x + 1, y + 1.11, z);
}
export function stirFlags(t) {
  breeze.value = t;
}
function walls(g, s, k) {
  const x = s * 5.1;
  box(g, stone, x, -2.13, -6, 2.6, 6.64, 12);
  for (let i = 0; i < 8; i++) {
    const z = -0.75 - 1.5 * i;
    box(g, stone, s * 4.48, 1.68, z, 1.3, 1, 1);
    box(g, cream, s * 4.48, 2.21, z, 1.39, 0.12, 1.1);
  }
  for (const y of [0.2, 0.34, 1.14]) box(g, y > 1 ? cream : tile, x, y, -6, 2.69, 0.093, 12);
  if (k % 2 === (s + 1) / 2) {
    const f = group(g, s * 7.6, 0, -6);
    cyl(f, stone, 0, 1.12, 0, 3.68, 3.86, 9.16, 10);
    for (const y of [1.05, 1.3, 2.93, 3.14, 4.86, 5.64])
      cyl(f, y > 4 ? cream : tile, 0, y, 0, 3.87, 3.87, 0.145, 10);
    for (let i = 0; i < 10; i++) {
      const bay = group(f);
      bay.rotation.y = ((i + 0.5) * Math.PI) / 5;
      box(bay, stone, 0, 6.14, 3.19, 1.42, 1.1, 0.64);
      box(bay, cream, 0, 6.74, 3.19, 1.47, 0.12, 0.76);
      box(bay, iron, 0, 4, 3.6, 0.24, 1.07, 0.1);
    }
    flag(f, 0, 7, 0);
    const banner = group(f);
    banner.rotation.y = (-s * Math.PI) / 2;
    mural(banner, 7, 0, 3.35, 3.89, 1.69, 3.36);
  }
}
function suspension(g, s, k) {
  const x = s * 4.65;
  for (const h of [0.29, 1.14]) box(g, iron, x, h, -6, 0.13, 0.14, 12);
  for (let i = 0; i < 12; i++) box(g, iron, x, 0.62, -i, 0.06, 1.23, 0.06);
  const height = (t) => 5 + 9 * ((t - 24) / 24) ** 2;
  const points = [];
  for (let i = 0; i <= 12; i += 2) {
    const h = height(k * 12 + i);
    points.push([x, h, -i]);
    if (i < 12) cyl(g, cream, x, h / 2, -i, 0.041, 0.052, h, 6);
  }
  line(g, 0xb53931, 0.19, points);
  if (k === 0) {
    box(g, 0xa53a35, x, 5.5, 0, 1.02, 21, 1.19);
    box(g, cream, x, 7.8, 0.64, 0.19, 16.5, 0.086);
    for (const h of [10.34, 15.1]) box(g, 0xac3930, x / 2, h, 0, 4.7, 0.95, 1.06);
    ball(g, 0xff3411, x, 16.15, 0, 0.15);
  }
  for (const y of [0.03, 0.94]) box(g, cream, s * 3.68, y, -6, 0.08, 0.04, 12);
}
function galata(g, x, z) {
  const t = group(g, x, 0, z);
  // A masonry quay and staggered waterfront houses under the tower.
  // Put the near faces on the quay, clear of both the pier and fishing rods.
  box(t,0x864a3f,0,-2.45,0,10.8,2.46,15.8);
  box(t,0xd7986e,0,-1.2,0,11.04,.28,16.02);
  for(const side of sides){
    const quay=group(t,0,-1,side*7.22);
    if(side<0)quay.rotation.y=Math.PI;
    // The end of the waterfront is visible long before the side street.
    box(quay,0x755045,-1.22,-.38,.88,8.27,.92,.71);
    box(quay,cream,-1.22,.09,.9,8.41,.13,.82);
    for(let n=0;n<9;n++){
      box(quay,0x57353a,n-5,-.97,1.28,.22,2.81,.26);
      box(quay,brass,n-5,.11,1.28,.24,.1,.27);
      box(quay,stone,n-5,-1.12,1.08,.95,.54,.26);
    }
    for(let n=0;n<7;n++)
      box(quay,0x9f7057,3.74,-.18-n*.31,1.05+n*.28,2.74,.38,.54);
    for(let n=0;n<2;n++){
      const pavilion=group(quay,-3.2+n*3.18,0,-2.45);
      const y=n===0?3.61:2.7;
      box(pavilion,n===0?0xc97253:0xf7cf9b,0,y*.5,0,3.09,y,3.26);
      box(pavilion,oak,0,y-1.05,1.77,3.1,1.64,.43);
      for(let j=-1;j<=1;j++){
        panel(pavilion,15,j*.9,y-1.05,2,.75,1.33);
        box(pavilion,iron,j*.9,.47,1.65,.57,.91,.086);
      }
      box(pavilion,tile,0,y+.03,0,3.4,.28,3.94);
      for (const s of sides){
        const roof=panel(pavilion,10,0,y+.43,s*.98,3.4,2.2);
        roof.rotation.set(-1.22,s<0?Math.PI:0,0,'YXZ');
      }
    }
    selvi(quay,1.68,0,-1.68,4.75,3,.74);
    selvi(quay,1.3,0,-.69,3.87,4,.67);
  }
  for (let i=-3; i<=3; i++){
    const z=i*2.21;
    const home=group(t,3.54,-1.08,z);
    home.rotation.y=Math.PI/2;
    const h=[3.03,2.32,3.6,2.73,3.12,3.86,2.43][i+3];
    box(home,[0xd79569,0xeec491,0x9d4741][(i+3)%3],0,h/2,0,2.18,h,1.96);
    box(home,oak,0,h-.84,1,1.89,1.31,.34);
    for (const k of [-1,0,1]) {
      panel(home,15,k*.58,h-.84,1.18,.51,1.04);
      box(home,iron,k*.59,h*.2,1,.38,.56,.08);
    }
    box(home,oak,0,h-1.55,1,1.92,.12,.56);
    box(home,oak,0,h,0,2.24,.12,2.66);
    for(const k of sides){
      // Close each gable with a narrow prism under the roof tiles.
      const gable=box(home,tile,k*1.077,h+.21,0,.095,.71,2.65);
      const p=gable.geometry.attributes.position;
      for(let n=0;n<p.count;n++)if(p.getY(n)>0)p.setZ(n,0);
      gable.geometry.computeVertexNormals();
      const slope = panel(home,10,0,h+.28,k*.65,2.27,1.55);
      slope.rotation.set(-1.13,k<0?Math.PI:0,0,'YXZ');
    }
    box(t,oak,5.31,-1.96,z,.38,2.92,.34);
  }
  cyl(t, stone, 0, 1, 0, 2.46, 2.74, 10, 18);
  for (const y of [3.96, 4.22, 5.96]) cyl(t, cream, 0, y, 0, 2.86, 2.86, 0.19, 18);
  for (let i = 0; i < 16; i++) {
    const a = group(t);
    a.rotation.y = (i * Math.PI) / 8;
    for(const y of [.6,2.62]){
      box(a,iron,0,y,2.61,.41,1.08,.09);
      box(a,0xf1b35c,0,y,2.67,.24,.77,.04);
    }
    box(a,iron,0,4.46,2.76,.06,.72,.06);
    box(a, iron, 0, 5.08, 2.49, 0.55, 1.24, 0.09);
    box(a, 0xffbe56, 0, 5.05, 2.55, 0.39, 0.85, 0.06);
    panel(a, 15, 0, 5.05, 2.585, 0.37, 0.83);
  }
  cyl(t,oak,0,4.82,0,2.84,2.84,.085,20);
  cyl(t, lapis, 0, 8.44, 0, 0.05, 2.89, 4.95, 18);
  cyl(t, brass, 0, 11.16, 0, 0.024, 0.13, 1.1);
}
function pavilionRoof(f) {
  // Clip the four sloping faces at the hips without squeezing the top row.
  const base = 5.31 / Math.SQRT2, top = 0.57 / Math.SQRT2;
  const rise = 1.29, run = base - top;
  for (let i = 0; i < 4; i++) {
    const side = group(f, 0, 3.12, 0);
    side.rotation.y = i * Math.PI / 2;
    const face = panel(side, 10, 0, 0, (base + top) / 2, 2 * base, Math.hypot(run, rise));
    face.rotation.x = -Math.atan2(run, rise);
    const { position, uv } = face.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      if (position.getY(j) < 0) continue;
      const x = Math.sign(position.getX(j)) * top;
      position.setX(j, x);
      uv.setX(j, (base + x) / 2.56);
    }
  }
  box(f, oak, 0, 2.45, 0, 2 * base, 0.1, 2 * base);
}
function maiden(g, x, z) {
  const f = group(g, x, -2.94, z);
  cyl(f, stone, 0, 0, 0, 5.32, 5.58, 1.5, 12);
  box(f, lime, 0, 1.64, 0, 6.59, 2.13, 4.86);
  pavilionRoof(f);
  box(f, cream, 0, 5.04, 0, 2.83, 5, 2.83);
  for (const s of sides) {
    for (const h of [4.53, 5.86]) {
      box(f, iron, s * 0.57, h, 1.43, 0.55, 0.87, 0.1);
      box(f, iron, s * 1.43, h, 0, 0.1, 0.87, 0.54);
      panel(f, 15, s * 0.57, h, 1.487, 0.46, 0.78);
      panel(f, 15, s * 1.487, h, 0, 0.46, 0.78, (s * Math.PI) / 2);
    }
    for (let i = -2; i <= 2; i++) {
      box(f, iron, i * 1.1, 1.69, s * 2.46, 0.6, 1.19, 0.12);
      panel(f, 15, i * 1.1, 1.69, s * 2.53, 0.5, 1.09, s > 0 ? 0 : Math.PI);
    }
  }
  // The small gallery under the lantern runs around all four sides.
  for(let n=0;n<4;n++){
    const gallery=group(f);
    gallery.rotation.y=n*Math.PI/2;
    box(gallery,brass,0,7.18,1.76,3.62,.059,.068);
    for(let i=-4;i<=4;i++)box(gallery,iron,i*.39,6.93,1.74,.046,.54,.046);
    box(gallery,0xffb33c,0,6.95,1.407,2.86,.49,.08);
    box(gallery,oak,0,4.08,1.42,3.05,.12,.15);
  }
  for(const side of sides){
    for(let i=-1;i<=1;i++){
      box(f,oak,side*3.31,1.61,i*1.45,.1,1.16,.94);
      panel(f,15,side*3.373,1.61,i*1.45,.79,1.02,side*Math.PI/2);
    }
    box(f,oak,side*3.31,2.28,0,.17,.14,4.99);
    box(f,oak,side*3.31,.96,0,.19,.12,5.06);
  }
  for (const y of [6.62, 7.26]) box(f, oak, 0, y, 0, 3.6, 0.19, 3.6);
  ball(f, lapis, 0, 7.28, 0, 1.67, 1.2, 1.65, 12);
  cyl(f, lapis, 0, 8.34, 0, 0.17, 0.71, 1.74, 12);
  flag(f, 0, 10.1, 0);
}
const lightFan=new T.MeshBasicMaterial({
  map:texture(192,64,(c,w,h)=>{
    const core=c.createLinearGradient(0,0,0,h);
    for(const [p,a] of [[0,0],[.22,.22],[.47,.64],[.56,.64],[.76,.22],[1,0]])
      core.addColorStop(p,'rgba(255,219,132,'+a+')');
    c.fillStyle=core;
    c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-in';
    const fade=c.createLinearGradient(0,0,w,0);
    fade.addColorStop(0,'white');
    fade.addColorStop(1,'transparent');
    c.fillStyle=fade; c.fillRect(0,0,w,h);
  }),
  transparent:true, side:T.DoubleSide, blending:T.AdditiveBlending, depthWrite:false,
});
function beacon(g,x,z) {
  const beam=group(g,x,4.01,z);
  beam.name='Beacon';
  const fan=new T.PlaneGeometry(8,2.3,8,1);
  const {position:p,uv}=fan.attributes;
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*(.24+.76*uv.getX(i)));
  mesh(beam,fan,lightFan,5.5,0,0);
  glow(beam,0xffbb55,1.83,0,0,2.64,.89);
  glow(beam,0xffeda9,1.84,0,0,1.36,.92);
}

export function landmark(root, g, id, k, bend) {
  if ((id === 8 || id === 9) && k === 3) {
    const sight = group(root);
    sight.name = 'Landmark';
    if (id === 8) galata(sight, -13.44, -6);
    else maiden(sight, -9.86, -6);
    bake(sight);
    if(id===9)beacon(sight,-9.86,-6);
  }
  if (!bend && id >= 7 && k === 3) {
    const h=boat(root, 13, -5, 1);
    h.name='Sailboat';
    bake(h);
  }
  for (const s of sides) {
    if (id === 6) walls(g, s, bend ? -1 : k);
    if (id === 7) suspension(g, s, k);
    if (id === 8 || id === 9) {
      const x = s * 4.15;
      for (let j = 0; j < 8; j++) {
        const z = -1.5 * j;
        if (id===9) {
          // Porcelain posts and turned rails on the islet walkway.
          box(g,0xe8d2a6,x,.48,z,.165,1.09,.165);
          box(g,0x24606b,x,.15,z,.26,.31,.27);
          box(g,brass,x,1.08,z,.24,.1,.24);
          if(j%2===0)cyl(g,brass,x,1.23,z,.016,.1,.24,6);
          box(g,0x1c5964,x,.48,z-.75,.086,.16,1.4);
          for(const sign of sides)
            box(g,0x24606b,x,.48,z-.75+sign*.34,.071,1.03,.084).rotation.x=sign*.82;
          const plaque=group(g,x,.48,z-.75);
          plaque.rotation.y=-s*Math.PI/2;
          plaque.rotation.z=Math.PI/4;
          box(plaque,brass,0,0,0,.45,.45,.154);
          panel(plaque,2,0,0,.082,.379,.379);
          continue;
        }
        box(g, lapis, x, 0.47, z, 0.13, 1.1, 0.12);
        box(g, brass, x, 0.48, z - 0.75, 0.84, 0.84, 0.08).rotation.y = Math.PI / 2;
        const f = group(g, x, 0.49, z - 0.76);
        f.rotation.y = Math.PI / 2;
        box(f, lapis, 0, 0, 0, 0.59, 0.59, 0.13).rotation.z = Math.PI / 4;
        panel(f, 13, 0, 0, -s * 0.072, 0.5, 0.5).rotation.z = Math.PI / 4;
      }
      box(g, id===8 ? lapis : 0xf1d8aa, x, 1, -6, 0.25, 0.14, 12);
      if (id === 8) {
        const rod = group(g, x, 0.8, -4);
        rod.rotation.z = -s * 1.03;
        cyl(rod, oak, 0, 2, 0, 0.025, 0.062, 4.35, 6);
        cyl(rod, brass, 0, 1.1, 0, 0.07, 0.07, 0.12, 6);
        cyl(g, cream, s * 7.7, 0.04, -4, 0.01, 0.01, 5.9, 4);
      }
    }
  }
}
