import { T, group, ball, cyl, box, mesh, texture, bake, line, glow, shadow, disc, ring } from './shapes.js';
import { plank, mosaic, oak, ruby, brass, jade, lapis, lime } from './ornament.js';
import { elevation } from './journey.js';
import { insignia } from './insignia-art.js';
import { randomStream } from './runner.js';

function enamel() {
  const map = texture(768, 180, (c, w, h) => {
    const blue = c.createLinearGradient(0, 0, 0, h);
    blue.addColorStop(0, '#002a39');
    blue.addColorStop(0.45, '#075961');
    blue.addColorStop(1, '#001724');
    c.fillStyle = blue;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 4; j++) {
        c.save();
        c.translate(24 + i * 48, 20 + j * 48);
        c.rotate(0.785);
        c.strokeStyle = '#ffdaa227';
        c.strokeRect(-17, -17, 34, 34);
        c.rotate(0.785);
        c.strokeRect(-16, -16, 32, 32);
        c.restore();
      }
    c.strokeStyle = '#ffd077';
    for (const n of [4, 14]) {
      c.lineWidth = n === 4 ? 7 : 2;
      c.strokeRect(n, n, w - 2 * n, h - 2 * n);
    }
    c.font = 'bold 150px Georgia,serif';
    c.textAlign = 'center';
    c.fillStyle = '#ffedb6';
    c.shadowColor = '#110a19';
    c.shadowBlur = 5;
    c.shadowOffsetY = 6;
    c.fillText('2 000 m', 384, 132);
  });
  return new T.MeshBasicMaterial({ map });
}

// Two banks of small, folded gold leaves rise from the last six lamps.
// Emit in road space so a change of pace never drags them behind the gate.
function celebration(root) {
  const rng=randomStream(2000);
  const flakes=Array.from({length:162},(_,i)=>({
    side:i%2?1:-1, row:i%3, delay:.21*rng(), speed:4.9+4*rng(),
    sideSpeed:.25+2.45*rng(), drift:rng()*4-2, phase:rng()*6.28,
    size:.053+.082*rng(),
  }));
  const leaf=texture(32,64,(c,w,h)=>{
    const foil=c.createLinearGradient(0,0,w,h);
    ['#ae5d1d','#ffc44a','#fff9bf','#ffcb40','#db7531'].forEach((color,i)=>foil.addColorStop(i/4,color));
    c.fillStyle=foil;
    c.fillRect(0,0,w,h);
    c.fillStyle='#ffffff87'; c.fillRect(w/2,0,2,h);
  });
  const petals=new T.InstancedMesh(new T.PlaneGeometry(.74,1.5),
    new T.MeshBasicMaterial({map:leaf,side:T.DoubleSide}),flakes.length);
  petals.name='Zafer';
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.frustumCulled=false;
  root.add(petals);
  const point=new T.Object3D();
  let route;
  const fired=[null,null,null];
  return (s) => {
    if(route!==s.route){
      route=s.route;
      fired.fill(null);
    }
    petals.count=0;
    for(let k=0;k<3;k++){
      const distance=s.finishAt-s.distance-(3+4*k);
      if(distance < s.speed*(.58+k*.055)) fired[k]??=s.time;
    }
    for(const v of flakes){
      if(fired[v.row]===null)continue;
      const t=s.time-fired[v.row]-v.delay;
      if(t<0||t>1.3)continue;
      const height=1.53+t*(v.speed-6.8*t);
      if(height<.15)continue;
      point.position.set(v.side*(3.34-v.sideSpeed*t+.13*Math.sin(v.phase+10*t)),
        height,3+4*v.row+v.drift*t);
      point.scale.setScalar(v.size*Math.min(1,t*11,(1.3-t)*5));
      point.rotation.set(v.phase+t*8,t*7,v.phase-t*5);
      point.updateMatrix();
      petals.setMatrixAt(petals.count++,point.matrix);
    }
    petals.visible=petals.count>0;
    if(petals.visible)petals.instanceMatrix.needsUpdate=true;
  };
}

export function finishGate(scene) {
  const root = group(scene),
    arch = group(root);
  root.visible = false;
  for (const sign of [-1, 1]) {
    const x = 3.34 * sign;
    plank(arch, 5, x, 2.3, 0, 0.49, 4.6, 0.5);
    for (const y of [0.24, 0.59, 2.86, 3.2, 4.38, 4.64]) {
      box(arch, brass, x, y, 0, 0.62, 0.095, 0.6);
      box(arch, oak, x, y - 0.105, 0, 0.57, 0.12, 0.58);
    }
    ball(arch, jade, x, 4.81, 0, 0.37, 0.4, 0.37, 12);
    cyl(arch, brass, x, 5.27, 0, 0.01, 0.09, 0.54, 8);
    ball(arch, brass, x, 5.25, 0, 0.094, 0.095, 0.094, 8);
    for (const y of [1.74, 3.04, 4.05]) mosaic(arch, x, y, 0.3, 0.235);
    shadow(root, x, 0, 1.05, 1.2);
    for (let k = 0; k < 3; k++) {
      const z = 3 + 4 * k;
      cyl(arch, oak, x, 0.52, z, 0.068, 0.116, 1.04, 8);
      cyl(arch, lime, x, 1.23, z, 0.17, 0.19, 0.5, 8);
      for (const y of [0.98, 1.48]) cyl(arch, brass, x, y, z, 0.17, 0.245, 0.115, 8);
      cyl(arch, ruby, x, 1.63, z, 0.02, 0.195, 0.235, 8);
      glow(root, 0xffb237, x, 1.21, z + 0.15, 1.45, 0.78);
    }
    line(arch, brass, 0.035, [
      [sign * 1.5, 3.7, 0.03],
      [sign * 2.55, 3.22, 0.03],
      [x, 3.77, 0.03],
    ]);
    for (let i = 0; i < 5; i++) {
      const px = sign * (1.76 + i * 0.295),
        py = 3.2 + (i - 2.3) ** 2 * 0.044;
      cyl(arch, i % 2 ? jade : ruby, px, py - 0.134, 0.12, 0.174, 0.009, 0.375, 4);
      ball(arch, brass, px, py - 0.34, 0.12, 0.046, 0.055, 0.046, 6);
    }
  }
  box(arch, lapis, 0, 4.12, 0, 6.56, 0.48, 0.33);
  for (const y of [3.87, 4.36]) box(arch, brass, 0, y, 0, 6.73, 0.078, 0.42);
  box(arch, brass, 0, 4.15, 0.23, 3.92, 1, 0.22);
  mesh(arch, new T.PlaneGeometry(3.82, 0.895), enamel(), 0, 4.15, 0.347);
  for (const sign of [-1, 1]) mosaic(arch, 2.37 * sign, 4.12, 0.21, 0.392);
  // The last gate carries the player's actual seals from this run.
  const awards=group(root);
  let current=-1;
  box(arch, oak, 0, 3.44, .12, 2.65, .72, .21);
  for(const y of [3.08,3.76])box(arch,brass,0,y,.145,2.68,.048,.27);
  for(let i=0;i<3;i++){
    const x=(i-1)*.87;
    disc(arch,0x1f1220,x,3.43,.28,.338,.095,24);
    ring(arch,brass,x,3.43,.34,.334,.026);
    ring(arch,0x985f35,x,3.43,.34,.25,.009);
  }
  bake(arch);
  const toss=celebration(root);
  // A single textured particle draw, with no updates elsewhere in the run.
  const stars = new Float32Array(84 * 3);
  const points = new T.BufferGeometry();
  points.setAttribute('position', new T.BufferAttribute(stars, 3));
  const map = texture(32, 32, (c) => {
    c.translate(16, 16);
    c.fillStyle = '#fff8b1';
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      c.lineTo(k % 2 ? 3 : 15, 0);
      c.rotate(Math.PI / 4);
    }
    c.fill();
  });
  const dust = new T.Points(
    points,
    new T.PointsMaterial({ size: 0.132, color: 0xffca59, map, transparent: true, depthWrite: false }),
  );
  dust.frustumCulled = false;
  root.add(dust);
  return (sim, local, t, home) => {
    root.visible = !home && sim.finishAt - sim.distance < 86;
    if (!root.visible) return;
    if(current!==sim.startDistrict){
      current=sim.startDistrict;
      awards.clear();
      for(let i=0;i<3;i++){
        const badge=insignia(current,i).clone();
        badge.position.set((i-1)*.87,3.43,.38);
        badge.scale.setScalar(.625);
        awards.add(badge);
      }
    }
    for(let i=0;i<3;i++)awards.children[i].visible=!!(sim.badges&(1<<i));
    toss(sim);
    const p = local(sim.finishAt);
    root.position.set(p.x, elevation(sim, sim.finishAt) - local.floor, p.z);
    root.rotation.y = p.yaw;
    for (let i = 0; i < stars.length; i += 3) {
      stars[i] = Math.sin(i * 67.12) * 3 + 0.22 * Math.cos(0.85 * t + i);
      stars[i + 1] = 3.57 - ((i * 0.63 + t * (1.17 + 0.33 * Math.sin(i))) % 3.5);
      stars[i + 2] = Math.cos(i * 1.23) * 3.5 + 1.2;
    }
    points.attributes.position.needsUpdate = true;
  };
}
