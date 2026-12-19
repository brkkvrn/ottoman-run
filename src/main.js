import { T } from './shapes.js';
import { Runner, LANE, STEP, clamp, mix, RECOVER } from './runner.js';
import { world } from './world.js';
import { makeHero, runUp, RUN_UP_TIME } from './hero.js';
import { AudioFX } from './audio.js';
import { district, districts, action, breakable, pickup, elevation } from './journey.js';
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(45, 1, 0.08, 135);
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas: stage,
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (err) {
  $('error').hidden = false;
  throw err;
}
const env = world(scene),
  audio = new AudioFX();
let pose;
const FIRST_STEP = 2.15,
  INTRO = FIRST_STEP + RUN_UP_TIME;
let introTime = 0;
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
let mode = 'menu',
  time = 0,
  front = 1,
  impact = 0,
  record = 0,
  acc = 0,
  old = performance.now(),
  screenRatio,
  portrait;
const fmt = (n) => n.toLocaleString('tr-TR');
try {
  record = Number(localStorage.getItem('ottoman:best')) || 0;
} catch {}
$('record').textContent = fmt(record);
let shoutedDuringHold = false;
const simulation = new Runner((type, obj) => {
  audio.play(type);
  if (type === 'spin' && !shoutedDuringHold) {
    audio.shout('spin');
    shoutedDuringHold = simulation.spinHeld;
  }
  if (type === 'speed') audio.shout('speed');
  if (type === 'smash') env.shatter(obj, simulation);
  if (type === 'strike') env.burst(obj.lane * LANE, 1.35, simulation.distance - obj.at, 17, 0xffae3f);
  if (type === 'seal' || type === 'save')
    env.burst(simulation.x, 1.15, 0, 18, type === 'seal' ? 0xffce55 : 0x78fff7);
  if (type === 'coin') env.burst(obj.lane * LANE, obj.height, 0, 8, 0xffdd43);
  if (type === 'land') env.burst(simulation.x, 0.06, 0, 5, 0xe2b188);
  if (type === 'hit') {
    impact = 0;
    state('fall');
    env.burst(simulation.x, 1, 0.2, 19, 0xff7842);
    record = Math.max(record, simulation.score);
    $('record').textContent = fmt(record);
    try {
      localStorage.setItem('ottoman:best', record);
    } catch {}
    $('tip').textContent =
      obj.kind === 'gap'
        ? 'Köprüde gedik var! Kırmızı çizgiye varmadan atla.'
        : breakable(obj.kind)
          ? 'Yolunu kesen sandığı F veya ↻ ile parçala.'
          : {
              spin: 'Eşkıya yolunu kesti! Yaklaşınca F veya ↻ ile hücum et.',
              jump: 'Yiğidim, alçak engelin üzerinden atla!',
              slide: 'Başını eğ yiğidim, engelin altından kay!',
              dodge: 'Yolun kesildi! Sağdan ya da soldan geç.',
            }[action(obj.kind)];
  }
});
function resize() {
  screenRatio = innerWidth / innerHeight;
  portrait = screenRatio <= 1;
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.75, Math.sqrt(2600000 / (innerWidth * innerHeight))),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = screenRatio;
  cam.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);
function updateHud() {
  const d = simulation.distance;
  const zone = district(simulation, d);
  const set = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value;
  };
  set('region', districts[zone].name);
  $('spin').style.setProperty('--charge', Math.round(360 * (1 - simulation.recover / RECOVER)) + 'deg');
  $('spin').classList.toggle('charging', simulation.recover > 0 && !simulation.spinHeld);
  $('spin').classList.toggle('active', simulation.spinHeld && simulation.spin > 0);
  set(
    'shields',
    simulation.grace
      ? 'KALKAN KURTARDI'
      : simulation.shield
        ? '◆ KALKAN'
        : '✦ MÜHÜR  ' + simulation.seals + ' / 3',
  );
  const hazard = simulation.objects.find(
    (o) =>
      !pickup(o) &&
      !o.taken &&
      o.launched === undefined &&
      o.at > d + 0.3 &&
      o.at - d < simulation.speed * 1.32 &&
      (o.wide || o.lane === simulation.lane),
  );
  $('guide').hidden = !hazard;
  if (hazard) {
    const turn = matchMedia('(pointer:coarse)').matches ? '↻' : 'F';
    const guide =
      hazard.kind === 'gap'
        ? '↑  GEDİK  ·  ATLA'
        : breakable(hazard.kind)
          ? turn + '  ·  SANDIĞI KIR'
          : {
              spin: turn + '  ·  HÜCUM',
              jump: '↑  ATLA',
              slide: '↓  KAY',
              dodge: '↔  YOL DEĞİŞTİR',
            }[action(hazard.kind)];
    set('guide', guide);
  }
  const t = simulation.turn,
    hint = $('turn');
  hint.hidden = !t || simulation.distance >= t.at;
  if (!hint.hidden) {
    const label = t.dir > 0 ? 'SAĞ DÖNEMEÇ' : 'SOL DÖNEMEÇ';
    const span = hint.querySelector('span');
    if (span.textContent !== label) span.textContent = label;
    hint.dataset.dir = t.dir;
    hint.classList.toggle('ready', t.accepted);
    const ratio = clamp((t.at - simulation.distance) / Math.max(12, simulation.speed * 1.35));
    hint.querySelector('i').style.transform = 'scaleX(' + ratio + ')';
  }
  $('score').textContent = fmt(simulation.score);
  $('coins').textContent = fmt(simulation.coins);
  $('speed').textContent = Math.round(simulation.speed * 3.6);
}
const spinInputs = new Set();
function spinInput(id, held) {
  if (held) spinInputs.add(id);
  else spinInputs.delete(id);
  if (!spinInputs.size) shoutedDuringHold = false;
  simulation.holdSpin(spinInputs.size > 0);
}
function state(next) {
  if (mode === 'play' && next !== 'play') {
    spinInputs.clear();
    shoutedDuringHold = false;
    simulation.holdSpin(false);
    audio.stopWind();
    audio.stopShouts();
  }
  mode = next;
  audio.music(mode);
  $('curtain').hidden = mode !== 'intro';
  document.body.dataset.mode = mode === 'intro' ? 'menu' : mode;
  $('menu').inert = mode !== 'menu';
  const paused = mode === 'pause',
    modal = paused || mode === 'end';
  $('result').hidden = !modal;
  if (modal) {
    $('title').textContent = paused ? 'Mola Vakti' : 'Sefer Yarım Kaldı';
    $('tip').hidden = paused;
    $('finalScore').textContent = fmt(simulation.score);
    $('finalCoins').textContent = fmt(simulation.coins);
    $('distance').textContent = fmt(simulation.metres) + ' m';
    $('again').querySelector('span').textContent = paused ? 'Sefere Devam' : 'Yeniden Sefere Çık';
    $('again')
      .querySelector('use')
      .setAttribute('href', paused ? '#play' : '#retry');
  }
  document.activeElement?.blur();
}
function start() {
  if (mode === 'intro' || mode === 'play' || mode === 'fall') return;
  audio.wake();
  if (mode !== 'pause') {
    audio.stopLines();
    simulation.reset();
    acc = 0;
    impact = 0;
  }
  if (mode === 'menu') {
    introTime = 0;
    $('curtain').style.cssText = '';
    state('intro');
    audio.prepareLines();
    return;
  }
  state('play');
  updateHud();
}
function menu() {
  audio.stopLines();
  simulation.reset();
  impact = 0;
  front = 1;
  state('menu');
}
function pause() {
  if (mode === 'play') state('pause');
  else if (mode === 'pause') start();
}
$('start').onclick = start;
$('spin').onpointerdown = (e) => {
  if (mode === 'play') {
    e.preventDefault();
    $('spin').setPointerCapture(e.pointerId);
    spinInput(e.pointerId, true);
  }
};
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  $('spin').addEventListener(event, (e) => spinInput(e.pointerId, false));
$('spin').oncontextmenu = (e) => e.preventDefault();
$('spin').onclick = (e) => {
  if (!e.detail && mode === 'play') simulation.input('spin');
};
function select(delta) {
  if (mode !== 'menu') return;
  const id = (simulation.startDistrict + delta + districts.length) % districts.length;
  simulation.reset(Date.now(), id);
  $('placeName').textContent = districts[id].name;
}
$('next').onclick = () => select(1);
$('prev').onclick = () => select(-1);
$('again').onclick = start;
$('pauseBtn').onclick = pause;
$('back').onclick = menu;
function sound(on) {
  audio.enabled = on;
  if (audio.out) audio.out.gain.value = on ? 1 : 0;
  if (!on) {
    audio.stopLines();
    audio.stopShouts();
  }
  audio.music(mode);
  audio.wake();
  if (on && simulation.spin && !audio.wind && mode === 'play') audio.play('spin');
  $('sound')
    .querySelector('use')
    .setAttribute('href', audio.enabled ? '#snd' : '#mute');
  $('sound').setAttribute('aria-label', audio.enabled ? 'Sesi kapat' : 'Sesi aç');
  $('sound').blur();
}
$('sound').onclick = () => sound(!audio.enabled);
if (audio.track) {
  audio.track.onplaying = audio.track.onpause = () => audio.indicate();
  $('music').onclick = () => {
    audio.musicEnabled = audio.track.paused;
    if (!audio.enabled) sound(true);
    else audio.music(mode);
    audio.indicate();
    $('music').blur();
  };
  audio.music(mode);
  // Some browsers require a gesture before audible playback.
  for (const event of ['click', 'keydown'])
    window.addEventListener(event, (e) => {
      if (mode === 'menu' && audio.track.paused && !e.target.closest?.('#sound,#music,#start'))
        audio.music(mode);
    });
}
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    await (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen());
  } catch {
    $('fullscreen').hidden = true;
  }
  $('fullscreen').blur();
};
document.addEventListener('fullscreenchange', () =>
  $('fullscreen').setAttribute(
    'aria-label',
    document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran',
  ),
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'intro') menu();
  if (document.hidden && mode === 'play') pause();
  audio.music(mode);
});
window.addEventListener('blur', () => {
  if (mode === 'play') pause();
});
const keys = {
  KeyF: 'spin',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'slide',
  KeyS: 'slide',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
  if (!keys[e.code] && !['Escape', 'KeyP', 'Enter'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (mode === 'intro') {
    if (e.code === 'Escape') menu();
    return;
  }
  if (mode === 'menu' && ['left', 'right'].includes(keys[e.code])) {
    select(keys[e.code] === 'left' ? -1 : 1);
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    pause();
    return;
  }
  if (mode === 'play') {
    if (e.code === 'KeyF') spinInput('keyboard', true);
    else if (keys[e.code]) simulation.input(keys[e.code]);
  } else if (mode !== 'fall' && ['Enter', 'Space'].includes(e.code)) start();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyF') spinInput('keyboard', false);
});
let touch;
stage.addEventListener('pointerdown', (e) => {
  if (mode === 'play') {
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
  }
});
function swipe(e) {
  if (touch?.id !== e.pointerId) return;
  const dx = e.clientX - touch.x,
    dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.min(innerWidth * 0.06, 34)) return;
  if (mode === 'play')
    simulation.input(
      Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide',
    );
  touch = null;
}
stage.addEventListener('pointermove', swipe);
stage.addEventListener('pointerup', (e) => {
  swipe(e);
  touch = null;
});
stage.addEventListener('pointercancel', () => {
  touch = null;
});
if (matchMedia('(pointer:coarse)').matches)
  document.querySelector('footer').innerHTML =
    '<div>↔ Yol değiştir</div><div>↑ Atla</div><div>↓ Kay</div><div>↻ Hücum</div>';

function openingShot(dt) {
  const before = introTime;
  introTime = Math.min(INTRO, introTime + dt);
  if (before < FIRST_STEP && introTime >= FIRST_STEP) audio.opening(() => audio.music(mode));
  const t = introTime,
    cut = t >= 0.52;
  const fade = ease(t / 0.44) * (1 - ease((t - 0.62) / 0.73));
  const bars = cut ? 0.082 * (1 - ease((t - (INTRO - 0.93)) / 0.93)) : 0;
  $('curtain').style.setProperty('--fade', fade);
  $('curtain').style.setProperty('--bars', bars * 100 + 'vh');
  // Cut at full black, without rotating the model in view.
  if (cut && front) {
    front = 0;
    document.body.dataset.mode = 'intro';
  }
  if (t >= INTRO - 1e-6) {
    state('play');
    updateHud();
  }
}
function camera() {
  const t = front * front * (3 - 2 * front),
    a = screenRatio;
  const menuHeight = portrait ? 6.35 : 4.08,
    menuZ = portrait ? 6.55 : 5.6;
  const menuFov = (Math.atan(menuHeight / (2 * menuZ)) * 360) / Math.PI;
  const fov = (portrait ? 67 : 57) + (simulation.speed - 8) * 0.63;
  const shake = mode === 'fall' ? Math.sin(impact * 71) * 0.088 * (1 - impact) : 0;
  cam.fov = mix(fov, menuFov, t);
  const follow = clamp(1 - a * 0.93, 0.32, 0.74);
  const bank = simulation.bank;
  const rise =
    (elevation(simulation, simulation.distance + 8) - elevation(simulation, simulation.distance - 3)) /
    11;
  cam.position.set(
    mix(simulation.x * follow, 0, t) + shake + 0.42 * bank,
    mix(
      3.68 + (simulation.falling ? impact * 0.96 : simulation.y * 0.17) + 0.3 * Math.abs(bank),
      portrait ? 1.66 : 1.58,
      t,
    ),
    mix((portrait ? 6.62 : 5.59) - (simulation.falling ? impact * 2.48 : 0), menuZ, t),
  );
  cam.rotation.set(
    mix(
      -0.255 - 0.05 * Math.abs(bank) + rise * 0.47 - (simulation.falling ? 0.78 * impact : 0),
      portrait ? -0.041 : -0.063,
      t,
    ),
    0,
    shake * 0.16 + 0.047 * bank,
  );
  if (mode === 'intro' && !front) {
    const approach = 1 - ease((introTime - 0.55) / (FIRST_STEP - 0.55));
    cam.position.x += (portrait ? 0.68 : 1.52) * approach;
    cam.position.y = mix(cam.position.y, 1.52, approach);
    cam.position.z += runUp(INTRO - introTime).behind + approach * 3.05;
    cam.rotation.y = approach * (portrait ? 0.08 : 0.19);
    cam.rotation.x = mix(cam.rotation.x, -0.024, approach);
    cam.fov = mix(cam.fov, portrait ? 56 : 43, approach);
  }
  cam.updateProjectionMatrix();
  return Math.min(2.67, portrait ? 0 : a * menuHeight * 0.197);
}
function draw(now) {
  const elapsed = Math.max(0, (now - old) / 1000);
  const dt = Math.min(elapsed, 0.1);
  old = now;
  if (mode !== 'pause' && mode !== 'end') {
    time += dt;
    if (mode === 'intro') openingShot(elapsed);
    else if (mode === 'play') {
      acc += dt;
      while (acc >= STEP) {
        simulation.step(STEP);
        acc -= STEP;
      }
      updateHud();
    } else if (mode === 'fall') {
      impact = clamp(impact + dt * (simulation.falling ? 1.09 : 1.85));
      if (simulation.falling) {
        const water = -3.3 - elevation(simulation, simulation.distance);
        const previous = simulation.y;
        simulation.fall(impact / 1.09);
        if (previous >= water && simulation.y < water) {
          env.burst(simulation.x, water + 0.18, 0, 36, 0xb5faff);
          audio.play('splash');
        }
      }
      $('flash').style.opacity = Math.max(0, 1 - 2 * impact);
      if (impact >= 1) state('end');
    }
    const homeX = camera();
    pose(simulation, dt, time, front, homeX, impact, mode === 'intro' && !front ? INTRO - introTime : 0);
    env.draw(simulation, time, dt, front, cam);
  } else camera();
  renderer.render(scene, cam);
  requestAnimationFrame(draw);
}
makeHero(scene)
  .then((model) => {
    pose = model;
    old = performance.now();
    requestAnimationFrame(draw);
  })
  .catch((e) => {
    console.error(e);
    $('error').hidden = false;
  });
