import { action, pickup } from './journey.js';
// Keep the illustration slots stable when a card is retired.
export const cardArt = ['slap', 'giant', 'horse', 'march', 'cannon', 'arrows', 'armor', 'purse'];
export const deck = cardArt.filter((id) => id !== 'horse' && id !== 'slap');
export const SLAP = { price: 1000, needed: 4, windup: 3.6, range: 200, travel: 0.5625 };

// Allow the final syllable of kudret_sahi.mp3 to clear before the report.
export const BOMBARD = { ignite: 1.37, reveal: 1.78, flight: 1.06, end: 1.54 };

// One road coordinate for the ball, impacts and debris, including on a turn.
export function shotDistance(f, age) {
  const u = Math.min(1, Math.max(0, age / BOMBARD.flight));
  const first = Math.min(f.range - 1.25, (f.speed + 16) * BOMBARD.flight);
  return 1.25 + first * u + (f.range - 1.25 - first) * u * u;
}
function shotArrival(f, metres) {
  let a = 0,
    b = BOMBARD.flight;
  for (let i = 0; i < 14; i++) {
    const mid = (a + b) / 2;
    if (shotDistance(f, mid) < metres) a = mid;
    else b = mid;
  }
  return Math.max(0, Math.min(b, (metres - 2.25) / f.speed));
}

// Six overlapping salvos. Keep the last shafts visible after targeting ends.
export const RAIN = { waves: 6, interval: 0.39, flight: 0.34, active: 2.1, duration: 2.92 };

// Metres from the cast point. Keep the close-up readable, then accelerate
// the seal down the road without extending the attack or overshooting it.
export function slapDistance(age, speed) {
  const t = Math.min(age, SLAP.travel);
  const v = speed + 36;
  const ramp = Math.max(0, t - 0.25) / (SLAP.travel - 0.25);
  return Math.min(
    SLAP.range,
    1.35 + v * t + Math.max(0, SLAP.range - 1.35 - v * SLAP.travel) * ramp ** 2,
  );
}
function slapArrival(distance, speed) {
  // Invert the same flight curve used for rendering. Close targets must
  // clear before the runner catches up, even at a sprint.
  let lo = 0,
    hi = SLAP.travel;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (slapDistance(mid, speed) < distance) lo = mid;
    else hi = mid;
  }
  return Math.max(0, Math.min(hi, (distance - 2.25) / speed));
}
const passive = ['reach', 'duration', 'seal', 'combo'];
export const standing = (o) => !o.taken && o.launched === undefined && !pickup(o);
export const sight = (speed) => Math.min(180, Math.max(74, speed * 1.55));
export class Powers {
  constructor(random) {
    this.random = random;
    this.rage = 0;
    this.rank = 0;
    this.lives = 0;
    this.bonus = 0;
    this.buff = { reach: 0, duration: 0, seal: 0, combo: 0 };
    this.timers = {};
    this.started = {};
    this.clock = 0;
    this.firing = null;
    this.armorHit = -Infinity;
    this.streak = 0;
    this.previous = -Infinity;
    this.effects = [];
    this.hasSlap = false;
    this.palms = 0;
    this.nextPalm = 9;
    this.charge = null;
  }
  get growth() {
    if (!this.timers.giant) return 0;
    const elapsed = this.clock - (this.started.giant ?? -1);
    const t = Math.min(1, Math.max(0, elapsed / 0.52), this.timers.giant / 0.48);
    return t * t * (3 - 2 * t);
  }
  advanceGun(s, dt) {
    const gun = this.firing;
    const prev = gun.age;
    gun.age += dt;
    if (prev < BOMBARD.ignite && gun.age >= BOMBARD.ignite) s.emit('cannonFire');
    if (gun.age >= BOMBARD.reveal) {
      this.firing = null;
      s.emit('cannonLaunch');
    }
  }
  get choices() {
    // Let each projectile sequence finish before opening a newly earned offer.
    if (this.rage < 5 || this.charge || this.effects.length) return null;
    if (!this.offer) {
      const ids = [...deck],
        perks = passive.filter((k) => this.buff[k] < 5);
      const draw = (list) => list.splice(Math.floor(this.random() * list.length), 1)[0];
      this.offer = Array.from({ length: 3 }, () => ({
        id: draw(ids),
        perk: perks.length ? draw(perks) : null,
      }));
    }
    return this.offer;
  }
  value(id) {
    const level = Math.min(6, this.rank);
    return {
      slap: SLAP.range,
      giant: 6 + level,
      horse: 8 + level,
      march: 8 + level,
      cannon: 65 + 5 * level,
      arrows: 1 + level,
      armor: 2 + Math.floor(level / 2),
      purse: 10 + level,
    }[id];
  }
  choose(s, n) {
    const card = this.choices?.[n];
    if (!card) return;
    const { id, perk } = card;
    const amount = this.value(id);
    this.rage -= 5;
    this.offer = null;
    this.rank++;
    if (perk) this.buff[perk]++;
    this.cast(s, id, amount);
  }
  // Place each hand in an existing, reachable coin trail. Avoid replacing a
  // coin in a fork (the decision there can withdraw an entire trail).
  placePalm(s) {
    if (!this.hasSlap || this.palms >= SLAP.needed || this.nextPalm > s.distance + 72) return;
    let available = this.palms;
    for (const o of s.objects)
      if (o.kind === 'palm' && !o.taken && o.at >= s.distance - 0.7 && ++available >= SLAP.needed)
        return;
    const min = Math.max(this.nextPalm, s.distance + 7);
    let best;
    for (const o of s.objects) {
      if (
        o.kind !== 'coin' ||
        o.taken ||
        o.branch ||
        o.at < min ||
        o.at > s.distance + 72 ||
        o.height > 1.9 ||
        (best && best.at <= o.at)
      )
        continue;
      if (
        s.objects.some((h) => !pickup(h) && (h.wide || h.lane === o.lane) && Math.abs(h.at - o.at) < 2.3)
      )
        continue;
      best = o;
    }
    if (best) {
      best.kind = 'palm';
      best.height = 1.25;
      this.nextPalm = best.at + Math.max(32, s.speed * 1.55);
    }
  }
  windUp(s) {
    if (
      !this.hasSlap ||
      this.palms !== SLAP.needed ||
      this.firing ||
      this.charge ||
      this.choices ||
      s.dead ||
      s.completed
    )
      return;
    this.palms = 0;
    this.charge = { elapsed: 0 };
    s.populate(SLAP.range);
    if (s.spin) s.emit('spinEnd');
    s.spin = s.recover = 0;
    s.emit('slapCharge');
  }
  advanceCharge(s, dt) {
    if (!this.charge) return;
    this.charge.elapsed += dt;
    if (this.charge.elapsed + 1e-7 >= SLAP.windup) this.cast(s, 'slap');
  }
  rain(s, f) {
    const age = s.time - f.time;
    if (f.waves.length < RAIN.waves && age >= f.waves.length * RAIN.interval) {
      f.waves.push({ time: s.time, at: s.distance, speed: s.speed });
      s.emit('arrowFlight');
    }
    for (const wave of f.waves) {
      if (!wave.hit && s.time >= wave.time + RAIN.flight) {
        wave.hit = true;
        s.emit('arrowLand');
      }
    }
    // Lock on to enemies entering the view as well. Reserve the collision
    // now, then award the hit and start the throw exactly at contact.
    if (age < RAIN.active)
      for (const o of s.objects) {
        const dz = o.at - s.distance;
        if (
          dz < -0.5 ||
          dz > sight(s.speed) ||
          o.onScreen === false ||
          action(o.kind) !== 'spin' ||
          !standing(o)
        )
          continue;
        const delay = Math.max(0, Math.min(0.58, RAIN.flight + 0.007 * dz, (dz - 2.4) / s.speed));
        o.arrowAt = s.time + delay;
        o.arrowStart = s.time;
        f.targets.push(o);
        s.destroy(o, true);
      }
    for (const o of f.targets) {
      if (o.arrowHit || s.time < o.arrowAt) continue;
      o.arrowHit = true;
      f.hits++;
      this.bonus += (f.value - 1) * 25;
      s.creditStrike(o);
    }
  }
  cast(s, id, value = this.value(id)) {
    if (id === 'slap') {
      if (!this.hasSlap || s.dead || !this.charge || this.charge.elapsed + 1e-7 < SLAP.windup) return;
      this.charge = null;
      value = SLAP.range;
    } else if (!deck.includes(id)) return;
    if (this.firing) return;
    const targets = [];
    this.clock = s.time;
    if (!this.timers[id]) this.started[id] = s.time;
    if (id === 'armor') this.lives += value;
    else if (id === 'arrows') {
      if (this.effects.some((f) => f.id === 'arrows')) return;
      const rain = { id, time: s.time, value, targets, waves: [], hits: 0 };
      this.effects.push(rain);
      this.rain(s, rain);
    } else if (id === 'slap' || id === 'cannon') {
      const range = value;
      const lane = Math.round(s.x / 2.2);
      const effect = { id, lane, at: s.distance, time: s.time, range, targets, speed: s.speed };
      if (id === 'cannon') {
        s.populate(range);
        this.firing = { age: 0 };
        effect.lastImpact = -1;
      }
      let launch = Infinity;
      for (const o of s.objects) {
        if (!standing(o) || o.at < s.distance - 1 || o.at > s.distance + range || o.kind === 'gap')
          continue;
        if (id === 'cannon') {
          if (!o.wide && o.lane !== lane) continue;
          o.cannonAt = s.time + shotArrival(effect, o.at - s.distance);
        }
        if (id === 'slap') {
          // Reserve all contacts immediately, but let the travelling seal
          // reach each visible target before it flies off or breaks.
          const dz = o.at - s.distance;
          o.slapAt = s.time + slapArrival(dz, s.speed);
          if (action(o.kind) === 'spin' && dz >= 0 && dz <= sight(s.speed) && o.onScreen !== false)
            launch = Math.min(launch, o.slapAt);
        }
        targets.push(o);
        s.destroy(o, true);
      }
      if (id === 'slap') effect.launch = launch;
      this.effects.push(effect);
    } else this.timers[id] = (this.timers[id] || 0) + value;
    s.emit('power', id);
  }
  kill(s) {
    this.rage++;
    this.streak = s.time - this.previous <= 4 ? this.streak + 1 : 1;
    this.previous = s.time;
    this.bonus +=
      100 * Number(!!this.timers.march) + Math.min(4, this.streak - 1) * 10 * this.buff.combo;
  }
  get rate() {
    return this.timers.march ? 0.7 : 1;
  }
  playbackRate(time) {
    const shell = this.effects.find((f) => f.id === 'cannon');
    if (shell) {
      const u = Math.max(0, Math.min(1, (time - shell.time - 0.28) / 0.4));
      return Math.min(this.rate, 0.62 + 0.38 * u * u * (3 - 2 * u));
    }
    const slap = this.effects.findLast((f) => f.id === 'slap');
    if (!slap || !Number.isFinite(slap.launch)) {
      const rain = this.effects.find((f) => f.id === 'arrows');
      if (!rain) return this.rate;
      const blend = Math.min(1, Math.max(0, (time - rain.time - 0.52) / 0.48));
      return Math.min(this.rate, 0.72 + 0.28 * blend * blend * (3 - 2 * blend));
    }
    // Ease into one short slow-motion beat on the first visible toss.
    // Restore the underlying pace before a power offer can stop the game.
    const ease = (u) => {
      const x = Math.max(0, Math.min(1, u));
      return x * x * (3 - 2 * x);
    };
    const since = time - slap.launch;
    const left = Math.min(0.35 - since, slap.time + 0.75 - time);
    const weight = ease((since + 0.035) / 0.09) * ease(left / 0.16);
    return Math.min(this.rate, 1 - 0.32 * weight);
  }
  get magnet() {
    return this.timers.horse || this.timers.purse;
  }
  step(s, dt) {
    this.clock = s.time;
    this.placePalm(s);
    for (const key in this.timers) {
      this.timers[key] -= dt / this.rate;
      if (this.timers[key] <= 0) {
        delete this.timers[key];
        if (key === 'horse' || key === 'giant') s.grace = Math.max(s.grace, 0.65);
      }
    }
    if (this.effects.length) {
      for (const f of this.effects) {
        if (f.id === 'arrows') this.rain(s, f);
        if (f.id !== 'cannon') continue;
        for (const o of f.targets) {
          if (o.cannonHit || s.time < o.cannonAt) continue;
          o.cannonHit = true;
          if (o.taken) s.creditSmash(o);
          else s.creditStrike(o);
          if (s.time - f.lastImpact > 0.12) {
            s.emit('shellHit');
            f.lastImpact = s.time;
          }
        }
        if (!f.ended && s.time >= f.time + BOMBARD.flight) {
          f.ended = true;
          if (s.time - f.lastImpact > 0.13) s.emit('shellHit');
        }
      }
      this.effects = this.effects.filter(
        (f) =>
          s.time - f.time < (f.id === 'arrows' ? RAIN.duration : f.id === 'cannon' ? BOMBARD.end : 0.75),
      );
    }
    if (!this.timers.horse) return;
    // Choose an open lane early, then jump low barriers or duck under overhead loads.
    const next = s.objects.find((o) => standing(o) && o.at >= s.distance);
    if (!next) return;
    const eta = (next.at - s.distance) / s.speed;
    if (eta > 0.82) return;
    const row = s.objects.filter((o) => standing(o) && o.at === next.at);
    const best = [s.lane, 0, -1, 1]
      .map((l) => ({ l, o: row.find((o) => o.wide || o.lane === l) }))
      .sort((a, b) => cost(a.o) - cost(b.o))[0];
    s.moveTo(best.l);
    if (!best.o || eta > 0.39 || this.handled === next.at) return;
    this.handled = next.at;
    const move = action(best.o.kind);
    if (move === 'slide' || move === 'jump') s.input(move);
    else if (move === 'spin') s.input('spin');
  }
}
function cost(o) {
  return !o ? 0 : { jump: 1, slide: 2, spin: 3, dodge: 4 }[action(o.kind)];
}
