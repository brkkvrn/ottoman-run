import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    const loops = new Set();
    window.loopCount = () => loops.size;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) loops.add(this);
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      loops.delete(this);
      return stop.apply(this, args);
    };
    localStorage.setItem('ottoman:lang', 'tr');
    localStorage.setItem('ottoman:open', '10');
    localStorage.setItem('ottoman:place', '6');
    Date.now = () => 2;
    let next, t;
    window.requestAnimationFrame = (f) => {
      next = f;
    };
    window.ready = () => !!next;
    window.advance = (ms) => {
      t ??= performance.now();
      while (ms > 0) {
        const dt = Math.min(80, ms);
        t += dt;
        ms -= dt;
        next(t);
      }
    };
  });
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForFunction(() => window.ready(), null, { polling: 80, timeout: 120000 });
  const advance = async (ms) => p.evaluate((n) => window.advance(n), ms);
  const mode = () => p.locator('body').getAttribute('data-mode');
  await advance(1);
  await p.keyboard.press('Space');
  await advance(3360);
  assert.equal(await mode(), 'play');
  await p.keyboard.down('f');
  const runningLoops = await p.evaluate(() => window.loopCount());
  assert.equal(runningLoops, 1, 'Only held spin may loop, never the ambient wind');
  let clock = 0;
  // The first 150 metres have speed 8+.012d. Use ordinary keyboard inputs.
  for (const [m, key] of [
    [27.9, 'Space'],
    [38, 'd'],
    [49, 'a'],
    [98.6, 'Space'],
    [115.4, 'd'],
    [125.8, 'a'],
    [136, null],
  ]) {
    const at = Math.round((Math.log1p((m * 0.012) / 8) * 1000) / 0.012);
    await advance(at - clock);
    clock = at;
    if (key) await p.keyboard.press(key);
    assert.equal(await mode(), 'play', 'Impact by ' + m + 'm');
  }
  await advance(650);
  assert(await p.locator('#draft').isVisible());
  assert.equal(await p.locator('#cards button').count(), 3);
  const score = await p.locator('#score').textContent();
  await advance(2400);
  assert.equal(await p.evaluate(() => window.loopCount()), runningLoops - 1, 'Wind loop during draft');
  assert.equal(await p.locator('#score').textContent(), score);
  await p.screenshot({ path: '.checks/gazap.jpg', quality: 93 });
  // Isolate loop handling from the two projectile sequences, which reserve
  // the next draft until the last impact. kudret.mjs tests that handoff.
  async function pickImmediate() {
    const index = await p.locator('#cards button').evaluateAll((cards) =>
      cards.findIndex(c => !['arrows','cannon'].includes(c.dataset.id)));
    assert(index >= 0);
    await p.keyboard.press('Digit' + (index + 1));
  }
  await p.keyboard.up('f');
  await pickImmediate();
  await advance(400);
  assert.equal(
    await p.evaluate(() => window.loopCount()),
    runningLoops - 1,
    'Wind resumed after release',
  );
  assert(!(await p.locator('#draft').isVisible()));
  assert.equal(await mode(), 'play');
  assert.notEqual(await p.locator('#score').textContent(), score);
  // Keeping the key down through consecutive offers must resume exactly
  // one wind loop each time. Releasing it must leave no wind behind.
  await p.keyboard.down('f');
  await advance(700);
  for (let n = 0; n < 2; n++) {
    assert.equal(await p.evaluate(() => window.loopCount()), runningLoops);
    await p.keyboard.press('g');
    await advance(600);
    assert(await p.locator('#draft').isVisible());
    assert.equal(await p.evaluate(() => window.loopCount()), runningLoops - 1);
    await pickImmediate();
    await advance(100);
    assert.equal(await p.evaluate(() => window.loopCount()), runningLoops);
  }
  await p.keyboard.up('f');
  await advance(900);
  assert.equal(await p.evaluate(() => window.loopCount()), runningLoops - 1);
  assert.deepEqual(errors, []);
  console.log('Five hits, stopped clock, three cards and resume verified', score);
} finally {
  await browser.close();
}
