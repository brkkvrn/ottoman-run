import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await browser.newPage({ viewport: { width: 852, height: 393 } });
  await p.addInitScript(() => { localStorage.setItem('ottoman:lang', 'tr'); });
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
  const state = () => p.evaluate(() => { const a = document.querySelector('#fanfare'), l = document.querySelector('#lobby');
    return document.body.dataset.mode + ' fan:' + (a.paused ? 'P' : 'p') + a.volume.toFixed(2) + '@' + a.currentTime.toFixed(1) + ' lobby:' + (l.paused ? 'P' : 'p') + l.volume.toFixed(2); });
  console.log('menu', await state());
  await p.click('#start');
  for (let run = 0; run < 6; run++) {
    await p.waitForFunction(() => document.body.dataset.mode === 'end', null, { timeout: 90000 });
    const wait = [0, 200, 600, 1200, 2500, 100][run];
    await p.waitForTimeout(wait);
    console.log('end+' + wait, await state());
    await p.click('#again');
    for (const ms of [300, 1500, 3000]) { await p.waitForTimeout(ms === 300 ? 300 : ms === 1500 ? 1200 : 1500); console.log('  again+' + ms, await state()); }
  }
} finally { await browser.close(); }
