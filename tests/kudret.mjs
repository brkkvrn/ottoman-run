import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const read = (n) => readFileSync('src/' + n, 'utf8');
const source = read('main.js')
  .replaceAll('requestAnimationFrame(draw)', 'window.stepFrame=draw')
  .replace(
    'function draw(now) {',
    `
window.audioTest=audio;
window.menuSpot=()=>{
 const spot=pose.root.localToWorld(new T.Vector3(0,1.44,0)).project(cam);
 return [(spot.x+1)*innerWidth*.5,(1-spot.y)*innerHeight*.5];
};
window.samplePower=(id,zone=6)=>{
 if(mode!=='menu')menu();
 simulation.reset(1453,zone);
 start(true,{seed:1453,zone,limited:true});
 const s=simulation;
 s.weather='sunset';
 s.objects=[];
 if(id==='cannon')s.objects=[['cart',8,0],['raider',14,0],['column',26,0],['sentinel',33,0],['raider',12,-1]].map(([kind,at,lane])=>({kind,at,lane}));
 if(id==='purse'||id==='march') for(let i=0;i<23;i++)s.add('coin',i%3-1,4+i*1.28,1.05);
 if(id==='armor'||id==='giant')s.objects=[{kind:'cart',at:9,lane:0},{kind:'raider',at:21,lane:0}];
 s.next=Infinity;
 if(id==='cannon' && innerWidth<500){
   s.powers.offer=[{id:'cannon'},{id:'giant'},{id:'purse'}];
   fillRage();
 }
 window.sampleInfo=()=>({mode,age:s.time,kills:s.defeated,smashes:s.smashed,coins:s.coins,lives:s.powers.lives,firing:s.powers.firing?.age,dist:s.distance});
}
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
  for (const [width, height] of [
    [1100, 650],
    [390, 844],
  ]) {
    const phone = width < 500;
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
    });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 300));
    });
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(-256));
        console.error(m.text().slice(0, 200));
      }
    });
    await page.route('http://localhost/**', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    );
    await page.goto('http://localhost/');
    await page.setContent(read('page.html').replace('/*style*/', () => css));
    await page.addScriptTag({ content: js.outputFiles[0].text });
    await page.waitForFunction(() => !!window.stepFrame, null, { timeout: 30000 });
    await page.waitForSelector('#loader', { state: 'detached' });
    const snap = (label) =>
      page.screenshot({ path: '.checks/kudret-' + width + '-' + label + '.jpg', quality: 93 });
    await page.evaluate(() => {
      window.tickPower = (dt) => {
        window.now ??= performance.now();
        stepFrame((window.now += dt));
      };
      tickPower(20);
      tickPower(20);
    });
    await snap('menu');
    const [x, y] = await page.evaluate(() => menuSpot());
    const tap = (a, b) => (phone ? page.touchscreen.tap(a, b) : page.mouse.click(a, b));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 53, y);
    await page.mouse.up();
    await tap(10, height * 0.54);
    assert.equal(await page.evaluate(() => audioTest.voices.size), 0);
    await tap(x, y);
    const line = await page.evaluate(() => [...audioTest.voices.keys()][0]);
    console.log('Menu', width, x, y, line);
    assert(line);
    await tap(x, y);
    assert.deepEqual(await page.evaluate(() => [...audioTest.voices.keys()]), [line]);
    await page.evaluate(() => {
      audioTest.stopShouts();
    });
    await tap(x, y);
    const second = await page.evaluate(() => [...audioTest.voices.keys()][0]);
    assert(second && second !== line);
    await page.evaluate(() => audioTest.stopShouts());
    for (const [id, key] of Object.entries({
      cannon: 'c',
      armor: 'z',
      giant: 'v',
      march: 'm',
      purse: 'k',
    })) {
      await page.evaluate((name) => samplePower(name), id);
      if (id === 'cannon' && phone) await page.locator('#cards button[data-id=cannon]').tap();
      else await page.keyboard.press(key);
      let time = 0;
      for (const t of id === 'cannon'
        ? [360, 840, 1220, 1430, 1580, 1950, 2200, 2420, 2690, 4000]
        : [580, 1130, 1570, 2780]) {
        const q = await page.evaluate(
          ([t, last]) => {
            for (let i = last; i < t; i += 40) tickPower(Math.min(40, t - i));
            return sampleInfo();
          },
          [t, time],
        );
        time = t;
        await snap(id + '-' + t);
        if (id === 'cannon' && phone) {
          if (t === 360) {
            await page.keyboard.press('g');
            await page.keyboard.press('p');
            const paused = await page.evaluate(() => {
              tickPower(90);
              return [sampleInfo(), audioTest.accents.size];
            });
            assert.equal(paused[0].mode, 'pause');
            assert.equal(paused[0].firing, q.firing);
            assert.equal(paused[1], 0);
            await page.keyboard.press('p');
          }
          assert.equal(await page.locator('#draft').isVisible(), t === 4000);
        }
        if (id === 'cannon' && t === 840) assert.equal(q.dist, 0);
        if (id === 'cannon' && t === 4000) {
          assert.equal(q.kills, 2);
          assert.equal(q.smashes, 2);
        }
        if (id === 'armor' && t === 1570) assert.equal(q.lives, 1);
        if (id === 'giant' && t === 2780) assert.equal(q.kills, 1);
        if (id === 'purse' && t === 2780) assert(q.coins > 12);
      }
      console.log('passed', width, id);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
