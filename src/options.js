import { lang, setLang } from './lang.js';

const key = 'ottoman:options';
const defaults = {
  music: 100,
  voice: 100,
  effects: 100,
  ambience: 100,
  enabled: true,
  musicEnabled: true,
  quality: 'auto',
  swipe: 'normal',
  shake: true,
  guides: true,
  limited: false,
  leftHand: false,
};
export const preferences = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem(key));
  for (const [name, value] of Object.entries(defaults)) {
    const v = saved?.[name];
    if (typeof v !== typeof value) continue;
    if (typeof v === 'number' && (!Number.isFinite(v) || v < 0 || v > 100)) continue;
    if (name === 'quality' && !['auto', 'high', 'eco'].includes(v)) continue;
    if (name === 'swipe' && !['short', 'normal', 'long'].includes(v)) continue;
    preferences[name] = v;
  }
} catch {}

export function createOptions({ audio, mode, pause, blocked, resize, language, sound }) {
  const trigger = document.getElementById('optionsBtn');
  const menu = document.createElement('dialog');
  menu.id = 'options';
  menu.setAttribute('aria-labelledby', 'optionTitle');
  const names = {
    optionTitle: ['Ayarlar', 'Settings'],
    enabled: ['Oyun sesi', 'Game audio'],
    musicEnabled: ['Musiki', 'Music'],
    music: ['Müzik', 'Music'],
    voice: ['Konuşmalar', 'Voices'],
    effects: ['Efektler', 'Effects'],
    ambience: ['Çevre', 'Ambience'],
    quality: ['Görüntü', 'Graphics'],
    high: ['En yüksek', 'Highest'],
    eco: ['Pil tasarrufu', 'Battery saver'],
    auto: ['Otomatik', 'Automatic'],
    shake: ['Ekran sarsıntısı', 'Camera shake'],
    guides: ['Engel ipuçları', 'Obstacle hints'],
    limited: ['80 km/sa sınırı', '80 km/h limit'],
    leftHand: ['Sol el', 'Left-handed'],
    swipe: ['Parmak kaydırma mesafesi', 'Swipe distance'],
    short: ['Kısa', 'Short'],
    normal: ['Normal', 'Normal'],
    long: ['Uzun', 'Long'],
    nextRun: ['Sonraki seferden itibaren', 'Applies from the next run'],
    language: ['Dil', 'Language'],
    reset: ['Varsayılanlar', 'Defaults'],
    done: ['Tamam', 'Done'],
  };
  const levels = ['music', 'voice', 'effects', 'ambience'];
  const toggle = (k) =>
    '<label><input type="checkbox" id="op-' + k + '"><span data-option="' + k + '"></span></label>';
  const row = (k) =>
    '<label class="op-slider"><span data-option="' +
    k +
    '"></span><input id="op-' +
    k +
    '" type="range" min="0" max="100" step="1"><output></output></label>';
  menu.innerHTML = `
    <h2 id="optionTitle" data-option="optionTitle"></h2>
    <div class="op-row">${toggle('enabled')}${toggle('musicEnabled')}</div>
    ${levels.map(row).join('')}
    <div class="op-row op-other">${toggle('shake')}${toggle('guides')}</div>
    <div class="op-row">
     <label><span data-option="language"></span><select id="op-language"><option value="tr">Türkçe</option><option value="en">English</option></select></label>
     <label><span data-option="quality"></span><select id="op-quality"><option value="auto" data-option="auto"></option><option value="high" data-option="high"></option><option value="eco" data-option="eco"></option></select></label>
    </div>
    <div class="op-row op-controls"><div>${toggle('limited')}<small data-option="nextRun"></small></div>${toggle('leftHand')}</div>
    <div class="op-row op-swipe"><label><span data-option="swipe"></span><select id="op-swipe"><option value="short" data-option="short"></option><option value="normal" data-option="normal"></option><option value="long" data-option="long"></option></select></label></div>
    <div class="op-row op-buttons"><button id="op-reset" data-option="reset"></button><button id="op-done" data-option="done"></button></div>`;
  document.body.append(menu);
  const input = (k) => menu.querySelector('#op-' + k);
  const save = () => {
    preferences.enabled = audio.enabled;
    preferences.musicEnabled = audio.musicEnabled;
    try {
      localStorage.setItem(key, JSON.stringify(preferences));
    } catch {}
  };
  function translate() {
    const en = Number(lang === 'en');
    trigger.title = names.optionTitle[en];
    trigger.setAttribute('aria-label', trigger.title);
    for (const node of menu.querySelectorAll('[data-option]'))
      node.textContent = names[node.dataset.option][en];
    input('language').value = lang;
  }
  function handedness() {
    document.body.classList.toggle('left-hand', preferences.leftHand);
  }
  handedness();
  function sync() {
    handedness();
    for (const k of levels) {
      input(k).value = preferences[k];
      input(k).nextElementSibling.value = preferences[k] + '%';
    }
    for (const k of ['enabled', 'musicEnabled', 'shake', 'guides', 'limited', 'leftHand'])
      input(k).checked = preferences[k];
    input('quality').value = preferences.quality;
    input('swipe').value = preferences.swipe;
  }
  let resume = false;
  trigger.onclick = () => {
    if (blocked()) return;
    resume = mode() === 'play';
    if (resume) pause();
    save();
    sync();
    translate();
    menu.showModal();
    input('done').focus({ preventScroll: true });
    menu.scrollTop = 0;
  };
  menu.onclose = () => {
    if (resume && mode() === 'pause' && !document.hidden && document.hasFocus()) pause();
    resume = false;
    trigger.blur();
  };
  input('done').onclick = () => {
    // close() restores focus before the asynchronous close event. An
    // immediate Enter should start the run, not reopen the settings.
    menu.close();
    trigger.blur();
  };
  input('reset').onclick = () => {
    Object.assign(preferences, defaults);
    audio.musicEnabled = true;
    audio.setLevels(preferences);
    sound(true);
    sync();
    resize();
  };
  input('language').onchange = (e) => {
    setLang(e.target.value);
    language();
  };
  for (const k of [
    'shake',
    'guides',
    'quality',
    'enabled',
    'musicEnabled',
    'limited',
    'leftHand',
    'swipe',
  ])
    input(k).onchange = (e) => {
      if (k === 'enabled') sound(e.target.checked);
      else if (k === 'musicEnabled') {
        audio.musicEnabled = e.target.checked;
        if (audio.musicEnabled && !audio.enabled) sound(true);
        else audio.music(mode());
        audio.indicate();
      } else {
        preferences[k] = k === 'quality' || k === 'swipe' ? e.target.value : e.target.checked;
        if (k === 'quality') resize();
      }
      save();
      sync();
    };
  for (const k of levels) {
    input(k).oninput = (e) => {
      const v = Number(e.target.value);
      preferences[k] = v;
      input(k).nextElementSibling.value = v + '%';
      audio.setLevels({ [k]: v });
      if (k === 'music' && audio.enabled && audio.musicEnabled && !audio.silenced) {
        const song = mode() === 'menu' ? audio.lobby : audio.track;
        if (song && !song.paused) {
          clearInterval(song.fade);
          song.volume = audio.musicLevel();
        }
      }
      save();
    };
    input(k).onchange = () => {
      audio.wake();
      if (!audio.enabled || !preferences[k]) return;
      if (k === 'voice') audio.shout('sample');
      else if (k === 'effects') audio.play('coin');
    };
  }
  return {
    save,
    translate,
    get open() {
      return menu.open;
    },
  };
}
