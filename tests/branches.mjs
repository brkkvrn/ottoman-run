import assert from 'node:assert/strict';
import test from 'node:test';
import { Runner, LANE, STEP } from '../src/runner.js';
import { districts, action, pickup, speedAt, SEAL_GAP } from '../src/journey.js';
import { buildBranch, resetBranches, branchOffset, stepBranches } from '../src/branches.js';

const hooks = { reset: resetBranches, build: buildBranch, step: stepBranches, input: () => false };

function setup(zone = 0, leg = 2) {
  const choices = [];
  const coins = [];
  const sim = new Runner((event, data) => {
    if (event === 'branch') choices.push(data.kind);
    if (event === 'coin' && data.branch) coins.push(data);
  }, hooks);
  sim.reset(302 + zone, zone);
  // Start directly after the preceding turn. Leave population, collision,
  // power effects, movement and control timing to the real runner.
  let start = 0;
  for (let i = 0; i < leg; i++) {
    sim.route.extend(start);
    start = sim.route.turns.find((t) => t.id === i).at + 12;
  }
  sim.objects = [];
  sim.next = sim.distance = start;
  sim.speed = speedAt(start);
  sim.route.extend(start);
  sim.populate();
  const b = sim.branches[0];
  assert.equal(b.leg, leg);
  const rows = sim.objects.filter((o) => o.branch === b && !pickup(o) && o.lane === 1);
  const until = (at) => {
    while (sim.distance < at && !sim.dead) sim.step(STEP);
  };
  return { sim, b, choices, coins, rows, until };
}

test('cadence, reaction time, ordinary bend and seal cooldown', () => {
  for (const [zone] of districts.entries()) {
    const sim = new Runner();
    sim.reset(302 + zone, zone);
    resetBranches(sim);
    assert.equal(buildBranch(sim, 2, 0, 36), false);
    assert.equal(buildBranch(sim, 2, 180, 228), true);
    resetBranches(sim);
    sim.lastSeal = -Infinity;
    for (let start = 0; start < 20000;) {
      sim.route.extend(start);
      const { at: end, id } = sim.route.turns.find((t) => t.at > start);
      sim.objects = [];
      const seal = end - sim.lastSeal >= speedAt(end) * SEAL_GAP;
      const built = buildBranch(sim, id, start, end);
      assert.equal(built, id % 4 === 2);
      if (built) {
        const rows = sim.objects.filter((o) => !pickup(o) && o.lane === 1);
        assert(rows.length >= 3 && rows.length <= 5);
        assert(rows[0].at >= start + speedAt(end) * 1.24);
        for (let j = 1; j < rows.length; j++)
          assert(rows[j].at - rows[j - 1].at >= 0.88 * speedAt(end) - 1e-6);
        assert(rows.at(-1).at <= end - 0.8 * speedAt(end));
        assert.equal(
          sim.objects.some((o) => o.kind === 'seal'),
          seal,
        );
        assert(sim.objects.filter((o) => !o.branch).every((o) => branchOffset(sim, o) === 0));
      } else assert.equal(sim.objects.length, 0);
      start = end + 12;
    }
  }
});

test('a fast approach still gives the right action prompt and a full lane change', () => {
  const { sim, b, rows, until, coins } = setup(1, 14);
  until(b.gate - 2 * STEP * speedAt(b.gate));
  sim.input('right');
  until(b.gate + 1);
  assert.equal(b.kind, 'risk');
  assert.equal(action(rows[0].kind), 'jump');
  assert.match(sim.branchHint.en, /Jump/);
  assert.match(sim.branchHint.tr, /Zıpla/);
  for (const row of rows) {
    until(row.at - speedAt(row.at) * 0.38);
    assert.equal(sim.x, LANE);
    sim.input(action(row.kind));
    until(row.at + 1.5);
    assert(!sim.dead);
  }
  until(b.merge);
  assert.equal(coins.length, rows.length * 5);
});

test('all districts: safe, risk and secret with real controls, no saves', () => {
  for (const [zone] of districts.entries()) {
    for (const kind of ['safe', 'risk', 'secret']) {
      const { sim, b, choices, coins, rows, until } = setup(zone);
      const preview = sim.objects.filter((o) => o.branch && !pickup(o));
      until(b.start + 0.5);
      assert(sim.branchHint.tr && sim.branchHint.en);
      if (kind !== 'secret') sim.input(kind === 'risk' ? 'right' : 'left');
      until(b.gate - 2);
      if (kind === 'secret') sim.input('spin');
      until(b.gate + 0.2);
      assert.equal(b.kind, kind);
      assert(sim.branchHint.tr && sim.branchHint.en);
      assert(sim.objects.every((o) => !o.branch || pickup(o) || preview.includes(o)));
      for (const o of rows) {
        until(o.at - 0.38 * speedAt(o.at));
        if (kind === 'risk') sim.input(action(o.kind));
        until(o.at);
        assert(!sim.dead, districts[zone].name + ' ' + kind + ' ' + o.kind);
        const level = kind === 'risk' ? b.high : kind === 'secret' ? b.upper : b.low;
        assert(Math.abs(sim.branchHeight - level) < 1e-6);
        if (kind === 'risk') assert.equal(branchOffset(sim, o), sim.branchHeight);
      }
      until(b.merge);
      assert(!sim.dead);
      assert.equal(coins.length, rows.length * { safe: 2, risk: 5, secret: 7 }[kind]);
      assert.deepEqual(choices, [kind]);
      assert.equal(sim.branchHint, null);
      assert.equal(sim.branchHeight, 0);
      until(b.end + 13);
      assert(!sim.branches.includes(b));
      sim.reset();
      assert.equal(sim.branchHeight, 0);
      assert.equal(sim.branchHint, null);
      assert(!sim.branches.includes(b));
    }
  }
});

test('a missed action costs the run, a late double swipe can still escape', () => {
  for (const escape of [false, true]) {
    const { sim, b, choices, until } = setup(3);
    sim.input('right');
    until(b.gate + 0.5);
    if (escape) {
      sim.input('left');
      sim.input('left');
    }
    until(b.merge);
    assert.equal(sim.dead, !escape);
    assert.deepEqual(choices, ['risk']);
    if (escape) {
      assert.equal(sim.x, -LANE);
      assert.equal(sim.coins, 0);
    }
  }
});

test('an early spin tap arms the secret until the player leaves the middle', () => {
  for (const turnLeft of [false, true]) {
    const { sim, b, choices, until } = setup(1);
    until(b.start + 0.5);
    sim.input('spin');
    until(b.gate - 2);
    assert.equal(sim.spin, 0);
    assert(b.armed);
    if (turnLeft) sim.input('left');
    until(b.gate + 1);
    assert.deepEqual(choices, [turnLeft ? 'safe' : 'secret']);
  }
});

test('default route, purse isolation, no hidden collision on the upper deck', () => {
  for (const secret of [false, true]) {
    const { sim, b, rows, choices, coins, until } = setup(4, 6);
    sim.powers.timers.purse = 30;
    until(b.gate - 1);
    if (secret) sim.input('spin');
    until(b.gate + 1);
    if (secret) sim.input('right');
    until(b.merge);
    assert(!sim.dead);
    assert.deepEqual(choices, [secret ? 'secret' : 'safe']);
    assert.equal(coins.length, rows.length * (secret ? 7 : 2));
  }
});
