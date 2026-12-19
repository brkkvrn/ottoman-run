import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import data from './PalaRiza.glb';
import { shadow } from '../src/shapes.js';
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.05, 40);
const gl = new T.WebGLRenderer({
  antialias: true,
  alpha: true,
  canvas: document.querySelector('canvas'),
});
const controls = new OrbitControls(camera, gl.domElement);
controls.enablePan = false;
controls.target.set(0, 1.22, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.76;
controls.minPolarAngle = 0.42;
controls.minDistance = 1.1;
controls.maxDistance = 11;
const feet = document.getElementById('feet'),
  angle = document.getElementById('angle'),
  slow = document.getElementById('slow');
let profile = 0;
function toggle(button) {
  const on = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(on));
  return on;
}
function frame() {
  const detail = feet.getAttribute('aria-pressed') === 'true';
  controls.target.set(0, detail ? 0.19 : 1.18, detail ? 0.14 : 0);
  if (detail) {
    camera.position.set(0.72, 1.11, 1.72).multiplyScalar(Math.max(1, 1.05 / camera.aspect));
  } else if (profile) {
    camera.position.set(profile * Math.max(6.25, 3.6 / camera.aspect), 1.23, 0);
  } else camera.position.set(0, 1.45, Math.max(6.25, 2.75 / camera.aspect));
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
}
angle.onclick = () => {
  profile = profile === 1 ? -1 : profile === -1 ? 0 : 1;
  angle.textContent = profile === 1 ? 'Diğer yan' : profile === -1 ? 'Ön görünüm' : 'Yan görünüm';
  angle.setAttribute('aria-label', angle.textContent);
  feet.setAttribute('aria-pressed', 'false');
  feet.textContent = 'Ayaklara odaklan';
  frame();
};
feet.onclick = () => {
  feet.textContent = toggle(feet) ? 'Tüm karakter' : 'Ayaklara odaklan';
  frame();
};
function resize() {
  camera.aspect = innerWidth / innerHeight;
  frame();
  camera.updateProjectionMatrix();
  gl.setSize(innerWidth, innerHeight);
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
}
window.addEventListener('resize', resize);
resize();
scene.add(new T.HemisphereLight(0xfff9ec, 0xdbccf2, 2.32));
const light = new T.DirectionalLight(0xffe3c2, 1.38);
light.position.set(3, 5, 4);
scene.add(light);
const floor = shadow(scene, 0, 0, 2.55, 1.69, 0.9);
async function load() {
  const { scene: model, animations } = await new GLTFLoader().parseAsync(data.buffer, '');
  scene.add(model);
  const mixer = new T.AnimationMixer(model);
  slow.onclick = () => {
    mixer.timeScale = toggle(slow) ? 0.25 : 1;
  };
  let current;
  function play(btn) {
    document.querySelector('[data-clip][aria-pressed=true]')?.setAttribute('aria-pressed', false);
    btn.setAttribute('aria-pressed', true);
    const clip = animations.find((a) => a.name === btn.dataset.clip);
    current?.stop();
    current = mixer.clipAction(clip).reset().play();
  }
  for (const b of document.querySelectorAll('[data-clip]')) b.onclick = () => play(b);
  play(document.querySelector('[data-clip]'));
  const clock = new T.Clock();
  gl.setAnimationLoop(() => {
    mixer.update(Math.min(0.08, clock.getDelta()));
    const clip = current.getClip();
    const h = clip.name === 'Jump' ? Math.sin((current.time / clip.duration) * Math.PI) * 0.52 : 0;
    model.position.y = h;
    floor.material.opacity = 0.82 - h;
    controls.update();
    gl.render(scene, camera);
  });
}
load();
