import { lang, placeName } from './lang.js';

export const goals = [0, 8500, 12500];
export const grade = (score) => goals.filter((min) => score >= min).length;
const star = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path fill="#7e3515" stroke="#351322" stroke-width="4" d="M50 7 64 35 95 39 72 62 78 94 50 79 22 94 28 62 5 39 36 35Z"/>
  <path stroke="#ffeb99" stroke-width="3" fill="url(#brassHud)" d="M50 4 64 32 95 36 72 59 78 90 50 75 22 90 28 59 5 36 36 32Z"/>
  <path fill="#fffacf" d="M50 4V51L36 32ZM5 36 50 51 28 59ZM22 90 50 51 50 75Z"/>
  <path fill="#ffae1f" d="M50 51 64 32 95 36ZM50 51 72 59 78 90Z"/>
  <path fill="#9a3a12" opacity=".48" d="M50 51 50 75 78 90ZM50 51 95 36 72 59Z"/>
</svg>`;
const icons = [
  '<path d="m4 26 8-22h8l8 22h-9l-1-6h-4l-1 6z"/><path fill="#623022" d="M15 6h2v5h-2zm0 7h2v5h-2z"/>',
  '<use href="#goldMark"/>',
  '<path d="M2 3 12 8 27 25 24 28 7 13ZM30 3 26 13 21 18 17 14 21 9ZM5 25 12 16 16 20 8 28Z"/><path stroke="currentColor" stroke-width="3" d="M17 26 26 17M6 17 15 26"/>',
  '<path fill="none" stroke="currentColor" stroke-width="3" d="M5 6H27V27H5ZM5 6 27 27M5 27 27 6"/>',
  '<use href="#sunMark"/>',
];
export function honours(test) {
  const key = test ? 'ottoman:stars:test' : 'ottoman:stars';
  let personal = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) personal = saved;
  } catch {}
  const best = (id) => (Number.isSafeInteger(personal[id]) && personal[id] > 0 ? personal[id] : 0);
  function save(sim) {
    const id = sim.startDistrict;
    if (!sim.completed || sim.score <= best(id)) return;
    personal[id] = sim.score;
    try {
      localStorage.setItem(key, JSON.stringify(personal));
    } catch {}
  }
  function draw(s) {
    const en = lang === 'en',
      n = (x) => x.toLocaleString(en ? 'en-US' : 'tr-TR');
    const stars = grade(s.score);
    const labels = en
      ? ['Distance', 'Coins', 'Foes defeated', 'Obstacles broken', 'Power bonus']
      : ['Mesafe', 'Toplanan akçe', 'Savrulan eşkıya', 'Kırılan engel', 'Kudret bonusu'];
    const counts = [
      n(s.metres) + ' m',
      n(s.coins) + ' × 25',
      n(s.defeated) + ' × 100',
      n(s.smashed) + ' × 50',
      '',
    ];
    const goal =
      stars === 3
        ? en
          ? 'Three stars'
          : 'Üç yıldız tam!'
        : en
          ? 'Next star at ' + n(goals[stars]) + ' glory'
          : 'Sonraki yıldız için ' + n(goals[stars]) + ' şan';
    const results = document.getElementById('victory');
    results.innerHTML = `
      <div class="hon-award">
        <div class="hon-stars" role="img" aria-label="${stars} / 3 ${en ? 'stars' : 'yıldız'}">
          ${goals.map((threshold, i) => '<span class="' + (i < stars ? 'earned' : 'empty') + '">' + star + '</span>').join('')}
        </div>
        <div class="hon-ribbon">${placeName(s.startDistrict)}</div>
        <div class="hon-total"><svg><use href="#sunMark"/></svg><strong>${n(s.score)}</strong>${en ? 'GLORY' : 'ŞAN'}</div>
        <div class="hon-target">${goal}</div>
      </div>
      <div class="hon-book">
        ${s.tally
          .map(
            (
              pts,
              i,
            ) => `<div class="hon-row"><svg viewBox="0 0 32 32" aria-hidden="true">${icons[i]}</svg>
          <span>${labels[i]}</span><small>${counts[i]}</small><b>+${n(pts)}</b></div>`,
          )
          .join('')}
        <div class="hon-purse"><svg><use href="#goldMark"/></svg>${en ? 'Coins earned' : 'Keseye giren akçe'}<b>+${n(s.coins)}</b></div>
      </div>`;
  }
  return {
    best,
    save,
    draw,
    badge(id) {
      return best(id) ? '  ·  ' + '★'.repeat(grade(best(id))) : '';
    },
  };
}
