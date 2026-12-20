import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
import { mkdirSync } from 'node:fs';
mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true });
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message.slice(0, 200)));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-200));
  });
  await p.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    if (!localStorage.getItem('ottoman:career:test'))
      localStorage.setItem('ottoman:career:test', JSON.stringify({ version: 1, balance: 16000 }));
    Date.now = () => 2;
    let frame, clock;
    window.requestAnimationFrame = (fn) => (frame = fn);
    window.tick = (dt = 20) => {
      clock ??= performance.now();
      frame((clock += dt));
    };
  });
  const url = pathToFileURL('index.html').href;
  const advance = (ms = 20) => p.evaluate((n) => window.tick(n), ms);
  const open = async () => {
    await p.goto(url);
    if (await p.locator('#loader').isVisible()) {
      assert(await p.evaluate(() => getComputedStyle(document.getElementById('buildTag')).zIndex > 10));
      assert.match(await p.innerText('#buildTag'), /v1\.0 · [a-f0-9]{8}$/);
      await p.screenshot({ path: '.checks/load-v1.jpg', quality: 94 });
    }
    await p.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
    await advance();
  };
  const shoot = async (name) => {
    await p.screenshot({ path: '.checks/' + name + '.jpg', quality: 94 });
  };
  const select = (k) => p.click('#bedesten [data-key="' + k + '"]');
  const dye = (i) => p.click('[data-dye="' + i + '"]');
  const buy = () => p.click('.bd-buy');
  const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('ottoman:bedesten')).test);
  await open();
  await shoot('v1-title');
  assert.match(await p.innerText('#buildTag'), /v1\.0 · [a-f0-9]{8}$/);
  await p.click('#optionsBtn');
  await p.locator('#op-music').fill('41');
  await p.locator('#op-voice').fill('76');
  await p.locator('#op-ambience').fill('32');
  await p.locator('#op-effects').fill('68');
  await p.click('#op-shake');
  await p.selectOption('#op-quality', 'eco');
  // The voice slider plays the sample. Wait for the music to duck, then recover.
  await p.waitForFunction(
    () => Math.abs(document.getElementById('lobby').volume - 0.75 * 0.41) < 0.001,
    null,
    { polling: 100, timeout: 7000 },
  );
  assert(Math.abs((await p.locator('#lobby').evaluate((a) => a.volume)) - 0.75 * 0.41) < 0.001);
  await shoot('ayarlar');
  await p.click('#op-done');
  await p.click('#open-shop');
  await p.click('.bd-purse');
  assert.match(await p.innerText('#purseDialog'), /16.000/);
  await shoot('akce-kesesi');
  await p.click('.purse-return');
  assert.equal(await p.locator('.bd-tabs button').count(), 13);
  await p.evaluate(() => {
    const click = (b) => {
      b.click();
      window.tick(26);
    };
    let options = 0;
    for (const tab of document.querySelectorAll('.bd-tabs button')) {
      click(tab);
      for (const b of document.querySelectorAll(
        '#bedesten .bd-list button:not([hidden]), .bd-dyes:not([hidden]) button',
      )) {
        click(b);
        if (
          b.getAttribute('aria-pressed') !== 'true' ||
          !document.querySelector('.bd-detail').textContent.trim()
        )
          throw Error(tab.dataset.key + ' ' + b.title);
        options++;
      }
    }
    if (options !== 89) throw Error('Options ' + options);
  });
  assert.equal(await p.innerText('.bd-purse b'), '16.000');
  await select('hat');
  await p.click('.bd-list [data-id="2"]');
  await dye(0);
  assert.match(await p.innerText('.bd-buy'), /280/);
  await advance();
  await shoot('silk-green');
  await buy();
  assert.equal((await data()).equipped.turban, true);
  await dye(4);
  await p.click('.bd-match');
  await dye(2);
  assert.match(await p.innerText('.bd-detail'), /Mercan.*9.*Sarıklı/);
  await advance();
  await shoot('silk-red');
  await buy();
  assert.equal(await p.innerText('.bd-purse b'), '14.970');
  await select('slap');
  await advance(95);
  await advance(95);
  await advance(45);
  await shoot('slap-shop');
  assert.match(await p.innerText('.bd-buy'), /Aç\s*1\.000/);
  await p.click('.bd-try');
  await buy();
  assert.equal(await p.innerText('.bd-purse b'), '13.970');
  assert((await data()).owned.includes('slap1'));
  assert(await p.isDisabled('.bd-buy'));
  await select('necklace');
  for (const i of [1, 2]) {
    await p.click('.bd-list [data-id="' + i + '"]');
    for (let color = 0; color < 6; color++) {
      await dye(color);
      await advance();
      assert.equal(await p.getAttribute('.bd-list [data-id="' + i + '"]', 'aria-pressed'), 'true');
      assert.equal(await p.getAttribute('[data-dye="' + color + '"]', 'aria-pressed'), 'true');
    }
    await dye(i);
    await advance();
    await shoot('necklace-' + i);
    // Turn from the default -15 degrees to both profiles as the shirt moves.
    for (const [label, steps] of [
      ['left', -4],
      ['right', 9],
      ['back', 5],
      ['reset', -10],
    ]) {
      for (let n = 0; n < Math.abs(steps); n++)
        await p.keyboard.press(steps < 0 ? 'ArrowLeft' : 'ArrowRight');
      await advance(95);
      if (label !== 'reset') await shoot('necklace-' + i + '-' + label);
    }
  }
  await buy();
  assert.equal((await data()).equipped.necklace, 9);
  assert.equal(await p.innerText('.bd-purse b'), '13.775');
  await open();
  await p.click('#optionsBtn');
  assert.equal(await p.inputValue('#op-music'), '41');
  assert.equal(await p.inputValue('#op-ambience'), '32');
  assert.equal(await p.inputValue('#op-quality'), 'eco');
  assert(!(await p.isChecked('#op-shake')));
  await p.click('#op-reset');
  await p.click('#op-done');
  await p.click('#open-shop');
  await advance();
  assert.equal((await data()).equipped.turban, true);
  assert.equal(await p.getAttribute('.bd-list [data-id="2"]', 'aria-pressed'), 'true');
  await select('necklace');
  await advance();
  assert.equal(await p.getAttribute('[data-dye="2"]', 'aria-pressed'), 'true');
  assert(await p.isDisabled('.bd-buy'));
  await p.click('.bd-list [data-id="0"]');
  await buy();
  assert.equal((await data()).equipped.necklace, 0);
  await dye(2);
  await p.click('.bd-list [data-id="2"]');
  await buy();
  assert.equal(await p.innerText('.bd-purse b'), '13.775');
  await select('beads');
  await advance();
  await shoot('beads-v1');
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press('ArrowLeft');
    await advance(50);
  }
  await shoot('beads-side');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [812, 375],
  ]) {
    await p.setViewportSize({ width, height });
    await advance();
    for (const key of ['hat', 'slap', 'pants', 'reach', 'necklace']) {
      await select(key);
      await advance();
      const bad = await p.evaluate(() =>
        [...document.querySelectorAll('#bedesten button')]
          .filter((b) => b.offsetWidth)
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.left < -0.1 || r.right > innerWidth + 0.1 || r.top < -0.1 || r.bottom > innerHeight + 0.1
            );
          })
          .map((b) => b.outerHTML.slice(0, 64)),
      );
      if (bad.length) errors.push([width, key, bad]);
      if (key === 'slap' || key === 'hat' || key === 'necklace') await shoot(key + '-' + width);
    }
  }
  await p.click('.bd-back');
  await p.setViewportSize({ width: 1280, height: 720 });
  const run = async () => {
    await p.click('#start');
    await advance(3410);
    await advance();
  };
  await run();
  assert(await p.isVisible('#slap'));
  await shoot('hud-v1');
  await p.click('#optionsBtn');
  assert.equal(await p.getAttribute('body', 'data-mode'), 'pause');
  await p.click('#op-done');
  await p.waitForSelector('body[data-mode=play]', { timeout: 3000 });
  await p.keyboard.press('t');
  await advance(90);
  await advance(85);
  assert(await p.isDisabled('#slap'));
  await shoot('slap-v1');
  await p.keyboard.press('Escape');
  await p.click('#back');
  await p.setViewportSize({ width: 390, height: 844 });
  await run();
  assert.equal(await p.innerText('#slapTime'), '0/4');
  await p.locator('#slap').tap({ force: true });
  await advance(95);
  await advance(95);
  await advance(90);
  assert(await p.isDisabled('#slap'));
  await shoot('slap-touch');
  await p.locator('#optionsBtn').tap();
  await shoot('ayarlar-mobile');
  await p.setViewportSize({ width: 812, height: 375 });
  await shoot('ayarlar-horizontal');
  await p.selectOption('#op-language', 'en');
  assert.equal(await p.innerText('#optionTitle'), 'Settings');
  await p.click('#op-done');
  assert.deepEqual(errors, []);
  console.log(
    '13 tabs, all stock, purchase and reload, turban variants, set switch, palm preview, T, touch, narrow layouts passed',
  );
} finally {
  await browser.close();
}
