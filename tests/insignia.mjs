import test from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP, MAX_SPEED } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { FINISH, districts, pickup, action } from '../src/journey.js';
import { journal, badgeCount } from '../src/insignia.js';

test('each district offers three accessible medals, with one payment per pickup', () => {
  for (const limited of [true, false]) {
    for (let zone = 0; zone < districts.length; zone++) {
      const slots = [];
      const s = new Runner((type, o) => {
        if (type === 'insignia') slots.push(o.slot);
      }, expedition);
      s.reset(1453 + zone, zone, limited);
      s.grace = 200;
      while (!s.completed && s.time < 150 && !s.dead) {
        const medal = s.objects.find((o) => o.kind === 'insignia' && !o.taken && o.at > s.distance);
        if (medal && medal.at - s.distance < 1.3 * s.speed) {
          assert(!s.objects.some((o) => !pickup(o) && Math.abs(o.at - medal.at) < 5));
          if (s.lane !== medal.lane) s.input(s.lane < medal.lane ? 'right' : 'left');
        }
        if (s.powers.choices) s.powers.choose(s, 0);
        s.step(STEP);
      }
      assert.equal(s.metres, FINISH);
      assert.deepEqual(slots, [0, 1, 2]);
      assert.equal(s.badges, 7);
      assert.equal(s.speed <= MAX_SPEED, limited);
    }
  }
});
test('magnet and slap leave the medals for a deliberate lane choice', () => {
  const s = new Runner(undefined, expedition);
  s.reset(20, 2);
  s.objects = [
    { kind: 'insignia', slot: 0, lane: -1, at: 6, height: 1.28 },
    { kind: 'insignia', slot: 1, lane: 0, at: 12, height: 1.28 },
  ];
  s.powers.hasSlap = true;
  s.powers.palms = 4;
  s.input('slap');
  s.step(4);
  s.powers.timers.purse = 4;
  while (s.distance < 16) s.step(STEP);
  assert.equal(s.badges, 2);
  assert.equal(s.coins, 5);
});
test('persistent album merges run records, separates profiles, and works without localStorage', () => {
  const mem = new Map(),
    storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) };
  const add = (mask, d, score) =>
    journal(false, storage).record({ startDistrict: 1, badges: mask, metres: d, score });
  add(1, 299, 1000);
  add(4, 1580, 6500);
  add(2, 1200, 7000);
  assert.deepEqual(journal(false, storage).pages[1], { mask: 7, distance: 1580, score: 7000 });
  assert.equal(badgeCount(journal(true, storage).pages[1].mask), 0);
  const locked = journal(true, {
    getItem: () => '{',
    setItem: () => {
      throw Error('quota');
    },
  });
  locked.record({ startDistrict: 0, metres: 100, score: 200, badges: 3 });
  assert.equal(badgeCount(locked.pages[0].mask), 2);
});
