import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
import { graphicsProfile, resolutionControl } from '../src/graphics.js';

const samples = [];
const control = resolutionControl({ setDrawingBufferSize: (w, h, r) => samples.push(r) });
for (const mode of ['auto', 'high', 'eco']) {
  samples.length = 0;
  control.resize(graphicsProfile(mode, true), 428, 926, 3);
  for (let i = 0; i < 210; i++) control.sample(1 / 30);
  if (mode === 'auto') {
    assert(samples.at(-1) < samples[0]);
    for (let i = 0; i < 1500; i++) control.sample(1 / 60);
    assert.equal(samples.at(-1), samples[0]);
  } else assert.equal(samples.length, 1);
}
control.resize(graphicsProfile('auto', true), 428, 926, 3);
const original = samples.at(-1);
control.sample(20);
assert.equal(samples.at(-1), original);
for (let i = 0; i < 35; i++) control.sample(0.2);
assert(samples.at(-1) < original);
const browser = await launchGraphics();
try {
  const page = await browser.newPage({
    viewport: { width: 428, height: 926 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    Date.now = () => 2;
    let frame, t;
    window.requestAnimationFrame = (cb) => (frame = cb);
    window.advance = (ms) => {
      t ??= performance.now();
      frame((t += ms));
    };
  });
  const advance = (ms = 20) => page.evaluate((dt) => window.advance(dt), ms);
  const width = () => page.locator('#stage').evaluate((el) => el.width);
  const tap = async (id) => {
    const box = await page.locator('#' + id).boundingBox();
    assert(box, id);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const loaded = async () => {
    await page.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
    await advance();
  };
  const shot = (name) =>
    page.screenshot({ path: '.checks/mobile-' + name + '.jpg', quality: 90, scale: 'css' });
  const choose = async (mode) => {
    await page.locator('#op-quality').selectOption(mode);
    await advance();
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('ottoman:options')).quality),
      mode,
    );
  };
  await page.goto(pathToFileURL('index.html').href);
  await loaded();
  const normal = await width();
  assert.equal(normal, 535);
  await tap('optionsBtn');
  await choose('eco');
  assert((await width()) < normal);
  await choose('high');
  const high = await width();
  assert(high > normal);
  await shot('settings');
  await page.reload();
  await loaded();
  assert.equal(await width(), high);
  await tap('optionsBtn');
  assert.equal(await page.locator('#op-quality').inputValue(), 'high');
  await choose('auto');
  assert.equal(await width(), normal);
  await tap('op-done');
  assert(await page.isHidden('#options'));
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'optionsBtn');
  await page.keyboard.press('Enter');
  await advance(3400);
  await advance();
  assert.equal(await page.locator('body').getAttribute('data-mode'), 'play');
  assert(await page.locator('#slap').isHidden());
  await shot('run');
  await page.keyboard.press('h');
  assert.equal(await page.locator('#fillLabel').textContent(), '4/4');
  assert(await page.locator('#slap').isEnabled());
  await page.keyboard.press('t');
  await advance(1900);
  assert(await page.locator('body.charging-palm').count());
  assert(await page.locator('#pala-reply').isHidden());
  await shot('charging');
  await advance(1850);
  assert.equal(await page.locator('body.charging-palm').count(), 0);
  assert(await page.locator('#slap').isHidden());
  for (let i = 0; i < 10; i++) await advance(100);
  assert(await page.locator('#fillPalms').isEnabled());
  await tap('fillPalms');
  await advance();
  assert(await page.locator('#slap').isEnabled());
  await shot('ready');
  await tap('slap');
  await advance(1850);
  assert(await page.locator('body.charging-palm').count());
  await advance(1850);
  assert.equal(await page.locator('body.charging-palm').count(), 0);
  assert(await page.locator('#slap').isHidden());
  await tap('optionsBtn');
  await choose('high');
  await tap('op-done');
  await page.waitForSelector('body[data-mode="play"]', { timeout: 3000 });
  await advance();
  assert.equal(await width(), high);
  await shot('high');
  assert.deepEqual(errors, []);
  console.log('Touch settings, adaptive resolution, reload, keyboard and touch practice strikes passed');
} finally {
  await browser.close();
}
