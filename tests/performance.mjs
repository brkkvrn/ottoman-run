// Run against the actual standalone build. Compare like-for-like with the
// same browser, display refresh rate and seed. No sampling hooks in the game.
import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await launchGraphics();
try {
  // This reproduces the screen workload. It does not emulate the phone's GPU.
  const phone = process.argv.includes('--phone');
  const page = await browser.newPage(
    phone
      ? { viewport: { width: 428, height: 926 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
      : { viewport: { width: 1040, height: 650 } },
  );
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    Date.now = () => 2;
    const probes = (window.probes = { stages: [], uploads: 0, frames: [], long: [], events: [] });
    const now = () => Math.round(performance.now());
    const stats = { calls: 0, triangles: 0, links: 0 };
    for (const key of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
      'bufferData',
      'linkProgram',
    ]) {
      const api = WebGL2RenderingContext.prototype;
      const original = api[key];
      api[key] = function (...args) {
        if (key === 'bufferData') probes.uploads += args[1].byteLength || 0;
        else if (key === 'linkProgram') stats.links++;
        else {
          stats.calls++;
          if (args[0] === this.TRIANGLES)
            stats.triangles +=
              (args[key.startsWith('drawArrays') ? 2 : 1] *
                (key.endsWith('Instanced') ? args.at(-1) : 1)) /
              3;
        }
        return original.apply(this, args);
      };
    }
    const observer = new MutationObserver(() => {
      const label = document.querySelector('#loadText')?.textContent;
      if (probes.stages.at(-1)?.[0] !== label)
        probes.stages.push([label, now(), Math.round(probes.uploads / 1048576)]);
    });
    observer.observe(document, { childList: true, subtree: true });
    new PerformanceObserver((list) => {
      for (const r of list.getEntries())
        probes.long.push([Math.round(r.startTime), Math.round(r.duration)]);
    }).observe({ entryTypes: ['longtask'] });
    for (const type of ['pointerdown', 'keydown', 'click'])
      window.addEventListener(
        type,
        (e) => probes.events.push([type, e.code || e.target.id, now()]),
        true,
      );
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) =>
      raf((t) => {
        const a = performance.now();
        stats.calls = stats.triangles = stats.links = 0;
        fn(t);
        probes.frames.push([
          document.body.dataset.mode,
          Math.round(t),
          Math.round(performance.now() - a),
          stats.calls,
          Math.round(stats.triangles),
          stats.links,
        ]);
      });
  });
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
  await page.waitForTimeout(700);
  const graphics = await page.evaluate(() => {
    const canvas = document.querySelector('#stage');
    return [canvas.width, canvas.height, canvas.getContext('webgl2').getContextAttributes().antialias];
  });
  console.log('render width, height, MSAA', graphics);
  await page.click('#start');
  await page.waitForSelector('body[data-mode="play"]');
  await page.keyboard.down('f');
  await page.waitForTimeout(450);
  await page.keyboard.up('f');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const { stages, frames, events, long } = await page.evaluate(() => window.probes);
  console.log('startup (ms, cumulative vertex uploads MiB)', JSON.stringify(stages));
  console.log('events', JSON.stringify(events));
  console.log('long tasks', JSON.stringify(long));
  const spikes = frames.flatMap((f, i) => {
    if (!i) return [];
    const gap = f[1] - frames[i - 1][1];
    return gap > 50 || f[2] > 45 || f[5] ? [[...f, gap]] : [];
  });
  console.log('slow frames or program links', JSON.stringify(spikes.slice(0, 15)));
  for (const mode of ['menu', 'intro', 'play', 'pause']) {
    const subset = frames.filter((f) => f[0] === mode && (mode === 'pause' || f[3] > 0));
    if (!subset.length) continue;
    const get = (i) => subset.map((f) => f[i]).sort((a, b) => a - b);
    console.log(
      mode,
      'frames',
      subset.length,
      'median draws',
      get(3)[subset.length >> 1],
      'median triangles',
      get(4)[subset.length >> 1],
      'JS+driver p95 ms',
      get(2)[Math.floor(subset.length * 0.95)],
    );
  }
  assert.deepEqual(errors, []);
  const paused = frames.filter((f) => f[0] === 'pause');
  assert(
    paused.length > 2 && paused.slice(1).every((f) => f[3] === 0),
    'Pause should reuse the last rendered frame',
  );
} finally {
  await browser.close();
}
