import { T, texture, glow } from './shapes.js';
import { SLAP } from './powers.js';
import { makeSlapPanels } from './slap-panels.js';

const { smoothstep } = T.MathUtils;
const tau = Math.PI * 2;

function compass(ctx, r, spokes) {
  ctx.beginPath();
  for (let i = 0; i < spokes * 2; i++) {
    const a = (i * Math.PI) / spokes;
    const len = i % 2 ? r * 0.83 : r;
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
  }
  ctx.closePath();
}
export function palmPickup() {
  const group = new T.Group();
  const map = texture(256, 256, (c) => {
    c.translate(128, 128);
    c.shadowColor = '#ffb139';
    c.shadowBlur = 14;
    compass(c, 113, 12);
    c.fillStyle = '#ce7421';
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#ffde72';
    c.lineWidth = 6;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 91, 0, tau);
    const enamel = c.createLinearGradient(0, -90, 0, 90);
    enamel.addColorStop(0, '#dc3b28');
    enamel.addColorStop(1, '#550b20');
    c.fillStyle = enamel;
    c.fill();
    c.strokeStyle = '#fff9bd';
    c.lineWidth = 4;
    c.stroke();
    c.translate(-76, -75);
    c.scale(3.8, 3.8);
    for (const p of document.querySelectorAll('#palmIcon path')) {
      c.fillStyle = p.getAttribute('fill') === 'currentColor' ? '#fff6c4' : '#94121a';
      c.fill(new Path2D(p.getAttribute('d')));
    }
  });
  const icon = new T.Mesh(
    new T.PlaneGeometry(1.55, 1.55),
    new T.MeshBasicMaterial({ map, alphaTest: 0.46, side: T.DoubleSide }),
  );
  icon.castShadow = true;
  group.add(icon);
  glow(group, 0xff9211, 0, 0, -0.09, 2.1, 0.56);
  return group;
}

function sparkMap() {
  return texture(64, 64, (c) => {
    c.translate(32, 32);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.22, '#fff2cccf');
    g.addColorStop(1, '#ff930000');
    c.fillStyle = g;
    c.fillRect(-32, -32, 64, 64);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 6 : i % 4 ? 31 : 21;
      c.lineTo(r, 0);
      c.rotate(Math.PI / 4);
    }
    c.fillStyle = '#ffffec';
    c.fill();
  });
}
// A broken ring of interlaced eight-pointed stars leaves the hand visible.
function sealHalo() {
  const map = texture(512, 512, (c) => {
    c.translate(256, 256);
    c.shadowColor = '#e98c15';
    c.shadowBlur = 7;
    c.strokeStyle = '#ffe29d';
    c.fillStyle = '#fff8cd';
    for (let j = 0; j < 8; j++) {
      c.rotate(Math.PI / 4);
      for (const [r, width, end] of [
        [165, 3, 0.44],
        [199, 2, 0.55],
        [210, 4, 0.31],
      ]) {
        c.lineWidth = width;
        c.beginPath();
        c.arc(0, 0, r, 0.04, end);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(171, 0);
      c.lineTo(187, 11);
      c.lineTo(219, 0);
      c.lineTo(187, -11);
      c.closePath();
      c.fill();
      c.save();
      c.rotate(0.651);
      c.translate(184, 0);
      c.lineWidth = 3;
      c.strokeRect(-10, -10, 20, 20);
      c.rotate(Math.PI / 4);
      c.strokeRect(-10, -10, 20, 20);
      c.restore();
    }
  });
  return new T.Sprite(
    new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  );
}

// The strips use their own lenses. Every uncovered pixel stays in the
// gameplay camera, including the hero as the last strip slides away.
export function makeChargeShot(scene, renderer, camera, root) {
  const portrait = new T.Scene(),
    screen = new T.Scene();
  const screenCamera = new T.Camera();
  const handPos = new T.Vector3();
  const key = new T.DirectionalLight(0xffefdc, 2.45),
    rim = new T.DirectionalLight(0x71f8ff, 4.6);
  const heat = new T.PointLight(0xff9c36, 1, 3.6);
  portrait.add(new T.HemisphereLight(0xffddcd, 0x8e7acd, 1.36), key, rim, heat);
  const hand = root.getObjectByName('HandR');
  const fx = new T.Group();
  portrait.add(fx);
  const aura = glow(fx, 0xff8418, 0, 0, 0, 2, 0.8);
  const core = glow(fx, 0xffe871, 0, 0, 0, 1, 0.92);
  const halo = sealHalo();
  fx.add(halo);
  const motes = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(3 * 112), 3);
  motes.setAttribute('position', points);
  const embers = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffda76,
      size: 0.091,
      map: sparkMap(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  embers.frustumCulled = false;
  fx.add(embers);
  const panels = makeSlapPanels(renderer, portrait, root, fx);
  const uniforms = { time: { value: 0 }, alpha: { value: 0 }, aspect: { value: 1 } };
  const veil = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms,
      vertexShader: `varying vec2 v;
    void main(){ v=position.xy; gl_Position=vec4(v,0.,1.); }`,
      fragmentShader: `varying vec2 v;
    uniform float time,alpha,aspect;
    void main(){
      vec2 p=v*vec2(aspect,1.);
      float r=length(p), a=atan(p.y,p.x);
      float ink=.71+.27*smoothstep(.16,1.35,r);
      vec3 col=mix(vec3(.025,.21,.21),vec3(.034,.009,.055),smoothstep(.0,1.32,r));
      float spokes=pow(max(0.,cos(32.*a+.8*sin(8.*a+time))),12.);
      float star=abs(r-.72-.092*cos(8.*a+time*.39));
      float star2=abs(r-.72+.092*cos(8.*a+time*.39));
      float gold=(1.-smoothstep(.001,.007,min(star,star2)))*.34;
      gold+=spokes*.25*smoothstep(.84,1.6,r);
      gold+=.5*(1.-smoothstep(.0,.006,abs(r-.855)));
      col+=vec3(1.,.65,.18)*gold*min(1.,time*.64);
      float bar=step(1.-.092*alpha,abs(v.y));
      gl_FragColor=vec4(col*(1.-bar),alpha*mix(ink,1.,bar));
    }`,
    }),
  );
  veil.frustumCulled = false;
  screen.add(veil);
  function render(t, shake) {
    const end = SLAP.windup;
    const focus = smoothstep(t, 0, 0.65) * (1 - smoothstep(t, end - 0.62, end - 0.03));
    const power = smoothstep(t, 0.16, end - 0.32);
    const scale = root.scale.x;
    key.position.set(3, 5, -4);
    rim.position.set(-3, 3, 4);
    root.updateMatrixWorld(true);
    hand.localToWorld(handPos.set(0.012, -0.14, 0));
    const sizeFx = (0.52 + power * 1.18 + 0.075 * Math.sin(22 * t)) * scale;
    function lightHand(macro) {
      heat.position.copy(handPos);
      heat.intensity = (0.08 + 0.79 * power) * focus;
      // The macro lens looks into the palm from the opposite side. Keep
      // the seal just behind the fingers and light the creases from above.
      if (macro) {
        hand.localToWorld(heat.position.set(0.3, -0.2, 0.08));
        heat.intensity = 0.09 + 0.12 * power;
        hand.localToWorld(halo.position.set(-0.16, -0.14, 0));
      } else {
        halo.position.copy(handPos).lerp(camera.position, 0.08);
      }
      for (const orb of [aura, core]) {
        // The chase shot sees a flare across the whole wrist. Only the
        // palm insert needs the fingers to occlude this backlight.
        orb.material.depthTest = macro;
        orb.position.copy(halo.position);
        orb.scale.setScalar(sizeFx * (orb === aura ? 1.46 : 0.67));
        orb.material.opacity = focus * (orb === aura ? 0.57 : 0.54) * (macro ? 1 : 0.85);
      }
      halo.scale.setScalar((macro ? 0.66 : 1.24 - 0.4 * power) * scale);
      embers.material.size = macro ? 6 : 0.091;
    }
    lightHand(false);
    halo.material.rotation = shake ? t * 0.64 + power * 0.93 : power * 0.39;
    halo.material.opacity = focus * smoothstep(t, 0.68, 1.62) * (0.5 + power * 0.23);
    for (let i = 0; i < points.count; i++) {
      const f = (i * 0.618 + t * (0.43 + 0.025 * (i % 11)) + 0.09 * t * t) % 1;
      const theta = i * 2.4 + t * (3 + power * 3);
      const r = (0.12 + (1 - f) ** 2 * 1.42) * scale;
      points.setXYZ(
        i,
        handPos.x + r * Math.cos(theta),
        handPos.y + r * Math.sin(theta),
        handPos.z + r * Math.cos(i * 15 + t),
      );
    }
    points.needsUpdate = true;
    embers.material.opacity = focus * (0.22 + power * 0.76);
    uniforms.alpha.value = focus;
    uniforms.aspect.value = camera.aspect;
    uniforms.time.value = t;
    const clear = renderer.autoClear;
    const visible = root.visible;
    try {
      const covered = panels.cue(t);
      if (!covered) {
        root.visible = false;
        renderer.render(scene, camera);
        root.visible = visible;
      }
      renderer.autoClear = false;
      portrait.add(root);
      if (!covered) {
        renderer.render(screen, screenCamera);
        renderer.clearDepth();
        renderer.render(portrait, camera);
      }
      panels.render(power, lightHand);
    } finally {
      scene.add(root);
      root.visible = visible;
      renderer.autoClear = clear;
    }
  }
  return { render };
}
