import { T, texture, glow } from './shapes.js';
import { SLAP } from './powers.js';

const { smoothstep, lerp } = T.MathUtils;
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

// Isolate the hero while retaining the actual paused road in the background.
// The close-up camera can pass a pillar or fabric canopy without clipping.
export function makeChargeShot(scene, renderer, gameCamera, root) {
  const portrait = new T.Scene(),
    screen = new T.Scene();
  const camera = new T.PerspectiveCamera(),
    screenCamera = new T.Camera();
  const heroLook = new T.Vector3(),
    handPos = new T.Vector3();
  const key = new T.DirectionalLight(0xffefdc, 2.45),
    rim = new T.DirectionalLight(0x71f8ff, 4.6);
  const heat = new T.PointLight(0xff9c36, 1, 3.6);
  portrait.add(new T.HemisphereLight(0xffddcd, 0x8e7acd, 1.36), key, rim, heat);
  const hand = root.getObjectByName('HandR');
  const aura = glow(portrait, 0xff8418, 0, 0, 0, 2, 0.8);
  const core = glow(portrait, 0xffe871, 0, 0, 0, 1, 0.92);
  const motes = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(3 * 112), 3);
  motes.setAttribute('position', points);
  const embers = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffda76,
      size: 0.041,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  embers.frustumCulled = false;
  portrait.add(embers);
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
  const flash = document.createElement('div');
  flash.id = 'palmImpact';
  document.body.append(flash);
  function render(t, shake) {
    const end = SLAP.windup;
    const focus = smoothstep(t, 0, 0.61) * (1 - smoothstep(t, end - 0.35, end));
    const power = smoothstep(t, 0.16, end - 0.32);
    const scale = root.scale.x;
    const angle = 2.27 * smoothstep(t, 0, 1.05) + 1.35 * smoothstep(t, 0.88, 3.27);
    camera.copy(gameCamera);
    camera.fov = lerp(camera.fov, 46 - 7 * power, focus);
    camera.near = 0.06;
    camera.updateProjectionMatrix();
    const size = Math.max(1, 0.76 / camera.aspect);
    const radius = (4.35 - 0.81 * power) * scale * size;
    heroLook.copy(root.position);
    heroLook.y += (1.61 + 0.41 * power) * scale;
    heroLook.x += 0.25 * scale;
    camera.position
      .set(Math.sin(angle) * radius, (0.67 - 1.18 * power) * scale, Math.cos(angle) * radius)
      .add(heroLook);
    if (shake) camera.position.y += 0.019 * Math.sin(63 * t) * power * focus;
    // Return on a circular arc. A linear cut across the orbit would pass
    // through the back of the head on the last few frames.
    const backAngle = Math.atan2(gameCamera.position.x - heroLook.x, gameCamera.position.z - heroLook.z);
    const backRadius = Math.hypot(
      gameCamera.position.x - heroLook.x,
      gameCamera.position.z - heroLook.z,
    );
    const arc = lerp(backAngle + (angle > Math.PI ? tau : 0), angle, focus);
    camera.position.set(
      heroLook.x + Math.sin(arc) * lerp(backRadius, radius, focus),
      lerp(gameCamera.position.y, camera.position.y, focus),
      heroLook.z + Math.cos(arc) * lerp(backRadius, radius, focus),
    );
    camera.lookAt(heroLook);
    camera.quaternion.slerp(gameCamera.quaternion, 1 - smoothstep(focus, 0, 0.4));
    key.position.set(3, 5, -4);
    rim.position.set(-3, 3, 4);
    root.updateMatrixWorld(true);
    hand.localToWorld(handPos.set(0.012, -0.14, 0));
    heat.position.copy(handPos);
    heat.intensity = (0.08 + 0.79 * power) * focus;
    const sizeFx = (0.52 + power * 1.18 + 0.075 * Math.sin(22 * t)) * scale;
    for (const orb of [aura, core]) {
      orb.position.copy(handPos).lerp(camera.position, 0.04);
      orb.scale.setScalar(sizeFx * (orb === aura ? 1.46 : 0.67));
      orb.material.opacity = focus * (orb === aura ? 0.57 : 0.54);
    }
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
      root.visible = false;
      renderer.render(scene, gameCamera);
      renderer.autoClear = false;
      renderer.render(screen, screenCamera);
      renderer.clearDepth();
      root.visible = visible;
      portrait.add(root);
      renderer.render(portrait, camera);
    } finally {
      scene.add(root);
      root.visible = visible;
      renderer.autoClear = clear;
    }
  }
  function impact() {
    flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 310, easing: 'ease-out' });
  }
  return { render, impact };
}
