import { T } from './shapes.js';
import { Runner, LANE, STEP, clamp, mix, RECOVER } from './runner.js';
import { world } from './world.js';
import { makeHero, runUp, RUN_UP_TIME } from './hero.js';
import { AudioFX } from './audio.js';
import { makeBubble } from './bubble.js';
import { loadHazards } from './hazards.js';
import { t, lang, setLang, applyText, placeName } from './lang.js';
import { district, districts, action, breakable, pickup, elevation, UNLOCK_METRES } from './journey.js';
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
  fail();
  throw err;
}
function fail() {
  $('loader')?.remove();
  $('error').hidden = false;
}
const env = world(scene),
  audio = new AudioFX();
let pose,
  bubble,
  loaded = false;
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
// Districts open one after another: Kapalıçarşı first, the next one after
// UNLOCK_METRES in the newest open district.
let opened = 1,
  openedAt = -Infinity;
try {
  opened = Math.min(districts.length, Math.max(1, Number(localStorage.getItem('ottoman:open')) || 1));
} catch {}
const locked = (id) => id >= opened;
const CURSE_REST = 10;
// Now and then during a run Rıza says one of his two sayings at random.
const QUIPS = ['quipA', 'quipB'];
const quipDelay = (first) => (first ? 25 : 30) + Math.random() * (first ? 15 : 20);
let nextQuip = quipDelay(true),
  lastQuip;
let lastStride = 0;
let shoutedDuringHold = false,
  cursedThisSpin = false,
  cursedAt = -Infinity,
  recordCalled = false;
const simulation = new Runner((type, obj) => {
  audio.play(type);
  if (type === 'spin') {
    cursedThisSpin = false;
    if (!shoutedDuringHold) {
      audio.shout('spin');
      shoutedDuringHold = simulation.spinHeld;
    }
  }
  // One curse per attack, however many raiders it throws, and then a
  // 10 second rest: strikes in between stay silent.
  if (type === 'strike' && !cursedThisSpin && simulation.time >= cursedAt + CURSE_REST) {
    cursedThisSpin = true;
    cursedAt = simulation.time;
    audio.shout('kill', 'spin');
  }
  if (type === 'smash') env.shatter(obj, simulation);
  if (type === 'strike') env.burst(obj.lane * LANE, 1.35, simulation.distance - obj.at, 17, 0xffae3f);
  if (type === 'seal' || type === 'save')
    env.burst(simulation.x, 1.15, 0, 18, type === 'seal' ? 0xffce55 : 0x78fff7);
  if (type === 'coin') env.burst(obj.lane * LANE, obj.height, 0, 8, 0xffdd43);
  if (type === 'land') env.burst(simulation.x, 0.06, 0, 5, 0xe2b188);
  if (type === 'hit') {
    impact = 0;
    state('fall');
    audio.shout('fall');
    env.burst(simulation.x, 1, 0.2, 19, 0xff7842);
    record = Math.max(record, simulation.score);
    $('record').textContent = fmt(record);
    try {
      localStorage.setItem('ottoman:best', record);
    } catch {}
    lastTip =
      obj.kind === 'gap'
        ? 'tipGap'
        : breakable(obj.kind)
          ? 'tipCrate'
          : { spin: 'tipSpin', jump: 'tipJump', slide: 'tipSlide', dodge: 'tipDodge' }[action(obj.kind)];
    $('tip').textContent = t(lastTip);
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
  set('region', placeName(zone));
  $('spin').style.setProperty('--charge', Math.round(360 * (1 - simulation.recover / RECOVER)) + 'deg');
  $('spin').classList.toggle('charging', simulation.recover > 0 && !simulation.spinHeld);
  $('spin').classList.toggle('active', simulation.spinHeld && simulation.spin > 0);
  set(
    'shields',
    simulation.time - openedAt < 3.5 && opened <= districts.length
      ? t('opened', placeName(opened - 1))
      : simulation.grace
      ? t('saved')
      : simulation.shield
        ? t('shield')
        : t('seals', simulation.seals),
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
        ? t('guideGap')
        : breakable(hazard.kind)
          ? turn + '  ·  ' + t('guideCrate')
          : {
              spin: turn + '  ·  ' + t('guideSpin'),
              jump: '↑  ' + t('guideJump'),
              slide: '↓  ' + t('guideSlide'),
              dodge: t('guideDodge'),
            }[action(hazard.kind)];
    set('guide', guide);
  }
  const bend = simulation.turn,
    hint = $('turn');
  hint.hidden = !bend || simulation.distance >= bend.at;
  if (!hint.hidden) {
    const label = bend.dir > 0 ? t('turnRight') : t('turnLeft');
    const span = hint.querySelector('span');
    if (span.textContent !== label) span.textContent = label;
    hint.dataset.dir = bend.dir;
    hint.classList.toggle('ready', bend.accepted);
    const ratio = clamp((bend.at - simulation.distance) / Math.max(12, simulation.speed * 1.35));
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
    $('title').textContent = paused ? t('paused') : t('ended');
    $('tip').hidden = paused;
    $('finalScore').textContent = fmt(simulation.score);
    $('finalCoins').textContent = fmt(simulation.coins);
    $('distance').textContent = fmt(simulation.metres) + ' m';
    $('again').querySelector('span').textContent = paused ? t('resume') : t('again');
    $('again')
      .querySelector('use')
      .setAttribute('href', paused ? '#play' : '#retry');
  }
  document.activeElement?.blur();
}
function start() {
  if (!loaded || mode === 'intro' || mode === 'play' || mode === 'fall') return;
  if (locked(simulation.startDistrict)) return;
  if (mode === 'menu') remember(simulation.startDistrict);
  audio.wake();
  if (mode !== 'pause') {
    audio.stopLines();
    simulation.reset();
    acc = 0;
    impact = 0;
    recordCalled = false;
    openedAt = -Infinity;
    cursedAt = -Infinity;
    nextQuip = quipDelay(true);
  }
  if (mode === 'menu') {
    pose.yaw = turnSpeed = 0;
    audio.stopShouts();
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
  pose.yaw = turnSpeed = 0;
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
function showPlace(id) {
  $('placeName').textContent = (locked(id) ? '🔒 ' : '') + placeName(id);
  $('placeLabel').textContent = locked(id) ? t('locked', UNLOCK_METRES) : t('place', id + 1, districts.length);
  $('start').disabled = locked(id);
}
// Changing district slides the views: a snapshot of the old district moves
// away and fades while the new one, already built, slides in from the
// other side.
function select(delta) {
  if (!loaded || mode !== 'menu') return;
  const id = (simulation.startDistrict + delta + districts.length) % districts.length;
  const shot = $('swap'),
    view = renderer.domElement;
  renderer.render(scene, cam);
  shot.width = view.width;
  shot.height = view.height;
  shot.getContext('2d').drawImage(view, 0, 0);
  for (const el of [shot, view]) el.style.transition = 'none';
  shot.style.opacity = 1;
  shot.style.transform = 'none';
  view.style.transform = 'translateX(' + delta * 38 + '%)';
  simulation.reset(Date.now(), id);
  showPlace(id);
  shot.getBoundingClientRect();
  const ease = '0.55s cubic-bezier(0.3, 0.7, 0.2, 1)';
  shot.style.transition = 'transform ' + ease + ', opacity 0.45s ease-out';
  view.style.transition = 'transform ' + ease;
  shot.style.transform = 'translateX(' + -delta * 45 + '%)';
  shot.style.opacity = 0;
  view.style.transform = 'none';
}
// The menu opens on the district played last, or on one just opened.
let place = opened - 1;
try {
  const saved = localStorage.getItem('ottoman:place');
  if (saved !== null && !locked(Number(saved))) place = Number(saved);
} catch {}
simulation.reset(Date.now(), place);
showPlace(place);
const remember = (id) => {
  try {
    localStorage.setItem('ottoman:place', id);
  } catch {}
};
function unlockCheck() {
  const id = simulation.startDistrict;
  if (id !== opened - 1 || opened >= districts.length || simulation.metres < UNLOCK_METRES) return;
  opened++;
  openedAt = simulation.time;
  try {
    localStorage.setItem('ottoman:open', opened);
  } catch {}
  remember(opened - 1);
  audio.flourish();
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
  $('sound').setAttribute('aria-label', audio.enabled ? t('soundOff') : t('soundOn'));
  $('sound').blur();
}
$('sound').onclick = () => sound(!audio.enabled);
if (audio.track) {
  for (const el of audio.songs()) el.onplaying = el.onpause = () => audio.indicate();
  $('music').onclick = () => {
    audio.musicEnabled = !audio.musicOn();
    if (!audio.enabled) sound(true);
    else audio.music(mode);
    audio.indicate();
    $('music').blur();
  };
  audio.music(mode);
  // Some browsers require a gesture before audible playback.
  for (const event of ['pointerdown', 'touchend', 'click', 'keydown'])
    window.addEventListener(event, (e) => {
      if (mode === 'menu' && (audio.lobby || audio.track).paused && !e.target.closest?.('#sound,#music,#start'))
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
    document.fullscreenElement ? t('leaveFullscreen') : t('fullscreen'),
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
  if (!loaded) return;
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
// In the menu, drag Pala Rıza to turn him around. A good turn makes him speak.
let grab,
  turnSpeed = 0;
stage.addEventListener('pointerdown', (e) => {
  if (mode !== 'menu' || !loaded) return;
  grab = { id: e.pointerId, x: e.clientX, turned: 0, time: performance.now() };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('grabbing');
  audio.wake();
});
stage.addEventListener('pointermove', (e) => {
  if (grab?.id !== e.pointerId) return;
  const now = performance.now(),
    turn = ((e.clientX - grab.x) / innerWidth) * 7;
  pose.yaw += turn;
  turnSpeed = turn / Math.max(0.008, (now - grab.time) / 1000);
  grab.x = e.clientX;
  grab.time = now;
  grab.turned += Math.abs(turn);
  if (grab.turned > 0.6 && !grab.spoke && !audio.speaking('menu')) {
    grab.spoke = true;
    audio.shout('menu');
  }
});
for (const event of ['pointerup', 'pointercancel'])
  stage.addEventListener(event, (e) => {
    if (grab?.id !== e.pointerId) return;
    if (performance.now() - grab.time > 80) turnSpeed = 0;
    grab = null;
    stage.classList.remove('grabbing');
  });
function settleTurn(dt) {
  if (grab || !pose.yaw) return;
  // Let a flick coast, then swing back to face the camera.
  pose.yaw += turnSpeed * dt;
  turnSpeed *= Math.exp(-dt * 3.2);
  if (Math.abs(turnSpeed) < 1.2) {
    const home = Math.round(pose.yaw / (2 * Math.PI)) * 2 * Math.PI;
    pose.yaw += (home - pose.yaw) * (1 - Math.exp(-dt * 3.5));
    if (Math.abs(home - pose.yaw) < 1e-3) pose.yaw = turnSpeed = 0;
  }
}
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
    '<div>↔ <span data-text="keyLane"></span></div><div>↑ <span data-text="keyJump"></span></div>' +
    '<div>↓ <span data-text="keySlide"></span></div><div>↻ <span data-text="keySpin"></span></div>';
// Turkish or English for every word on screen; the voice stays Turkish.
let lastTip = 'tipDodge';
function language() {
  applyText();
  $('lang').querySelector('b').textContent = lang.toUpperCase();
  showPlace(simulation.startDistrict);
  $('sound').setAttribute('aria-label', audio.enabled ? t('soundOff') : t('soundOn'));
  if (audio.track) audio.indicate();
  $('tip').textContent = t(lastTip);
  if (mode === 'pause' || mode === 'end') {
    $('title').textContent = mode === 'pause' ? t('paused') : t('ended');
    $('again').querySelector('span').textContent = mode === 'pause' ? t('resume') : t('again');
  }
  bubble?.write(t('bubbleTop'));
  updateHud();
}
$('lang').onclick = () => {
  setLang(lang === 'tr' ? 'en' : 'tr');
  language();
  $('lang').blur();
};
language();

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
  // Widen with speed, easing off so the view never bends at any speed.
  const fov = (portrait ? 67 : 57) + 19 * (1 - Math.exp(-Math.max(0, simulation.speed - 8) / 21));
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
  const here = district(simulation, simulation.distance);
  audio.keepMusic(mode);
  if (mode !== 'pause' && mode !== 'end') {
    time += dt;
    if (mode === 'intro') openingShot(elapsed);
    else if (mode === 'play') {
      acc += dt;
      while (acc >= STEP) {
        simulation.step(STEP);
        acc -= STEP;
      }
      unlockCheck();
      // Announce a new best once per run, the moment it is passed.
      if (!recordCalled && record > 0 && simulation.score > record) {
        recordCalled = true;
        audio.shout('record');
        audio.flourish();
      }
      if (simulation.time >= nextQuip) {
        if (audio.quiet()) {
          const pick = QUIPS.filter((q) => q !== lastQuip);
          lastQuip = pick[Math.floor(Math.random() * pick.length)];
          audio.shout(lastQuip);
          nextQuip = simulation.time + quipDelay(false);
        } else nextQuip = simulation.time + 1.5;
      }
      // Footfalls land twice per stride cycle, at the same phase hero.js
      // uses to plant each foot.
      const stride = Math.floor((simulation.distance * 0.54 + simulation.time * 6 - 0.33) / Math.PI);
      const grounded = simulation.y < 0.02 && !simulation.slide && !simulation.falling && !simulation.dead;
      if (stride !== lastStride && grounded) audio.footstep(here);
      lastStride = stride;
      audio.drums(simulation.speed * 3.6);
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
    audio.ambience(here, mode === 'play' || mode === 'intro');
    if (mode === 'menu') settleTurn(dt);
    const homeX = camera();
    pose(simulation, dt, time, front, homeX, impact, mode === 'intro' && !front ? INTRO - introTime : 0);
    bubble.update(mode === 'menu' && audio.speaking('menu'), dt, time, { x: homeX, y: 2.15, z: 0 }, cam);
    env.draw(simulation, time, dt, front, cam);
  } else {
    camera();
    audio.ambience(here, false);
  }
  renderer.render(scene, cam);
  requestAnimationFrame(draw);
}
// The browser prepares gradients, shadows and glyphs the first time an
// overlay is painted. Show each game screen for a few frames behind the
// loader, which is kept a hair short of opaque so nothing gets skipped.
async function warmInterface() {
  const loader = $('loader'),
    body = document.body;
  const shown = ['guide', 'turn', 'result', 'curtain'].map((id) => $(id));
  const wait = () => new Promise((done) => setTimeout(done, 60));
  loader.style.opacity = 0.995;
  $('guide').textContent = t('guideGap');
  $('turn').querySelector('span').textContent = t('turnRight');
  $('curtain').style.cssText = '--fade:0.5;--bars:8vh';
  $('flash').style.opacity = 1;
  updateHud();
  for (const look of ['menu', 'intro', 'opening', 'play', 'charging', 'active', 'end']) {
    body.dataset.mode = { opening: 'intro', charging: 'play', active: 'play' }[look] || look;
    if (look === 'opening') $('curtain').style.setProperty('--fade', 0);
    $('menu').inert = look !== 'menu';
    $('music').setAttribute('aria-pressed', String(look !== 'menu'));
    for (const el of shown) el.hidden = false;
    $('spin').classList.toggle('charging', look === 'charging');
    $('spin').classList.toggle('active', look === 'active');
    $('title').textContent = t('ended');
    await wait();
    await wait();
  }
  $('spin').classList.remove('charging', 'active');
  $('flash').style.opacity = '';
  $('curtain').style.cssText = '';
  for (const el of shown) el.hidden = true;
  body.dataset.mode = mode;
  $('menu').inert = false;
  if (audio.track) audio.indicate();
  loader.style.opacity = '';
}
// Build, decode and draw everything once behind the loading screen, so the
// run itself never stops to create a model, compile a shader or upload data.
const nextTask = () => new Promise((done) => setTimeout(done, 0));
async function load() {
  const jobs = env.stock(),
    total = jobs.length + 5;
  let done = 0;
  const step = async (text) => {
    window.loading?.(0.5 + (0.5 * done++) / total, text);
    await nextTask();
  };
  await step(t('loadHero'));
  pose = await makeHero(scene);
  await step(t('loadRaiders'));
  await loadHazards();
  // The balloon paints its words with the page fonts, so wait for them.
  await Promise.all(['900 150px Cinzel', '600 128px Barlow'].map((f) => document.fonts.load(f)));
  bubble = makeBubble(scene, t('bubbleTop'));
  for (const job of jobs) {
    const id = districts.findIndex((d) => d.name === job.label);
    await step(t('building', id < 0 ? t('loadRoads') : placeName(id)));
    job.run();
  }
  await step(t('loadSounds'));
  await audio.prepare();
  await step(t('loadLamps'));
  camera();
  pose(simulation, 0, 0, front, 0, 0);
  env.draw(simulation, 0, 0, front, cam);
  await env.warm(renderer, cam);
  await step(t('loadBanners'));
  await warmInterface();
  window.loading?.(1, t('loadDone'));
  loaded = true;
  document.body.classList.add('loaded');
  setTimeout(() => $('loader')?.remove(), 700);
  old = performance.now();
  requestAnimationFrame(draw);
}
load().catch((e) => {
  console.error(e);
  fail();
});
