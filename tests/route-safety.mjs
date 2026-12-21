import test from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { FINISH, landmarks, action, pickup } from '../src/journey.js';

for (const limited of [false, true])
  test('all stages via ordinary controls, no shield, 80 cap ' + limited, () => {
    const encountered = new Set();
    const runs = Number(process.env.ROUTE_RUNS || 2);
    for (let zone = 0; zone < 10; zone++)
      for (let j = 0; j < runs; j++) {
        const seed = 329 + j * 283 + zone,
          tag = 'zone ' + zone + ' seed ' + seed;
        const s = new Runner((name, obj) => {
          if (name === 'save' || name === 'hit')
            assert.fail(tag + ' ' + name + ' ' + obj.kind + ' at ' + obj.at + ' x=' + s.x);
        }, expedition);
        s.reset(seed, zone, limited);
        const until = (at) => {
          while (s.distance < at && !s.completed && !s.dead && s.time < 180) {
            s.shield = false;
            s.step(STEP);
          }
          assert(!s.dead && s.time < 180, tag);
        };
        let last = 0;
        while (!s.completed) {
          const hazards = s.objects.filter((o) => !o.taken && !pickup(o) && o.at > last);
          if (!hazards.length) {
            until(s.distance + 2);
            continue;
          }
          const at = Math.min(...hazards.map((o) => o.at));
          until(at - 0.87 * s.speed);
          const row = hazards.filter((o) => o.at === at && !o.taken);
          const options = [-1, 0, 1]
            .map((lane) => ({ lane, o: row.find((o) => o.wide || o.lane === lane) }))
            .filter(({ o }) => !o || action(o.kind) !== 'dodge');
          const cost = ({ lane, o }) =>
            Math.abs(s.lane - lane) + (o ? (landmarks.includes(o.kind) ? -4 : 4) : 0);
          options.sort((a, b) => cost(a) - cost(b));
          assert(options.length, tag + ' no exit at ' + at);
          const { o, lane } = options[0];
          for (let n = 0; n < 2 && s.lane !== lane; n++) s.input(lane < s.lane ? 'left' : 'right');
          until(at - s.speed * 0.38);
          if (o) {
            if (landmarks.includes(o.kind)) {
              assert.equal(o.kind, landmarks[zone]);
              encountered.add(o.kind);
            }
            s.input(action(o.kind));
          }
          until(at + 1.55);
          last = at;
        }
        assert.equal(s.metres, FINISH);
        assert(
          s.objects.every((o) => o.at < FINISH - 30 || pickup(o)),
          tag,
        );
        assert(
          s.route.turns.every((t) => t.at < FINISH - 48 || t.at >= FINISH + 24),
          tag,
        );
      }
    assert.equal(encountered.size, 10);
  });
for (const kind of landmarks)
  test('interactive collision for ' + kind, () => {
    for (const valid of [false, true]) {
      const s = new Runner();
      s.objects = [{ kind, lane: 0, at: 6 }];
      while (s.distance < 3) s.step(STEP);
      s.input(valid ? action(kind) : action(kind) === 'jump' ? 'slide' : 'jump');
      while (!s.dead && s.distance < 8) s.step(STEP);
      assert.equal(s.dead, !valid);
    }
  });

test('a buffered tap waits for recovery, and a slide cancels a pending spin', () => {
  for (const cancel of [true, false]) {
    let spins = 0;
    const s = new Runner((type) => {
      if (type === 'spin') spins++;
    });
    s.objects = [];
    s.input('spin');
    while (s.time < 0.803) s.step(STEP);
    s.input('spin');
    assert.equal(spins, 1);
    if (cancel) s.input('slide');
    while (s.time < 1.027) s.step(STEP);
    assert.equal(spins, cancel ? 1 : 2);
  }
});
