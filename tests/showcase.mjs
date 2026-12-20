import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const js = await build({
  stdin: {
    resolveDir: 'src',
    contents: readFileSync('src/main.js', 'utf8').replace(
      'requestAnimationFrame(draw);\n}\nload()',
      `requestAnimationFrame(draw);
$('loader')?.remove();
window.snap=(d,id,lane=0,profileSpeed=0)=>{
  simulation.reset(2,id);
  simulation.distance=d;
  simulation.speed=8+.012*d;
  simulation.time=d/simulation.speed;
  simulation.x=2.2*lane;
  simulation.lane=lane;
  simulation.route.extend(d);
  simulation.populate();
  simulation.objects=simulation.objects.filter(o=>o.at>d+.1||o.kind!=='coin')
  front=0;state('play');updateHud();
  const x=camera();
  if(profileSpeed){
    simulation.speed=profileSpeed;
    renderer.setSize(460,560,false)
    cam.aspect=460/560
    cam.fov=51
    cam.position.set(3.45,1.41,0)
    cam.lookAt(0,1.41,-.17)
    cam.updateProjectionMatrix()
  }
  pose(simulation,.016,simulation.time,0,x,0);
  env.draw(simulation,simulation.time,3,0,cam);
  renderer.render(scene,cam);
  if(profileSpeed)return stage.toDataURL()
}
}
load()`,
    ),
  },
  bundle: true,
  loader: { '.glb': 'binary', '.jpg': 'dataurl', '.mp3': 'binary' },
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  headless: true,
});
try {
  const p = await browser.newPage({ viewport: { width: 920, height: 560 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e);
    console.log(e.message.slice(0, 240));
  });
  await p.setContent(
    readFileSync('src/page.html', 'utf8').replace('/*style*/', readFileSync('src/style.css', 'utf8')),
  );
  await p.addScriptTag({ content: js.outputFiles[0].text });
  await p.waitForFunction(() => !!window.snap);
  if (process.argv.includes('--speed')) {
    await p.evaluate(async () => {
      const views = [];
      for (const speed of [8, 80 / 3.6]) {
        const img = new Image();
        img.src = window.snap(17, 0, 0, speed);
        await img.decode();
        const figure = document.createElement('div');
        figure.style = 'position:relative;width:460px;height:560px';
        figure.append(img);
        const label = document.createElement('strong');
        label.style =
          'position:absolute;top:16px;left:16px;background:#301727ec;color:#ffdd93;border:1px solid #ffdd93;border-radius:10px;padding:8px 20px;font: bold 18px Arial';
        label.textContent = (speed * 3.6).toLocaleString('tr-TR') + ' km/sa';
        figure.append(label);
        views.push(figure);
      }
      document.body.replaceChildren(...views);
      document.body.style = 'display:flex;margin:0';
    });
    await p.screenshot({ path: '.checks/surat.jpg', quality: 95 });
  } else
    for (const [label, d, id] of (process.env.ZONES ? JSON.parse(process.env.ZONES) : null) || [
      ['intro', 6, 0],
      ['bazaar', 16, 0],
      ['gate', 32, 0],
      ['harbor', 91, 0],
      ['palace', 16, 2],
      ['roofs', 92, 2],
      ['cistern', 15, 4],
      ['garden', 15, 5],
      ['turn', 78, 0],
      ['port', 94, 1],
      ['cross', 92, 5],
      ['roller', 94, 3],
    ]) {
      await p.evaluate(([d, id]) => window.snap(d, id), [d, id]);
      await p.screenshot({ path: '.checks/zone-' + label + '.jpg', quality: 93 });
      console.log(label);
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
