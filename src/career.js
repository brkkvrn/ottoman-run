// Career glory is the sum of run scores, independent of the spendable purse.
const grades = [
  [0, 'Acemi', 'Recruit'],
  [5000, 'Nefer', 'Soldier'],
  [15000, 'Çavuş', 'Sergeant'],
  [35000, 'Bölükbaşı', 'Captain'],
  [75000, 'Ağa', 'Agha'],
  [150000, 'Bey', 'Bey'],
  [300000, 'Paşa', 'Pasha'],
  [600000, 'Serdar', 'Commander'],
];

// One order per category. The date selects the same four on every reload.
const orders = [
  [
    ['defeated', 30, 160, '30 düşman yen', 'Defeat 30 enemies'],
    ['smash', 12, 120, '12 engel parçala', 'Smash 12 obstacles'],
    ['clear', 1, 200, 'Bir menzili tamamla', 'Complete a district'],
  ],
  [
    ['coins', 500, 220, '500 akçe topla', 'Collect 500 coins'],
    ['seal', 6, 120, '6 mühür topla', 'Collect 6 seals'],
  ],
  [
    ['clean', 1500, 300, 'Tek seferde çarpmadan 1.500 m koş', 'Run 1,500 m in one run without a hit'],
    ['metres', 3000, 180, 'Toplam 3.000 m koş', 'Run a total of 3,000 m'],
    ['branch', 3, 130, '3 yol ayrımında yolunu seç', 'Choose a path at 3 forks'],
  ],
  [
    ['power', 3, 150, '3 farklı Gazap gücü kullan', 'Use 3 different Rage powers'],
    ['stunt', 5, 150, '5 özel hareket yap', 'Perform 5 stunts'],
  ],
];

function draw(day) {
  let seed = Math.imul(day ^ (day >>> 16), 0x45d9f3b);
  seed ^= seed >>> 16;
  return orders.map((group) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return group[Math.floor((seed / 4294967296) * group.length)];
  });
}

function calendar(time) {
  const date = new Date(time);
  const day = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  date.setHours(24, 0, 0, 0);
  return { day, midnight: date.getTime() };
}

const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
const add = (a, b) => Math.min(Number.MAX_SAFE_INTEGER, a + b);
const metres = (sim) => count(Math.floor(sim.metres ?? sim.distance));

// Separate from the DOM so the runner, date changes and purchases can be tested together.
export function createCareerStore({ testMode = false, now = Date.now, storage, announce } = {}) {
  const key = testMode ? 'ottoman:career:test' : 'ottoman:career';
  const initial = testMode ? 1500 : 0;
  let day, midnight;
  let record = { balance: initial, glory: 0 };
  let run;
  try {
    storage ??= globalThis.localStorage;
  } catch {
    storage = null;
  }

  function read() {
    if (!storage) return;
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      storage = null;
      return;
    }
    if (!raw) return;
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      return;
    }
    if (!saved || saved.version !== 1) return;
    record = {
      balance: count(saved.balance),
      glory: count(saved.glory),
      badge: count(saved.badge),
      day: count(saved.day) <= 99991231 ? count(saved.day) : 0,
      progress: {},
      claimed: [],
      powers: [],
    };
    for (const [id, goal] of draw(record.day)) {
      record.progress[id] = Math.min(goal, count(saved.progress?.[id]));
      if (Array.isArray(saved.claimed) && saved.claimed.includes(id)) record.claimed.push(id);
    }
    if (Array.isArray(saved.powers))
      record.powers = [...new Set(saved.powers.filter((p) => typeof p === 'string' && p))].slice(0, 3);
  }

  function save() {
    try {
      storage?.setItem(key, JSON.stringify({ version: 1, ...record }));
    } catch {
      // Do not read stale disk state over subsequent in-memory purchases.
      storage = null;
    }
  }

  function refresh() {
    read();
    ({ day, midnight } = calendar(now()));
    // A clock adjustment must not reopen yesterday's claimed orders.
    day = Math.max(day, record.day || 0);
    if (record.day !== day) {
      Object.assign(record, { day, progress: {}, powers: [], claimed: [] });
      save();
    }
  }
  refresh();

  const wallet = {
    balance: () => record.balance,
    spend(n) {
      if (!count(n)) return false;
      read();
      if (record.balance < n) return false;
      record.balance -= n;
      save();
      return true;
    },
  };

  const level = () => grades.findLastIndex(([threshold]) => record.glory >= threshold) + 1;
  function snapshot() {
    refresh();
    const current = level();
    return {
      day,
      midnight,
      level: current,
      badge: record.badge && record.badge <= current ? record.badge : current,
      glory: record.glory,
      balance: record.balance,
      tasks: draw(day).map(([id, goal, reward, tr, en]) => ({
        id,
        goal,
        reward,
        tr,
        en,
        value: record.progress[id] || 0,
        claimed: record.claimed.includes(id),
      })),
    };
  }

  function wear(n) {
    read();
    if (!count(n) || n > level()) return false;
    // Selecting the current insignia also resumes automatic upgrades.
    record.badge = n === level() ? 0 : n;
    save();
    return true;
  }

  function claim(date, id) {
    refresh();
    const task = draw(day).find(([name]) => name === id);
    if (date !== day || !task || record.progress[id] !== task[1] || record.claimed.includes(id))
      return false;
    record.claimed.push(id);
    record.balance = add(record.balance, task[2]);
    save();
    announce?.('careerReward');
    return true;
  }

  // Watch only unfinished orders. Crossing a threshold saves immediately so
  // the spoken announcement and its durable progress always agree.
  function watch() {
    run.nextRank = (grades[level()]?.[0] ?? Infinity) - record.glory + run.score;
    run.targets = [];
    for (const [id, goal] of draw(day)) {
      const remaining = goal - (record.progress[id] || 0);
      if (remaining <= 0) continue;
      const target = id === 'clean' ? goal : (run[id] || 0) + remaining;
      run.targets.push({ id, target });
    }
  }

  function reached(sim, distance) {
    if (sim.score >= run.nextRank) return true;
    for (const { id, target } of run.targets) {
      const value =
        id === 'clean'
          ? run.clean
          : id === 'power'
            ? run.powers.size
            : id === 'metres'
              ? distance
              : id === 'coins' || id === 'defeated'
                ? sim[id]
                : run.events[id];
      if (value >= target) return true;
    }
    return false;
  }

  function start(sim) {
    refresh();
    run = {
      sim,
      day,
      nextSave: now() + 5000,
      hit: false,
      clean: 0,
      origin: 0,
      lastDistance: 0,
      lastCoins: 0,
      lastDefeated: 0,
      coins: 0,
      defeated: 0,
      metres: 0,
      score: 0,
      events: {},
      powers: new Set(),
    };
    watch();
  }

  // Only settle the differences since the last checkpoint. Coins include the
  // Mehter multiplier, and a power may defeat several enemies in a single step.
  function settle(sim) {
    refresh();
    const totals = {
      coins: count(sim.coins),
      defeated: count(sim.defeated),
      metres: metres(sim),
      score: count(sim.score),
    };
    const gains = run.events;
    for (const id of Object.keys(totals)) {
      gains[id] = Math.max(0, totals[id] - run[id]);
      run[id] += gains[id];
    }
    const previousLevel = level();
    record.balance = add(record.balance, gains.coins);
    record.glory = add(record.glory, gains.score);
    if (day !== run.day) {
      // Only the delta since the last frame belongs to the new day.
      run.day = day;
      run.origin = run.lastDistance;
      run.clean = run.hit ? 0 : Math.max(0, run.metres - run.origin);
      run.powers.clear();
      for (const id of Object.keys(gains)) gains[id] = 0;
      gains.coins = Math.max(0, run.coins - run.lastCoins);
      gains.defeated = Math.max(0, run.defeated - run.lastDefeated);
      gains.metres = Math.max(0, run.metres - run.origin);
    }
    let completed = false,
      allDone = true;
    for (const [id, goal] of draw(day)) {
      const old = record.progress[id] || 0;
      let next = old + (gains[id] || 0);
      if (id === 'clean') next = Math.max(old, run.clean);
      if (id === 'power') {
        record.powers = [...new Set([...record.powers, ...run.powers])].slice(0, goal);
        next = record.powers.length;
      }
      record.progress[id] = Math.min(goal, next);
      if (next < goal) allDone = false;
      else if (old < goal) completed = true;
    }
    run.events = {};
    run.powers.clear();
    run.nextSave = now() + 5000;
    save();
    watch();
    if (completed) announce?.(allDone ? 'careerAll' : 'careerDecree');
    if (level() > previousLevel) announce?.(level() === grades.length ? 'careerSerdar' : 'careerRank');
  }

  function tick(sim) {
    if (!run || run.sim !== sim) return;
    const distance = metres(sim);
    if (!run.hit) run.clean = Math.max(run.clean, distance - run.origin);
    const time = now();
    const checkpoint = time >= midnight || time >= run.nextSave || reached(sim, distance);
    if (checkpoint) settle(sim);
    run.lastDistance = distance;
    run.lastCoins = count(sim.coins);
    run.lastDefeated = count(sim.defeated);
    return checkpoint;
  }

  function event(type, obj, sim) {
    if (!run || run.sim !== sim) return;
    if (type === 'finish') type = 'clear';
    if (type === 'power' && obj === 'slap') return;
    if (now() >= midnight) settle(sim);
    if (type === 'save' || type === 'hit') {
      tick(sim);
      run.hit = true;
    } else if (type === 'power') {
      const id = typeof obj === 'string' ? obj : obj?.id;
      if (typeof id === 'string' && id && !record.powers.includes(id)) run.powers.add(id);
    } else if (['seal', 'smash', 'clear', 'branch', 'stunt'].includes(type)) {
      run.events[type] = (run.events[type] || 0) + 1;
    }
  }

  function finish(sim) {
    if (!run || run.sim !== sim) return;
    if (!tick(sim)) settle(sim);
    run = null;
  }

  return { wallet, level, start, tick, event, finish, snapshot, claim, wear };
}

// Gilt cloisonné pins. Each rank has its own enamel, silhouette and central device.
const devices = [
  [
    '#188578',
    'M50 27Q38 45 50 53Q62 45 50 27M30 34Q31 60 47 60V74H53V60Q69 60 70 34Q60 52 50 55Q40 52 30 34',
  ],
  ['#366eae', 'M50 24L70 33Q70 61 50 75Q30 61 30 33ZM50 32V66Q62 56 63 38Z'],
  ['#b43c31', 'M29 41L50 26L71 41V51L50 37L29 51ZM29 60L50 45L71 60V70L50 56L29 70Z'],
  [
    '#71409c',
    'M36 28H42V73H36ZM44 29Q54 22 63 29T77 29L71 41L77 52Q68 58 60 53T44 53ZM51 34Q42 44 55 49Q60 50 64 45Q50 46 56 33Z',
  ],
  [
    '#148197',
    'M50 23L57 39L75 35L64 50L75 65L57 61L50 77L43 61L25 65L36 50L25 35L43 39ZM50 39L41 50L50 61L59 50Z',
  ],
  [
    '#b54a21',
    'M25 29Q32 46 50 53L67 30L75 27L73 36L55 56L62 63L67 58L71 62L59 75L54 71L58 67L50 61L41 68L46 72L41 76L29 63L33 59L38 64L45 57Q28 46 25 29',
  ],
  [
    '#147756',
    'M61 29A24 24 0 1 0 61 71A21 21 0 0 1 61 29M62 37L66 46L76 47L68 53L70 63L62 57L54 63L56 53L48 47L58 46Z',
  ],
  ['#9f173c', 'M24 37L40 48L50 27L60 48L76 37L68 60H32ZM33 64H67V70H33ZM50 44L45 51L50 57L55 51Z'],
];

function star(points, inner, outer) {
  return Array.from({ length: 2 * points }, (_, i) => {
    const a = (Math.PI * i) / points,
      r = i % 2 ? inner : outer;
    return Math.round(50 + Math.sin(a) * r) + ',' + Math.round(50 - Math.cos(a) * r);
  }).join(' ');
}

function engraving() {
  return `<svg aria-hidden="true" class="cr-defs" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="cr-gilt" x2=".42" y2="1">
      <stop stop-color="#fffde2"/><stop offset=".24" stop-color="#ffdf7c"/>
      <stop offset=".5" stop-color="#dc8829"/><stop offset=".74" stop-color="#fff1aa"/>
      <stop offset="1" stop-color="#b65e18"/>
    </linearGradient>
    <radialGradient id="cr-glaze" cx=".4" cy=".27" r=".76">
      <stop stop-color="#fff5ba" stop-opacity=".37"/><stop offset=".45" stop-opacity="0"/>
      <stop offset="1" stop-color="#170323" stop-opacity=".76"/>
    </radialGradient>
    <symbol id="cr-akce" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="47" fill="url(#cr-gilt)" stroke="#823812" stroke-width="5"/>
      <circle cx="50" cy="50" r="36" fill="#db8220" stroke="#fff198" stroke-width="5" stroke-dasharray="5 4"/>
      <path fill="#fff5b0" d="M65 23A29 29 0 1 0 65 77A27 27 0 0 1 65 23M65 32L69 46L82 50L69 54L65 68L61 54L48 50L61 46Z"/>
    </symbol>
    ${devices
      .map(
        ([color, path], i) => `<symbol id="cr-pin-${i}" viewBox="0 0 100 100">
      <polygon fill="url(#cr-gilt)" stroke="#51200f" stroke-width="2" points="${star(8 + i, 39, 49)}"/>
      <circle cx="50" cy="50" r="39" fill="#713319" stroke="#ffeaa1" stroke-width="2"/>
      <circle cx="50" cy="50" r="36" fill="${color}" stroke="url(#cr-gilt)" stroke-dasharray="3 4" stroke-width="4"/>
      <circle cx="50" cy="50" r="32" fill="url(#cr-glaze)" stroke="url(#cr-gilt)" stroke-width="2"/>
      <path fill="url(#cr-gilt)" stroke="#4b190c" stroke-width="1.3" fill-rule="evenodd" d="${path}"/>
    </symbol>`,
      )
      .join('')}
  </defs></svg>`;
}

const icon = (id) => `<svg aria-hidden="true" viewBox="0 0 100 100"><use href="#cr-${id}"/></svg>`;
const pin = (n) => icon('pin-' + (n - 1));
const coin = icon('akce');

const symbols = {
  defeated: 'M6 5Q11 19 31 31M26 34L34 26M34 34L30 30M34 5Q29 19 9 31M14 34L6 26M6 34L10 30',
  smash: 'M6 11V34H34V11M5 5H35V11H5ZM6 33L18 22L14 19L22 11M34 33L23 23L28 20',
  clear: 'M4 11L14 20L20 6L26 20L36 11L31 28H9ZM10 33H30',
  coins:
    'M5 14Q5 8 15 8T25 14T15 20T5 14V28Q5 34 15 34M5 21Q5 26 14 26M35 25A9 9 0 1 1 17 25A9 9 0 1 1 35 25ZM26 22V28',
  seal: 'M20 4L24 8L31 8L32 14L36 20L32 26L31 32L24 32L20 36L16 32L9 32L8 26L4 20L8 14L9 8L16 8ZM12 20L18 26L28 14',
  clean: 'M20 4L33 10Q34 29 20 36Q6 29 7 10ZM13 19L18 24L27 15',
  metres: 'M7 34C7 22 31 31 31 20S11 19 11 10M11 15V4L22 7L11 10M4 34H11',
  branch: 'M20 35V23L7 10M7 18V9H16M20 23L33 10M33 18V9H24',
  power: 'M23 3L8 23H19L16 37L32 16H21Z',
  stunt: 'M6 21A14 14 0 1 1 11 31M6 21L3 14M6 21L13 17M20 14L22 19L27 21L22 23L20 28L18 23L13 21L18 19Z',
};

function meter(value, goal) {
  return `<span class="cr-track"><i style="width:${(100 * value) / goal}%"></i></span>`;
}

// The offline bundle inlines these imports. Plain Node can still load the store
// without a media loader or an AudioContext.
const careerClips = {
  careerDecree: () => import('../audio/ferman_tamam.mp3'),
  careerReward: () => import('../audio/ferman_odul.mp3'),
  careerAll: () => import('../audio/ferman_hepsi.mp3'),
  careerRank: () => import('../audio/rutbe_atla.mp3'),
  careerSerdar: () => import('../audio/rutbe_serdar.mp3'),
};

// Use the game's speech channel for ducking, lip sync, voice selection and mute.
// The palace is constructed before AudioFX.prepare() creates its context.
function prepareVoices(audio) {
  if (!audio?.ctx) return;
  for (const [name, load] of Object.entries(careerClips)) {
    if (audio.calls.has(name)) continue;
    const clip = load()
      .then(({ default: bytes }) => audio.ctx.decodeAudioData(bytes.slice().buffer))
      .catch((error) => {
        console.warn('Ferman sesi yüklenemedi', name, error);
        return null;
      });
    audio.calls.set(name, clip);
  }
}

export function createCareer({ close, lang, testMode, audio }) {
  function announce(name) {
    if (!audio?.enabled) return;
    if (name === 'careerReward') audio.wake();
    if (!audio.ctx) return;
    prepareVoices(audio);
    // A fatal hit or a return to camp clears pending speech synchronously.
    // Reserve the new line after that transition and its fall reaction.
    queueMicrotask(() => {
      if (audio.enabled) audio.shout(name);
    });
  }
  const store = createCareerStore({ testMode, announce });
  const { wallet, tick, event, finish } = store;
  function start(sim) {
    prepareVoices(audio);
    store.start(sim);
  }
  const title = (level) => grades[level - 1][lang() === 'en' ? 2 : 1];
  function rank() {
    const level = store.level();
    return { title: title(level), level };
  }

  let dialog, timer;
  function hide() {
    clearTimeout(timer);
    dialog?.close();
    dialog?.remove();
    dialog = null;
  }
  function leave() {
    hide();
    close();
  }

  function render(selected, focusKey) {
    const state = store.snapshot();
    const { day, level, glory, tasks, badge } = state;
    const en = lang() === 'en';
    const locale = en ? 'en-GB' : 'tr-TR';
    const fmt = new Intl.NumberFormat(locale).format;
    const date = new Date(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, day % 100);
    const dateText = date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    const next = grades[level]?.[0];
    const earned = tasks.filter((t) => t.claimed).length;
    const balanceLabel = en ? 'Coins' : 'Akçe';
    const gloryLabel = en ? 'Glory' : 'Şan';
    const picked = selected || badge;
    const preview =
      picked > level
        ? fmt(grades[picked - 1][0]) + ' ' + gloryLabel
        : picked === badge
          ? en
            ? 'Equipped'
            : 'Takılı'
          : en
            ? 'Equip'
            : 'Tak';
    const scroll = dialog.querySelector('.cr-scroll')?.scrollTop || 0;

    function order({ id, goal, value, reward, claimed, tr, en: english }) {
      const name = en ? english : tr;
      const ready = value >= goal && !claimed;
      const amount = `${coin}+${reward}`;
      let prize = `<span class="cr-prize">${amount}</span>`;
      if (claimed) prize = `<span class="cr-stamp">${en ? 'Claimed' : 'Alındı'}</span>`;
      if (ready)
        prize = `<button type="button" data-claim="${id}" data-key="${id}"
          aria-label="${name} · ${en ? 'Claim ' : ''}${reward} ${balanceLabel}${en ? '' : ' al'}">
          <span>${amount}</span>${en ? 'Claim' : 'Ödülü al'}</button>`;
      return `<li class="cr-order${ready ? ' cr-ready' : ''}">
        <svg aria-hidden="true" viewBox="0 0 40 40"><path d="${symbols[id]}"/></svg>
        <div><b>${name}</b><div class="cr-progress">${meter(value, goal)}${fmt(value)} / ${fmt(goal)}</div></div>
        ${prize}</li>`;
    }

    dialog.lang = en ? 'en' : 'tr';
    dialog.innerHTML = `${engraving()}
      <div class="cr-head">
        <div><h2 id="cr-title">${en ? 'Daily Decrees' : 'Günlük Fermanlar'}</h2>
          <span>${dateText} · ${en ? 'Resets at midnight' : 'Gece yarısı yenilenir'}</span></div>
        <div class="cr-wallet" aria-live="polite" aria-atomic="true">${coin}
          <div>${fmt(state.balance)}<span>${testMode ? (en ? 'Test coins' : 'Deneme akçesi') : balanceLabel}</span></div></div>
        <button type="button" data-key="close" aria-label="${en ? 'Back to Camp' : 'Otağa Dön'}">×</button>
      </div>
      <div class="cr-scroll" tabindex="0" data-key="list">
        <div class="cr-grid">
          <div class="cr-rank">
            <div class="cr-portrait">${pin(badge)}</div>
            <div class="cr-standing">
              <span>${en ? 'RANK' : 'RÜTBE'} ${level} / 8</span>
              <h3>${title(level)}</h3>
              <div>${fmt(glory)}${next ? ' / ' + fmt(next) : ''} ${gloryLabel}</div>
              ${meter(glory, next || glory || 1)}
              ${next ? (en ? 'Next · ' : 'Sıradaki · ') + title(level + 1) : en ? 'Highest rank' : 'En yüksek rütbe'}
            </div>
          </div>
          <div class="cr-decrees">
            <div class="cr-label">${en ? 'Sealed decrees' : 'Mühürlenen fermanlar'} <span>${earned} / ${tasks.length}</span></div>
            <ol>${tasks.map(order).join('')}</ol>
          </div>
          <div class="cr-gallery">
            <div class="cr-label">${en ? 'Rank insignia' : 'Rütbe nişanları'}</div>
            <div class="cr-pins">${grades
              .map(([threshold], i) => {
                const n = i + 1;
                const label = title(n) + ' · ' + fmt(threshold) + ' ' + gloryLabel;
                return `<button type="button" data-pin="${n}" data-key="pin${n}" title="${label}" aria-label="${label}"
                aria-pressed="${picked === n}" class="${n > level ? 'cr-locked' : ''}">${pin(n)}</button>`;
              })
              .join('')}</div>
            <div class="cr-preview" aria-live="polite">${title(picked)}
              ${picked <= level && picked !== badge ? `<button type="button" data-wear="${picked}">${preview}</button>` : `<span>${preview}</span>`}
            </div>
          </div>
        </div>
      </div>`;
    dialog.querySelector('.cr-scroll').scrollTop = scroll;
    const focus =
      dialog.querySelector('[data-key="' + focusKey + '"]') ||
      dialog.querySelector('[data-claim]') ||
      dialog.querySelector('.cr-scroll');
    if (dialog.open) focus.focus({ preventScroll: true });
    dialog.onclick = (e) => {
      if (e.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          leave();
        return;
      }
      const button = e.target.closest('button');
      if (!button) return;
      const { key, claim, pin, wear } = button.dataset;
      if (key === 'close') return leave();
      if (claim) {
        store.claim(day, claim);
        render(picked);
      } else if (pin) render(Number(pin), key);
      else if (wear && store.wear(Number(wear))) render(null, 'pin' + wear);
    };
    clearTimeout(timer);
    timer = setTimeout(() => render(), Math.max(100, state.midnight - Date.now() + 50));
  }

  function open() {
    prepareVoices(audio);
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'cr-career';
      dialog.setAttribute('aria-labelledby', 'cr-title');
      dialog.onkeydown = (e) => e.stopPropagation();
      dialog.oncancel = (e) => {
        e.preventDefault();
        leave();
      };
      document.body.append(dialog);
    }
    render(null, 'close');
    if (!dialog.open) dialog.showModal();
  }
  // Resolve the bundled MP3 imports during loading, before the first click.
  function prepare() {
    prepareVoices(audio);
    if (audio?.ctx) return Promise.all(Object.keys(careerClips).map((name) => audio.calls.get(name)));
  }
  return { open, hide, wallet, rank, prepare, start, tick, event, finish };
}
