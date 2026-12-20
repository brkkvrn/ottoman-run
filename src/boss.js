import { action, districts, SEAL_GAP, speedAt } from './journey.js';

// A round pairs the district's signature attack with an opening to counter.
// The boss is not a raider in objects: arrows and the giant can clear the
// approach but never award hits, rage or a chest for killing a proxy.
const roster = [
  ['Kara Bezirgân', 'Black Merchant', 'stall', 'Tezgâh', 'Stall'],
  ['Korsan Reis', 'Pirate Captain', 'cannon', 'Gülle', 'Cannonball'],
  ['Asi Silahtar', 'Rebel Swordbearer', 'chain', 'Kılıç', 'Blade'],
  ['Gölge Hırsızı', 'Shadow Thief', 'ridge', 'Çatı', 'Rooftop'],
  ['Medusa Muhafızı', 'Medusa Guard', 'surge', 'Taş dalga', 'Stone wave'],
  ['Deli Bostancı', 'Mad Gardener', 'hedge', 'Diken', 'Thorns'],
  ['Gülleci Pehlivan', 'Cannonball Wrestler', 'ram', 'Kütük', 'Log'],
  ['Fırtına Beyi', 'Storm Bey', 'barrier', 'Rüzgâr', 'Gust'],
  ['Kanca Kemal', 'Kemal the Hook', 'net', 'Ağ', 'Net'],
  ['Denizler Hâkimi', 'Lord of the Seas', 'surge', 'Dalga', 'Wave'],
];
const lanes = [-1, 0, 1];
const trLane = ['Sol', 'Orta', 'Sağ'];
const enLane = ['Left', 'Centre', 'Right'];
const interval = 1000;
const laneWidth = 2.2;

export function resetBoss(sim) {
  sim.nextBossAt = interval;
  sim.bossQueue = [];
  sim.boss = sim.bossHud = null;
}

function addRow(sim, fight, at) {
  const i = fight.rows.length;
  const counter = i % 2 === 1;
  const lane = i < 2 ? fight.side : i < 4 ? 0 : -fight.side;
  const kind = counter ? districts[fight.zone].solid : fight.kind;
  const move = action(kind);
  const hazards = [];
  function add(l, wide = false) {
    const o = { kind, lane: l, at, wide };
    hazards.push(o);
    sim.objects.push(o);
  }
  // One flank remains open on counters. Missing the timing loses a hit,
  // not the run. Leave the target itself clear for the player's spin.
  if (counter) add(lane ? -lane : -fight.side);
  else if (fight.zone === 0 || move === 'dodge') {
    for (const l of lanes) if (l !== lane) add(l);
  } else add(0, true);
  const row = { at, counter, lane, hazards };
  if (counter) {
    row.tr = trLane[lane + 1] + ' · Hazırlan';
    row.en = enLane[lane + 1] + ' · Get ready';
    row.hitTr = trLane[lane + 1] + ' · ↻ Hücum!';
    row.hitEn = enLane[lane + 1] + ' · ↻ Spin!';
  } else {
    row.tr = fight.attackTr + ' · ' + trLane[lane + 1];
    row.en = fight.attackEn + ' · ' + enLane[lane + 1];
    if (hazards[0].wide) {
      row.tr = fight.attackTr + (move === 'slide' ? ' · ↓' : ' · ↑');
      row.en = fight.attackEn + (move === 'slide' ? ' · ↓' : ' · ↑');
      row.hitTr = fight.attackTr + (move === 'slide' ? ' · ↓ Kay!' : ' · ↑ Atla!');
      row.hitEn = fight.attackEn + (move === 'slide' ? ' · ↓ Slide!' : ' · ↑ Jump!');
    }
  }
  fight.rows.push(row);
  const height = !hazards[0].wide ? 1 : move === 'slide' ? 0.55 : 2.5;
  for (let j = -2; j <= 2; j++)
    sim.add('coin', lane, at + 2.6 * j, height > 1 ? height - 0.3 * j * j : height);
  sim.row++;
}

export function buildBoss(sim, leg, start, end) {
  const speed = speedAt(end);
  const first = start + 1.26 * speed;
  const last = end - 0.9 * speed;
  if (last - first < 1.9 * speed) return false;
  let fight = sim.bossQueue.at(-1);
  if (!fight || fight.rows.length === 6) {
    if (start < sim.nextBossAt) return false;
    const zone = sim.startDistrict;
    const [tr, en, kind, attackTr, attackEn] = roster[zone];
    const km = Math.floor(start / interval);
    fight = {
      zone,
      leg,
      start,
      kind,
      attackTr,
      attackEn,
      side: (zone + Math.max(1, km)) % 2 ? -1 : 1,
      coins: 50 + 10 * Math.min(5, Math.max(0, km - 1)),
      hud: { tr, en, hp: 3, max: 3, hintTr: '', hintEn: '' },
      rows: [],
      index: 0,
    };
    sim.bossQueue.push(fight);
    // At extreme speeds a bend may skip several kilometre markers.
    sim.nextBossAt = (km + 1) * interval;
  }
  const stride = (last - first) / 2;
  for (let i = 0; i < 3; i++) addRow(sim, fight, first + i * stride);
  // Replacing buildLeg must not delay a seal that is due at the bend.
  const exit = (leg % 3) - 1;
  if (end - sim.lastSeal >= speed * (SEAL_GAP - 0.8 * sim.powers.buff.seal)) {
    sim.lastSeal = end;
    sim.trail(exit, end - 2, 3, 2);
    sim.add('seal', exit, end + 5, 1.29);
    sim.trail(exit, end + 8, 4, 2);
  } else sim.trail(exit, end - 2, 7, 2);
  fight.end = end;
  return true;
}

function hint(hud, tr, en) {
  hud.hintTr = tr;
  hud.hintEn = en;
}

export function stepBoss(sim, dt) {
  const fight = sim.bossQueue[0];
  if (!fight || sim.distance < fight.start) return;
  const { hud, rows } = fight;
  sim.boss = fight;
  sim.bossHud = hud;
  if (fight.finished !== undefined) {
    if (sim.time - fight.finished >= 1.05) {
      sim.bossQueue.shift();
      sim.boss = sim.bossHud = null;
    }
    return;
  }
  const row = rows[fight.index];
  if (!row) {
    hint(hud, 'Takibi sürdür', 'Keep chasing');
    return;
  }
  const dz = row.at - sim.distance;
  const eta = dz / sim.speed;
  if (fight.index === 3 && eta > 1.4) hint(hud, 'Takibi sürdür', 'Keep chasing');
  else if (!row.counter && row.hazards.every((o) => o.taken)) hint(hud, 'Yol açık', 'Path clear');
  else if (row.hitTr && eta <= 0.57) hint(hud, row.hitTr, row.hitEn);
  else hint(hud, row.tr, row.en);

  // Use the same body position, reach and height as a normal strike.
  // Holding through multiple rows still requires lining up at each opening.
  const hit =
    row.counter &&
    sim.spin > 0 &&
    sim.y < 1.25 &&
    Math.abs(sim.x - row.lane * laneWidth) < laneWidth / 2 &&
    sim.struckRow !== row.at &&
    dz <= 1.88 + 0.25 * sim.powers.buff.reach + (sim.reachBonus ?? 0) &&
    dz >= -sim.speed * dt;
  if (hit) {
    sim.struckRow = row.at;
    hud.hp--;
    fight.hit = sim.time;
    sim.emit('bossHit', {});
  } else if (dz > 0) return;
  row.passed = sim.time;
  fight.index++;
  if (fight.index !== 6) return;
  fight.finished = sim.time;
  if (hud.hp === 0) {
    sim.coins += fight.coins;
    hint(hud, 'Sandık · +' + fight.coins + ' akçe', 'Chest · +' + fight.coins + ' coins');
    sim.emit('bossWin', { name: hud.tr, coins: fight.coins });
  } else hint(hud, 'Elinden kaçtı!', 'Got away!');
}
