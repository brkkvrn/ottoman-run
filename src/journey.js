// Rows are specified in metres along the centre line and shared by the
// simulation and the renderer. All heights are relative to the local floor.
export const districts = [
  { name: 'Kapalıçarşı', floor: 11, rise: 0, low: 'cart', high: 'rug', solid: 'spices', fog: 0xffb782 },
  {
    name: 'Haliç Tersanesi',
    floor: 8,
    rise: -1.24,
    low: 'barrel',
    high: 'cargo',
    solid: 'freight',
    fog: 0xffcd98,
  },
  {
    name: 'Çinili Avlu',
    floor: 9,
    rise: 1.7,
    low: 'coffer',
    high: 'portcullis',
    solid: 'fountain',
    fog: 0xffdda9,
  },
  {
    name: 'Galata Çatıları',
    floor: 10,
    rise: 2.15,
    low: 'tiles',
    high: 'laundry',
    solid: 'chimney',
    fog: 0xffb57b,
  },
  {
    name: 'Yerebatan Sarnıcı',
    dust: 0xc9d4d6,
    floor: 11,
    rise: -1.65,
    low: 'rubble',
    high: 'chain',
    solid: 'column',
    fog: 0x244659,
  },
  {
    name: 'Lale Bahçesi',
    dust: 0xf8d496,
    floor: 9,
    rise: 1.1,
    low: 'planter',
    high: 'trellis',
    solid: 'cypress',
    fog: 0xffc9a4,
  },
  {
    name: 'Suriçi',
    dust: 0xd9b28d,
    floor: 11,
    rise: 2.3,
    low: 'drum',
    high: 'portcullis',
    solid: 'cannon',
    fog: 0xffbf86,
  },
  {
    name: 'Boğaz Köprüsü',
    dust: 0xd1c9b9,
    floor: 11,
    rise: 1.38,
    low: 'crate',
    high: 'chain',
    solid: 'freight',
    fog: 0xffcea0,
  },
  {
    name: 'Galata Köprüsü',
    dust: 0xc6956b,
    floor: 8,
    rise: -0.84,
    low: 'barrel',
    high: 'cargo',
    solid: 'spices',
    fog: 0xffbd92,
  },
  {
    name: 'Kız Kulesi',
    dust: 0xe8dcc6,
    floor: 9,
    rise: 0.94,
    low: 'coffer',
    high: 'trellis',
    solid: 'column',
    fog: 0xffc7aa,
  },
];
// Use the selected pace for geometry, hazard timing and physics. Uncapped
// runs keep the original curve. MAX_SPEED is also the animation reference.
export const MAX_SPEED = 80 / 3.6;
export const speedAt = (d, limited = false) =>
  Math.min(limited ? MAX_SPEED : Infinity, 8 + 0.012 * d + 0.008 * Math.max(0, d - 150));
export const GAP_HALF = 1.54;
export const gapOnTile = (objects, start) => objects.some((o) => o.kind === 'gap' && o.at === start + 6);
// Ordered by district. Art and collision use the same identity and action.
export const landmarks = [
  'loom',
  'capstan',
  'rosette',
  'vane',
  'sluice',
  'garland',
  'pavise',
  'pulley',
  'catch',
  'beacon',
];
export const jumpables = [
  'capstan',
  'vane',
  'sluice',
  'pavise',
  'catch',
  'crate',
  'cart',
  'barrel',
  'coffer',
  'tiles',
  'rubble',
  'planter',
  'gap',
  'roller',
  'drum',
  'stall',
  'surge',
  'ridge',
  'ram',
  'hawser',
];
export const overhead = [
  'loom',
  'rosette',
  'garland',
  'pulley',
  'beacon',
  'awning',
  'rug',
  'cargo',
  'portcullis',
  'laundry',
  'chain',
  'trellis',
  'hoist',
  'net',
  'barrier',
];
export const pickup = (o) =>
  o.kind === 'coin' || o.kind === 'seal' || o.kind === 'palm' || o.kind === 'insignia';
export const breakable = (kind) => ['crate', 'coffer', 'freight', 'spices', 'cargo'].includes(kind);
export function action(kind) {
  if (kind === 'raider' || kind === 'sentinel') return 'spin';
  return jumpables.includes(kind) ? 'jump' : overhead.includes(kind) ? 'slide' : 'dodge';
}
export function chapter(route, d) {
  return (route.turns.findLast((t) => t.at + 12 <= d)?.id ?? -1) + 1;
}
// A run stays in the district it starts in, from the first stone to the
// last: the bends lead on through the same quarter.
export function district(sim, d) {
  return sim.startDistrict;
}
// Metres to run in a district to open the next one.
export const FINISH = 2000;
export const unlockMetres = (from) => Math.min(FINISH, 800 + 150 * Math.max(0, from));
// Two 12 m approaches per district, level deck in between.
export function elevation(sim, d) {
  const last = sim.route.turns.findLast((t) => t.at + 12 <= d);
  if (!last) return 0;
  const end = sim.route.turns.find((t) => t.id === last.id + 1)?.at ?? Infinity;
  const start = last.at + 12;
  return districts[district(sim, d)].rise * Math.max(0, Math.min(1, (d - start) / 12, (end - d) / 12));
}
// Settle before contact. Both the collision system and the model use this clock.
export function approach(o, d) {
  const time = (o.at - d) / speedAt(o.at, o.limited);
  const t = Math.min(1, Math.max(0, (1.72 - time) / 1.04));
  return t * t * (3 - 2 * t);
}
// Positive local Z swings towards the runner, decreasing course distance.
export function cargoAngle(o, time) {
  return 0.32 * Math.sin(time * 2.94 + o.at * 0.43 + o.lane * 1.12);
}
export function contactAt(o, time) {
  if (o.kind === 'cargo') return o.at + 1.15 * Math.sin(cargoAngle(o, time));
  if (o.kind === 'crate' || o.kind === 'coffer') return o.at - 0.14 * Math.sin(time * 3.1 + o.at * 0.71);
  return o.at;
}
// At contact all lateral mechanisms have settled in their final lane.
// Forward swings still shift the true impact point along the road.
export const guideSeconds = 1.32;
export function nextHazard(s) {
  let closest = null;
  let range = s.speed * guideSeconds;
  for (const o of s.objects) {
    if (o.taken || o.launched !== undefined || (!o.wide && o.lane !== s.lane) || pickup(o)) continue;
    const dz = contactAt(o, s.time) - s.distance;
    if (dz <= 0.3 || dz >= range) continue;
    closest = o;
    range = dz;
  }
  return closest;
}
export function laneAt(o, d) {
  if (o.kind === 'trolley' || o.kind === 'vendor') return o.lane * (2 * approach(o, d) - 1);
  if (o.kind === 'piston') return o.lane + o.passage * (1 - approach(o, d));
  return o.lane;
}
// Only the opening of a straight can contain a broken deck. The following
// rows are paired with it to give each district its own movement patterns.
const runs = [
  [
    ['vendor', 'stall', 'gate'],
    ['stall', 'weave', 'vendor'],
    ['ambush', 'vendor', 'jump'],
    ['gap', 'vendor', 'choice'],
  ],
  [
    ['gap', 'hoist', 'weave'],
    ['hoist', 'cross', 'roller'],
    ['gap', 'choice', 'hoist'],
    ['slalom', 'hoist', 'ambush'],
  ],
  [
    ['doors', 'guard', 'gate'],
    ['guard', 'doors', 'jump'],
    ['gate', 'guard', 'doors'],
    ['gap', 'doors', 'guard'],
  ],
  [
    ['gap', 'ridge', 'gate'],
    ['ridge', 'choice', 'gate'],
    ['gap', 'slide', 'ridge'],
    ['ambush', 'ridge', 'weave'],
  ],
  [
    ['surge', 'pillars', 'gate'],
    ['pillars', 'surge', 'weave'],
    ['gap', 'pillars', 'surge'],
    ['gate', 'pillars', 'ambush'],
  ],
  [
    ['fork', 'hedge', 'return'],
    ['hedge', 'return', 'fork'],
    ['fork', 'gate', 'hedge'],
    ['gap', 'fork', 'hedge'],
  ],
  [
    ['guard', 'ram', 'gate'],
    ['ambush', 'doors', 'ram'],
    ['gap', 'guard', 'slalom'],
    ['doors', 'gate', 'guard'],
  ],
  [
    ['cross', 'barrier', 'ambush'],
    ['gap', 'roller', 'cross'],
    ['gate', 'slalom', 'hoist'],
    ['roller', 'barrier', 'ambush'],
  ],
  [
    ['vendor', 'net', 'stall'],
    ['gap', 'surge', 'choice'],
    ['ambush', 'vendor', 'net'],
    ['hoist', 'choice', 'surge'],
  ],
  [
    ['surge', 'guard', 'hawser'],
    ['gap', 'pillars', 'gate'],
    ['guard', 'surge', 'ambush'],
    ['pillars', 'gate', 'hawser'],
  ],
];
// Seconds of running between two seals: three seals make a shield, so a
// shield takes at least half a minute to earn at any speed.
export const SEAL_GAP = 10;
export function buildLeg(sim, leg, start, end) {
  const zone = district(sim, start),
    style = districts[zone];
  const speed = speedAt(end, sim.limited);
  const pick = (a) => a[Math.floor(sim.rnd() * a.length)];
  const add = (kind, lane, at, options = {}) => sim.objects.push({ kind, lane, at, ...options });
  let gardenExit = leg % 2 ? -1 : 1;
  const row = (at, pattern) => {
    const side = pick([-1, 1]);
    let safe = pick([-1, 0, 1]),
      motion = 'dodge';
    const place = (kind, lane) => add(kind, lane, at);
    if (pattern === 'district') {
      // The arch or machine sits on the coin trail. There is always
      // another route around it, even without an attack available.
      safe = 0;
      const kind = landmarks[zone];
      motion = action(kind);
      place(kind, 0);
      place(style.solid, side);
    } else if (pattern === 'fork') {
      // Two genuine exits. The longer trail pays for jumping the flower bed.
      safe = gardenExit;
      add('hedge', 0, at, { fork: true });
      place('planter', -safe);
      for (let j = -3; j <= 3; j++)
        sim.add('coin', -safe, at + j * Math.min(1.6, speed * 0.14), 1 + 1.55 * (1 - (j * j) / 10));
    } else if (['hedge', 'return', 'doors', 'pillars'].includes(pattern)) {
      if (pattern === 'return') gardenExit *= -1;
      if (pattern === 'hedge' || pattern === 'return') safe = gardenExit;
      else safe = side;
      const kind = pattern === 'doors' ? 'shutter' : pattern === 'pillars' ? 'piston' : 'hedge';
      for (const lane of [-1, 0, 1]) if (lane !== safe) add(kind, lane, at, { passage: safe });
    } else if (pattern === 'guard') {
      safe = 0;
      motion = 'spin';
      place('sentinel', 0);
      place('fountain', side);
      place('coffer', -side);
    } else if (pattern === 'vendor') {
      safe = -side;
      place('vendor', side);
    } else if (pattern === 'stall') {
      safe = 0;
      motion = 'jump';
      place('stall', 0);
      place('spices', side);
    } else if (['surge', 'ridge', 'hoist', 'ram', 'hawser', 'net', 'barrier'].includes(pattern)) {
      safe = 0;
      motion = action(pattern);
      add(pattern, 0, at, { wide: true });
    } else if (pattern === 'ambush') {
      safe = 0;
      motion = 'spin';
      place('raider', 0);
      place('raider', side);
      place(style.low, -side);
    } else if (pattern === 'slalom') {
      safe = side;
      place('cannon', 0);
      place('raider', -side);
    } else if (pattern === 'gap' || pattern === 'roller' || pattern === 'gate') {
      motion = pattern === 'gate' ? 'slide' : 'jump';
      safe = 0;
      if (pattern === 'gate' && style.high === 'cargo') {
        for (const lane of [-1, 0, 1]) place('cargo', lane);
      } else if (pattern === 'gap') {
        add('gap', 0, at, {
          wide: true,
          skin: zone === 3 ? 'collapse' : [1, 8, 9].includes(zone) ? 'pontoon' : 'gap',
        });
      } else add(pattern === 'gate' ? style.high : pattern, 0, at, { wide: true });
    } else if (pattern === 'cross') {
      safe = -side;
      place('trolley', side);
    } else if (pattern === 'choice') {
      safe = side;
      place(style.solid, 0);
      place(leg > 1 && leg % 2 ? 'drum' : style.low, side);
      place(style.high, -side);
      motion = 'jump';
    } else if (pattern === 'jump' || pattern === 'slide') {
      safe = 0;
      motion = pattern;
      place(motion === 'jump' ? style.low : style.high, 0);
      place(style.solid, side);
    } else {
      if (pattern === 'weave') safe = side;
      for (const l of [-1, 0, 1])
        if (l !== safe) place(l === 0 ? style.solid : pick([style.low, style.solid, style.high]), l);
    }
    // Add a raider on the unused flank. Leave the marked route untouched.
    if (pattern !== 'district' && (leg >= 2 || zone !== 0)) {
      const occupied = sim.objects.filter((o) => o.at === at && !pickup(o));
      if (!occupied.some((o) => o.wide || action(o.kind) === 'spin')) {
        const free = [side, -side, 0].find((l) => l !== safe && !occupied.some((o) => o.lane === l));
        if (free !== undefined) place('raider', free);
      }
    }
    const spacing = Math.min(2.7, speed * 0.22);
    for (let j = -2; j <= 2; j++) {
      const h = motion === 'jump' ? 1 + 1.55 * (1 - (j * j) / 5) : motion === 'slide' ? 0.56 : 1;
      sim.add('coin', safe, at + j * spacing, zone === 4 && motion !== 'jump' ? 0.26 : h);
    }
    sim.row++;
  };
  if (leg === 0 && zone === 0) {
    sim.trail(0, 4, 8, 2.1);
    for (const l of [-1, 1]) add('raider', l, 14);
    sim.row++;
    row(26, 'stall');
    for (const l of [-1, 1]) add(l === 1 ? 'cannon' : 'drum', l, 33.5);
    sim.row++;
    row(41, 'gate');
    add(style.solid, 0, 56);
    add(style.low, 1, 56);
    sim.trail(-1, 52.4, 5, 1.8);
    sim.row++;
  } else if (leg === 0) {
    // A lookout on the quay and in the cistern leaves the centre path open.
    if (zone === 1 || zone === 4) {
      add('raider', 1, 9);
      sim.row++;
    }
    const starts = [
      null,
      ['gap', 'hoist', 'choice', 'gate'],
      ['doors', 'guard', 'gate', 'jump'],
      ['gap', 'slide', 'ridge', 'choice'],
      ['surge', 'pillars', 'gate', 'choice'],
      ['fork', 'hedge', 'return', 'gate'],
      ['guard', 'ram', 'doors', 'ambush'],
      ['cross', 'barrier', 'roller', 'ambush'],
      ['vendor', 'stall', 'net', 'choice'],
      ['surge', 'pillars', 'guard', 'hawser'],
    ];
    if (zone === 4)
      for (let j = 0; j < 5; j++) {
        sim.add('coin', 0, 4 + j * 1.9, 0.26);
        sim.add('coin', -1, 4 + j * 1.9, 0.25);
        sim.add('coin', 1, 4 + j * 1.9, 0.25);
      }
    else sim.trail(0, 4, 5, 1.9);
    starts[zone].forEach((type, i) => row(18 + i * 13, type));
    if (zone === 5) {
      const lookout = sim.objects.find((o) => o.at === 31 && o.kind === 'hedge' && o.lane === 0);
      lookout.kind = 'raider';
      delete lookout.passage;
    }
  } else {
    const intro = zone === 0 && leg === 1;
    // Deal each sequence once before reshuffling. A new hand must not
    // start on the sequence that just ended.
    let sequence = ['vendor'];
    if (!intro) {
      if (!sim.sequences.length) sim.sequences = [...runs[zone]];
      sequence = pick(sim.sequences.filter((pattern) => pattern !== sim.lastSequence));
      sim.sequences.splice(sim.sequences.indexOf(sequence), 1);
      sim.lastSequence = sequence;
    }
    const group = pick([
      ['weave', 'jump', 'gate', 'ambush'],
      ['cross', 'ambush', 'weave', 'gate'],
      ['choice', 'roller', 'cross', 'ambush'],
      ['ambush', 'slalom', 'choice', 'slide'],
    ]);
    const first =
      intro || sequence[0] === 'gap'
        ? start + 18 + 12 * Math.max(0, Math.ceil((speed * 1.24 - 18) / 12))
        : start + Math.max(12.5, speed * 1.26);
    const last = end - Math.max(8, speed * 0.8);
    const interval = intro ? Math.max(8.6, speed * 0.94) : Math.max(8.2, speed * 0.88);
    let at = first,
      i = 0;
    const count = Math.max(1, 1 + Math.floor((last - first) / interval));
    if (!intro && count >= 4 && !sequence.includes('guard') && !sequence.includes('ambush')) {
      sequence = [sequence[0], 'ambush', ...sequence.slice(1)];
    }
    const stride = Math.min(interval * 1.13, (last - first) / Math.max(1, count - 1));
    while (i < count) {
      const type =
        !intro && i === sequence.length && leg % 2
          ? 'ambush'
          : (sequence[i] ?? group[(i - sequence.length) % group.length]);
      // Keep gaps on their original tile and preserve the deal order.
      const exhibit = leg >= 4 && leg % 4 === 0 && i === (sequence[0] === 'gap' ? 1 : 0);
      row(at, exhibit ? 'district' : type);
      at += stride;
      i++;
    }
  }
  // A seal at a bend, but at most one every SEAL_GAP seconds of running.
  // Bends come round faster as the speed climbs; one seal per bend would
  // hand out a fresh shield every few seconds and let the runner smash
  // through everything. Leave recovery time after a forced action.
  const sealLane = leg === 0 ? 0 : (leg % 3) - 1;
  if (end - sim.lastSeal >= speedAt(end, sim.limited) * (SEAL_GAP - 0.8 * sim.powers.buff.seal)) {
    sim.lastSeal = end;
    sim.trail(sealLane, end - 2, 3, 2);
    add('seal', sealLane, end + 5, { height: 1.29 });
    sim.trail(sealLane, end + 8, 4, 2);
  } else sim.trail(sealLane, end - 2, 7, 2);
}
