import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const js = await build({
  stdin: {
    resolveDir: 'src',
    contents: readFileSync('src/main.js', 'utf8').replace(
      'requestAnimationFrame(draw);\n}\nload()',
      `// Freeze the course at the exact requested distance.
$('loader')?.remove();
window.snap=(d,id,lane=0,profileSpeed=0,power='')=>{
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
  if(power==='slap'){simulation.powers.hasSlap=true;simulation.powers.palms=4;simulation.input('slap');simulation.step(3.61);}
  if(power==='draft') simulation.powers.rage=5;
  else if(power) simulation.powers.cast(simulation,power);
  window.inspectPower=()=>simulation.powers.rank;
  draft.frame(0,true);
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
const browser = await launchGraphics();
try {
  const p = await browser.newPage({ viewport: { width: 920, height: 560 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e);
    console.log(e.message.slice(0, 240));
  });
  await p.setContent(
    readFileSync('src/page.html', 'utf8').replace('/*style*/', ['style','palace','bedesten','career'].map(name=>readFileSync('src/'+name+'.css','utf8')).join('\n')),
  );
  await p.addScriptTag({ content: js.outputFiles[0].text });
  await p.waitForFunction(() => !!window.snap);
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
  if (process.argv.includes('--powers')) {
    for (const power of [
      'giant',
      'draft',
      'slap',
      'arrows',
      'purse',
      'armor',
      'cannon',
      'march',
    ]) {
      await p.evaluate((power) => window.snap(9, 6, 0, 0, power), power);
      await p.screenshot({ path: '.checks/power-' + power + '.jpg', quality: 94 });
      if (power === 'draft') {
        await p.keyboard.press('2');
        assert.equal(await p.evaluate(() => window.inspectPower()), 1);
        await p.setViewportSize({ width: 390, height: 844 });
        await p.evaluate(() => window.snap(10, 4, 0, 0, 'draft'));
        await p.screenshot({ path: '.checks/power-mobile.jpg', quality: 94 });
        await p.locator('#cards button').first().click();
        assert.equal(await p.evaluate(() => window.inspectPower()), 1);
        await p.setViewportSize({ width: 920, height: 560 });
      }
    }
  } else if (process.argv.includes('--districts')) {
    const views = [];
    for (const [id, d] of [95, 23, 11, 10, 24, 10, 12, 21, 35, 10].entries()) {
      await p.evaluate(([d, id]) => window.snap(d, id), [d, id]);
      views.push(await p.screenshot({ type: 'png' }));
    }
    const grid = await browser.newPage({ viewport: { width: 1208, height: 1858 } });
    await grid.setContent(
      '<style>body{margin:0;background:#241721;display:grid;grid-template-columns:600px 600px;gap:8px}img{width:600px}</style>' +
        views
          .map((bytes) => '<img src="data:image/png;base64,' + bytes.toString('base64') + '">')
          .join(''),
    );
    await grid.screenshot({ path: '.checks/menziller.jpg', quality: 95 });
  } else if (process.argv.includes('--speed')) {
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
