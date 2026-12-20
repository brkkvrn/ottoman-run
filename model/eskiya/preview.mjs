// Renders the enemy GLB from five angles into one image.
//   node model/eskiya/preview.mjs model/KaraEskiya.glb .checks/eskiya.png
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const [file, out] = process.argv.slice(2);
const js = await build({
  stdin: {
    resolveDir: '.',
    contents: `
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
window.render = async (b64) => {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const { scene: model } = await new GLTFLoader().parseAsync(bin.buffer, '');
  const W = window.DIST ? 800 : 360, H = window.DIST ? 1000 : 520, angles = (window.ANGLES || [0, 0.7, Math.PI / 2, Math.PI, -Math.PI / 2]);
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setSize(W * angles.length, H);
  gl.setScissorTest(true);
  const scene = new T.Scene();
  scene.background = new T.Color(0x3b2a3c);
  scene.add(new T.HemisphereLight(0xfff4e0, 0x6d5a7a, 2.2));
  const sun = new T.DirectionalLight(0xffe2bd, 1.6);
  sun.position.set(2, 5, 4);
  scene.add(sun, model);
  model.traverse((m) => { if (m.isMesh) { m.material.emissiveMap = m.material.map; m.material.emissive.setScalar(0.25); } });
  const cam = new T.PerspectiveCamera(30, W / H, 0.1, 50);
  angles.forEach((a, i) => {
    const d = window.DIST || 6; cam.position.set(d * Math.sin(a), 1.6, d * Math.cos(a));
    cam.lookAt(0, 1.22, 0);
    gl.setViewport(i * W, 0, W, H);
    gl.setScissor(i * W, 0, W, H);
    gl.render(scene, cam);
  });
  return gl.domElement.toDataURL('image/png');
};`,
  },
  bundle: true,
  write: false,
  format: 'iife',
});
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage();
page.on('console', (m) => console.log(m.text()));
if (process.env.ANGLES) await page.evaluate(([a, d]) => { window.ANGLES = JSON.parse(a); window.DIST = d; }, [process.env.ANGLES, +(process.env.DIST || 3.4)]);
await page.addScriptTag({ content: js.outputFiles[0].text });
const url = await page.evaluate((b) => window.render(b), readFileSync(file).toString('base64'));
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
