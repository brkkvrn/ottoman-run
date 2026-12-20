import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-background-timer-throttling',
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: false });
  const errors = [];
  await p.addInitScript(() => {
    // The checks read Turkish text.
    localStorage.setItem('ottoman:lang', 'tr');
    window.dialogue = [];
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at, ...rest) {
      // Skip the district ambience loop: only one-shot lines count.
      if (this.buffer.duration > 1 && !this.loop) window.dialogue.push({ at, duration: this.buffer.duration });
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
  await p.goto(pathToFileURL('index.html').href);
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
    await p.waitForFunction(() => document.querySelector('#placeName').textContent === '🔒 Haliç Tersanesi');
    assert(await p.locator('#start').isDisabled());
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
    assert.equal(lines.length, 2);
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
    await p.click('#again');
    await p.waitForSelector('[data-mode=play]');
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => Number(document.querySelector('#score').textContent) > 8);
    await p.keyboard.press('f');
    await shot('lane');
    await p.click('#pauseBtn');
    await p.click('#back');
    await p.waitForFunction(() => {
      const a = document.querySelector('#lobby');
      return !a.paused && a.volume === 0.75 && document.querySelector('#fanfare').paused;
    });
    const afterSpin = await p.evaluate(() => window.dialogue);
    console.log('Voice lines', afterSpin.map((l) => l.duration.toFixed(2)).join(' '));
    // After the opening: “Eyvah yandık!” at the crash, “Hobaaa!” for the
    // attack and one “Çekilin yoldan deyyuslar!” once the raider flies.
    // Passing the first run's score may add “Osmanlı durmaz!” (2.80 s) too.
    const rest = afterSpin.slice(2).map((l) => Math.round(l.duration * 100) / 100);
    // The synthesised strike (1.15 s) and smash (1.40 s) are effects, not lines.
    assert.deepEqual(rest.filter((d) => ![2.8, 1.15, 1.4].includes(d)), [2.32, 1.92, 2.32]);
    // The curse waits until “Hobaaa!” has finished.
    const hobaa = afterSpin.find((l) => Math.abs(l.duration - 1.92) < 0.01);
    assert(Math.abs(afterSpin.at(-1).at - hobaa.at - 1.92) < 0.01);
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
