import { action, district, districts, SEAL_GAP, speedAt } from './journey.js';

const hints = {
  choose: { tr: '← Güvenli · Ortada ↻ · Riskli →', en: '← Safe · Spin in center · Risk →' },
  armed: { tr: '↻ Üst geçit için ortada kal', en: '↻ Stay centered for the overpass' },
  safe: { tr: 'Sol yol · Güvenli', en: 'Left path · Safe' },
  jump: { tr: 'Sağ yol · ↑ Zıpla', en: 'Right path · ↑ Jump' },
  slide: { tr: 'Sağ yol · ↓ Kay', en: 'Right path · ↓ Slide' },
  spin: { tr: 'Sağ yol · ↻ Hücum', en: 'Right path · ↻ Spin' },
  secret: { tr: 'Gizli üst geçit açıldı!', en: 'Secret overpass unlocked!' },
};

export function resetBranches(sim) {
  sim.branches = [];
  sim.branchHint = null;
  sim.branchHeight = 0;
}

function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

// The three landings are joined by walkable cross slopes. The renderer samples
// this same surface, including during a double swipe or a drawbridge lift.
export function branchSurface(b, at, x) {
  const ramp = smooth(Math.min(at - b.gate, b.merge - at) / b.ramp);
  if (!ramp) return 0;
  const left = smooth((x + 1.92) / 1.64);
  const right = smooth((x - 0.28) / 1.64);
  const middle = b.kind === 'risk' ? 0.5 + 0.5 * b.lift : 0.5 * (1 - b.lift);
  const level = b.low + (b.high - b.low) * (left * middle + right * (1 - middle));
  return ramp * (b.kind === 'secret' ? level + (b.upper - level) * b.lift : level);
}

export function branchOffset(sim, o) {
  const b = o.branch;
  return b ? branchSurface(b, o.at, o.lane * 2.2) : 0;
}

// Match the ordinary bend's seal cooldown, including the passive upgrade.
function bendTrail(sim, leg, end) {
  const lane = (leg % 3) - 1;
  if (end - sim.lastSeal >= speedAt(end, sim.limited) * (SEAL_GAP - 0.8 * sim.powers.buff.seal)) {
    sim.lastSeal = end;
    sim.trail(lane, end - 2, 3, 2);
    sim.add('seal', lane, end + 5, 1.29);
    sim.trail(lane, end + 8, 4, 2);
  } else sim.trail(lane, end - 2, 7, 2);
}

export function buildBranch(sim, leg, start, end, scheduled = leg % 4 === 2) {
  if (!scheduled) return false;
  const speed = speedAt(end, sim.limited);
  const last = end - Math.max(8, 0.8 * speed);
  const interval = Math.max(8.6, 0.88 * speed);
  const lead = Math.max(9, 0.89 * speedAt(start, sim.limited));
  const gate = Math.min(start + Math.max(14, 1.38 * speed), last - 2 * interval - lead);
  if (gate < start + Math.max(9.4, 0.81 * speedAt(start, sim.limited))) return false;

  const zone = district(sim, start);
  const style = districts[zone];
  const first = gate + lead;
  const count = Math.min(5, 1 + Math.floor((last - first) / interval + 1e-6));
  const merge = end - Math.max(2.1, speed * 0.18);
  const ramp = Math.min(lead - 1.4, merge - last - 1.4);
  // The bazaar has low pendant lamps. The cistern deck clears its shallow water.
  const b = {
    leg,
    zone,
    start,
    gate,
    first,
    merge,
    end,
    ramp,
    kind: null,
    lift: 0,
    low: zone === 4 ? 0.42 : 0.13,
    high: zone === 0 ? 0.41 : zone === 4 ? 0.92 : 1.13,
    upper: zone === 0 ? 0.7 : zone === 4 ? 1.51 : zone === 2 || zone === 5 ? 1.32 : 2.12,
  };
  sim.branches.push(b);
  const add = (kind, lane, at, height = 1) =>
    sim.objects.push({ kind, lane, at, height, branch: b });
  const step = Math.min(2.35, 0.115 * speed);
  for (let i = 0; i < count; i++) {
    const at = first + ((last - first) * i) / (count - 1);
    const kind = [style.low, style.high, 'raider'][(i + Math.floor(leg / 4)) % 3];
    const move = action(kind);
    // All threats are on the map before the decision. The left landing is
    // always an escape, at the cost of abandoning the rich trail.
    add(kind, 1, at);
    add(i % 2 ? style.low : style.solid, 0, at);
    for (const j of [-3, 3]) add('coin', -1, at + j * step);
    for (let j = -2; j <= 2; j++) {
      const h = move === 'jump' ? 2.55 - 0.19 * j * j : move === 'slide' ? 0.56 : 1;
      add('coin', 1, at + j * step, h);
    }
    sim.row++;
  }
  bendTrail(sim, leg, end);
  return true;
}

function decide(sim, b) {
  // Use the requested lane, so even a last-moment swipe counts. Running
  // straight without activating the middle seal defaults to the lower path.
  b.kind = sim.lane === 1 ? 'risk' : b.armed ? 'secret' : 'safe';
  const withdraw = o => {
    o.taken = true;
    o.withdrawAt = sim.time;
  };
  for (const o of sim.objects) {
    if (o.branch !== b || o.taken || o.launched !== undefined) continue;
    if (o.kind === 'coin') {
      if (b.kind === 'secret') {
        // Weave the two preview trails into a single elevated string.
        o.lane = 0;
        o.height = 1;
      } else if (o.lane !== (b.kind === 'risk' ? 1 : -1)) withdraw(o);
    } else if (b.kind === 'secret' || (b.kind === 'safe' && o.lane === 0)) withdraw(o);
  }
  sim.emit('branch', { kind: b.kind });
}

export function stepBranches(sim, dt) {
  sim.branchHint = null;
  sim.branchHeight = 0;
  const at = sim.distance;
  while (sim.branches.length && sim.branches[0].end < at - 12) sim.branches.shift();
  for (const b of sim.branches) {
    if (at < b.start || at >= b.merge) continue;
    // A tap when the prompt appears can finish before the seal reaches the
    // runner. Remember it while the player stays on the middle approach.
    if (!b.kind) b.armed = sim.lane === 0 && (sim.spin > 0 || b.armed === true);
    if (at < b.gate) {
      sim.branchHint = b.armed ? hints.armed : hints.choose;
      return;
    }
    if (!b.kind) decide(sim, b);
    b.lift = smooth((at - b.gate) / (b.ramp * 0.85));
    sim.branchHeight = branchSurface(b, at, sim.x);
    // The HUD gives this message priority over its ordinary obstacle prompt.
    // Keep the first action visible and yield immediately on a lane change.
    if (at < b.gate + speedAt(b.gate, sim.limited) * 0.72) {
      if (b.kind === 'secret') sim.branchHint = hints.secret;
      if (b.kind === 'safe' && sim.lane !== 1) sim.branchHint = hints.safe;
      if (b.kind === 'risk' && sim.lane === 1) {
        const threat = sim.objects.find(
          (o) =>
            o.at === b.first &&
            o.lane === 1 &&
            o.kind !== 'coin' &&
            !o.taken &&
            o.launched === undefined,
        );
        if (threat) sim.branchHint = hints[action(threat.kind)];
      }
    }
    return;
  }
}
