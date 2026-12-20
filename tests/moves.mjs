import test from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP, LANE, SLIDE } from '../src/runner.js';
import { buildMove, resetMoves, moveInput, stepMoves } from '../src/moves.js';
import { pickup, speedAt } from '../src/journey.js';

const hooks = { reset: resetMoves, input: moveInput, step: stepMoves, build: buildMove };
function setup() {
  const events = [];
  const s = new Runner((type, o) => {
    if (type === 'stunt') events.push(o.kind);
  }, hooks);
  s.reset(17);
  s.next = Infinity;
  s.objects = [];
  return { s, events };
}
function until(s, at) {
  while (!s.dead && s.distance < at) s.step(STEP);
}
function stageRun(index, start, take, eta = 0.38) {
  const { s, events } = setup();
  s.distance = start;
  s.speed = speedAt(start);
  s.moves.count = index;
  const end = start + maxLength(start);
  assert(buildMove(s, index * 4 + 3, start, end));
  const stage = s.moves.stages[0];
  const rows = s.objects.filter((o) => !pickup(o));
  assert.equal(new Set(rows.map((o) => o.at)).size, 3);
  assert(rows[0].at >= start + 1.24 * speedAt(end));
  const open = [-1, 0, 1].find((l) => rows.every((o) => o.lane !== l));
  assert.notEqual(open, undefined);
  const lane = take ? stage.lane : open;
  if (lane) s.input(lane > 0 ? 'right' : 'left');
  until(s, stage.at - s.speed * eta);
  assert(s.moveHint?.tr && s.moveHint.en);
  if (take) s.input('jump');
  until(s, end);
  assert(!s.dead);
  assert.equal(s.moveHint, null);
  assert.equal(s.moves.stages.length, 0);
  assert.equal(s.y, 0);
  assert.equal(s.x, lane * LANE);
  return { s, events };
}
function maxLength(start) {
  return Math.max(48, 5 * speedAt(start));
}
test('special straights rotate, skip ordinary legs, forks and ordinary approaches', () => {
  const { s } = setup();
  for (const leg of [0, 1, 2, 4, 6, 10]) assert(!buildMove(s, leg, 200, 260));
  assert.equal(s.objects.length, 0);
  for (const leg of [3, 7, 11, 15]) assert(buildMove(s, leg, 200, 260));
  assert.deepEqual(
    s.moves.stages.map((a) => a.kind),
    ['wall', 'rope', 'awning', 'wall'],
  );
  assert.equal(s.moves.stages[0].lane, -s.moves.stages[3].lane);
  s.reset();
  assert.equal(s.moves.count, 0);
  assert.equal(s.moveHint, null);
});
for (const [index, kind] of ['wall', 'rope', 'awning'].entries()) {
  test(kind + ' rewards a jump, rolls once, and has a no-jump bypass', () => {
    for (const start of [240, 680, 1320, 4700, 12000]) {
      const walk = stageRun(index, start, false);
      assert.deepEqual(walk.events, []);
      for (const eta of [0.34, 0.38, 0.52]) {
        const take = stageRun(index, start, true, eta);
        assert.deepEqual(take.events, [kind, 'roll']);
        assert(take.s.coins > walk.s.coins);
      }
    }
  });
}
test('air spin reaches the apex in one lane, ground spin still cannot sweep a row', () => {
  for (const air of [true, false]) {
    const { s, events } = setup();
    for (const lane of [-1, 0, 1]) s.add('raider', lane, 4.9);
    if (air) s.input('jump');
    until(s, 2.8);
    s.input('spin');
    s.input('spin');
    until(s, 3.3);
    if (air) assert(s.y > 1.5);
    assert.equal(s.defeated, 1);
    s.input('right');
    until(s, 3.95);
    assert.equal(s.defeated, 1);
    assert.equal(s.objects[0].launched, undefined);
    assert.equal(s.objects[2].launched, undefined);
    assert.deepEqual(events, air ? ['airSpin'] : []);
  }
});
test('shoulder uses actual lateral contact, only on an incoming target', () => {
  const { s, events } = setup();
  s.add('sentinel', 1, 2.55);
  s.add('coffer', 1, 4.5);
  s.input('right');
  until(s, 0.83);
  assert.equal(s.defeated, 0);
  until(s, 3.2);
  assert.equal(s.defeated, 1);
  assert.deepEqual(events, ['shoulder']);
  assert.equal(s.smashed, 0);
  assert(!s.dead);
});
test('slam resolves once on landing, preserves slide and leaves gates and gaps alone', () => {
  const { s, events } = setup();
  s.input('jump');
  until(s, 2.7);
  s.input('spin');
  s.input('slide');
  assert.equal(s.spin, 0);
  assert.equal(s.slide, SLIDE);
  s.add('raider', 0, 5);
  s.add('coffer', -1, 5);
  s.add('rug', 0, 5);
  s.add('gap', 0, 6.1);
  until(s, 3.1);
  assert.equal(s.smashed + s.defeated, 0);
  until(s, 4.2);
  assert(s.slide > 0 && s.y === 0);
  assert.equal(s.smashed + s.defeated, 2);
  assert.deepEqual(events, ['airSpin', 'slam']);
  until(s, 7);
  assert(s.dead && s.falling);
  assert(!s.objects[2].taken && !s.objects[3].taken);
});
test('only high landings roll, duck under a gate and allow immediate jump cancellation', () => {
  const { s, events } = setup();
  s.input('jump');
  until(s, 7);
  assert.deepEqual(events, []);
  s.y = 2.7;
  while (s.y && !s.dead) s.step(STEP);
  assert.deepEqual(events, ['roll']);
  s.add('rug', 0, s.distance + 1);
  until(s, s.distance + 2);
  assert(!s.dead && s.moves.roll > 0);
  s.input('jump');
  s.step(STEP);
  assert(s.y > 0 && !s.moves.roll && !s.slide);
});
test('down releases the wall, and lane changes still accept a bend', () => {
  const { s, events } = setup();
  assert(buildMove(s, 3, 0, 60));
  s.input('left');
  until(s, 12);
  s.input('jump');
  until(s, 16);
  assert(s.moves.ride);
  s.input('slide');
  until(s, 18);
  assert.equal(s.moves.ride, null);
  assert.deepEqual(events, ['wall', 'slam']);
  s.objects = [];
  until(s, 65);
  s.input('right');
  assert(s.turn.accepted);
  until(s, 76);
  assert(s.turnsMade === 1 && !s.dead && s.x === 0);
});
