import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 820, height: 820 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e));
  await p.goto(pathToFileURL('model/PalaRiza.html').href);
  await p.waitForSelector('button[aria-pressed=true]');
  await p.screenshot({ path: '.checks/view.jpg', quality: 95 });
  await p.click('#feet');
  await p.screenshot({ path: '.checks/shoes.jpg', quality: 95 });
  await p.click('#feet');
  await p.click('#slow');
  assert.equal(await p.locator('#slow').getAttribute('aria-pressed'), 'true');
  await p.mouse.move(495, 390);
  await p.mouse.down();
  await p.mouse.move(295, 390, { steps: 4 });
  await p.mouse.up();
  await p.waitForTimeout(650);
  await p.screenshot({ path: '.checks/side.jpg', quality: 95 });
  await p.click('[data-clip=Run]');
  for (const [side, title] of [
    ['left', 'Diğer yan'],
    ['right', 'Ön görünüm'],
    ['front', 'Yan görünüm'],
  ]) {
    await p.click('#angle');
    assert.equal(await p.textContent('#angle'), title);
    await p.screenshot({ path: '.checks/stride-' + side + '.jpg', quality: 95 });
  }
  for (const clip of ['Run', 'Slide', 'Jump', 'Idle']) {
    const b = p.locator('[data-clip=' + clip + ']');
    await b.click();
    assert.equal(await b.getAttribute('aria-pressed'), 'true');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
