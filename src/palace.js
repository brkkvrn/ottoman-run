import { treasury } from './treasury.js';
import { lang } from './lang.js';
import { createCareer } from './career.js';
import { createBedesten } from './bedesten.js';

const $ = (id) => document.getElementById(id);
const tr = (a, b) => (lang === 'tr' ? a : b);
const skies = [
  ['dawn', 'Gün doğumu', 'Dawn', '#7c5a96', '#ffcc8e', '#513959', 30],
  ['noon', 'Öğle', 'Noon', '#2382be', '#c9f6ff', '#2e6472', 11],
  ['sunset', 'Gün batımı', 'Sunset', '#b33d57', '#ffbb5b', '#542638', 34],
  ['night', 'Mehtap', 'Moonlight', '#131441', '#586da6', '#100e2b', 13],
  ['rain', 'Yağmur', 'Rain', '#152e58', '#73b4ba', '#112539', 19],
  ['snow', 'Kar', 'Snow', '#6094bb', '#ecfaff', '#4f7294', 14],
  ['fog', 'Sis', 'Fog', '#897884', '#f5caa6', '#795f67', 18],
];
const icons = {
  shop: '<path d="M4 12v9h16v-9M8 21v-6h5v6m3-5h1M2 9l3-6h14l3 6M2 9q2 6 5 1 2.5 4 5 0 2.5 4 5 0 3 5 5-1ZM7 10l2-7m8 7-2-7m-3 7V3"/>',
  career:
    '<path d="M6 4h13q4 0 3 5h-4M5 18V6q0-2 2-2m11 3v12q0 2-2 2H5q-3 0-3-4h9m-3-9h7m-7 4h4"/><circle cx="15" cy="15" r="2.8"/><path d="M13 17v5l2-2 2 2v-5"/>',
  sky: '<path d="M2 16h20M4 19h16M8 22h8M6 16a6 6 0 0112 0M12 2v4M3 6l3 3m12 0 3-3M1 12l2 1m20-1-2 1"/>',
};
const icon = (id) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
  icons[id] +
  '</svg>';

// Miniatures use the same skyline at seven hours and weather conditions.
function miniature([id, , , top, light, stone, y]) {
  const moon = id === 'night';
  const lights = moon || id === 'rain' || id === 'sunset';
  let detail = '';
  for (let i = 1; i < 38; i++) {
    const x = (i * 43) % 120,
      h = (i * i * 13) % 57;
    if (id === 'snow' || moon)
      detail +=
        '<circle cx="' +
        x +
        '" cy="' +
        h +
        '" r="' +
        (id === 'snow' ? 1 : 0.42) +
        '" fill="#fff8db" opacity=".84"/>';
    if (id === 'rain') detail += '<path d="M' + x + ' ' + h + 'l-3 7" stroke="#b7f8ff" opacity=".54"/>';
  }
  const city =
    '<path d="M0 60V46h8v-7l6-5 6 5v5h10V28l2-11 2 11v11h5a14 14 0 0128 0h5V23l2-11 2 11v21h8V33l4-5 4 5v7h7v-4l7-5 7 5v6h7v18zM53 21l2 6h-4z"/>';
  const grad = 'skylight-' + id;
  return `<svg viewBox="0 0 120 60" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient x2="0" y2="1" id="${grad}"><stop stop-color="${top}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
    <rect width="120" height="60" fill="url(#${grad})"/>
    <circle cx="92" cy="${y}" r="8" fill="#fff4be" opacity="${id === 'rain' || id === 'fog' ? 0.24 : 0.98}"/>
    ${moon ? '<circle cx="96" cy="11" r="7" fill="#242652"/>' : ''}
    <g fill="${stone}" opacity=".44" transform="translate(24 13) scale(.84)">${city}</g>
    <g fill="${stone}">${city}</g><path d="M11 41h6m27-2h19m40 1h7" stroke="${lights ? '#ffce73' : light}" stroke-dasharray="2 2" stroke-width="4" opacity=".8"/>
    ${detail}<path stroke="${light}" opacity="${id === 'fog' ? 0.62 : 0.34}" stroke-width="${id === 'fog' ? 6 : 1}" d="M0 49h87m-67 5h98M68 42h55"/>
    </svg>`;
}
export function createPalace({ pose, testMode, sim, audio, commerce = null }) {
  const dock = $('palace'),
    sky = $('skyPanel');
  let weather = 'sunset',
    panel = '',
    previous;
  try {
    const saved = localStorage.getItem('ottoman:weather');
    if (skies.some(([key]) => key === saved)) weather = saved;
  } catch {}
  function close() {
    if (!panel) return;
    const key = panel;
    panel = '';
    if (key === 'shop') shop.hide();
    if (key === 'career') career.hide();
    if (sky.open) sky.close();
    pose.yaw = previous;
    delete document.body.dataset.panel;
    for (const el of [dock, $('menu'), document.querySelector('header')]) el.inert = false;
    refresh();
    $('open-' + key).focus({ preventScroll: true });
  }
  const career = createCareer({ close, lang: () => lang, testMode, audio });
  const wallet = treasury(career.wallet, testMode ? null : commerce);
  const shop = createBedesten({
    root: pose.root,
    fx: pose.fx,
    pose,
    wallet,
    close,
    lang: () => lang,
    testMode,
    audio,
  });
  function refresh() {
    sim.weather = weather;
    audio.voiceRate = shop.voice();
    const titles = {
      shop: tr('Bedesten', 'Bazaar'),
      career: tr('Fermanlar', 'Decrees'),
      sky: tr('Hava', 'Weather'),
    };
    const labels = {
      shop:
        wallet.balance().toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US') +
        tr(' akçe', ' coins'),
      career: career.rank().title,
      sky: skies.find(([key]) => key === weather)[lang === 'tr' ? 1 : 2],
    };
    for (const key of Object.keys(icons)) {
      $('open-' + key).innerHTML =
        icon(key) + '<span>' + titles[key] + '<small>' + labels[key] + '</small></span>';
    }
  }
  function chooseSky() {
    $('skyTitle').textContent = tr('İstanbul semaları', 'Istanbul skies');
    $('skyClose').setAttribute('aria-label', tr('Kapat', 'Close'));
    $('skyOptions').replaceChildren(
      ...skies.map((item) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.sky = item[0];
        b.setAttribute('aria-pressed', String(weather === item[0]));
        b.innerHTML = miniature(item) + '<span>' + item[lang === 'tr' ? 1 : 2] + '</span>';
        b.onclick = () => {
          weather = item[0];
          try {
            localStorage.setItem('ottoman:weather', weather);
          } catch {}
          close();
        };
        return b;
      }),
    );
    sky.showModal();
    sky.querySelector('[aria-pressed=true]').focus();
  }
  sky.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  sky.onclick = (e) => {
    if (e.target === sky) close();
  };
  $('skyClose').onclick = close;
  for (const key of Object.keys(icons))
    $('open-' + key).onclick = () => {
      if (panel || document.body.dataset.mode !== 'menu') return;
      previous = pose.yaw;
      pose.yaw = 0;
      document.body.dataset.panel = panel = key;
      for (const el of [dock, $('menu'), document.querySelector('header')]) el.inert = true;
      if (key === 'sky') chooseSky();
      if (key === 'shop') shop.open();
      if (key === 'career') career.open();
    };
  refresh();
  return {
    get panel() {
      return panel;
    },
    close,
    refresh,
    shop,
    career,
  };
}
