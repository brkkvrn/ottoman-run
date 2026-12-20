// Interface text in Turkish and English. Voice lines stay Turkish in both.
// The choice is kept in local storage; a first visit follows the browser.
const text = {
  tr: {
    loading: 'Oyun yükleniyor',
    stage: 'Pala Rıza’nın İstanbul seferi',
    best: 'EN İYİ SEFER',
    score: 'ŞAN',
    coins: 'AKÇE',
    speed: 'SÜRAT',
    kmh: 'km/sa',
    distance: 'MESAFE',
    soundOff: 'Sesi kapat',
    soundOn: 'Sesi aç',
    musicOff: 'Musikiyi sustur',
    musicOn: 'Musikiyi çal',
    fullscreen: 'Tam ekran',
    leaveFullscreen: 'Tam ekrandan çık',
    pause: 'Mola ver',
    spin: 'Dönerek hücum et (F)',
    prev: 'Önceki menzil',
    next: 'Sonraki menzil',
    start: 'Sefere Çık',
    again: 'Yeniden Sefere Çık',
    resume: 'Sefere Devam',
    back: 'Otağa Dön',
    paused: 'Mola Vakti',
    finished: 'Menzile Varıldı',
    onward: 'Sonraki Menzil',
    ended: 'Sefer Yarım Kaldı',
    keyLane: 'Yol değiştir',
    keyJump: 'Atla',
    keySlide: 'Kay',
    keySpin: 'Hücum',
    language: 'Dil: Türkçe. İngilizceye geç',
    error:
      'Sefer başlayamadı. WebGL 2 destekleyen bir tarayıcıda donanım hızlandırmayı açıp sayfayı yenile.',
    place: (n, of) => 'MENZİL ' + n + ' / ' + of,
    locked: (m) => 'KİLİTLİ · ÖNCEKİ MENZİLDE ' + m + ' M KOŞ',
    opened: (name) => '★ ' + name.toLocaleUpperCase('tr-TR') + ' AÇILDI',
    seals: (n) => '✦ MÜHÜR  ' + n + ' / 3',
    shield: '◆ KALKAN',
    saved: 'KALKAN KURTARDI',
    guideGap: '↑  GEDİK  ·  ATLA',
    guideCrate: 'SANDIĞI KIR',
    guideSpin: 'HÜCUM',
    guideJump: 'ATLA',
    guideSlide: 'KAY',
    guideDodge: '↔  YOL DEĞİŞTİR',
    guideFork: '↔  YOLUNU SEÇ',
    guideLeft: 'SOLA GEÇ',
    guideRight: 'SAĞA GEÇ',
    guideRoof: '↑  ÇATI · ATLA',
    guidePier: '↑  İSKELE · ATLA',
    guideWater: '↑  DALGA · ATLA',
    guideHoist: '↓  YÜK · KAY',
    guideGuard: 'MUHAFIZA VUR',
    turnRight: 'SAĞ DÖNEMEÇ',
    turnLeft: 'SOL DÖNEMEÇ',
    tipGap: 'Yolda gedik var! Kırmızı çizgiye varmadan atla.',
    tipCrate: 'Yolunu kesen sandığı F veya ↻ ile parçala.',
    tipSpin: 'Hasmın yolunu kesti! Yaklaşınca F veya ↻ ile hücum et.',
    tipJump: 'Yiğidim, alçak engelin üzerinden atla!',
    tipSlide: 'Başını eğ yiğidim, engelin altından kay!',
    tipDodge: 'Yolun kesildi! Sağdan ya da soldan geç.',
    loadStart: 'Oyun indiriliyor',
    loadHero: 'Pala Rıza kuşanıyor',
    loadRaiders: 'Hasımlar pusuya yatıyor',
    loadLamps: 'Kandiller yakılıyor',
    loadBanners: 'Sancaklar asılıyor',
    loadDone: 'Sefer hazır',
    loadRoads: 'Yollar',
    loadSounds: 'Sesler akort ediliyor',
    building: (n) => n + ' kuruluyor',
    districts: [
      'Kapalıçarşı',
      'Haliç Tersanesi',
      'Çinili Avlu',
      'Galata Çatıları',
      'Yerebatan Sarnıcı',
      'Lale Bahçesi',
      'Suriçi',
      'Boğaz Köprüsü',
      'Galata Köprüsü',
      'Kız Kulesi',
    ],
  },
  en: {
    loading: 'Loading the game',
    stage: 'Pala Rıza’s Istanbul run',
    best: 'BEST RUN',
    score: 'GLORY',
    coins: 'COINS',
    speed: 'SPEED',
    kmh: 'km/h',
    distance: 'DISTANCE',
    soundOff: 'Mute sound',
    soundOn: 'Turn sound on',
    musicOff: 'Mute music',
    musicOn: 'Play music',
    fullscreen: 'Full screen',
    leaveFullscreen: 'Leave full screen',
    pause: 'Pause',
    spin: 'Spin attack (F)',
    prev: 'Previous district',
    next: 'Next district',
    start: 'Start Run',
    again: 'Run Again',
    resume: 'Resume',
    back: 'Back to Camp',
    paused: 'Taking a Break',
    finished: 'District Complete',
    onward: 'Next District',
    ended: 'Run Cut Short',
    keyLane: 'Change lane',
    keyJump: 'Jump',
    keySlide: 'Slide',
    keySpin: 'Attack',
    language: 'Language: English. Switch to Turkish',
    error:
      'The run could not start. Turn on hardware acceleration in a browser with WebGL 2 and reload the page.',
    place: (n, of) => 'DISTRICT ' + n + ' / ' + of,
    locked: (m) => 'LOCKED · RUN ' + m + ' M IN THE PREVIOUS ONE',
    opened: (name) => '★ ' + name.toUpperCase() + ' UNLOCKED',
    seals: (n) => '✦ SEALS  ' + n + ' / 3',
    shield: '◆ SHIELD',
    saved: 'SHIELD SAVED YOU',
    guideGap: '↑  GAP  ·  JUMP',
    guideCrate: 'BREAK THE CRATE',
    guideSpin: 'ATTACK',
    guideJump: 'JUMP',
    guideSlide: 'SLIDE',
    guideDodge: '↔  CHANGE LANE',
    guideFork: '↔  CHOOSE A PATH',
    guideLeft: 'MOVE LEFT',
    guideRight: 'MOVE RIGHT',
    guideRoof: '↑  ROOF · JUMP',
    guidePier: '↑  PIER · JUMP',
    guideWater: '↑  WAVE · JUMP',
    guideHoist: '↓  LOAD · SLIDE',
    guideGuard: 'HIT THE GUARD',
    turnRight: 'RIGHT TURN',
    turnLeft: 'LEFT TURN',
    tipGap: 'Watch the gap! Jump before the red line.',
    tipCrate: 'Smash the crate in your way with F or ↻.',
    tipSpin: 'An enemy blocked your way! Attack with F or ↻ as you close in.',
    tipJump: 'Jump over the low obstacle, brave one!',
    tipSlide: 'Duck, brave one, and slide under the obstacle!',
    tipDodge: 'Your way is blocked! Go round it on the left or right.',
    loadStart: 'Downloading the game',
    loadHero: 'Pala Rıza gears up',
    loadRaiders: 'Enemies lie in ambush',
    loadLamps: 'Lighting the lamps',
    loadBanners: 'Hanging the banners',
    loadDone: 'Ready to run',
    loadRoads: 'Roads',
    loadSounds: 'Tuning the instruments',
    building: (n) => 'Building ' + n,
    districts: [
      'Grand Bazaar',
      'Golden Horn Shipyard',
      'Tiled Courtyard',
      'Galata Rooftops',
      'Basilica Cistern',
      'Tulip Garden',
      'City Walls',
      'Bosphorus Bridge',
      'Galata Bridge',
      'Maiden’s Tower',
    ],
  },
};
function first() {
  try {
    const saved = localStorage.getItem('ottoman:lang');
    if (saved === 'tr' || saved === 'en') return saved;
  } catch {}
  return /^tr\b/i.test(navigator.language || 'tr') ? 'tr' : 'en';
}
export let lang = first();
export const t = (key, ...args) => {
  const v = text[lang][key];
  return typeof v === 'function' ? v(...args) : v;
};
export const placeName = (id) => text[lang].districts[id];
export function setLang(next) {
  lang = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem('ottoman:lang', next);
  } catch {}
}
// Fill every element marked data-text with its text, and every element
// marked data-label with its accessible name.
export function applyText() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  for (const el of document.querySelectorAll('[data-label]')) {
    el.setAttribute('aria-label', t(el.dataset.label));
    if (el.hasAttribute('title')) el.title = t(el.dataset.label);
  }
}
