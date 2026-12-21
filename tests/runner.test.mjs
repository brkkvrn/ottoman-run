import test from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP, LANE, MAX_SPEED } from '../src/runner.js';
import { BOMBARD, shotDistance } from '../src/powers.js';
import { pickup, action, district, gapOnTile, speedAt } from '../src/journey.js';
function until(sim, d) {
  while (sim.distance < d && !sim.dead) sim.step(STEP);
}
test('first fruit stall, score, death and restart', () => {
  const sim = new Runner();
  until(sim, 30);
  assert(sim.dead);
  assert.equal(sim.coins, 10);
  assert.equal(sim.score, 275);
  sim.reset();
  assert.equal(sim.score, 0);
  assert(!sim.dead);
  assert.equal(sim.x, 0);
});
test('jump over stall then slide under rug then dodge spices', () => {
  const sim = new Runner();
  until(sim, 22.8);
  sim.input('jump');
  until(sim, 38);
  assert(!sim.dead);
  sim.input('slide');
  until(sim, 52);
  assert(!sim.dead);
  sim.input('left');
  until(sim, 59);
  assert(!sim.dead);
  assert.equal(sim.x, -LANE);
  sim.input('left');
  assert.equal(sim.lane, -1);
});
test('wrong moves cause impacts', () => {
  for (const [kind, move] of [
    ['awning', 'jump'],
    ['crate', 'slide'],
    ['pillar', 'jump'],
    ['pillar', 'slide'],
  ]) {
    const sim = new Runner();
    sim.objects = [{ kind, lane: 0, at: 3 }];
    sim.input(move);
    until(sim, 6);
    assert(sim.dead);
  }
});
test('1500 rows at increasing speed with real controls and no shield rescues', () => {
  const seen = new Set();
  for (let start = 0; start < 10; start++) {
    const speedCalls = [];
    const sim = new Runner((name, o) => {
      if (name === 'speed') speedCalls.push(o);
      if (name === 'hit' || name === 'save') assert.fail(name + ' ' + o.kind + ' at ' + o.at);
    });
    sim.reset(22 + start, start);
    for (let i = 0; i < 150; i++) {
      const hazards = sim.objects.filter((o) => !pickup(o) && o.at > sim.distance);
      const at = Math.min(...hazards.map((o) => o.at));
      assert(Number.isFinite(at));
      until(sim, at - sim.speed * 0.92);
      seen.add(district(sim, at));
      const row = hazards.filter((o) => o.at === at);
      const lanes = [-1, 0, 1]
        .map((l) => ({ l, h: row.find((o) => o.wide || o.lane === l) }))
        .filter(({ h }) => !h || action(h.kind) !== 'dodge');
      lanes.sort(
        (a, b) => Number(!!a.h) - Number(!!b.h) || Math.abs(a.l - sim.lane) - Math.abs(b.l - sim.lane),
      );
      assert(lanes.length);
      const { l, h } = lanes[0];
      for (let n = 0; n < 2 && sim.lane !== l; n++) sim.input(sim.lane > l ? 'left' : 'right');
      until(sim, at - sim.speed * 0.38);
      if (h) sim.input(action(h.kind));
      until(sim, at + 1.55);
      assert(!sim.dead);
      assert(sim.route.turns.length <= 7);
      assert(sim.objects.length < 120);
    }
    // There is no top speed: it keeps climbing past the old 80 km/h.
    assert(sim.speed > MAX_SPEED * 2);
    assert.deepEqual(speedCalls.slice(0, 6), [30, 40, 50, 60, 70, 80]);
    assert(speedCalls.length > 10);
    assert(sim.distance > 3500);
    assert(sim.turnsMade > 25);
  }
  assert.equal(seen.size, 10);
});
test('every gap has a matching cut deck, with reaction time after each bend through 20 km', () => {
  for (let zone = 0; zone < 10; zone++) {
    const sim = new Runner();
    sim.reset(302 + zone, zone);
    for (let start = 0; start < 20000;) {
      sim.distance = start;
      sim.speed = speedAt(start);
      sim.route.extend(start);
      sim.populate();
      const end = sim.route.turns.find((t) => t.at > start).at;
      const rows = sim.objects.filter((o) => !pickup(o) && o.at >= start && o.at < end);
      assert(new Set(rows.map((o) => o.at)).size >= (end > 500 ? 3 : 2));
      if (start) assert((rows[0].at - start) / speedAt(end) >= 1.24);
      for (const o of rows.filter((o) => o.kind === 'gap')) {
        const tile = 12 * Math.floor(o.at / 12);
        assert(tile >= start + 12 && tile <= end - 24);
        assert(gapOnTile(sim.objects, tile));
        assert.equal(o.at, tile + 6);
      }
      start = end + 12;
      sim.objects = sim.objects.filter((o) => o.at >= start);
    }
  }
});
test('the garden fork rewards a jump and leaves a free route on the other side', () => {
  const play = (lane, jump) => {
    const sim = new Runner();
    sim.reset(2, 5);
    sim.moveTo(lane);
    until(sim, 14.9);
    if (jump) sim.input('jump');
    until(sim, 23);
    return sim;
  };
  const clear = play(1, false),
    risky = play(-1, true);
  assert(!clear.dead && !risky.dead);
  assert(risky.coins > clear.coins);
  assert(play(-1, false).dead);
  assert(play(0, true).dead);
});
test('new mechanisms require the matching action even while spinning', () => {
  for (const [kind, command] of [
    ['hoist', 'slide'],
    ['ridge', 'jump'],
    ['surge', 'jump'],
    ['stall', 'jump'],
    ['sentinel', 'spin'],
    ['shutter', 'left'],
    ['piston', 'left'],
    ['hedge', 'left'],
  ]) {
    for (const valid of [false, true]) {
      const sim = new Runner();
      sim.objects = [
        { kind, at: 9, lane: 0, passage: -1, wide: ['hoist', 'ridge', 'surge'].includes(kind) },
      ];
      until(sim, 6);
      sim.input(valid ? command : command === 'spin' ? 'jump' : 'spin');
      until(sim, 11);
      assert.equal(sim.dead, !valid, kind);
      if (kind === 'sentinel' && valid) assert.equal(sim.defeated, 1);
    }
  }
});
test('gap requires a jump even on the outer lane', () => {
  for (const jump of [false, true]) {
    const sim = new Runner();
    sim.reset(7, 1);
    sim.input('left');
    until(sim, 15);
    if (jump) sim.input('jump');
    until(sim, 21);
    assert.equal(sim.dead, !jump);
    assert.equal(sim.falling, !jump);
    if (!jump) {
      sim.fall(0.45);
      assert(sim.y < -2);
      assert.equal(sim.distance, 18);
    }
  }
});
test('spin only hits the occupied lane, scores once per enemy, then needs recovery', () => {
  const sim = new Runner();
  sim.input('right');
  until(sim, 11.3);
  sim.input('spin');
  until(sim, 15);
  assert.equal(sim.defeated, 1);
  assert.equal(sim.objects.find((o) => o.kind === 'raider' && o.lane === -1).launched, undefined);
  assert.equal(sim.score, Math.floor(sim.distance) + sim.coins * 25 + 100);
  until(sim, 17.5);
  sim.input('spin');
  assert.equal(sim.spin, 0);
  until(sim, 19.5);
  sim.input('spin');
  assert(sim.spin > 0);
});
test('spin leaves adjacent guards and breakable chests intact', () => {
  for (const kind of ['crate', 'freight', 'coffer', 'spices', 'cargo', 'raider']) {
    for (const lane of [-1, 0, 1]) {
      const sim = new Runner();
      sim.objects = [-1, 0, 1].map((l) => ({ kind, lane: l, at: 6 }));
      if (lane) sim.input(lane === 1 ? 'right' : 'left');
      until(sim, 3.1);
      sim.input('spin');
      until(sim, 8);
      assert(!sim.dead);
      assert.equal(sim.smashed + sim.defeated, 1);
      for (const o of sim.objects) assert.equal(!!o.taken || o.launched !== undefined, o.lane === lane);
    }
  }
});
test('a spin during a lane change cannot smash two chests in the same row', () => {
  const sim = new Runner();
  sim.objects = [0, 1].map((lane) => ({ kind: 'coffer', lane, at: 5 }));
  until(sim, 2.9);
  sim.input('right');
  sim.input('spin');
  until(sim, 3.4);
  assert(sim.objects[0].taken);
  assert(!sim.objects[1].taken);
  until(sim, 6);
  assert.equal(sim.smashed, 1);
  assert(!sim.objects[1].taken);
});
test('held spin stays continuous across turns, hits repeated rows and releases facing forward', () => {
  const events = [];
  const sim = new Runner((type) => events.push(type));
  sim.objects = [3, 9, 15, 21, 27].map((at) => ({ kind: 'freight', at, lane: 0 }));
  sim.holdSpin(true);
  for (let i = 0; i < 420; i++) {
    const age = sim.spinAge;
    sim.step(STEP);
    assert(sim.spin > 0 && !sim.dead);
    assert(sim.spinAge > age);
  }
  assert.equal(sim.smashed, 5);
  sim.holdSpin(false);
  assert(
    Math.abs((sim.spinAge + sim.spin) / 0.335 - Math.round((sim.spinAge + sim.spin) / 0.335)) < 1e-7,
  );
  until(sim, 35);
  assert.equal(sim.spin, 0);
  assert.deepEqual(
    events.filter((e) => e.startsWith('spin')),
    ['spin', 'spinEnd'],
  );
});
test('spin cannot cross gaps, pillars or gates', () => {
  for (const kind of ['raider', 'gap', 'column', 'rug']) {
    for (const spin of [false, true]) {
      const sim = new Runner();
      sim.objects = [{ kind, lane: 0, at: 3 }];
      if (spin) sim.input('spin');
      until(sim, 5);
      assert.equal(sim.dead, kind !== 'raider' || !spin);
    }
  }
});
test('three seals block one impact only', () => {
  const sim = new Runner();
  sim.objects = [];
  for (const d of [2, 4, 6]) sim.add('seal', 0, d);
  sim.add('column', 0, 10);
  sim.add('column', 0, 18);
  until(sim, 7);
  assert(sim.shield);
  until(sim, 13);
  assert(!sim.dead && !sim.shield);
  until(sim, 19);
  assert(sim.dead);
});
test('no invisible collision when turning without input, early or against the hint', () => {
  for (const [at, command] of [
    [65, null],
    [59.8, 'right'],
    [65, 'left'],
    [74.6, 'right'],
  ]) {
    const impacts = [];
    const sim = new Runner((type, o) => {
      if (type === 'hit') impacts.push(o.kind);
    });
    until(sim, 22.8);
    sim.input('jump');
    until(sim, 38);
    sim.input('slide');
    until(sim, 52);
    sim.input('left');
    until(sim, at);
    if (command) sim.input(command);
    until(sim, 87);
    assert.deepEqual(impacts, []);
    assert.equal(sim.turnsMade, 1);
    assert.equal(sim.x, command === 'right' ? 0 : -LANE);
  }
});
test('lane changes stay responsive before, during and after both turns', () => {
  for (const dir of [1, -1]) {
    const sim = new Runner();
    sim.reset(2);
    const turn = sim.route.turns.find((t) => t.dir === dir);
    sim.distance = turn.at - 10;
    sim.objects = [];
    sim.next = turn.at + 150;
    sim.input(dir === 1 ? 'right' : 'left');
    assert(sim.turn.accepted);
    until(sim, turn.at - 6);
    assert.equal(sim.x, dir * LANE);
    sim.input(dir === 1 ? 'left' : 'right');
    until(sim, turn.at + 1.3);
    assert.equal(sim.x, 0);
    sim.input('left');
    until(sim, turn.at + 5);
    assert.equal(sim.x, -LANE);
    sim.input('right');
    until(sim, turn.at + 9);
    assert.equal(sim.x, 0);
    sim.input('right');
    until(sim, turn.at + 14);
    assert.equal(sim.x, LANE);
    assert(!sim.dead);
  }
});
test('automatic turns, correction, reset and curved route continuity', () => {
  const events = [];
  const sim = new Runner((type, o) => {
    if (type === 'hit') events.push(o.kind);
  });
  sim.objects = [];
  until(sim, 65);
  sim.input('left');
  assert(!sim.turn.accepted);
  until(sim, 76);
  assert.deepEqual(events, []);
  sim.reset(42);
  sim.objects = [];
  until(sim, 66);
  sim.input('left');
  sim.input('right');
  assert(sim.turn.accepted);
  until(sim, 78);
  assert(sim.bank > 0.95);
  until(sim, 86);
  assert(!sim.dead);
  assert.equal(sim.bank, 0);
  for (const t of sim.route.turns) {
    for (const d of [t.at, t.at + 12]) {
      const a = sim.route.sample(d - 0.001),
        b = sim.route.sample(d + 0.001);
      assert(Math.abs(b.yaw - a.yaw) < 0.0001);
      assert(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 0.002) < 0.00001);
    }
  }
});
test('lateral velocity is continuous on quick reversals', () => {
  const sim = new Runner();
  sim.input('right');
  sim.step(STEP);
  assert(sim.vx > 0 && sim.vx < 2);
  until(sim, 1.2);
  const vx = sim.vx;
  assert(vx > 9);
  sim.input('left');
  assert.equal(sim.vx, vx);
  until(sim, 5);
  assert.equal(sim.x, 0);
  assert.equal(sim.vx, 0);
});
test('late corner input and end of bend both ease the body and camera', () => {
  const sim = new Runner();
  sim.objects = [];
  until(sim, 73.8);
  sim.input('right');
  let previous = sim.bank,
    peak = 0;
  assert(previous > 0);
  while (sim.distance < 87 && !sim.dead) {
    sim.step(STEP);
    assert(Math.abs(sim.bank - previous) < 0.055);
    previous = sim.bank;
    peak = Math.max(peak, previous);
  }
  assert(!sim.dead);
  assert(peak > 0.99);
  assert.equal(previous, 0);
});
test('each five kills grant a unique three-card offer and bonuses reset on restart', () => {
  const s = new Runner();
  s.reset(13);
  for (let i = 1; i <= 10; i++) {
    s.destroy({ kind: 'raider', lane: 0, at: 14 + i });
    assert.equal(Boolean(s.powers.choices), i >= 5);
  }
  for (let i = 0; i < 2; i++) {
    const choices = s.powers.choices;
    assert.equal(new Set(choices.map((c) => c.id)).size, 3);
    assert.equal(choices, s.powers.choices);
    s.powers.choose(s, 0);
    if (i === 0 && choices[0].id === 'cannon') {
      assert.equal(s.powers.rage, 5);
      assert.equal(s.powers.choices, null);
      s.step(BOMBARD.reveal);
      assert.equal(s.powers.choices, null);
      s.step(BOMBARD.end + STEP);
    }
  }
  assert.equal(s.powers.rank, 2);
  assert.equal(
    Object.values(s.powers.buff).reduce((a, b) => a + b),
    2,
  );
  s.reset();
  assert.equal(s.powers.rage + s.powers.rank + s.powers.lives, 0);
});
test('bombard holds the runner through recoil, then strikes its own lane at the visible ball', () => {
  const events = [];
  const s = new Runner((type) => events.push(type));
  s.next = Infinity;
  s.objects = [
    { kind: 'cart', lane: 0, at: 8 },
    { kind: 'raider', lane: 0, at: 35 },
    { kind: 'column', lane: 1, at: 14 },
    { kind: 'sentinel', lane: 0, at: 65.1 },
    { kind: 'coin', lane: 0, at: 10 },
    { kind: 'gap', lane: 0, at: 17 },
  ];
  s.powers.cast(s,'cannon');
  const [shell] = s.powers.effects;
  assert.deepEqual(shell.targets, s.objects.slice(0,2));
  s.step(BOMBARD.ignite-.01);
  assert.equal(events.includes('cannonFire'),false);
  s.step(.02);
  assert.equal(events.filter(type=>type==='cannonFire').length,1);
  s.step(BOMBARD.reveal-BOMBARD.ignite);
  assert.equal(s.powers.firing,null);
  assert.equal(s.time,0);
  assert.equal(s.distance,0);
  assert.equal(s.smashed+s.defeated,0);
  for (const target of shell.targets) {
    assert(Math.abs(shotDistance(shell,target.cannonAt)-target.at)<.01);
    s.step(target.cannonAt-s.time-.001);
    assert(!target.cannonHit);
    s.step(.002);
    assert(target.cannonHit);
  }
  assert.equal(s.defeated,1);
  assert.equal(s.smashed,1);
  s.step(1);
  assert.equal(s.powers.effects.length,0);
  assert.equal(s.powers.playbackRate(s.time),1);
});
test('slap, cannon and arrow storm have different ranges and target rules', () => {
  for (const [id, dead] of [
    ['slap', [0, 1, 2, 3, 4, 7]],
    ['cannon', [1, 3]],
    ['arrows', [0, 2, 4]],
  ]) {
    const s = new Runner();
    s.next = Infinity;
    s.objects = ['raider', 'cart', 'sentinel', 'column', 'raider', 'gap', 'coin', 'sentinel', 'cart'].map((kind, i) => ({
      kind,
      at: [7, 8, 12, 38, 51, 14, 11, 200, 200.01][i],
      lane: [-1, 0, 1, 0, 1, 0, 0, -1, 0][i],
    }));
    s.powers.hasSlap = true;
    if (id === 'slap') {
      s.powers.palms = 4;
      s.input('slap');
      s.step(3.61);
    } else s.powers.cast(s, id);
    assert.deepEqual(
      s.objects.flatMap((o, i) => (o.taken || o.launched !== undefined ? [i] : [])),
      dead,
    );
  }
});
test('arrow salvos hit once on contact, continue to acquire foes and finish before another offer', () => {
  const events = [];
  const s = new Runner((event) => events.push(event));
  const p = s.powers;
  s.next = Infinity;
  const late = {kind:'sentinel',lane:1,at:30,onScreen:false};
  const cart = {kind:'cart',lane:1,at:27};
  s.objects = [late,cart,...[6,11,19,28].map(at=>({kind:'raider',lane:0,at}))];
  p.cast(s,'arrows',3);
  assert.equal(s.defeated,0);
  assert.equal(late.launched,undefined);
  s.step(.75);
  assert.equal(s.defeated,4);
  late.onScreen=true;
  s.step(.8);
  assert.equal(s.defeated,5);
  assert.equal(p.bonus,250);
  assert.equal(cart.taken,undefined);
  assert.equal(p.choices,null);
  s.step(1.6);
  assert.equal(p.choices.length,3);
  assert.equal(events.filter(e=>e==='arrowFlight').length,6);
  assert.equal(events.filter(e=>e==='arrowLand').length,6);
  assert.equal(events.filter(e=>e==='strike').length,5);
  assert.equal(p.playbackRate(s.time),1);
});
test('the last arrow reaches a distant foe before the effect ends, even while marching', () => {
  const s=new Runner();
  s.next=Infinity;
  s.objects=[];
  s.powers.cast(s,'march');
  s.powers.cast(s,'arrows');
  assert.equal(s.powers.playbackRate(0),.7);
  s.step(2);
  s.objects.push({kind:'raider',at:s.distance+72,lane:1});
  s.step(1.2);
  assert.equal(s.defeated,1);
  assert.equal(s.powers.effects.length,0);
  assert.equal(s.powers.playbackRate(s.time),.7);
});
test('giant breaks rows, armour saves twice, march doubles glory, purse pulls off-lane coins', () => {
  const s = new Runner();
  s.objects = [-1, 0, 1].map((lane) => ({ kind: 'column', lane, at: 6 }));
  s.powers.cast(s, 'giant');
  until(s, 9);
  assert.equal(s.smashed, 3);
  s.reset();
  s.objects = [4, 13, 22].map((at) => ({ kind: 'column', lane: 0, at }));
  s.powers.cast(s, 'armor');
  until(s, 16);
  assert(!s.dead);
  assert.equal(s.powers.lives, 0);
  until(s, 24);
  assert(s.dead);
  s.reset();
  s.objects = [];
  s.add('coin', -1, 4);
  s.powers.cast(s, 'purse');
  s.powers.cast(s, 'march');
  assert.equal(s.powers.rate, 0.7);
  until(s, 6);
  assert.equal(s.coins, 2);
  assert.equal(s.score, 62);
});
test('horse and slap are retired from the deck without shifting the remaining card illustrations', async () => {
  const { cardArt, deck } = await import('../src/powers.js');
  assert.equal(deck.length, 6);
  assert(!deck.includes('slap'));
  assert.equal(cardArt.indexOf('march'), 3);
  for (let id = 0; id < 10; id++) {
    const s = new Runner();
    s.reset(50, id);
    s.powers.rage = 5;
    assert(!s.powers.choices.some((card) => card.id === 'horse'));
    s.powers.cast(s, 'horse');
    assert(!s.powers.timers.horse);
  }
});
