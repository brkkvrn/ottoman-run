// The three enamel colours have fixed identities. A different seed changes
// which bend carries the badge, never which slot it fills in the album.
const thresholds = [285, 880, 1470];
export const gemNames = [
  ['Firuze', 'Turquoise'],
  ['Yakut', 'Ruby'],
  ['Lacivert', 'Lapis'],
];
export const gemColors = ['#14cbbb', '#ec495e', '#618aff'];
export const badgeCount = (mask) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const reward = 5;
export function layInsignia(s, leg, end) {
  const slot = s.nextBadge;
  if (slot >= thresholds.length || end < thresholds[slot] || end + 17 >= s.finishAt - 30) return;
  // The 12 m tile and its coin tail end at +14. The next straight has
  // at least 12.5 m before a hazard. Leave all ordinary pickups in place.
  const lane = (leg % 3) - 1;
  s.objects.push({ kind: 'insignia', at: end + 17, lane, height: 1.28, slot });
  s.nextBadge++;
}
export function collectInsignia(s, o) {
  const bit = 1 << o.slot;
  if (s.badges & bit) return;
  s.badges |= bit;
  const amount = reward * (s.powers.timers.march ? 2 : 1);
  s.coins += amount;
  s.lastBadge = { slot: o.slot, at: s.time, amount };
  s.emit('insignia', o);
}

const clean = (n, max) => (Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0);
export function journal(test, store) {
  const key = test ? 'ottoman:atlas:test' : 'ottoman:atlas';
  let entries;
  try {
    store ??= globalThis.localStorage;
    entries = JSON.parse(store.getItem(key));
  } catch {}
  const pages = Array.from({ length: 10 }, (_, i) => {
    const e = entries?.[i];
    return { mask: clean(e?.mask, 7), distance: clean(e?.distance, 2000), score: clean(e?.score, 1e9) };
  });
  function record(s, saveRun = true) {
    const e = pages[s.startDistrict];
    if (!e) return;
    const mask = e.mask | s.badges;
    const distance = saveRun ? Math.max(e.distance, s.metres) : e.distance;
    const score = saveRun ? Math.max(e.score, s.score) : e.score;
    if (e.mask === mask && e.distance === distance && e.score === score) return;
    Object.assign(e, { mask, distance, score });
    try {
      store.setItem(key, JSON.stringify(pages));
    } catch {}
  }
  return { pages, record };
}
