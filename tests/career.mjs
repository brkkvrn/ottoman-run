import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { createCareer, createCareerStore } from '../src/career.js';

function memory() {
  const data = new Map();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}
const noon = (day) => +new Date(2026, 11, day, 12);
const task = (store, id) => store.snapshot().tasks.find((t) => t.id === id);
function fixture(day = 20, storage = memory()) {
  let time = noon(day);
  const open = (testMode = false) => createCareerStore({ storage, testMode, now: () => time });
  return { storage, open, setTime: (t) => (time = t) };
}
function run(store, sim, events = []) {
  store.start(sim);
  for (const [name, obj] of events) store.event(name, obj, sim);
  store.finish(sim);
}

test('test seed is granted once, purchases are whole and never reduce the normal wallet', () => {
  const { open, storage } = fixture();
  const game = open();
  assert.equal(game.wallet.balance(), 0);
  run(game, { coins: 14, score: 5000 });
  const save = storage.getItem('ottoman:career');
  const testGame = open(true);
  assert.equal(testGame.wallet.balance(), 1500);
  assert.equal(testGame.level(), 1);
  assert.equal(task(testGame, 'coins').value, 0);
  const second = open(true);
  for (const n of [-1, 0, NaN, 1.5, '2', Infinity, 1501, null])
    assert.equal(testGame.wallet.spend(n), false);
  assert.equal(testGame.wallet.spend(1490), true);
  assert.equal(second.wallet.spend(11), false);
  assert.equal(second.wallet.spend(10), true);
  assert.equal(open(true).wallet.balance(), 0);
  assert.equal(storage.getItem('ottoman:career'), save);
  assert.equal(open().wallet.balance(), 14);
  assert.equal(storage.data.size, 2);
});

test('local calendar gives stable daily orders and all ten variants occur', () => {
  const { open, setTime } = fixture();
  const pool = new Set();
  for (let day = 1; day <= 31; day++) {
    setTime(noon(day));
    const { tasks, midnight } = open().snapshot();
    assert.deepEqual(tasks, open().snapshot().tasks);
    assert.equal(midnight, +new Date(2026, 11, day + 1));
    assert.equal(new Set(tasks.map((t) => t.id)).size, 4);
    tasks.forEach((t) => pool.add(t.id));
  }
  assert.equal(pool.size, 10);
});

test('checkpoints and duplicate finish do not duplicate kills, chest coins, march coins or glory', () => {
  const { open, setTime } = fixture();
  const store = open();
  const sim = { coins: 2, score: 200, defeated: 1, metres: 50 };
  store.start(sim);
  store.event('coin', {}, sim);
  store.event('strike', {}, sim);
  setTime(noon(20) + 5100);
  store.tick(sim);
  assert.equal(open().wallet.balance(), 2);
  Object.assign(sim, { coins: 52, score: 5100, defeated: 4 });
  store.event('clear', { coins: 50 }, sim);
  store.finish(sim);
  store.finish(sim);
  store.event('strike', {}, sim);
  const restored = open();
  assert.equal(restored.wallet.balance(), 52);
  assert.equal(task(restored, 'coins').value, 52);
  assert.equal(task(restored, 'defeated').value, 4);
  assert.equal(restored.snapshot().glory, 5100);
});

test('clean distance uses the best single run and stops on saves and fatal hits', () => {
  const { open } = fixture();
  const store = open();
  for (const type of ['save', 'hit']) {
    const sim = { distance: 900.9 };
    store.start(sim);
    store.event(type, {}, sim);
    sim.distance = 1600;
    store.finish(sim);
  }
  assert.equal(task(open(), 'clean').value, 900);
  run(store, { metres: 1500 });
  assert.equal(task(open(), 'clean').value, 1500);
});

test('distinct powers survive reloads, claimed orders cannot be replayed or counted as pickups', () => {
  const { open, setTime } = fixture();
  const store = open();
  const { day } = store.snapshot();
  assert.equal(store.claim(day, 'coins'), false);
  assert.equal(store.claim(day, 'unknown'), false);
  run(store, {}, [
    ['power', 'cannon'],
    ['power', 'cannon'],
    ['power', 'armor'],
  ]);
  assert.equal(task(open(), 'power').value, 2);
  run(open(), {}, [
    ['power', 'armor'],
    ['power', { id: 'march' }],
  ]);
  const reward = task(store, 'power').reward;
  assert.equal(store.claim(day, 'power'), true);
  assert.equal(store.claim(day, 'power'), false);
  assert.equal(open().claim(day, 'power'), false);
  assert.equal(open().wallet.balance(), reward);
  assert.equal(task(store, 'coins').value, 0);
  setTime(noon(21));
  assert.equal(store.claim(day, 'power'), false);
  assert.equal(
    store.snapshot().tasks.every((t) => !t.claimed && t.value === 0),
    true,
  );
  assert.equal(store.wallet.balance(), reward);
});

test('midnight during a run splits counters by local date, preserves purse and rejects stale clicks', () => {
  const { open, setTime } = fixture(2);
  const store = open();
  run(store, { coins: 500 });
  const { day, midnight } = store.snapshot();
  const sim = { coins: 25, metres: 720 };
  setTime(midnight - 800);
  store.start(sim);
  store.event('power', 'cannon', sim);
  store.tick(sim);
  setTime(midnight + 300);
  sim.coins += 2;
  sim.metres += 5;
  store.tick(sim);
  store.event('power', 'armor', sim);
  store.finish(sim);
  assert.equal(store.claim(day, 'coins'), false);
  assert.equal(store.wallet.balance(), 527);
  assert.equal(task(store, 'coins').value, 2);
  assert.equal(task(store, 'clean').value, 5);
  assert.equal(task(store, 'power').value, 1);
});

test('event orders and cumulative metres span runs and cap at the goal', () => {
  const { open, setTime } = fixture(5);
  const store = open();
  for (let i = 0; i < 12; i++) run(store, {}, [['stunt'], ['branch'], ['seal'], ['smash']]);
  for (const { goal, value } of store.snapshot().tasks) assert.equal(value, goal);
  setTime(noon(17));
  run(store, { metres: 1000 }, [['clear']]);
  run(store, { metres: 2000 });
  assert.equal(task(store, 'metres').value, 3000);
  assert.equal(task(store, 'clear').value, 1);
});

test('badge choice persists without changing earned rank, new ranks equip by default', () => {
  const { open } = fixture();
  const store = open();
  let score = 0;
  for (const threshold of [5000, 15000, 35000, 75000, 150000, 300000, 600000]) {
    const level = store.level();
    assert.equal(store.wear(level + 1), false);
    run(store, { score: threshold - score });
    score = threshold;
    assert.equal(open().level(), level + 1);
    assert.equal(open().snapshot().badge, level + 1);
  }
  assert.equal(store.wear(1), true);
  assert.equal(open().snapshot().badge, 1);
  assert.equal(open().level(), 8);
  assert.equal(store.wear(8), true);
  assert.equal(open().snapshot().badge, 8);
});

test('blocked reads, failed writes and corrupt storage fall back safely', () => {
  const fail = () => {
    throw new Error('blocked');
  };
  for (const storage of [
    { getItem: fail },
    { getItem: () => '{"version":1,"balance":7}', setItem: fail },
  ]) {
    const store = fixture(20, storage).open();
    const initial = store.wallet.balance();
    run(store, { coins: 500 });
    assert.equal(store.wallet.spend(30), true);
    assert.equal(store.claim(store.snapshot().day, 'coins'), true);
    assert.equal(store.claim(store.snapshot().day, 'coins'), false);
    assert.equal(store.wallet.balance(), initial + 470 + task(store, 'coins').reward);
  }
  const { storage, open } = fixture();
  for (const bad of ['{', 'null', '{"version":1,"balance":-10,"glory":"x","claimed":1}']) {
    storage.setItem('ottoman:career', bad);
    const store = open();
    assert.equal(store.wallet.balance(), 0);
    assert.equal(store.level(), 1);
  }
});

test('menu API works without DOM and uses the active language', () => {
  let language = 'tr';
  const api = createCareer({ close() {}, lang: () => language, testMode: false });
  assert.deepEqual(api.rank(), { title: 'Acemi', level: 1 });
  run(api, { score: 15000 });
  assert.deepEqual(api.rank(), { title: 'Çavuş', level: 3 });
  language = 'en';
  assert.deepEqual(api.rank(), { title: 'Sergeant', level: 3 });
  api.hide();
});

test('announce actual milestones once, preferring the final decree and Serdar lines', () => {
  const storage = memory();
  const lines = [];
  const options = { storage, now: () => noon(20), announce: (name) => lines.push(name) };
  const store = createCareerStore(options);
  const { day } = store.snapshot();
  const sim = { coins: 499, defeated: 29, metres: 1499, score: 4999 };
  store.start(sim);
  store.tick(sim);
  assert.deepEqual(lines, []);
  sim.coins++;
  store.tick(sim);
  assert.deepEqual(lines, ['careerDecree']);
  sim.score++;
  store.tick(sim);
  assert.equal(lines.at(-1), 'careerRank');
  sim.metres++;
  sim.defeated++;
  store.tick(sim);
  assert.deepEqual(lines, ['careerDecree', 'careerRank', 'careerDecree']);
  for (const power of ['march', 'cannon', 'march']) store.event('power', power, sim);
  store.tick(sim);
  store.finish(sim);
  assert.equal(lines.length, 3);
  const next = createCareerStore(options);
  Object.assign(sim, { coins: 0, score: 595000, defeated: 0, metres: 0 });
  next.start(sim);
  next.event('power', 'giant', sim);
  next.tick(sim);
  next.tick(sim);
  next.finish(sim);
  assert.deepEqual(lines.slice(3), ['careerAll', 'careerSerdar']);
  assert.equal(next.claim(day, 'power'), true);
  assert.equal(next.claim(day, 'power'), false);
  assert.deepEqual(lines.slice(5), ['careerReward']);
  const restored = createCareerStore(options);
  run(restored, { coins: 800, score: 1000 });
  assert.equal(lines.length, 6);
});

// Exercise the game's binary MP3 loader without launching a browser or writing files.
const bundle = await build({
  entryPoints: ['src/career.js'],
  globalName: 'Career',
  bundle: true,
  loader: { '.mp3': 'binary' },
  write: false,
  target: 'es2020',
});
function bundledCareer(audio, document) {
  const { createCareer } = runInNewContext(bundle.outputFiles[0].text + '\nCareer', {
    document,
    console,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    atob,
  });
  return createCareer({ close() {}, lang: () => 'tr', testMode: true, audio });
}

test('career uses a single AudioFX speech queue, caches the five clips and respects mute', async () => {
  const names = ['careerAll', 'careerDecree', 'careerRank', 'careerReward', 'careerSerdar'];
  const played = [];
  const audio = {
    enabled: true,
    ctx: {
      async decodeAudioData(buffer) {
        return { bytes: buffer.byteLength };
      },
    },
    calls: new Map(),
    shout: (name) => played.push(name),
  };
  const api = bundledCareer(audio);
  const sim = { score: 5000 };
  api.start(sim);
  const first = audio.calls.get('careerRank');
  api.tick(sim);
  api.finish(sim);
  assert.deepEqual(played, []);
  await Promise.resolve();
  assert.deepEqual(played, ['careerRank']);
  assert.deepEqual([...audio.calls.keys()].sort(), names);
  const clips = await Promise.all(audio.calls.values());
  assert.ok(clips.every((clip) => clip?.bytes > 10000));
  assert.equal(new Set(clips.map((clip) => clip.bytes)).size, 5);
  audio.enabled = false;
  run(api, { score: 10000 });
  assert.equal(audio.calls.get('careerRank'), first);
  await Promise.resolve();
  assert.deepEqual(played, ['careerRank']);
});

test('the panel announces a successful claim only once and does not replay milestones', async () => {
  const played = [];
  const dialog = {
    setAttribute() {},
    querySelector: () => ({ scrollTop: 0, focus() {} }),
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    remove() {},
  };
  const document = {
    createElement: () => dialog,
    body: { append() {} },
  };
  const audio = {
    enabled: true,
    ctx: { decodeAudioData: async () => ({}) },
    calls: new Map(),
    wake() {},
    shout: (name) => played.push(name),
  };
  const api = bundledCareer(audio, document);
  try {
    const sim = { score: 5000, coins: 500, metres: 3000, defeated: 30 };
    api.start(sim);
    for (const name of ['seal', 'smash', 'stunt', 'branch', 'clear'])
      for (let i = 0; i < 12; i++) api.event(name, {}, sim);
    for (const id of ['armor', 'cannon', 'giant']) api.event('power', id, sim);
    api.finish(sim);
    await Promise.resolve();
    assert.deepEqual(played, ['careerAll', 'careerRank']);
    api.open();
    const claim = dialog.innerHTML.match(/data-claim="(\w+)"/)[1];
    const click = () => dialog.onclick({ target: { closest: () => ({ dataset: { claim } }) } });
    click();
    click();
    api.hide();
    api.open();
    await Promise.resolve();
    assert.deepEqual(played, ['careerAll', 'careerRank', 'careerReward']);
  } finally {
    api.hide();
  }
});
