import { action, breakable, contactAt, laneAt, SEAL_GAP, speedAt } from './journey.js';

// Runner owns input, steering, contacts and scoring. Keep this module free of
// renderer dependencies (and of a circular import back to Runner).
const laneWidth = 2.2;
const names = ['wall', 'rope', 'awning'];
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const stunt = (s, kind) => s.emit('stunt', { kind });

export function resetMoves(s) {
  s.moveHint = null;
  s.moves = {
    stages: [],
    count: 0,
    ride: null,
    peak: 0,
    airSpin: false,
    diving: false,
    shock: null,
    shoulder: null,
    roll: 0,
  };
}

function hint(kind, lane) {
  if (kind === 'rope')
    return { tr: 'Ortada zıpla · İpe tutun', en: 'Jump in the middle · Grab the rope' };
  const tr = lane < 0 ? 'Solda' : 'Sağda';
  const en = lane < 0 ? 'left' : 'right';
  return kind === 'wall'
    ? { tr: tr + ' zıpla · Duvarda koş', en: 'Jump on the ' + en + ' · Wall run' }
    : { tr: tr + ' zıpla · Tenteden sek', en: 'Jump on the ' + en + ' · Awning bounce' };
}

// The pulley travels along a rail. Its drop follows a circular arc even on
// later legs where the same swing must cover many more metres.
export const ROPE_LENGTH = 3.15;
export const swingAngle = (p) => -0.62 * Math.cos(Math.PI * p);
function rideHeight(kind, p) {
  if (kind === 'rope') return 1.46 + ROPE_LENGTH * (1 - Math.cos(swingAngle(p)));
  return 2.4 + 0.085 * Math.sin(6 * Math.PI * p) + 0.18 * p;
}

export function buildMove(s, leg, start, end, scheduled = leg % 4 === 3) {
  if (!scheduled) return false;
  const speed = speedAt(end, s.limited);
  const at = start + Math.max(15, 1.28 * speed);
  const last = end - Math.max(10, 0.84 * speed);
  if (last - at < 1.7 * speed) return false;
  const index = s.moves.count++;
  const kind = names[index % names.length];
  const side = index % 2 ? 1 : -1;
  const lane = kind === 'rope' ? 0 : side;
  const pass = -side;
  const other = lane === 0 ? side : 0;
  const v = speedAt(at, s.limited);
  const span = v * 0.97;
  const stage = { kind, lane, at, span, hint: hint(kind, lane), used: false };
  s.moves.stages.push(stage);

  // One lane stays open throughout. Keep the marked exit clear for a roll.
  const second = at + v * (kind === 'awning' ? 0.78 : 0.95);
  s.add(kind === 'rope' ? 'barrel' : 'drum', lane, at);
  s.add('raider', other, at);
  s.add('coffer', lane, second);
  s.add('crate', other, second);
  s.add('sentinel', other, last);
  s.row += 3;
  s.trail(pass, at, 4, (last - at) / 4);
  for (let j = 0; j < 10; j++) {
    const p = j / 10;
    const y = kind === 'awning' ? 1.55 + 9.8 * p - 11.5 * p * p : rideHeight(kind, p);
    s.add('coin', lane, at + p * span, y + 1.05);
  }
  s.trail(lane, last - 2, 3, 2);
  // Match the seal clock and bend trail of an ordinary straight.
  const exit = (leg % 3) - 1;
  if (end - s.lastSeal >= speed * (SEAL_GAP - 0.8 * s.powers.buff.seal)) {
    s.lastSeal = end;
    s.trail(exit, end - 2, 3, 2);
    s.add('seal', exit, end + 5, 1.29);
    s.trail(exit, end + 8, 4, 2);
  } else s.trail(exit, end - 2, 7, 2);
  return true;
}

export function moveInput(s, cmd) {
  const m = s.moves;
  if (cmd === 'slide') {
    // Keep the normal fast descent, spin cancellation and low clearance.
    m.diving = s.y > 0 && !s.powers.timers.giant;
    m.airSpin = false;
    m.ride = m.shoulder = null;
    m.roll = 0;
  } else if (cmd === 'spin' && !s.spin && s.recover <= 0) {
    m.roll = 0;
    m.shoulder = null;
    if (s.y > 0 && !s.powers.timers.giant) {
      m.ride = null;
      m.diving = false;
      m.airSpin = true;
      stunt(s, 'airSpin');
    }
  } else if (cmd === 'left' || cmd === 'right') {
    const dir = cmd === 'left' ? -1 : 1;
    if (s.lane !== dir) {
      m.ride = null;
      m.shoulder =
        !s.spin && !s.slide && !s.y && !s.vy && !s.powers.timers.giant
          ? { lane: s.lane + dir, dir, hit: false }
          : null;
    }
  }
  return false;
}

function traverse(s, m) {
  const stage = m.stages[0];
  s.moveHint = null;
  if (!stage) return;
  const { kind, at, lane, span } = stage;
  const p = (s.distance - at) / span;
  if (p > 1 + 10 / span) {
    m.stages.shift();
    m.ride = null;
    return;
  }
  if (s.powers.timers.giant || s.spin || s.slide || m.diving) {
    m.ride = null;
    return;
  }
  if (!stage.used && p >= -1.44 && p <= 0.06) s.moveHint = stage.hint;
  if (!stage.used && s.lane === lane && Math.abs(s.x - lane * laneWidth) < 0.55 && s.y > 0.93) {
    const bounce = kind === 'awning';
    if (
      bounce ? Math.abs(p) <= 0.1 && s.vy < 0 && (s.y <= 1.56 || p >= 0) : p >= -0.07 && p <= 0.06
    ) {
      stage.used = true;
      stage.start = s.time;
      stage.entry = s.y;
      s.moveHint = null;
      if (bounce) {
        s.y = Math.max(s.y, 1.55);
        s.vy = 9.8;
      } else m.ride = stage;
      stunt(s, kind);
    }
  }
  if (!m.ride) return;
  if (p >= 1) {
    m.ride = null;
    s.vy = kind === 'rope' ? 3.2 : 1.2;
    return;
  }
  stage.p = clamp(p);
  s.y =
    stage.entry + (rideHeight(kind, stage.p) - stage.entry) * smooth((s.time - stage.start) / 0.17);
  s.vy = 0;
}

// Only existing melee targets participate. Structural obstacles, gates,
// gaps, pickups and whole-width rows keep Runner's contact rules.
function strike(s, m, slam) {
  const shoulder = m.shoulder;
  for (const o of s.objects) {
    if (
      o.taken ||
      o.launched !== undefined ||
      o.wide ||
      !(action(o.kind) === 'spin' || breakable(o.kind))
    )
      continue;
    const z = contactAt(o, s.time) - s.distance;
    const dx = Math.abs(laneAt(o, s.distance) * laneWidth - s.x);
    if (slam) {
      if (z >= -0.93 && z * z + dx * dx <= 3.15 ** 2) s.destroy(o);
    } else if (m.airSpin) {
      if (
        z >= 0 &&
        z < 2.28 + s.powers.buff.reach * 0.25 + s.reachBonus &&
        dx < laneWidth / 2 &&
        o.at !== s.struckRow
      ) {
        s.struckRow = o.at;
        s.destroy(o);
        return;
      }
    } else if (
      o.lane === shoulder.lane &&
      dx < 1.19 &&
      z >= 0 &&
      z < 1.45 &&
      s.vx * shoulder.dir > 1
    ) {
      shoulder.hit = true;
      s.destroy(o);
      stunt(s, 'shoulder');
      return;
    }
  }
}

export const ROLL_TIME = 0.46;
export function stepMoves(s, dt) {
  const m = s.moves;
  traverse(s, m);
  const giant = !!s.powers.timers.giant;
  if (m.shock && s.time - m.shock.start > 0.44) m.shock = null;
  if (m.shoulder && (!s.shift || s.spin || s.slide || s.y || giant)) m.shoulder = null;
  if (!s.spin || !s.y || giant) m.airSpin = false;
  if (m.roll) m.roll = s.y || !s.slide || giant ? 0 : Math.max(0, m.roll - dt);
  const slam = m.diving && !s.y && !giant;
  if (s.y > 0) m.peak = Math.max(m.peak, s.y);
  else {
    if (slam) {
      m.shock = { at: s.distance, x: s.x, height: s.branchHeight, start: s.time };
      stunt(s, 'slam');
    } else if (m.peak > 2.2 && !s.slide && !s.spin && !giant) {
      // Use the same low hitbox as sliding. Jump and spin can interrupt it.
      s.slide = m.roll = ROLL_TIME;
      stunt(s, 'roll');
    }
    m.peak = 0;
    m.diving = false;
  }
  if (slam || m.airSpin || (m.shoulder && !m.shoulder.hit)) strike(s, m, slam);
}
