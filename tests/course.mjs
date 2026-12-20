import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics();
try {
  const p = await browser.newPage({ viewport: { width: 1040, height: 650 } });
  await p.addInitScript(() => {
    // The checks read Turkish text.
    localStorage.setItem('ottoman:lang', 'tr');
    // Every district open, so the runs can start anywhere.
    localStorage.setItem('ottoman:open', '10');
    localStorage.setItem('ottoman:place', '0');
    Date.now = () => 2;
    window.sounds = [];
    window.spinLinesEnded = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      // Footsteps and davul strokes (0.6 s or less) and the looping district
      // ambience run all the time; record the lines and effects only.
      if (this.buffer.duration < 5 && this.buffer.duration > 0.6)
        window.sounds.push(Math.round(this.buffer.duration * 1000));
      if (Math.round(this.buffer.duration * 1000) === 1920 && this.loop)
        throw Error('Spin shout must not loop');
      if (Math.round(this.buffer.duration * 1000) === 1920)
        this.addEventListener(
          'ended',
          () => {
            window.spinLinesEnded++;
          },
          { once: true },
        );
      return start.apply(this, args);
    };
    let next, t;
    window.requestAnimationFrame = (fn) => {
      next = fn;
    };
    window.advance = (ms) => {
      t ??= performance.now();
      while (ms > 0) {
        let d = Math.min(ms, 80);
        ms -= d;
        t += d;
        next(t);
      }
    };
    window.ready = () => Boolean(next);
  });
  p.on('pageerror', (e) => console.log(e));
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForFunction(() => window.ready(), null, { polling: 100 });
  const advance = async (ms) => {
    await p.evaluate((n) => window.advance(n), ms);
  };
  const shot = async (name) => {
    await p.screenshot({ path: '.checks/' + name + '.jpg', quality: 92 });
    console.log(name, await p.locator('#score').textContent());
  };
  await advance(10);
  await p.keyboard.press('Space');
  await advance(540);
  assert.equal(await p.locator('#curtain').evaluate((e) => e.style.getPropertyValue('--fade')), '1');
  await advance(920);
  await shot('opening');
  await advance(675);
  assert.deepEqual(await p.evaluate(() => window.sounds), []);
  await advance(30);
  assert.deepEqual(await p.evaluate(() => window.sounds), [1200, 2080]);
  await advance(405);
  await shot('run-up');
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'intro');
  await advance(780);
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'play');
  assert.equal(await p.locator('#score').textContent(), '0');
  await p.keyboard.press('ArrowRight');
  await advance(1350);
  // Let the opening finish on the real audio clock before the first shout.
  await p.waitForTimeout(4300);
  await p.keyboard.down('f');
  await advance(170);
  await shot('spin');
  await advance(165);
  await shot('strike');
  // At 13 m the guard in the right lane alone is worth 100 points.
  assert.equal(
    Number(await p.locator('#score').textContent()),
    113 + 25 * Number(await p.locator('#coins').textContent()),
  );
  await advance(250);
  await p.keyboard.press('ArrowLeft');
  await advance(435);
  assert(await p.locator('#spin.active').isVisible());
  assert.deepEqual(await p.evaluate(() => window.sounds.slice(2)), [670, 1920, 1150]);
  await p.keyboard.up('f');
  await advance(370);
  assert(!(await p.locator('#spin.active').isVisible()));
  await p.keyboard.press('w');
  await advance(385);
  await shot('jump');
  await advance(1485);
  await p.keyboard.press('s');
  await advance(386);
  await shot('slide');
  assert.equal(await p.evaluate(() => window.sounds.filter((ms) => ms === 2320).length), 0);
  await advance(1350);
  // Reactions during a line are dropped, not postponed. The same line
  // cannot be queued a second time while it is still playing.
  await p.waitForFunction(() => window.spinLinesEnded === 1, null, { polling: 80, timeout: 15000 });
  await p.waitForTimeout(1300);
  await p.keyboard.press('f');
  await advance(400);
  await shot('smash');
  assert.deepEqual(await p.evaluate(() => window.sounds.slice(-3)), [670, 1920, 1400]);
  await p.click('#music');
  assert(await p.locator('#fanfare').evaluate((a) => a.paused));
  assert.equal(await p.locator('#sound').getAttribute('aria-label'), 'Sesi kapat');
  await p.click('#music');
  assert(await p.locator('#fanfare').evaluate((a) => !a.paused));
  await p.keyboard.press('a');
  await advance(350);
  await shot('pillar');
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'play');
  await advance(650);
  await shot('bend');
  assert.equal(await p.locator('#turn').isVisible(), true);
  await p.keyboard.press('ArrowRight');
  await advance(370);
  await shot('entry');
  await advance(680);
  assert.equal(await p.locator('#turn').isVisible(), false);
  await p.keyboard.press('d');
  await advance(420);
  await shot('corner');
  await p.keyboard.press('ArrowLeft');
  await advance(1040);
  await shot('exit');
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'play');
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await p.setViewportSize({ width: 390, height: 844 });
  const music = await p.locator('#music').boundingBox();
  assert(music && music.x > 0);
  for (const muted of [true, false]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: music.x + 16, y: music.y + 16 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await p.locator('#fanfare').evaluate((a) => a.paused), muted);
  }
  await p.waitForFunction(() => window.spinLinesEnded === 2, null, { polling: 80, timeout: 15000 });
  await p.waitForTimeout(1300);
  const btn = await p.locator('#spin').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: btn.x + 30, y: btn.y + 30 }],
  });
  await advance(360);
  await shot('mobile-spin');
  await advance(610);
  assert(await p.locator('#spin.active').isVisible());
  assert.equal(await p.evaluate(() => window.sounds.filter((ms) => ms === 1920).length), 3);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await advance(240);
  assert(!(await p.locator('#spin.active').isVisible()));
  await p.keyboard.press('Space');
  await advance(420);
  await shot('pier-gap');
  await advance(450);
  await p.keyboard.press('ArrowRight');
  await advance(275);
  await p.keyboard.press('s');
  await advance(510);
  await shot('cargo-slide');
  await p.keyboard.press('ArrowLeft');
  await advance(575);
  await p.keyboard.press('w');
  await advance(1860);
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'play');
  await shot('mobile-left');
  const turnBox = await p.locator('#turn').boundingBox();
  const dockBox = await p.locator('#powerDock').boundingBox();
  const scoreBox = await p.locator('#hud').boundingBox();
  assert(turnBox.y >= scoreBox.y + scoreBox.height, 'Turn overlaps the score');
  assert(turnBox.y + turnBox.height <= dockBox.y, 'Turn overlaps the rage meter');
  assert.equal(await p.evaluate(() => window.sounds.filter((ms) => ms === 2320).length), 0);
  assert.equal(await p.locator('#turn').getAttribute('data-dir'), '-1');
  assert.equal(await p.locator('#turn').isVisible(), true);
  for (const [type, touchPoints] of [
    ['touchStart', [{ x: 294, y: 604 }]],
    ['touchMove', [{ x: 98, y: 610 }]],
    ['touchEnd', []],
  ])
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await advance(200);
  assert(await p.locator('#turn.ready').isVisible());
  await advance(1140);
  await shot('mobile-corner');
  for (const [type, touchPoints] of [
    ['touchStart', [{ x: 85, y: 604 }]],
    ['touchMove', [{ x: 274, y: 610 }]],
    ['touchEnd', []],
  ])
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await advance(950);
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'play');
  await p.keyboard.press('Escape');
  await p.click('#back');
  await p.click('#next');
  // The district changes behind a short fade.
  await p.waitForFunction(
    () => document.querySelector('#placeName').textContent === 'Haliç Tersanesi',
    null,
    {
      polling: 50,
    },
  );
  await p.click('#start');
  await advance(1550);
  await shot('mobile-opening');
  await advance(1800);
  await advance(1660);
  await shot('pier-warning');
  await advance(810);
  await shot('fall');
  await advance(590);
  assert.equal(await p.locator('body').getAttribute('data-mode'), 'end');
  assert.equal(await p.locator('#title').textContent(), 'Sefer Yarım Kaldı');
  await shot('mobile-end');
} finally {
  await browser.close();
}
