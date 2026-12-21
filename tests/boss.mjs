import assert from 'node:assert/strict';
import test from 'node:test';
import { Runner, STEP } from '../src/runner.js';
import { districts, unlockMetres, FINISH } from '../src/journey.js';
import { expedition } from '../src/expedition.js';
import { SLAP, slapDistance } from '../src/powers.js';

test('All districts finish once at 2000m, each unlock is later, with no boss leg', () => {
  assert.equal(FINISH, 2000);
  assert.equal(unlockMetres(districts.length - 2), FINISH);
  let count = 0;
  const sim = new Runner((type) => {
    if (type === 'finish') count++;
  }, expedition);
  for (let id = 0; id < districts.length; id++) {
    if (id < districts.length - 1) assert.equal(unlockMetres(id), 800 + 150 * id);
    sim.reset(7, id);
    sim.grace = 500;
    for (let i = 0; i < 35000 && !sim.completed; i++) sim.step(STEP);
    sim.step(STEP);
    assert.equal(sim.completed, true);
    assert.equal(sim.dead, false);
    assert.equal(sim.metres, FINISH);
    assert.equal(sim.boss, undefined);
    assert.equal(count, id + 1);
  }
});
test('slap requires purchase, four pickups, paused windup, no card on impact and no reactivation on pause', () => {
  const s = new Runner();
  s.next = Infinity; // Only the two targets in this fixture.
  s.objects = [
    { kind: 'raider', lane: -1, at: 12 },
    { kind: 'cart', lane: 1, at: 17 },
  ];
  s.input('slap');
  assert.equal(s.powers.effects.length, 0);
  s.powers.hasSlap = true;
  for (let i = 0; i < 4; i++) {
    s.input('slap');
    assert.equal(s.powers.charge, null);
    s.add('palm', 0, s.distance + 0.3, 1.25);
    s.step(STEP);
    assert.equal(s.powers.palms, i + 1);
  }
  s.powers.rage = 4;
  const at = s.distance,
    before = s.time;
  s.input('slap');
  s.step(3.5);
  assert.equal(s.distance, at);
  assert.equal(s.time, before);
  assert.equal(s.powers.palms, 0);
  assert.equal(s.powers.effects.length, 0);
  s.input('slap');
  s.step(SLAP.windup - 3.5);
  assert.equal(s.powers.effects.length, 1);
  assert.equal(s.powers.choices, null);
  assert.equal(s.powers.charge, null);
  assert.equal(s.defeated, 1);
  assert.equal(s.smashed, 1);
  s.powers.step({ ...s, time: 1 }, 1);
  assert(s.powers.choices);
  s.powers.step(s, 30);
  s.input('slap');
  assert.equal(s.powers.effects.length, 0);
  s.powers.rage = 0;
  s.input('slap');
  assert.equal(s.powers.charge, null);
});

test('slap crosses unbuilt bends and stops at 200 m on the seeded route', () => {
  const s = new Runner(undefined, expedition);
  s.reset(2);
  const next = s.next;
  assert(next < 200);
  s.powers.hasSlap = true;
  s.powers.palms = SLAP.needed;
  s.input('slap');
  s.step(SLAP.windup);
  const [hit] = s.powers.effects;
  assert.equal(hit.range, 200);
  assert(s.next >= 200 && s.route.turns.at(-1).at >= 200);
  assert(hit.targets.some((o) => o.at > next && o.at <= 200));
  for (const o of hit.targets) {
    assert(o.at <= 200 && (o.taken || o.launched !== undefined));
    assert(Math.abs(slapDistance(o.slapAt - hit.time, hit.speed) - o.at) < 0.02);
  }
  assert.equal(slapDistance(1, hit.speed), 200);
});

test('slow motion follows the first visible throw and returns to the prior pace', () => {
  const s = new Runner();
  s.next = Infinity;
  s.objects = [
    { kind: 'raider', lane: 1, at: 158 },
    { kind: 'sentinel', lane: -1, at: 14 },
    { kind: 'raider', lane: 0, at: 7, onScreen: false },
  ];
  const p = s.powers;
  p.hasSlap = true;
  p.palms = SLAP.needed;
  s.input('slap');
  s.step(SLAP.windup);
  const t = s.objects[1].launched;
  assert.equal(p.effects[0].launch, t);
  assert.equal(p.playbackRate(t - 0.1), 1);
  const minimum = p.playbackRate(t + 0.1);
  assert(minimum > 0.6 && minimum < 0.75);
  assert(p.playbackRate(t) > minimum && p.playbackRate(t) < 1);
  assert(p.playbackRate(t + 0.26) > minimum && p.playbackRate(t + 0.26) < 1);
  assert.equal(p.playbackRate(t + 0.36), 1);
  p.timers.march = 3;
  assert.equal(p.playbackRate(t + 0.36), 0.7);
  s.step(0.8);
  assert.equal(p.effects.length, 0);
  assert.equal(p.playbackRate(s.time), 0.7);
});
