import { cardArt } from './powers.js';
import art from '../model/gazap.jpg';
import { lang } from './lang.js';
const labels = {
  giant: [
    'Truva Modu',
    'Trojan Might',
    (n) => n + ' sn büyü ve engelleri ez.',
    (n) => 'Grow invincible for ' + n + ' s.',
  ],
  horse: [
    'Akıncı Atı',
    'Raider’s Steed',
    (n) => n + ' sn otomatik kaç ve akçeleri çek.',
    (n) => 'Auto-dodge and attract coins for ' + n + ' s.',
  ],
  march: [
    'Mehter Marşı',
    'Mehter March',
    (n) => n + ' sn süreyle zaman %30 yavaşlar. Akçe ve şan ×2.',
    (n) => 'Slow time by 30% for ' + n + ' s. Double coins and glory.',
  ],
  cannon: [
    'Şahi Topu',
    'Imperial Cannon',
    (n) => n + ' m boyunca kendi şeridini aç.',
    (n) => 'Clear your lane for ' + n + ' m.',
  ],
  arrows: [
    'Ok Yağmuru',
    'Arrow Storm',
    (n) => '6 salvoyla tüm düşmanları vur.' + (n > 1 ? ' Her biri +' + (n - 1) * 25 + ' şan.' : ''),
    (n) => 'Strike all foes in 6 volleys.' + (n > 1 ? ' +' + (n - 1) * 25 + ' glory each.' : ''),
  ],
  armor: [
    'Yeniçeri Zırhı',
    'Janissary Armour',
    (n) => 'Bu sefer için ' + n + ' ek can kazan.',
    (n) => 'Gain ' + n + ' lives for this run.',
  ],
  purse: [
    'Kese-i Hümayun',
    'Imperial Purse',
    (n) => n + ' sn tüm şeritlerden akçe çek.',
    (n) => 'Attract coins from every lane for ' + n + ' s.',
  ],
  reach: ['+25 cm hücum menzili', '+25 cm attack reach'],
  duration: ['Daha uzun dönüş', 'Longer spin'],
  seal: ['Daha sık mühür', 'More seals'],
  combo: ['Seri hücumda ek şan', 'Chain attack bonus'],
};
const el = (id) => document.getElementById(id);
export function draftUI(sim, activate, onOpen = () => {}) {
  const panel = el('draft'),
    bar = el('rage'),
    powers = el('activePowers');
  panel.style.setProperty('--cards', 'url("' + art + '")');
  const preload = new Image();
  preload.src = art;
  let last = null,
    language,
    age = 0;
  function choose(index) {
    if (!last || panel.hidden) return;
    sim.powers.choose(sim, index);
    panel.hidden = true;
    last = null;
    el('spin').inert = el('slap').inert = false;
    bar.inert = false;
    activate();
  }
  function render(offer) {
    const en = Number(lang === 'en');
    language = lang;
    el('draftTitle').textContent = en ? 'Choose your power' : 'Kudretini seç';
    el('rank').textContent = (en ? 'RAGE  ◆  RANK ' : 'GAZAP  ◆  KADEME ') + (1 + sim.powers.rank);
    el('draftHelp').textContent = en
      ? 'Press 1, 2 or 3 or tap a card. Bonuses last for the run.'
      : '1, 2, 3 tuşlarıyla veya dokunarak seç. Ek güçler sefer boyunca kalır.';
    if (document.body.classList.contains('using-pad'))
      el('draftHelp').textContent = en
        ? '← →  Choose    ·    A  Confirm'
        : '← →  Kart seç    ·    A  Onayla';
    el('cards').replaceChildren(
      ...offer.map(({ id, perk }, i) => {
        const n = cardArt.indexOf(id),
          b = document.createElement('button');
        b.type = 'button';
        b.dataset.id = id;
        b.innerHTML =
          '<div class="painting"><kbd>' +
          (i + 1) +
          '</kbd></div><strong>' +
          labels[id][en] +
          '</strong><span>' +
          labels[id][en + 2](sim.powers.value(id)) +
          '</span><small>' +
          (perk ? '✦ ' + labels[perk][en] : '') +
          '</small>';
        b.style.setProperty('--cx', ((20 + 315.5 * (n % 4)) / 986) * 100 + '%');
        b.style.setProperty('--cy', n < 4 ? '4.5%' : '95.5%');
        b.onclick = () => choose(i);
        return b;
      }),
    );
  }
  function frame(dt, playing) {
    const p = sim.powers;
    const offer = playing && !sim.dead ? p.choices : null;
    const en = Number(lang === 'en');
    if (offer !== last || lang !== language) {
      if (offer && offer !== last) onOpen();
      if (offer) render(offer);
      panel.hidden = !offer;
      if (offer && document.body.classList.contains('using-pad')) el('cards').firstElementChild?.focus();
      el('spin').inert = el('slap').inert = !!offer;
      bar.inert = !!offer;
      if (offer !== last) age = 0;
      last = offer;
      language = lang;
    }
    if (!playing) return 1;
    const rage = Math.min(5, p.rage);
    const status = (en ? 'RAGE ' : 'GAZAP ') + rage + '/5' + (p.lives ? '   ♥ ' + p.lives : '');
    if (bar.firstElementChild.textContent !== status) bar.firstElementChild.textContent = status;
    bar.style.setProperty('--filled', rage * 20 + '%');
    const active = Object.entries(p.timers)
      .map(([id, seconds]) => labels[id][en] + ' ' + Math.ceil(seconds) + (en ? 's' : ' sn'))
      .join(' · ');
    const rain = p.effects.find((f) => f.id === 'arrows');
    const statusText = rain
      ? [labels.arrows[en] + (rain.hits ? '  ×' + rain.hits : ''), active].filter(Boolean).join(' · ')
      : active;
    if (powers.textContent !== statusText) powers.textContent = statusText;
    if (!offer) return p.playbackRate(sim.time);
    age += dt;
    return Math.max(0, 1 - age / 0.42) ** 3 * 0.28;
  }
  return { frame, choose };
}
