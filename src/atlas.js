import { districtPainting } from './artwork.js';
import { lang, placeName } from './lang.js';
import { districts, FINISH, unlockMetres } from './journey.js';
import { grade } from './honours.js';
import { emblem } from './insignia-art.js';
import { badgeCount, gemColors, gemNames } from './insignia.js';

const tips = [
  [
    'Devrilen tezgâhtan atla. Seyyar satıcı yön değiştirince akçelerin izini sür.',
    'Jump the falling stall. Follow the coins as vendors change lanes.',
  ],
  [
    'Çöken iskeleden atla. Sallanan yükün altından kay.',
    'Leap over the collapsing pier. Slide under the swinging cargo.',
  ],
  [
    'Açılan çinili kapıdan geç. Kalkanlı muhafızı dönerek savur.',
    'Take the open tiled gate. Spin through shielded guards.',
  ],
  [
    'Çatı aralıklarını aş. İpteki çamaşırların altından kay.',
    'Jump the gaps between roofs. Slide under the laundry.',
  ],
  [
    'Suyun içindeki akçeleri izle. Dalga yükselirken zıpla.',
    'Follow the coins in the water. Jump as the wave rises.',
  ],
  [
    'Çitlerin açık bıraktığı yolu seç. Fazladan akçe için çiçekliğin üstünden atla.',
    'Follow the opening in the hedges or hop the planter for extra coins.',
  ],
  [
    'Muhafızlara karşı dön. Çivili kütüğün üzerinden atla.',
    'Spin past sentries. Jump over the spiked log.',
  ],
  [
    'Halatların arasında şerit değiştir. Bariyerin altından kay.',
    'Change lanes between the cables. Slide under the barrier.',
  ],
  [
    'Satıcının gittiği şeritten çık. Balık ağlarının altından kay.',
    'Avoid the moving vendor and slide under the fishing nets.',
  ],
  [
    'Yükselen iskele zincirlerini aş. Dalgayı gördüğünde zıpla.',
    'Clear the rising chains on the jetty and jump the waves.',
  ],
];
const tr = (a, b) => (lang === 'tr' ? a : b);
const num = (n) => n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
const two = (n) => String(n).padStart(2, '0');
const glyph = (id, tone) =>
  '<svg viewBox="0 0 48 48" style="--stone:' + tone + '" aria-hidden="true">' + emblem(id) + '</svg>';
function panel(id, width) {
  const source = districtPainting(id);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round((width * source.image.height) / source.image.width);
  canvas.getContext('2d').drawImage(source.image, 0, 0, width, canvas.height);
  canvas.style.objectPosition = 100 * source.focus + '% 50%';
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}
export function createAtlas({ book, report, locked, current, choose, dayScore }) {
  const button = document.getElementById('openAtlas');
  const toast = document.getElementById('badgeCue');
  const dialog = document.createElement('dialog');
  dialog.id = 'atlas';
  dialog.setAttribute('aria-labelledby', 'atlasHeading');
  dialog.innerHTML =
    '<div class="atlas-top"><h2 id="atlasHeading"></h2><span></span><button type="button">×</button></div><div class="atlas-content"><div class="atlas-grid"></div><section></section></div>';
  document.body.append(dialog);
  const grid = dialog.querySelector('.atlas-grid');
  const detail = dialog.querySelector('section');
  const close = dialog.querySelector('.atlas-top button');
  let active = 0;
  function translate() {
    const name = tr('Menzil Atlası', 'District Atlas');
    button.title = name + ' (M)';
    button.setAttribute('aria-label', button.title);
    close.setAttribute('aria-label', tr('Kapat', 'Close'));
    dialog.querySelector('h2').textContent = name;
  }
  function inspect(i) {
    active = i;
    Array.from(grid.children).forEach((el, k) => el.setAttribute('aria-pressed', String(i === k)));
    const e = book.pages[i],
      mask = e.mask;
    const daily = dayScore(i);
    const score = Math.max(report.best(i), e.score);
    const dist = report.best(i) ? FINISH : e.distance;
    const stars = report.best(i) ? grade(report.best(i)) : 0;
    const needs = locked(i) ? placeName(i - 1) + ' · ' + num(unlockMetres(i - 1)) + ' m' : '';
    const gems = gemNames
      .map(
        (pair, k) =>
          '<li class="' +
          (mask & (1 << k) ? 'found' : 'missing') +
          '">' +
          glyph(i, gemColors[k]) +
          '<span>' +
          pair[Number(lang === 'en')] +
          '</span></li>',
      )
      .join('');
    detail.innerHTML =
      '<div class="atlas-view"><div><small>' +
      tr('MENZİL', 'DISTRICT') +
      ' ' +
      two(i + 1) +
      ' · ' +
      num(FINISH) +
      ' m</small><h3>' +
      placeName(i) +
      '</h3></div></div>' +
      '<div class="atlas-record"><b>' +
      num(dist) +
      ' m</b><b>' +
      num(score) +
      ' ' +
      tr('şan', 'glory') +
      '</b><span>' +
      '★'.repeat(stars) +
      '<i>' +
      '★'.repeat(3 - stars) +
      '</i></span></div>' +
      '<p>' +
      tips[i][Number(lang === 'en')] +
      '</p>' +
      '<h4>' +
      tr('Menzil nişanları', 'District medals') +
      ' · ' +
      badgeCount(mask) +
      '/3</h4><ul>' +
      gems +
      '</ul>' +
      '<small>' +
      (mask === 7
        ? tr('Bu menzilin nişan takımı tamamlandı!', 'District collection complete!')
        : tr(
            'Viraj çıkışlarında nişanları topla. Her biri +5 akçe.',
            'Collect medals after bends. Each is worth 5 coins.',
          )) +
      '</small>' +
      '<div class="atlas-actions"><button type="button" id="atlasChoose">' +
      (needs ? tr('Açmak için ', 'Unlock via ') + needs : tr('Bu menzili seç', 'Select district')) +
      '</button>' +
      (needs
        ? ''
        : '<button type="button" id="atlasDaily">✦ ' +
          tr('Günün parkuru', 'Daily course') +
          (daily ? '<small>' + tr('Rekor ', 'Best ') + num(daily) + '</small>' : '') +
          '</button>') +
      '</div>';
    detail.firstElementChild.prepend(panel(i, 740));
    const confirm = detail.querySelector('button');
    confirm.disabled = locked(i);
    const today = detail.querySelector('#atlasDaily');
    if (today) {
      today.title = tr('Bugünün parkurunu koş', 'Run today’s course');
      today.onclick = () => {
        if (!locked(i)) {
          dialog.close();
          choose(i, true);
        }
      };
    }
    confirm.onclick = () => {
      if (!locked(i)) {
        dialog.close();
        choose(i);
      }
    };
  }
  function show() {
    if (
      dialog.open ||
      document.body.dataset.mode !== 'menu' ||
      !document.body.classList.contains('loaded')
    )
      return;
    translate();
    grid.replaceChildren();
    let total = 0;
    districts.forEach((_, i) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      const n = badgeCount(book.pages[i].mask);
      total += n;
      tile.className = locked(i) ? 'locked' : n === 3 ? 'complete' : '';
      tile.setAttribute(
        'aria-label',
        placeName(i) + ' · ' + n + '/3' + (locked(i) ? tr(' · Kilitli', ' · Locked') : ''),
      );
      tile.innerHTML =
        '<span>' +
        two(i + 1) +
        '</span><b>' +
        placeName(i) +
        '</b><i>' +
        (locked(i) ? '◇' : n === 3 ? '✦' : '') +
        '</i>';
      tile.prepend(panel(i, 270));
      tile.onclick = () => inspect(i);
      grid.append(tile);
    });
    dialog.querySelector('.atlas-top span').textContent = total + ' / 30 ' + tr('nişan', 'medals');
    inspect(current());
    dialog.showModal();
    grid.children[active].focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  dialog.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape' || evt.key === 'Tab') return;
    evt.stopPropagation();
    if (evt.code === 'KeyM') {
      dialog.close();
      return;
    }
    const command = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up' }[
      evt.key
    ];
    if (!command) return;
    evt.preventDefault();
    pad(command);
  });
  button.onclick = show;
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => button.blur());
  let last = '';
  function cue(s) {
    const found = s.lastBadge && s.time - s.lastBadge.at < 1.55 ? s.lastBadge : null;
    const next =
      !found &&
      s.objects.find(
        (o) =>
          o.kind === 'insignia' && !o.taken && o.at >= s.distance && o.at - s.distance < s.speed * 1.77,
      );
    const badge = found || next;
    const key = badge ? [s.startDistrict, badge.slot, !!found, lang].join(':') : '';
    if (key === last) return;
    last = key;
    toast.hidden = !badge;
    if (!badge) return;
    const name = gemNames[badge.slot][Number(lang === 'en')];
    const hint = found
      ? '+' + found.amount + ' ' + tr('akçe', 'coins')
      : [tr('Sol', 'Left'), tr('Orta', 'Centre'), tr('Sağ', 'Right')][next.lane + 1];
    toast.innerHTML =
      glyph(s.startDistrict, gemColors[badge.slot]) + '<span>' + name + ' · ' + hint + '</span>';
    toast.classList.toggle('collected', !!found);
  }
  function medals(s) {
    const strip = document.createElement('span');
    strip.setAttribute('aria-label', badgeCount(s.badges) + '/3 ' + tr('nişan', 'medals'));
    strip.innerHTML = gemColors
      .map(
        (color, i) =>
          '<i class="' +
          (s.badges & (1 << i) ? '' : 'missing') +
          '">' +
          glyph(s.startDistrict, color) +
          '</i>',
      )
      .join('');
    return strip;
  }
  function pad(cmd) {
    if (cmd === 'b') {
      dialog.close();
      return;
    }
    if (cmd === 'a') return detail.querySelector('#atlasChoose').click();
    if (cmd === 'y') return detail.querySelector('#atlasDaily')?.click();
    const cols = matchMedia('(max-width:690px) and (orientation:portrait)').matches ? 5 : 2;
    const delta = { left: -1, right: 1, down: cols, up: -cols }[cmd];
    if (delta) {
      inspect((active + delta + 10) % 10);
      grid.children[active].focus();
    }
  }
  return {
    show,
    translate,
    cue,
    medals,
    pad,
    get open() {
      return dialog.open;
    },
  };
}
