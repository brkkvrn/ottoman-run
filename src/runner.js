// Distances in metres, times in seconds. No DOM or renderer dependencies.
import { collectInsignia } from './insignia.js';
import { Route, TILE } from './route.js';
import { Powers, SLAP } from './powers.js';
import { buildLeg, action, breakable, pickup, laneAt, speedAt, GAP_HALF, contactAt } from './journey.js';
export { MAX_SPEED } from './journey.js';
export const LANE = 2.2,
  STEP = 1 / 120,
  SPIN = 0.67,
  RECOVER = 0.89,
  SLIDE = 0.82;
export const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const mix = (a, b, t) => a + (b - a) * t;
export const randomStream = (seed) => () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export class Runner {
  constructor(onEvent = () => {}, expedition = null) {
    this.emit = onEvent;
    this.expedition = expedition;
    this.reset();
  }
  reset(seed = Date.now(), startDistrict = this.startDistrict ?? 0, limited = this.limited ?? false) {
    this.limited = limited;
    this.startDistrict = startDistrict;
    this.badges = this.nextBadge = 0;
    this.lastBadge = null;
    this.seals = 0;
    this.lastSeal = -Infinity;
    this.shield = false;
    this.grace = 0;
    this.spin = 0;
    this.spinAge = 0;
    this.spinHeld = false;
    this.spinQueued = false;
    this.recover = 0;
    this.defeated = 0;
    this.powers = new Powers(randomStream(seed ^ 0xd4ca));
    this.smashed = 0;
    this.falling = false;
    this.rnd = randomStream(seed);
    this.finishAt = this.expedition?.finishAt ?? Infinity;
    this.route = new Route(randomStream(seed ^ 0x53f1), startDistrict, limited, this.finishAt);
    this.turnsMade = 0;
    this.distance = 0;
    this.coins = 0;
    this.lane = 0;
    this.x = 0;
    this.vx = 0;
    this.shift = null;
    this.y = 0;
    this.vy = 0;
    this.slide = 0;
    this.dead = false;
    this.completed = false;
    this.objects = [];
    this.next = 0;
    this.row = 0;
    this.sequences = [];
    this.lastSequence = null;
    this.speed = 8;
    this.nextCallKmh = 30;
    this.time = 0;
    this.jumpBuffer = 0;
    this.branchHeight = 0;
    this.reachBonus = 0;
    this.expedition?.reset(this);
    this.populate();
  }
  get metres() {
    return Math.floor(this.falling ? this.dropStart : this.distance);
  }
  get coinPoints() {
    return this.coins * 25;
  }
  get defeatPoints() {
    return this.defeated * 100;
  }
  get breakPoints() {
    return this.smashed * 50;
  }
  get tally() {
    return [this.metres, this.coinPoints, this.defeatPoints, this.breakPoints, this.powers.bonus];
  }
  get score() {
    // Read on every tick. Only allocate the line items on the results screen.
    return this.metres + this.coinPoints + this.defeatPoints + this.breakPoints + this.powers.bonus;
  }
  get turn() {
    return this.route.turns.find(
      (t) =>
        t.at < this.finishAt &&
        this.distance >= t.at - Math.max(12, this.speed * 1.35) &&
        this.distance < t.at + TILE,
    );
  }
  get bank() {
    // Let the runner settle after leaving the arc, even after steering unlocks.
    const t = this.route.turns.find(
      (t) => this.distance >= t.at - (t.accepted ? 2 : 0) && this.distance < t.at + TILE + 2,
    );
    if (!t) return 0;
    // A matching input anticipates the curve. Otherwise ease into it at entry.
    const lead = t.accepted ? 2 : 0;
    const p = (this.distance - t.at + lead) / (TILE + 2 + lead);
    const onset = t.accepted ? clamp((this.time - t.confirmedAt) / 0.24) : 1;
    return (Math.sin(Math.PI * p) ** 2 * onset ** 2 * (3 - 2 * onset) * t.bend) / (Math.PI / 2);
  }
  add(kind, lane, at, height = 1) {
    this.objects.push({ kind, lane, at, height });
  }
  trail(lane, start, count, spacing) {
    for (let j = 0; j < count; j++) this.add('coin', lane, start + spacing * j);
  }
  moveTo(lane) {
    if (this.lane === lane) return;
    const delta = lane * LANE - this.x;
    this.shift = {
      from: this.x,
      velocity: this.vx,
      delta,
      elapsed: 0,
      duration: 0.16 + (0.15 * Math.abs(delta)) / LANE,
    };
    this.lane = lane;
  }
  steer(dt) {
    const s = this.shift;
    if (!s) return;
    s.elapsed += dt;
    const t = clamp(s.elapsed / s.duration);
    // Cubic Hermite interpolation also preserves momentum on rapid reversals.
    this.x = s.from + s.delta * t * t * (3 - 2 * t) + s.velocity * s.duration * t * (1 - t) ** 2;
    this.vx = (6 * t * (1 - t) * s.delta) / s.duration + s.velocity * (1 - t) * (1 - 3 * t);
    if (t === 1) {
      this.shift = null;
      this.x = this.lane * LANE;
      this.vx = 0;
    }
  }
  populate(ahead = 0) {
    // A long-range strike needs the whole stretch, including unseen bends.
    if (ahead) this.route.extend(this.distance, 0, ahead);
    const horizon = this.distance + Math.max(ahead, 86, this.speed * 2 + TILE);
    // Schedule each straight once. The next two bends are known before it enters view.
    while (this.next < Math.min(this.finishAt, horizon)) {
      const end = this.route.turns.find((t) => t.at > this.next);
      if (!end) break;
      const first = this.objects.length;
      if (!this.expedition?.build(this, end.id, this.next, end.at))
        buildLeg(this, end.id, this.next, end.at);
      this.expedition?.decorate?.(this, end.id, end.at);
      if (this.limited) {
        for (let i = first; i < this.objects.length; i++) this.objects[i].limited = true;
      }
      this.next = end.at + TILE;
      if (this.next >= this.finishAt - 30) {
        this.objects = this.objects.filter((o) => o.at < this.finishAt - 30);
        this.next = this.finishAt;
      }
    }
  }
  holdSpin(pressed) {
    if (this.spinHeld === pressed) return;
    this.spinHeld = pressed;
    if (pressed) {
      if (!this.spin) this.input('spin');
    } else if (this.spin > 0) {
      // Finish facing forward. Even a tap has time for the two initial turns.
      const period = SPIN / 2;
      const finish = Math.max(this.spinLength, Math.ceil((this.spinAge + 0.105) / period) * period);
      this.spin = finish - this.spinAge;
      this.recover = this.spin + RECOVER - SPIN;
    }
  }
  input(cmd) {
    if (this.dead || this.completed) return;
    if (this.powers.charge || this.powers.firing) return;
    if (cmd === 'slap') return this.powers.windUp(this);
    if (this.expedition?.input(this, cmd)) return;
    if (cmd === 'left' || cmd === 'right') {
      const t = this.turn,
        dir = cmd === 'left' ? -1 : 1;
      // Steering must always work, even after the direction hint disappears.
      this.moveTo(clamp(this.lane + dir, -1, 1));
      if (t && this.distance < t.at && !t.accepted && t.dir === dir) {
        t.accepted = true;
        t.confirmedAt = this.time;
        this.emit('turn', t);
      }
    }
    if (cmd === 'jump') {
      this.jumpBuffer = 0.12;
      this.tryJump();
    }
    if (cmd === 'slide') {
      if (this.spin > 0) this.emit('spinEnd');
      this.spin = 0;
      this.recover = 0;
      this.spinQueued = false;
      this.jumpBuffer = 0;
      this.slide = SLIDE;
      if (this.y > 0) this.vy = -15;
      this.emit('slide');
    }
    // Keep taps in the last 120 ms of recovery, just like landing jumps.
    // The attack still waits for recovery and never interrupts an active turn.
    if (cmd === 'spin' && !this.spin && this.recover > 0 && this.recover <= 0.12) this.spinQueued = true;
    if (cmd === 'spin' && this.recover <= 0 && !this.spin) {
      this.spinQueued = false;
      this.slide = 0;
      this.spinLength = SPIN + (this.powers.buff.duration * SPIN) / 2;
      this.spin = this.spinLength;
      this.spinAge = 0;
      this.struckRow = null;
      this.recover = RECOVER + this.spinLength - SPIN;
      this.emit('spin');
    }
  }
  creditStrike(o) {
    this.defeated++;
    this.powers.kill(this);
    this.emit('strike', o);
  }
  destroy(o, powered = false) {
    if (o.taken || o.launched !== undefined) return;
    o.powered = powered;
    if (action(o.kind) === 'spin') {
      o.launched = o.arrowAt ?? o.slapAt ?? o.cannonAt ?? this.time;
      o.dir = o.lane || 1;
      if (o.arrowAt === undefined && o.cannonAt === undefined) this.creditStrike(o);
    } else {
      o.taken = true;
      if (o.cannonAt === undefined) this.creditSmash(o);
    }
  }
  creditSmash(o) {
    this.smashed++;
    if (this.powers.timers.march) this.powers.bonus += 50;
    this.emit('smash', o);
  }
  tryJump() {
    if (this.y <= 0 && this.jumpBuffer > 0) {
      this.slide = 0;
      this.vy = 9.1;
      this.jumpBuffer = 0;
      this.emit('jump');
    }
  }
  // Split a step when the runner covers more than 40 cm in it, so contact
  // checks never skip over an obstacle or a coin at very high speed.
  step(dt) {
    if (this.powers.charge) return this.powers.advanceCharge(this, dt);
    if (this.powers.firing) return this.powers.advanceGun(this, dt);
    const n = Math.max(1, Math.ceil((this.speed * dt) / 0.4));
    for (let i = 0; i < n && !this.dead; i++) this.tick(dt / n);
  }
  tick(dt) {
    if (this.dead || this.completed) return;
    this.time += dt;
    this.grace = Math.max(0, this.grace - dt);
    if (this.spin > 0) {
      this.spinAge += dt;
      this.spin = this.spinHeld ? SPIN : Math.max(0, this.spin - dt);
      if (!this.spin) this.emit('spinEnd');
    }
    this.recover = Math.max(0, this.recover - dt);
    if ((this.spinHeld || this.spinQueued) && !this.spin && !this.slide && !this.recover)
      this.input('spin');
    this.speed = speedAt(this.distance, this.limited);
    if (this.speed * 3.6 >= this.nextCallKmh) {
      this.emit('speed', this.nextCallKmh);
      this.nextCallKmh += 10;
    }
    const previous = this.distance;
    const powers = this.powers;
    this.distance = Math.min(this.finishAt, this.distance + dt * this.speed);
    if (powers.timers.march) powers.bonus += Math.floor(this.distance) - Math.floor(previous);
    if (this.distance >= this.finishAt) {
      this.completed = true;
      this.emit('finish');
      return;
    }
    this.route.extend(this.distance);
    powers.step(this, dt);
    const turn = this.turn;
    if (turn && previous < turn.at && this.distance >= turn.at) this.turnsMade++;
    this.steer(dt);
    this.slide = Math.max(0, this.slide - dt);
    this.tryJump();
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.vy -= 23 * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      if (this.vy < -3) this.emit('land');
      this.vy = 0;
      this.y = 0;
    }
    this.populate();
    this.expedition?.step(this, dt);
    if (this.dead) return;
    for (const o of this.objects) {
      const at = contactAt(o, this.time);
      const dz = Math.abs(at - this.distance),
        dx = o.wide ? 0 : Math.abs(this.x - laneAt(o, this.distance) * LANE);
      if (o.launched !== undefined || o.taken) continue;
      if (powers.timers.giant && dz < 2.25 && !pickup(o) && o.kind !== 'gap') {
        this.destroy(o, true);
        continue;
      }
      if (
        o.kind === 'coin' &&
        powers.magnet &&
        o.at >= this.distance - 1 &&
        o.at - this.distance < Math.max(1.3, 0.11 * this.speed)
      ) {
        o.taken = true;
        this.coins += powers.timers.march ? 2 : 1;
        this.emit('coin', { ...o, lane: this.x / LANE, height: 1, at: this.distance });
        continue;
      }
      // Use the actual body position while crossing a lane marker. The
      // destination lane may still be two lanes away on a rapid double tap.
      if (
        this.spin > 0 &&
        this.struckRow !== o.at &&
        !o.wide &&
        dx < LANE / 2 &&
        dz < 1.88 + powers.buff.reach * 0.25 + this.reachBonus &&
        at >= this.distance &&
        this.y < 1.25 &&
        (action(o.kind) === 'spin' || breakable(o.kind))
      ) {
        this.struckRow = o.at;
        this.destroy(o);
        continue;
      }
      if (dz > GAP_HALF || dx > 1.24) continue;
      if (pickup(o)) {
        if (
          dx < 0.96 &&
          dz < 0.77 &&
          o.height >= this.y - 0.23 &&
          o.height <= this.y + (this.slide > 0 ? 1.12 : 2.35)
        ) {
          o.taken = true;
          if (o.kind === 'insignia') collectInsignia(this, o);
          else if (o.kind === 'palm') {
            if (powers.hasSlap && powers.palms < SLAP.needed) {
              powers.palms++;
              this.emit('palm', o);
            }
          } else if (o.kind === 'seal') {
            this.seals++;
            if (this.seals === 3) {
              this.shield = true;
              this.seals = 0;
            }
            this.emit('seal', o);
          } else {
            this.coins += powers.timers.march ? 2 : 1;
            this.emit('coin', o);
          }
        }
      } else if (
        dx < (action(o.kind) === 'dodge' ? 1.08 : 1.19) &&
        dz < (o.kind === 'gap' ? GAP_HALF : action(o.kind) === 'slide' ? 0.76 : 0.93)
      ) {
        if (
          this.grace > 0 ||
          (action(o.kind) === 'jump' && this.y > (o.kind === 'gap' ? 0.04 : 0.92)) ||
          (action(o.kind) === 'slide' && this.slide > 0 && this.y < 0.16)
        )
          continue;
        if (powers.timers.giant || powers.timers.horse) {
          if (o.kind === 'gap' && this.y < 0.05) {
            this.vy = 6;
            this.y = 0.14;
          } else if (o.kind !== 'gap') this.destroy(o, true);
          continue;
        }
        if (this.shield || powers.lives > 0) {
          if (this.shield) this.shield = false;
          else {
            powers.lives--;
            powers.armorHit = this.time;
          }
          this.grace = 0.65;
          if (o.kind === 'gap') {
            this.vy = 6;
            this.y = 0.14;
          } else o.taken = true;
          this.emit('save', o);
          continue;
        }
        this.dead = true;
        this.falling = o.kind === 'gap';
        if (this.falling) {
          this.dropStart = this.distance;
          this.dropTarget = Math.max(this.distance, o.at);
          this.dropHeight = this.y;
        }
        this.emit('hit', o);
        break;
      }
    }
    if (this.objects[0]?.at < this.distance - 24)
      this.objects = this.objects.filter((o) => o.at > this.distance - 24);
  }
  fall(t) {
    // Progress towards the middle of the break while gravity pulls the body down.
    this.distance = mix(this.dropStart, this.dropTarget, 1 - (1 - clamp(t / 0.34)) ** 3);
    this.y = this.dropHeight - 10.6 * t * t;
  }
}
