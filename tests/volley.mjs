import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const read = (n) => readFileSync('src/' + n, 'utf8');
const source = read('main.js')
  .replaceAll('requestAnimationFrame(draw)', 'window.tick=draw')
  .replace(
    'function draw(now) {',
    `
window.volleyStart=(zone)=>{
  simulation.reset(1453,zone);
  start(true,{seed:1453,zone,limited:true});
  simulation.weather=zone===4?'night':'sunset';
  const s=simulation;
  s.objects=zone===4?[]:[[-1,6],[1,9],[0,13],[-1,19],[1,23]].map(([lane,at])=>({kind:'raider',lane,at}));
  s.next=Infinity;
  window.stateOfRain=()=>({age:s.time, count:scene.getObjectByName('RainArrows').count,draft:!$('draft').hidden, effects:s.powers.effects.length,kills:s.defeated,points:s.objects.map(o=>o.launched),mode});
  if(zone===0)return;
  s.powers.offer=[{id:'arrows'},{id:'armor'},{id:'purse'}];
  fillRage();
};
function draw(now) {`,
  );
const js = await build({
  stdin: { resolveDir: 'src', contents: source },
  bundle: true,
  write: false,
  loader: { '.jpg': 'dataurl', '.glb': 'binary', '.mp3': 'binary' },
});
const css = ['style', 'palace', 'bedesten', 'career', 'hud', 'honours', 'atlas']
  .map((n) => read(n + '.css'))
  .join('\n')
  .replace(
    /fontfile\((.*?)\)/g,
    (_, f) =>
      'url(data:font/woff2;base64,' +
      readFileSync('node_modules/@fontsource/' + f + '.woff2').toString('base64') +
      ')',
  );
const browser = await launchGraphics();
try {
  for (const [width, height, zone] of [
    [1100, 650, 6],
    [390, 844, 4],
    [850, 500, 0],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 500,
      hasTouch: width < 500,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-256));
    });
    await page.setContent(read('page.html').replace('/*style*/', () => css));
    await page.addScriptTag({ content: js.outputFiles[0].text });
    await page.waitForFunction(() => !!window.tick);
    await page.evaluate((z) => {
      tick(performance.now());
      volleyStart(z);
    }, zone);
    if (zone === 0) await page.keyboard.press('o');
    else await page.locator('#cards button[data-id="arrows"]').click({ timeout: 3000 });
    await page.evaluate(() => {
      window.frame = (ms) => {
        window.now ??= performance.now();
        tick((window.now += ms));
        return stateOfRain();
      };
    });
    for (let i = 0; i <= 76; i++) {
      const info = await page.evaluate(() => frame(50));
      if (i === 2) {
        assert.equal(info.kills, 0);
        assert(info.count > 0);
      }
      if (i === 18 || i === 31 || i === 48) {
        assert(info.count >= 8);
        assert(!info.draft);
        assert.equal(info.kills, zone === 4 ? 0 : 5);
      }
      if (i === 75) {
        assert.equal(info.count, 0);
        assert.equal(info.effects, 0);
        assert.equal(info.draft, zone !== 4);
      }
      if ([2, 6, 11, 18, 31, 48, 75].includes(i)) {
        console.log(width, i, info.age.toFixed(2), info.kills, info.effects, info.mode);
        if (i < 75)
          await page.screenshot({ path: '.checks/volley-' + width + '-' + i + '.jpg', quality: 95 });
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
