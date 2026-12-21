import { T, texture } from './shapes.js';

// The same spray of tapered sparks blooms at each enemy as the travelling
// seal reaches it. Leave the centre clear so the tumbling body reads.
export function makeContactFlashes(scene) {
  const map = texture(256, 256, (c) => {
    c.translate(128, 128);
    const fire = c.createRadialGradient(0, 0, 8, 0, 0, 123);
    fire.addColorStop(0, '#ff651000');
    fire.addColorStop(0.27, '#fff6c0');
    fire.addColorStop(0.53, '#ffb020');
    fire.addColorStop(1, '#ff582000');
    c.fillStyle = fire;
    c.strokeStyle = '#fff3ae';
    c.shadowColor = '#ff6a00';
    c.shadowBlur = 7;
    c.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.beginPath();
      c.moveTo(21, 0);
      c.lineTo(47, -4);
      c.lineTo(72 + ((i * 37) % 53), 2);
      c.lineTo(50, 3);
      c.fill();
      c.beginPath();
      c.arc(0, 0, 39 + (i % 3), 0, 0.19);
      c.stroke();
    }
  });
  const flashes = [];
  let used = 0;
  return {
    reset() {
      while (used) flashes[--used].visible = false;
    },
    at(x, y, z, age, dir) {
      if (age >= 0.27) return;
      if (!flashes[used]) {
        const sprite = new T.Sprite(
          new T.SpriteMaterial({
            map,
            transparent: true,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        );
        flashes.push(sprite);
        scene.add(sprite);
      }
      const sprite = flashes[used++];
      const t = age / 0.27;
      sprite.visible = true;
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(1.2 + 4.6 * (1 - (1 - t) ** 3));
      sprite.material.rotation = dir * t * 0.48;
      sprite.material.opacity = 1 - T.MathUtils.smoothstep(t, 0.17, 1);
    },
  };
}

// One contact frame and a receding pressure wave. Anchor both to the palm
// at release, so the burst doesn't follow the wrist across the body.
export const HIT_STOP = 0.115;
export function makeSlapImpact(renderer, camera, root) {
  const hand = root.getObjectByName('HandR');
  const origin = new T.Vector3();
  const uniforms = {
    center: { value: new T.Vector3() },
    aspect: { value: 1 },
    age: { value: 0 },
    strength: { value: 1 },
  };
  const burst = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
      varying vec2 v;
      void main(){v=position.xy; gl_Position=vec4(v,0.,1.);}
    `,
      fragmentShader: `
      varying vec2 v;
      uniform vec3 center;
      uniform float age,aspect,strength;
      float hash(float v){return fract(sin(v*12.77)*41721.36);}
      void main(){
        vec2 p=(v-center.xy)*vec2(aspect,1.);
        float r=length(p), a=atan(p.y,p.x);
        float held=1.-step(0.,age);
        float t=max(0.,age);
        float fade=1.-smoothstep(.08,.46,t);
        float life=1.-smoothstep(.0,.23,t);
        float turn=a/6.2831853+.5;
        // Long broken ink strokes converge in the held pose. The thinner
        // gold strokes shoot outwards as the seal leaves his hand.
        float row=floor(184.*turn);
        float seed=hash(row);
        float tip=abs(fract(184.*turn)-.5);
        float edge=length(v*vec2(.88,1.));
        float ink=smoothstep(.33,1.27,edge)*(.47+.46*seed);
        float streak=smoothstep(.44+.48*seed,1.04+.4*seed,r);
        ink+=streak*(1.-smoothstep(.0,.27,tip))*step(.43,seed);
        float dark=min(.94,ink+.12)*mix(.56*fade,1.,held)*strength;
        vec3 col=vec3(.046,.012,.084)*dark;
        float opacity=dark;
        float shard=hash(floor(64.*turn));
        float tooth=pow(1.-abs(fract(64.*turn)-.5)*2.,4.)*shard;
        float spike=pow(abs(cos(4.*a+.53)),25.);
        float radius=.076+(.14*tooth+.23*spike)*mix(1.55,1.,held);
        float core=1.-smoothstep(.0,.15,t);
        float star=1.-smoothstep(radius,radius+.014,r);
        float shine=exp(-r*5.)*(.8+1.45*life);
        float slash=exp(-abs(p.y-.19*p.x)*176.)*exp(-r*1.85);
        float flash=(star+slash+shine)*core;
        // Two uneven shock fronts, with a hollow centre to keep the
        // flying enemies visible through the expanding rings.
        float travel=1.-pow(1.-min(1.,t/.44),2.);
        float wave=.18+1.68*travel;
        float ripple=.023*sin(a*9.+t*21.)+.016*sin(a*19.-t*33.);
        float d=abs(r-wave*(1.+ripple+.08*tooth));
        float ring=exp(-d*24.)+1.4*exp(-d*105.);
        float echo=exp(-abs(r-wave*.69*(1.-ripple))*96.);
        float dust=r-(.14+travel*(.34+seed*2.1));
        float sparks=(1.-smoothstep(.008,.13,tip))*exp(-abs(dust)*10.)*step(.23,seed);
        float trail=(ring+.85*echo+sparks*2.)*(1.-held)*fade;
        float rays=streak*step(.62,seed)*(1.-smoothstep(.008,.09,tip))*fade;
        vec3 hot=mix(vec3(1.,.32,.025),vec3(1.,.95,.61),smoothstep(.23,1.,flash+trail));
        float energy=flash+trail+rays;
        col+=hot*energy+vec3(1.,.9,.68)*star*core;
        opacity+=energy;
        gl_FragColor=vec4(col/max(.001,opacity),min(1.,opacity));
      }
    `,
    }),
  );
  burst.frustumCulled = false;
  renderer.compile(burst, camera);
  let last;
  return (effect, time, held, shake) => {
    const age = time - effect.time;
    if (age >= 0.46) return;
    if (effect !== last) {
      hand.localToWorld(origin.set(0.012, -0.14, 0));
      last = effect;
    }
    uniforms.center.value.copy(origin).project(camera);
    uniforms.aspect.value = camera.aspect;
    uniforms.age.value = held ? -1 : age;
    uniforms.strength.value = shake ? 1 : 0.55;
    const clear = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.render(burst, camera);
    } finally {
      renderer.autoClear = clear;
    }
  };
}
