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
    floor: 11,
    rise: -1.65,
    low: 'rubble',
    high: 'chain',
    solid: 'column',
    fog: 0x244659,
  },
  {
    name: 'Lale Bahçesi',
    floor: 9,
    rise: 1.1,
    low: 'planter',
    high: 'trellis',
    solid: 'cypress',
    fog: 0xffc9a4,
  },
];
// No top speed: the run keeps accelerating for as long as the runner
// survives. MAX_SPEED is only the reference where his sprint posture,
// the dust and the camera widening reach their full extent.
export const MAX_SPEED = 80 / 3.6;
export const speedAt = (d) => 8 + 0.012 * d + 0.008 * Math.max(0, d - 150);
export const jumpables = [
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
];
export const overhead = ['awning', 'rug', 'cargo', 'portcullis', 'laundry', 'chain', 'trellis'];
export const pickup = (o) => o.kind === 'coin' || o.kind === 'seal';
export const breakable = (kind) => ['crate', 'coffer', 'freight', 'spices', 'cargo'].includes(kind);
export function action(kind) {
  if (kind === 'raider') return 'spin';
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
export const UNLOCK_METRES = 800;
// Two 12 m approaches per district, level deck in between.
export function elevation(sim, d) {
  const last = sim.route.turns.findLast((t) => t.at + 12 <= d);
  if (!last) return 0;
  const end = sim.route.turns.find((t) => t.id === last.id + 1)?.at ?? Infinity;
  const start = last.at + 12;
  return districts[district(sim, d)].rise * Math.max(0, Math.min(1, (d - start) / 12, (end - d) / 12));
}
export const laneAt = (o, d) => {
  // A loaded trolley crosses two lanes, locking into the marked lane before contact.
  if (o.kind !== 'trolley') return o.lane;
  const t = Math.min(1, Math.max(0, (o.at - d - 4) / 14));
  return o.lane * (1 - 2 * t * t * (3 - 2 * t));
};
// Seconds of running between two seals: three seals make a shield, so a
// shield takes at least half a minute to earn at any speed.
export const SEAL_GAP = 10;
export function buildLeg(sim, leg, start, end) {
  const zone = district(sim, start),
    style = districts[zone];
  const speed = speedAt(end);
  const pick = (a) => a[Math.floor(sim.rnd() * a.length)];
  const add = (kind, lane, at, options = {}) => sim.objects.push({ kind, lane, at, ...options });
  const row = (at, pattern) => {
    const side = pick([-1, 1]);
    let safe = pick([-1, 0, 1]),
      motion = 'dodge';
    const place = (kind, lane) => add(kind, lane, at);
    if (pattern === 'ambush') {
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
    const spacing = Math.min(2.7, speed * 0.22);
    for (let j = -2; j <= 2; j++) {
      const h = motion === 'jump' ? 1 + 1.55 * (1 - (j * j) / 5) : motion === 'slide' ? 0.56 : 1;
      sim.add('coin', safe, at + j * spacing, h);
    }
    sim.row++;
  };
  if (leg === 0 && zone === 0) {
    sim.trail(0, 4, 8, 2.1);
    for (const l of [-1, 1]) add('raider', l, 14);
    sim.row++;
    row(26, 'jump');
    for (const l of [-1, 1]) add(l === 1 ? 'cannon' : 'drum', l, 33.5);
    sim.row++;
    row(41, 'gate');
    add(style.solid, 0, 56);
    add(style.low, 1, 56);
    sim.trail(-1, 52.4, 5, 1.8);
    sim.row++;
  } else if (leg === 0) {
    const starts = [
      null,
      ['gap', 'cross', 'choice', 'gate'],
      ['gate', 'choice', 'weave', 'jump'],
      ['gap', 'slide', 'choice', 'roller'],
      ['roller', 'gate', 'cross', 'choice'],
      ['choice', 'weave', 'gate', 'jump'],
    ];
    sim.trail(0, 4, 5, 1.9);
    starts[zone].forEach((type, i) => row(18 + i * 13, type));
  } else {
    const signature = ['cross', 'gap', 'gate', 'gap', 'roller', 'choice'][zone];
    const opening = leg < 6 ? signature : pick([signature, 'gap', 'ambush', 'slalom', 'roller']);
    const group = pick([
      ['weave', 'jump', 'gate', 'ambush'],
      ['cross', 'ambush', 'weave', 'gate'],
      ['choice', 'roller', 'cross', 'ambush'],
      ['ambush', 'slalom', 'choice', 'slide'],
    ]);
    const first = start + 18;
    if (speed <= 11.5) {
      // A clear centre lane lets the runner exit the curve without
      // a blind dodge. The guards only occupy the two outer lanes.
      for (const l of [-1, 1]) add('raider', l, start + 7);
      sim.row++;
    }
    const last = end - Math.max(8, speed * 0.69);
    const interval = Math.max(8.6, speed * 0.94);
    // At very high speed the spacing outgrows the straight. Keep one row in
    // the middle of it rather than leaving the straight empty.
    let at = last < first ? (start + end) / 2 : first,
      i = 0;
    const count = Math.max(1, 1 + Math.floor((last - first) / interval));
    const stride = Math.min(interval * 1.13, (last - first) / Math.max(1, count - 1));
    while (i < count) {
      const type = i === 0 ? opening : group[(i - 1) % group.length];
      row(at, type);
      at += stride;
      i++;
    }
  }
  // A seal at a bend, but at most one every SEAL_GAP seconds of running.
  // Bends come round faster as the speed climbs; one seal per bend would
  // hand out a fresh shield every few seconds and let the runner smash
  // through everything. Leave recovery time after a forced action.
  const sealLane = leg === 0 ? 0 : (leg % 3) - 1;
  if (end - sim.lastSeal >= speedAt(end) * SEAL_GAP) {
    sim.lastSeal = end;
    sim.trail(sealLane, end - 2, 3, 2);
    add('seal', sealLane, end + 5, { height: 1.29 });
    sim.trail(sealLane, end + 8, 4, 2);
  } else sim.trail(sealLane, end - 2, 7, 2);
}
