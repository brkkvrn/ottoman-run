import { action, pickup } from './journey.js';
// Keep the illustration slots stable when a card is retired.
export const cardArt = ['slap', 'giant', 'horse', 'march', 'cannon', 'arrows', 'armor', 'purse'];
export const deck = cardArt.filter((id) => id !== 'horse' && id !== 'slap');
export const SLAP = { price: 1000, needed: 4, windup: 3.6, range: 20 };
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
    this.streak = 0;
    this.previous = -Infinity;
    this.effects = [];
    this.hasSlap = false;
    this.palms = 0;
    this.nextPalm = 9;
    this.charge = null;
  }
  get choices() {
    // Let the palm reach the last target before freezing the run.
    if (this.rage < 5 || this.charge || this.effects.some((f) => f.id === 'slap')) return null;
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
      this.charge ||
      this.choices ||
      s.dead ||
      s.completed
    )
      return;
    this.palms = 0;
    this.charge = { elapsed: 0 };
    if (s.spin) s.emit('spinEnd');
    s.spin = s.recover = 0;
    s.emit('slapCharge');
  }
  advanceCharge(s, dt) {
    if (!this.charge) return;
    this.charge.elapsed += dt;
    if (this.charge.elapsed + 1e-7 >= SLAP.windup) this.cast(s, 'slap');
  }
  cast(s, id, value = this.value(id)) {
    if (id === 'slap') {
      if (!this.hasSlap || s.dead || !this.charge || this.charge.elapsed + 1e-7 < SLAP.windup) return;
      this.charge = null;
      value = SLAP.range;
    } else if (!deck.includes(id)) return;
    const targets = [];
    if (id === 'armor') this.lives += value;
    else if (['slap', 'cannon', 'arrows'].includes(id)) {
      const range = id === 'arrows' ? sight(s.speed) : value;
      const lane = Math.round(s.x / 2.2);
      for (const o of s.objects) {
        if (!standing(o) || o.at < s.distance - 1 || o.at > s.distance + range || o.kind === 'gap')
          continue;
        if (id === 'arrows' && (action(o.kind) !== 'spin' || o.onScreen === false)) continue;
        if (id === 'cannon' && !o.wide && o.lane !== lane) continue;
        if (id === 'slap') {
          // Reserve all contacts immediately, but let the travelling seal
          // reach each visible target before it flies off or breaks.
          const dz = o.at - s.distance;
          const wave = value / 0.5625;
          const impact = (dz - 1.35) / (wave + s.speed);
          o.slapAt = s.time + Math.max(0, Math.min(impact, (dz - 2.25) / s.speed));
        }
        targets.push(o);
        s.destroy(o, true);
      }
      if (id === 'arrows') this.bonus += targets.length * (value - 1) * 25;
      this.effects.push({ id, lane, at: s.distance, time: s.time, range, targets });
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
  get magnet() {
    return this.timers.horse || this.timers.purse;
  }
  step(s, dt) {
    this.placePalm(s);
    for (const key in this.timers) {
      this.timers[key] -= dt / this.rate;
      if (this.timers[key] <= 0) {
        delete this.timers[key];
        if (key === 'horse' || key === 'giant') s.grace = Math.max(s.grace, 0.65);
      }
    }
    if (this.effects.length) this.effects = this.effects.filter((f) => s.time - f.time < 0.75);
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
