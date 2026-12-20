import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics(['--disable-background-timer-throttling']);
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: false });
  const errors = [];
  await p.addInitScript(() => {
    Date.now = () => 2;
    // The checks read Turkish text.
    localStorage.setItem('ottoman:lang', 'tr');
    window.dialogue = [];
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at, ...rest) {
      // Workshop sounds can be much longer than dialogue. Only speech
      // sources carry a line name. Check the impact sound separately.
      if (this.lineName && !this.lineName.startsWith('menu')) {
        window.dialogue.push({ name: this.lineName, at, duration: this.buffer.duration });
        if (this.lineName === 'fall')
          this.addEventListener('ended', () => {
            window.fallFinished = true;
          });
      } else if (!this.loop && Math.abs(this.buffer.duration - 1.15) < 0.01) window.strike = true;
      return play.call(this, at, ...rest);
    };
  });
  p.on('pageerror', (err) => {
    console.error(err);
    errors.push(err);
  });
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 450));
  });
  // The menu takes input once the loading screen has prepared everything.
  const loaded = () => p.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
  await p.goto(pathToFileURL('index.html').href + '?test=0');
  await p.evaluate(() => document.fonts.ready);
  await loaded();
  const shot = async (name) => {
    await p.screenshot({ path: '.checks/' + name + '.jpg', quality: 92, timeout: 18000 });
    console.log(name);
  };
  await shot('home');
  assert.equal(await p.locator('#error').isVisible(), false);
  if (!process.argv.includes('--home')) {
    await p.click('#next');
    // A fresh player has only Kapalıçarşı open.
    await p.waitForFunction(
      () => document.querySelector('#placeName').textContent === '🔒 Haliç Tersanesi',
    );
    assert(await p.locator('#start').isDisabled());
    for (const [width, height] of [
      [844, 390],
      [667, 375],
    ]) {
      await p.setViewportSize({ width, height });
      const hint = p.locator('#placeLabel');
      assert.match(await hint.innerText(), /800 M/);
      const rect = await hint.boundingBox();
      assert(rect && rect.y >= 0 && rect.y + rect.height <= height);
      const button = await p.locator('#start').boundingBox();
      assert(button && button.y + button.height <= height);
    }
    await p.setViewportSize({ width: 1280, height: 720 });
    // The menu plays Palace Courtyard; the fanfare waits for the run.
    await p.waitForFunction(() => document.querySelector('#lobby').currentTime > 0.1);
    assert(await p.locator('#fanfare').evaluate((a) => a.paused));
    await p.click('#music');
    assert(await p.locator('#lobby').evaluate((a) => a.paused));
    await p.click('#music');
    await p.click('#prev');
    await p.waitForFunction(() => !document.querySelector('#lobby').paused);
    const before = 0;
    await p.click('#start');
    await p.waitForFunction(() => Number(document.querySelector('#score').textContent) > 50);
    await p.waitForFunction((t) => {
      const a = document.querySelector('#fanfare');
      return !a.paused && a.volume === 1 && a.currentTime > t + 3;
    }, before);
    const lines = await p.evaluate(() => window.dialogue);
    assert.deepEqual(
      lines.map((l) => l.name),
      ['first', 'second'],
    );
    assert(Math.abs(lines[0].duration - 1.2) < 0.13);
    assert(Math.abs(lines[1].duration - 2.08) < 0.13);
    assert(Math.abs(lines[1].at - lines[0].at - lines[0].duration) < 0.001);
    console.log('Opening audio', lines);
    await shot('run');
    await p.keyboard.press('Escape');
    await p.waitForSelector('[data-mode=pause]');
    await p.click('#again');
    await p.waitForSelector('[data-mode=end]', { timeout: 60000 });
    await shot('end');
    // Retrying during the fall line deliberately suppresses the next shout.
    await p.waitForFunction(() => window.fallFinished);
    await p.waitForTimeout(1250);
    await p.click('#again');
    await p.waitForSelector('[data-mode=play]');
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => Number(document.querySelector('#score').textContent) > 8);
    await p.keyboard.press('f');
    await shot('lane');
    // Wait for contact even if the screenshot was captured before the hit.
    await p.waitForFunction(() => window.strike);
    await p.click('#pauseBtn');
    await p.click('#back');
    await p.waitForFunction(() => {
      const a = document.querySelector('#lobby');
      return !a.paused && a.volume === 0.75 && document.querySelector('#fanfare').paused;
    });
    const afterSpin = await p.evaluate(() => window.dialogue);
    console.log('Voice lines', afterSpin.map((l) => l.duration.toFixed(2)).join(' '));
    // As in the course test, the shout wins over the simultaneous kill.
    // A line must never be queued for later or interrupt another voice.
    const gameplay = afterSpin.slice(2).filter((l) => l.name !== 'record');
    assert.deepEqual(
      gameplay.map((l) => l.name),
      ['fall', 'spin'],
    );
    assert(Math.abs(gameplay[1].duration - 1.92) < 0.01);
    for (let i = 1; i < afterSpin.length; i++) {
      assert(afterSpin[i].at >= afterSpin[i - 1].at + afterSpin[i - 1].duration - 0.001);
    }
  }
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await loaded();
  await shot('mobile');
  const tap = async (x, y, endX, endY) => {
    for (const [type, touchPoints] of [
      ['touchStart', [{ x, y }]],
      ['touchMove', [{ x: endX, y: endY }]],
      ['touchEnd', []],
    ])
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  await tap(190, 733, 190, 733);
  await p.waitForFunction(() => {
    const a = document.querySelector('#fanfare');
    return !a.paused && a.volume === 1;
  });
  await p.waitForFunction(() => Number(document.querySelector('#score').textContent) > 20);
  await shot('mobile-run');
  await tap(190, 623, 78, 615);
  await p.waitForTimeout(800);
  await shot('swipe');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
