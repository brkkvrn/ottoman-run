import test from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP, LANE, MAX_SPEED } from '../src/runner.js';
import { pickup, action, district } from '../src/journey.js';
function until(sim, d) {
  while (sim.distance < d && !sim.dead) sim.step(STEP);
}
test('first cart, score, death and restart', () => {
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
test('jump over cart then slide under rug then dodge spices', () => {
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
test('500 rows at increasing speed with real controls and no shield rescues', () => {
  const seen = new Set();
  for (let start = 0; start < 6; start++) {
    const speedCalls = [];
    const sim = new Runner((name, o) => {
      if (name === 'speed') speedCalls.push(o);
      if (name === 'hit' || name === 'save') assert.fail(name + ' ' + o.kind + ' at ' + o.at);
    });
    sim.reset(22 + start, start);
    // Beyond 300 km/h the autopilot's fixed timing, not the course, sets
    // the limit, so stop checking there.
    for (let i = 0; i < 500 && sim.speed * 3.6 < 300; i++) {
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
  assert.equal(seen.size, 6);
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
