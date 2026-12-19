import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
mkdirSync('.checks', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 620, height: 1000 } });
  // Render the production viewer at fixed times with a reproducible camera.
  const source = readFileSync('model/viewer.js', 'utf8');
  const fixed = `
window.show=(alpha,t)=>{
 controls.target.set(0,1.24,0)
 camera.position.set(4.75*Math.sin(alpha),1.35,4.75*Math.cos(alpha))
 controls.update()
 mixer.setTime(t)
 gl.render(scene,camera)
}
window.gait=(angle)=>{
 gl.setSize(1480,888)
 gl.autoClear=false
 gl.clear()
 camera.aspect=1
 camera.updateProjectionMatrix()
 for(let i=0;i<15;i++){
   gl.setViewport((i%5)*296,(2-Math.floor(i/5))*296,296,296)
   window.show(angle,current.getClip().duration*i/15)
 }
}
window.pair=()=>{
 gl.setSize(1000,960)
 gl.autoClear=false
 gl.clear()
 camera.aspect=500/960
 camera.updateProjectionMatrix()
 for(let i=0;i<2;i++){
   gl.setViewport(i*500,0,500,960)
   window.show((1-2*i)*Math.PI/2,0)
 }
}`;
  const js = await build({
    stdin: {
      contents: source.slice(0, source.indexOf('gl.setAnimationLoop')) + fixed + '\n}\nload();',
      resolveDir: 'model',
    },
    bundle: true,
    loader: { '.glb': 'binary' },
    write: false,
  });
  await p.setContent(
    '<body style="margin:0;background:radial-gradient(#52374b,#231729)"><canvas></canvas><button id="angle"></button><button id="feet"></button><button id="slow"></button><button data-clip="Idle"></button><button data-clip="Run"></button></body>',
  );
  await p.addScriptTag({ content: js.outputFiles[0].text });
  await p.waitForFunction(() => window.show !== undefined);
  async function photo(name, angle, t) {
    await p.evaluate((args) => window.show(...args), [angle, t]);
    await p.screenshot({ path: '.checks/' + name + '.jpg', quality: 97 });
  }
  await photo('profile-l', -Math.PI / 2, 0);
  await photo('profile-r', Math.PI / 2, 0);
  await photo('profile-rear', Math.PI, 0.2);
  await photo('profile-front', 0, 0.2);
  await photo('quarter', Math.PI * 0.29, 0.15);
  await photo('back-quarter', -Math.PI * 0.7, 0.15);
  await p.evaluate(() => document.querySelector('[data-clip=Run]').click());
  for (let i = 0; i < 7; i++) await photo('phase' + i, Math.PI / 2, 0.09 * i);
  await p.setViewportSize({ width: 1480, height: 888 });
  for (const [side, angle] of [
    ['left', Math.PI / 2],
    ['right', -Math.PI / 2],
    ['rear', Math.PI],
    ['front', 0],
  ]) {
    await p.evaluate((a) => window.gait(a), angle);
    await p.screenshot({ path: '.checks/run-' + side + '.jpg', quality: 95 });
  }
  await p.setViewportSize({ width: 1000, height: 960 });
  await p.evaluate(() => {
    document.querySelector('[data-clip=Idle]').click();
    window.pair();
  });
  await p.screenshot({ path: '.checks/profiles.jpg', quality: 97 });
} finally {
  await browser.close();
}
