import { T, texture } from './shapes.js';
import { SLAP } from './powers.js';

const { smoothstep, lerp } = T.MathUtils;

// A single illuminated corner, reflected across both axes in the frame shader.
// The two interlaced squares enclose a turquoise rosette. Split leaves taper
// into the double rules instead of stretching the motif on wide screens.
function finial() {
  return texture(512, 192, (c) => {
    c.scale(2, 2);
    c.translate(0, 96);
    c.scale(1, -1);
    c.strokeStyle = '#ffcb68';
    c.lineWidth = 1.3;
    const gold = c.createLinearGradient(0, 0, 0, 60);
    gold.addColorStop(0, '#ab5420');
    gold.addColorStop(0.32, '#fff5ab');
    gold.addColorStop(1, '#ffa93e');
    c.fillStyle = gold;
    c.fill(
      new Path2D('M0 85 Q12 74 12 52 Q32 69 52 41 Q77 8 133 21 C93 2 52 29 45 40 Q22 68 0 39Z'),
    );
    c.fill(
      new Path2D(
        'M39 46 Q60 17 90 25 C69 27 68 50 45 53 L55 42 Q51 40 39 46M0 86 L8 68 Q11 85 0 95Z',
      ),
    );
    c.stroke(new Path2D('M48 49 C72 46 88 19 107 33 S139 22 121 20 Q111 20 115 28'));
    c.fill(
      new Path2D(
        'M101 34 Q92 46 77 43 Q81 39 86 35 L74 36 Q90 26 101 34M132 28 Q150 18 192 17 Q162 19 150 27 L154 23Z',
      ),
    );
    for (const [x, y, r] of [
      [111, 26, 3],
      [142, 16, 4],
      [206, 16, 3],
      [221, 16, 1.5],
    ]) {
      c.beginPath();
      c.moveTo(x - r * 1.7, y);
      c.lineTo(x, y + r);
      c.lineTo(x + r * 1.7, y);
      c.lineTo(x, y - r);
      c.fill();
    }
    c.translate(26, 29);
    c.fillStyle = '#081631';
    for (let i = 0; i < 2; i++) {
      c.fillRect(-17, -17, 34, 34);
      c.strokeRect(-17, -17, 34, 34);
      c.rotate(Math.PI / 4);
    }
    c.fillStyle = '#3cd2bb';
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fill(new Path2D('M0 4 Q-6 10 0 15 Q6 10 0 4'));
    }
    c.fillStyle = gold;
    c.beginPath();
    c.arc(0, 0, 3.2, 0, 2 * Math.PI);
    c.fill();
  });
}

const vertexShader = `
  varying vec2 v;
  void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}
`;
const common = `
  varying vec2 v;
  uniform float t,aspect,band,reveal;
  const vec3 gold=vec3(1.,.64,.22);
  float hash(float n){return fract(43758.54*sin(n*13.17));}
`;
const backdrop =
  common +
  `
  void main(){
    vec2 p=(v-.5)*vec2(aspect,1.);
    float a=atan(p.y,p.x), r=length(p);
    vec3 hue=band<.5 ? vec3(.85,.09,.02) :
      band<1.5 ? vec3(.9,.28,.025) : vec3(.015,.57,.62);
    float spoke=sin(floor(a*52.)*31.9);
    float rays=pow(abs(sin(a*32.+spoke*.042)),28.);
    float sun=exp(-1.75*r);
    vec3 col=vec3(.045,.012,.065)+hue*(sun*(.95+.08*spoke)+.13);
    col+=gold*(.24*rays+.08*spoke)*smoothstep(.12,.65,r);
    float star=abs(r-.61-.08*cos(a*8.+.4*t));
    col+=gold*(.38*exp(-260.*star)+.16*exp(-270.*abs(r-.755)));
    gl_FragColor=vec4(col,1.);
  }`;
const gilding =
  common +
  `
  uniform sampler2D corner;
  uniform float span;
  void main(){
    vec2 e=min(v,1.-v);
    float side=smoothstep(.14,.48,abs(v.x-.5));
    float edge=smoothstep(.25,.49,abs(v.y-.5));
    float shade=.78*side+.55*edge-.38*edge*side;
    vec4 ink=vec4(.025,.008,.06,clamp(shade,0.,.97));
    if(band<.5){
      vec2 eye=(v-.5)*vec2(aspect,1.)*span;
      eye=vec2(abs(eye.x)-.053,eye.y+.023);
      ink.a=max(ink.a,.55*smoothstep(-.022,.036,eye.y));
      float pulse=smoothstep(1.56,1.92,t)*(1.-smoothstep(1.92,2.43,t));
      float glint=exp(-length(eye*vec2(31.,480.)))+exp(-length(eye*vec2(460.,99.)));
      ink=mix(ink,vec4(1.,.86,.49,1.),min(1.,glint*pulse));
    }
    // Fast tapered streaks run against the movement of the shutters.
    float row=floor(v.y*102.);
    float seed=hash(row+band*151.);
    float stream=fract(seed*51.+t*(.4+seed)+v.x*sign(band-1.5));
    float dart=smoothstep(.57,1.,stream)*smoothstep(.38,.5,abs(fract(v.y*102.)-.5));
    float gleam=(.09+.78*dart)*side*step(.35,seed);
    ink=mix(ink,vec4(mix(gold,vec3(.98,.21,.07),seed),1.),gleam);
    float border=e.y;
    ink=mix(ink,vec4(.028,.009,.046,1.),1.-smoothstep(.019,.038,border));
    float sweep=abs(v.x-fract(t*.72+band*.33));
    float wire=1.-smoothstep(.003,.007,abs(border-.019));
    float line=1.-smoothstep(.001,.004,abs(border-.038));
    ink=mix(ink,vec4(gold+exp(-6.*sweep)*.7,1.),max(wire,line*.52));
    vec2 q=e*vec2(aspect,1.)/min(1.,aspect*.52);
    vec4 leaf=texture2D(corner,clamp(q/vec2(.92,.345),0.,1.));
    ink=mix(ink,vec4(sqrt(leaf.rgb),1.),leaf.a);
    float tail=abs(v.x-reveal);
    float flare=exp(-tail*21.)*smoothstep(.0,.08,reveal)*(1.-smoothstep(.91,1.,reveal));
    ink=mix(ink,vec4(1.,.58+.46*flare,.14+.74*flare,1.),flare);
    gl_FragColor=ink;
  }`;

// Each strip has its own fixed lens on the same posed skeleton. Reveal by
// scissoring the finished composition, never by changing its aspect ratio.
export function makeSlapPanels(renderer, portrait, root, fx) {
  const head = root.getObjectByName('Head'),
    hand = root.getObjectByName('HandR');
  // The exported skin contains both forearms, right first. Isolate its
  // right-hand triangles for the macro lens so the body can't cut into them.
  const hands = root.getObjectByName('Costume').children.find((m) => m.material.name === 'Skin');
  const skin = hands.geometry;
  const firstLeft = skin.index.array.findIndex((id) => skin.attributes.position.getX(id) > 0);
  const face = root.getObjectByName('Portrait');
  hands.layers.enable(1);
  portrait.traverse((o) => o.layers.enable(1));
  const target = new T.Vector3(),
    size = new T.Vector2();
  const camera = new T.OrthographicCamera(),
    screen = new T.Camera();
  const viewport = new T.Vector4(),
    scissor = new T.Vector4();
  const uniforms = {
    t: { value: 0 },
    aspect: { value: 1 },
    band: { value: 0 },
    reveal: { value: 0 },
    corner: { value: finial() },
    span: { value: 0 },
  };
  const quad = new T.PlaneGeometry(2, 2);
  function layer(fragmentShader, transparent) {
    const mesh = new T.Mesh(
      quad,
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent,
        depthWrite: false,
        depthTest: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }
  const ground = layer(backdrop, false),
    frame = layer(gilding, true);
  const reveal = [0, 0, 0];
  function cue(t) {
    uniforms.t.value = t;
    for (let i = 0; i < 3; i++) {
      // Keep the glowing palm on screen last, over the charging hand below it.
      const start = 0.26 + i * 0.34,
        end = SLAP.windup - [0.86, 0.6, 0.73][i];
      reveal[i] = smoothstep(t, start, start + 0.34) * (1 - smoothstep(t, end - 0.25, end));
    }
    return reveal.every((x) => x === 1);
  }
  function render(power, lightHand) {
    if (!reveal.some(Boolean)) return;
    renderer.getSize(size);
    // Shadow passes restore the physical viewport using floor(), whereas
    // setViewport rounds. Preserve the actual pixel edges on fractional DPR.
    const ratio = renderer.getPixelRatio();
    renderer.getCurrentViewport(viewport).divideScalar(ratio);
    renderer.getScissor(scissor);
    const clipped = renderer.getScissorTest();
    const width = size.x,
      height = size.y / 3,
      aspect = width / height;
    uniforms.aspect.value = aspect;
    const scale = root.scale.x;
    const push = lerp(1.08, 0.92, power);
    const { start, count } = skin.drawRange;
    const blink = face.morphTargetDictionary.Blink;
    const lids = face.morphTargetInfluences[blink];
    const scowl = face.morphTargetDictionary.Scowl;
    const frown = face.morphTargetInfluences[scowl];
    try {
      renderer.setScissorTest(true);
      for (let i = 0; i < 3; i++) {
        const open = reveal[i];
        if (!open) continue;
        const y = Math.round((2 - i) * height * ratio) / ratio;
        const top = Math.round((3 - i) * height * ratio) / ratio;
        const right = i === 1;
        uniforms.band.value = i;
        uniforms.reveal.value = right ? 1 - open : open;
        renderer.setViewport(0, y, width, top - y);
        renderer.setScissor(right ? width * (1 - open) : 0, y, width * open, top - y);
        renderer.clearDepth();
        renderer.render(ground, screen);
        let span;
        camera.up.set(0, 1, 0);
        camera.near = 0.01;
        camera.far = 8 * scale;
        if (i === 0) {
          // Track the brow line in the head's bind coordinates.
          head.localToWorld(target.set(0, 0.363, 0.185));
          head.localToWorld(camera.position.set(0.11 - 0.13 * power, 0.36, 1.18));
          camera.up.transformDirection(head.matrixWorld);
          span = Math.max(0.16, 0.303 / aspect);
        } else if (i === 1) {
          // Palm normal is local X and extended fingers point down local Y.
          hand.localToWorld(target.set(0.012, -0.14, 0.05 - 0.11 * power));
          hand.localToWorld(camera.position.set(0.72, -0.08, -0.31 + 0.49 * power));
          camera.up.set(0, -1, 0).transformDirection(hand.matrixWorld);
          span = Math.max(0.54, 0.78 / aspect);
        } else {
          root.localToWorld(target.set(-0.12, 2.04, 0.15));
          root.localToWorld(camera.position.set(-3.8, 1.7, 1.55));
          span = Math.max(1.04, 1.82 / aspect);
        }
        camera.lookAt(target);
        if (i === 1) camera.rotateZ(-0.63 + 0.41 * power);
        uniforms.span.value = span * push;
        const half = span * scale * push * 0.5;
        camera.top = half;
        camera.bottom = -half;
        camera.left = -half * aspect;
        camera.right = half * aspect;
        camera.updateProjectionMatrix();
        fx.visible = i === 1;
        if (i !== 0) lightHand(i === 1);
        camera.layers.set(i === 1 ? 1 : 0);
        skin.setDrawRange(i === 1 ? 0 : start, i === 1 ? firstLeft : count);
        face.morphTargetInfluences[blink] = i === 0 ? 0 : lids;
        if (scowl != null)
          face.morphTargetInfluences[scowl] = i === 0 ? frown * (1 + 0.38 * power) : frown;
        renderer.render(portrait, camera);
        renderer.render(frame, screen);
      }
    } finally {
      skin.setDrawRange(start, count);
      face.morphTargetInfluences[blink] = lids;
      if (scowl != null) face.morphTargetInfluences[scowl] = frown;
      fx.visible = true;
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(clipped);
    }
  }
  return { cue, render };
}
