// Real-time WebGL soak across ten districts. Uses a private in-memory test
// build and a fresh browser profile, never a player's save. Grace prevents
// early exits. A separate logic test is responsible for route solvability.
import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import { readFileSync, mkdirSync, appendFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [quality = 'auto', layout = 'phone', label = 'soak', laps = '1'] = process.argv.slice(2);
const out = '.checks/' + label;
mkdirSync(out, { recursive: true });
const read = (file) => readFileSync('src/' + file, 'utf8');
const inject = `
import {pilot} from '../tests/pilot.mjs';
let drive=null,frames=0,guarded=0,impacts=0;

window.soakState=()=>({
  charge:simulation.powers.charge?.elapsed??0,
  mode,frames,guarded,impacts,defeated:simulation.defeated,specials:simulation.powers.rank,badges:simulation.badges, limited:simulation.limited, zone:simulation.startDistrict, distance:simulation.metres, done:simulation.completed,
  time:simulation.time, score:simulation.score, coins:simulation.coins, turns:simulation.turnsMade,
  ...renderer.info.memory, calls:renderer.info.render.calls, tris:renderer.info.render.triangles,
  x:simulation.x,y:simulation.y, speed:simulation.speed,
  lost:renderer.getContext().isContextLost(), objects:simulation.objects.length,
  width:stage.width, height:stage.height
});
window.soakStart=(zone,sky,seed)=>{
  if(mode!=='menu')menu();
  simulation.reset(seed,zone);
  simulation.weather=sky;
  showPlace(zone);
  start(true);
  simulation.weather=sky;
  frames=guarded=impacts=0;
  if(window.piloted)drive=pilot();
  else simulation.grace=500;
};
const routeActions=['jump','left','slide','right','spin','right','jump','left','slide','jump','spin'];
let lastAction=-1;
function exercise(){
 if(mode!=='play')return;
 frames++;
 if(drive){
    const cards=simulation.powers.choices;
    if(cards&&!$('draft').hidden){
      const choice=cards.findIndex(item=>item.perk!=='duration' && item.id!=='armor');
      draft.choose(Math.max(choice,0));
    }
    return;
 }
 const step=Math.floor(simulation.time/1.29);
 if(simulation.powers.choices){if(!$('draft').hidden)draft.choose(0);return;}
 const goal=simulation.objects.find(o=>o.kind==='insignia'&&o.at>=simulation.distance&&o.at-simulation.distance<simulation.speed*1.25);
 if(goal){
    if(goal.lane!==simulation.lane && !simulation.shift)
      simulation.input(goal.lane>simulation.lane?'right':'left');
    lastAction=step;
    return;
 }
 if(step!==lastAction){
   lastAction=step;
   simulation.input(routeActions[step%routeActions.length]);
 }
}
`;
const source = read('main.js')
  .replace('function draw(now) {', () => inject + '\nfunction draw(now) {\n exercise();')
  .replaceAll('requestAnimationFrame(draw)', 'window.soakFrame(draw)')
  .replace('simulation.step(STEP);', 'if(drive)drive(simulation); simulation.step(STEP);')
  .replace(
    'if (onCampaign) palace.career.event',
    "if(type==='save')guarded++; if(type==='hit')impacts++; if (onCampaign) palace.career.event",
  );
const bundle = await build({
  stdin: { resolveDir: 'src', contents: source },
  bundle: true,
  write: false,
  loader: { '.jpg': 'dataurl', '.glb': 'binary', '.mp3': 'binary' },
});
const browser = await launchGraphics();
try {
  const phone = layout === 'phone';
  const p = await browser.newPage(
    phone
      ? { viewport: { width: 428, height: 926 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1200, height: 720 } },
  );
  const errors = [];
  p.on('pageerror', (err) => {
    errors.push(err.message);
    console.log(err.message.slice(0, 150));
  });
  p.on('crash', () => errors.push('page crash'));
  await p.route('http://localhost/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await p.goto('http://localhost/');
  await p.evaluate(
    ([quality, limited, pilot]) => {
      window.piloted = pilot;
      localStorage.setItem('ottoman:lang', 'tr');
      localStorage.setItem('ottoman:options', JSON.stringify({ quality, enabled: false, limited }));
      let prev = 0;
      const raf = requestAnimationFrame.bind(window);
      // Bound background workload; frame statistics here are not a benchmark.
      window.soakFrame = (f) => {
        return raf(function tick(now) {
          if (now - prev < 32) return raf(tick);
          prev = now;
          f(now);
        });
      };
    },
    [quality, process.env.LIMITED === '1', process.env.PILOT === '1'],
  );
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
  await p.setContent(read('page.html').replace('/*style*/', () => css));
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
  for (let i = 0; i < Number(process.env.ZONES || 10) * Number(laps); i++) {
    const zone = (i + Number(process.env.START_ZONE || 0)) % 10;
    const weather = ['sunset', 'dawn', 'night', 'rain', 'fog', 'noon', 'snow'][
      (i + Number(process.env.SKY_OFFSET || 0)) % 7
    ];
    const seed = Number(process.env.SEED || 1453) + i * 71;
    await p.evaluate(
      ([z, w, s]) => {
        Date.now = () => s;
        window.soakStart(z, w, s);
      },
      [zone, weather, seed],
    );
    const start = Date.now();
    let prev = -1,
      mark = 0,
      palm = false;
    const exerciseSlap = phone && quality === 'high' && process.env.PILOT !== '1';
    while (true) {
      await p.waitForTimeout(2300);
      const state = await p.evaluate(() => window.soakState());
      assert.deepEqual(errors, []);
      assert(!state.lost && Number.isFinite(state.x + state.y + state.speed));
      assert.equal(state.zone, zone);
      assert(!state.impacts, 'lost run ' + JSON.stringify(state));
      assert.equal(state.limited, process.env.LIMITED === '1');
      if (state.limited) assert(state.speed <= 80 / 3.6 + 1e-6);
      assert(state.distance >= prev && state.distance <= 2000);
      assert(Date.now() - start < 235000, 'stalled ' + JSON.stringify(state));
      appendFileSync(out + '/stats.jsonl', JSON.stringify({ i, weather, ...state }) + '\n');
      if (state.distance >= [25, 510, 1030, 1590, 1910][mark]) {
        await p.screenshot({ path: out + '/' + i + '-' + mark + '.jpg', scale: 'css', quality: 80 });
        mark++;
      }
      if (exerciseSlap && !palm && state.distance > 604 && !state.done) {
        if (state.charge > 0) {
          await p.screenshot({ path: out + '/' + i + '-slap.jpg', scale: 'css', quality: 87 });
          palm = true;
        } else {
          await p.keyboard.press('h');
          await p.keyboard.press('t');
        }
      }
      if (state.done) {
        if (exerciseSlap) assert(palm, 'No charge shot');
        assert.equal(state.distance, 2000);
        console.log(
          i,
          weather,
          'finish',
          state.distance,
          Math.round(state.time),
          's',
          state.geometries,
          'geos',
          state.textures,
          'textures',
          state.badges,
          'mask',
          state.guarded,
          'saves',
          state.frames,
          'frames',
        );
        break;
      }
      prev = state.distance;
    }
  }
} finally {
  await browser.close();
}
