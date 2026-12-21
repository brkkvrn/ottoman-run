import { titanGuards } from './boons.js';
import { bombardScene } from './bombard.js';
import { gamepad } from './gamepad.js';
import { itinerary, calendar, daybook } from './itinerary.js';
import { createAtlas } from './atlas.js';
import { journal } from './insignia.js';
import { graphicsProfile, resolutionControl } from './graphics.js';
import { T } from './shapes.js';
import { Runner, LANE, STEP, clamp, mix, RECOVER } from './runner.js';
import { createOptions, preferences } from './options.js';
import { honours } from './honours.js';
import { lightActor } from './sunlight.js';
import { makeChargeShot } from './charge-shot.js';
import { HIT_STOP, makeSlapImpact } from './slap-impact.js';
import { BOMBARD, SLAP, sight } from './powers.js';
import { expedition } from './expedition.js';
import { expeditionArt } from './expedition-art.js';
import { poseMoves } from './move-art.js';
import { createPersonality } from './personality.js';
import { createPalace } from './palace.js';
import { world } from './world.js';
import { makeHero, runUp, RUN_UP_TIME } from './hero.js';
import { AudioFX, QUIPS } from './audio.js';
import { loadHazards } from './hazards.js';
import { t, lang, setLang, applyText, placeName } from './lang.js';
import { draftUI } from './draft.js';
import { artworkReady } from './artwork.js';
import {
  district,
  districts,
  action,
  breakable,
  contactAt,
  guideSeconds,
  nextHazard,
  elevation,
  unlockMetres,
  FINISH,
} from './journey.js';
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
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const env = world(scene, expeditionArt),
  audio = new AudioFX();
audio.enabled = preferences.enabled;
audio.musicEnabled = preferences.musicEnabled;
audio.setLevels(preferences);
let pose,
  chargeShot,
  gunShot,
  slapImpact,
  hitStop = 0,
  palace,
  personality,
  onCampaign = false,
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
const fmt = new Intl.NumberFormat('tr-TR').format;
try {
  record = Number(localStorage.getItem('ottoman:best')) || 0;
} catch {}
$('record').textContent = fmt(record);
// Temporary playtest switch. Use ?test=0 to exercise normal progression.
const TEST_MODE = new URLSearchParams(location.search).get('test') !== '0';
const report = honours(TEST_MODE);
const book = journal(TEST_MODE);
const daily = daybook(TEST_MODE);
let course = null;
// Districts open one after another: Kapalıçarşı first, the next one after
// reaching its distance requirement in the newest open district.
let opened = 1,
  openedAt = -Infinity;
try {
  opened = Math.min(districts.length, Math.max(1, Number(localStorage.getItem('ottoman:open')) || 1));
} catch {}
const locked = (id) => !Number.isInteger(id) || id < 0 || id >= (TEST_MODE ? districts.length : opened);
const CURSE_REST = 10;
let slidingOnGround = false;
const quipDelay = (first) => (first ? 25 : 30) + Math.random() * (first ? 15 : 20);
let nextQuip = quipDelay(true),
  lastQuip;
let lastStride = 0,
  lastVolley = -1;
let shoutedDuringHold = false,
  cursedThisSpin = false,
  cursedAt = -Infinity,
  recordCalled = false;
const simulation = new Runner((type, obj) => {
  if (onCampaign) palace.career.event(type, obj, simulation);
  if (type === 'finish') {
    // The last unlock coincides with the finish, before the usual HUD tick.
    unlockCheck();
    report.save(simulation);
    showPlace(simulation.startDistrict);
    finishCampaign();
    saveBest();
    state('end');
    audio.flourish();
    return;
  }
  if (type === 'branch' || type === 'stunt') {
    if (obj.kind === 'secret') audio.play('seal');
    else if (obj.kind === 'slam') audio.play('blast');
    else if (['rope', 'wall', 'awning'].includes(obj.kind)) audio.play('turn');
    if (obj.kind === 'secret' || obj.kind === 'slam')
      env.burst(simulation.x, simulation.branchHeight + 1.1, -1, 24, 0xffc24b);
    return;
  }
  if (type === 'insignia') {
    book.record(simulation, false);
    audio.play('insignia');
    env.burst(obj.lane * LANE, 1.3, 0, 24, 0xffc34f);
    return;
  }
  if (type === 'palm') {
    audio.play('seal');
    env.burst(simulation.x, simulation.branchHeight + 1.25, 0, 19, 0xffd067);
    return;
  }
  if (type === 'slapCharge') {
    spinInputs.clear();
    simulation.holdSpin(false);
    simulation.spinQueued = false;
    touch = lastTap = null;
    audio.stopWind();
    // Exclude the part of the previous frame before the voice began.
    old = Math.max(old, performance.now());
    audio.shout('slapCharge', 1);
    document.body.classList.add('charging-palm');
    acc = 0;
    return;
  }
  if (type === 'cannonLaunch') {
    document.body.classList.remove('firing-gun');
    resumeHeldSpin();
    return;
  }
  if (type === 'cannonFire' || type === 'shellHit') return audio.play(type);
  if (type === 'arrowFlight' || type === 'arrowLand') return audio.play(type);
  if (type === 'strike' && obj.arrowAt !== undefined) return;
  if (type === 'power') {
    if (audio.calls.has('card_' + obj)) audio.shout('card_' + obj);
    if (obj === 'cannon') {
      audio.stopWind();
      audio.play('cannonFuse');
      document.body.classList.add('firing-gun');
      acc = 0;
      return;
    }
    if (obj === 'march') {
      if (audio.scape) audio.accent(audio.scape.mehter, .79);
    }
    else if (obj === 'slap') {
      audio.play('slapImpact');
      // A practice fill grants one strike, never a shop entitlement or extra road pickups.
      if (TEST_MODE) simulation.powers.hasSlap = palace.shop.hasSlap();
      document.body.classList.remove('charging-palm');
      document.body.classList.add('slap-contact');
      hitStop = HIT_STOP;
    } else if (obj !== 'arrows') audio.play(obj);
    env.burst(simulation.x, 1.1, 0, 26, 0xffd158);
    return;
  }
  if (type === 'save' && simulation.powers.armorHit === simulation.time) audio.play('deflect');
  else if (type === 'coin' && simulation.powers.timers.purse) {
    if (simulation.time - (simulation.powers.lastChime ?? -1) > .09) {
      simulation.powers.lastChime = simulation.time;
      audio.play('drawCoin');
    }
  } else if (obj?.cannonAt === undefined && obj?.slapAt === undefined && (!obj?.powered || simulation.time !== lastVolley))
    audio.play(type, obj?.kind);
  if (obj?.powered) lastVolley = simulation.time;
  if (type === 'spin') {
    cursedThisSpin = false;
    if (!shoutedDuringHold) {
      audio.shout('spin');
      shoutedDuringHold = simulation.spinHeld;
    }
  }
  // One curse per attack, however many raiders it throws, and then a
  // 10 second rest: strikes in between stay silent.
  if (type === 'strike' && !obj.powered && !cursedThisSpin && simulation.time >= cursedAt + CURSE_REST) {
    cursedThisSpin = true;
    cursedAt = simulation.time;
    audio.shout('kill');
  }
  if (type === 'smash' || type === 'strike') {
    if (obj.cannonAt !== undefined) {
      if (type === 'smash') env.shatter(obj, simulation);
    } else if (obj.slapAt > simulation.time) obj.pendingImpact = true;
    else showImpact(obj, type === 'strike');
  }
  if (type === 'seal' || type === 'save')
    env.burst(simulation.x, 1.15, 0, 18, type === 'seal' ? 0xffce55 : 0x78fff7);
  if (type === 'coin') env.burst(obj.lane * LANE, obj.height, 0, 8, 0xffdd43);
  if (type === 'land') env.burst(simulation.x, 0.06, 0, 5, 0xe2b188);
  if (type === 'hit') {
    finishCampaign();
    impact = 0;
    state('fall');
    audio.shout('fall');
    env.burst(simulation.x, 1, 0.2, 19, 0xff7842);
    saveBest();
    lastTip =
      obj.kind === 'gap'
        ? 'tipGap'
        : breakable(obj.kind)
          ? 'tipCrate'
          : { spin: 'tipSpin', jump: 'tipJump', slide: 'tipSlide', dodge: 'tipDodge' }[action(obj.kind)];
    $('tip').textContent = t(lastTip);
  }
}, expedition);
function showImpact(obj, enemy) {
  if (enemy) env.burst(obj.lane * LANE, 1.35, simulation.distance - obj.at, 17, 0xffae3f);
  else env.shatter(obj, simulation);
}
function saveBest() {
  record = Math.max(record, simulation.score);
  $('record').textContent = fmt(record);
  try {
    if (!TEST_MODE) localStorage.setItem('ottoman:best', record);
  } catch {}
}
function finishCampaign() {
  if (!onCampaign) return;
  book.record(simulation);
  daily.save(course, simulation.score);
  palace.career.finish(simulation);
  onCampaign = false;
  palace.refresh();
}
const draft = draftUI(
  simulation,
  () => {
    acc = 0;
    old = performance.now();
    resumeHeldSpin();
  },
  () => {
    audio.stopAccents();
    // The selection freezes simulation time, so spinEnd won't arrive until play resumes.
    audio.stopWind();
    audio.ambience(simulation.startDistrict, false);
    audio.nextBeat = null;
  },
);
function fillRage() {
  if (!TEST_MODE || mode !== 'play' || simulation.powers.choices || simulation.powers.charge) return;
  touch = lastTap = null;
  simulation.powers.rage = Math.max(5, simulation.powers.rage);
  draft.frame(0, true);
}
function fillPalms() {
  const p = simulation.powers;
  if (
    !TEST_MODE ||
    mode !== 'play' ||
    options.open ||
    p.choices ||
    p.charge ||
    p.effects.some((effect) => effect.id === 'slap')
  )
    return;
  touch = lastTap = null;
  p.hasSlap = true;
  p.palms = SLAP.needed;
  updateHud();
  $('fillPalms').blur();
}
if (TEST_MODE) {
  $('fillPalms').hidden = false;
  $('fillPalms').onclick = fillPalms;
  $('rage').disabled = false;
  $('rage').onclick = fillRage;
}
// The composited canvas stays intact while a menu covers a frozen scene.
let frozenFrame = false;
let lostGraphics = false,
  restoreTimer;
const lostPanel = $('displayLost');
const reloadButton = lostPanel.querySelector('button');
reloadButton.onclick = () => location.reload();
stage.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  lostGraphics = true;
  if (loaded) {
    if (mode === 'play') pause();
    else if (mode === 'intro') menu();
  }
  const tr = lang === 'tr';
  lostPanel.querySelector('strong').textContent = tr ? 'Görüntü geri yükleniyor' : 'Restoring graphics';
  lostPanel.querySelector('span').textContent =
    mode === 'pause'
      ? tr
        ? 'Seferin duraklatıldı.'
        : 'Your run is paused.'
      : tr
        ? 'Lütfen bekle.'
        : 'Please wait.';
  reloadButton.textContent = tr ? 'Oyunu yeniden yükle' : 'Reload game';
  lostPanel.hidden = false;
  clearTimeout(restoreTimer);
  restoreTimer = setTimeout(() => {
    reloadButton.hidden = false;
  }, 8000);
});
stage.addEventListener('webglcontextrestored', () => {
  clearTimeout(restoreTimer);
  reloadButton.hidden = lostPanel.hidden = true;
  lostGraphics = false;
  old = performance.now();
  acc = 0;
  resize();
});
const resolution = resolutionControl(renderer);
function resize() {
  frozenFrame = false;
  screenRatio = innerWidth / innerHeight;
  portrait = screenRatio <= 1;
  const profile = graphicsProfile(preferences.quality);
  env.quality(profile);
  resolution.resize(profile, innerWidth, innerHeight, devicePixelRatio);
  cam.aspect = screenRatio;
  cam.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);
function guideText(o, lane) {
  if (o.fork) return t('guideFork');
  if (o.passage !== undefined) {
    const delta = o.passage - lane;
    const arrow = delta < 0 ? '←' : '→';
    return arrow.repeat(Math.abs(delta)) + '  ' + t(delta < 0 ? 'guideLeft' : 'guideRight');
  }
  if (o.skin === 'collapse') return t('guideRoof');
  if (o.skin === 'pontoon') return t('guidePier');
  if (o.kind === 'gap') return t('guideGap');
  if (o.kind === 'hoist') return t('guideHoist');
  if (o.kind === 'surge') return t('guideWater');
  const key = padActive ? 'X' : matchMedia('(pointer:coarse)').matches ? '↻' : 'F';
  if (breakable(o.kind)) return key + '  ·  ' + t('guideCrate');
  if (o.kind === 'sentinel') return key + '  ·  ' + t('guideGuard');
  return {
    spin: key + '  ·  ' + t('guideSpin'),
    jump: '↑  ' + t('guideJump'),
    slide: '↓  ' + t('guideSlide'),
    dodge: t('guideDodge'),
  }[action(o.kind)];
}
function updateHud() {
  const d = simulation.distance;
  const zone = district(simulation, d);
  const set = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value;
  };
  set('region', (course?.day ? '✦ ' : '') + placeName(zone));
  set('metres', fmt(simulation.metres) + ' / ' + fmt(FINISH) + ' m');
  $('location').style.setProperty('--metres', clamp(simulation.metres / FINISH));
  const power = simulation.powers;
  if (TEST_MODE) {
    const full = power.palms >= SLAP.needed;
    const button = $('fillPalms');
    const busy =
      !!power.choices || !!power.charge || power.effects.some((effect) => effect.id === 'slap');
    if (button.disabled !== (full || busy)) button.disabled = full || busy;
    set('fillLabel', full ? '4/4' : lang === 'tr' ? '+4 Avuç' : '+4 Palms');
  }
  const strike = $('slap');
  if (strike.hidden === power.hasSlap) strike.hidden = !power.hasSlap;
  if (power.hasSlap) {
    const full = power.palms === SLAP.needed;
    strike.disabled = !full || !!power.charge;
    strike.classList.toggle('ready', full);
    strike.style.setProperty('--charge', (360 * power.palms) / SLAP.needed + 'deg');
    set('slapTime', full ? (lang === 'tr' ? 'HAZIR' : 'READY') : power.palms + '/' + SLAP.needed);
  }
  $('spin').style.setProperty(
    '--charge',
    Math.round(360 * clamp(1 - simulation.recover / RECOVER)) + 'deg',
  );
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
  // A mounted traversal already clears the obstacles under the hero.
  const stage = simulation.moves?.stages[0];
  const traversing =
    simulation.moves?.ride ||
    (stage?.used &&
      stage.kind === 'awning' &&
      simulation.y > 1 &&
      simulation.distance < stage.at + stage.span);
  const hazard = !traversing && !power.timers.giant && preferences.guides && nextHazard(simulation);
  atlas.cue(simulation);
  const message = (simulation.branchHint || simulation.moveHint)?.[lang];
  const guide = $('guide'),
    showGuide = !!(message || hazard);
  if (guide.hidden === showGuide) guide.hidden = !showGuide;
  $('guide').classList.toggle('special', !!message);
  if (showGuide) set('guideLabel', message || guideText(hazard, simulation.lane));
  if (hazard && !message) {
    const remaining = contactAt(hazard, simulation.time) - d;
    const ratio = clamp((remaining / simulation.speed - 0.1) / (guideSeconds - 0.1));
    $('guideTime').style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
    guide.classList.toggle('urgent', remaining / simulation.speed < 0.51);
  }
  const bend = simulation.turn,
    hint = $('turn');
  const hideBend = !bend || d >= bend.at;
  if (hint.hidden !== hideBend) hint.hidden = hideBend;
  if (!hint.hidden) {
    const label = bend.dir > 0 ? t('turnRight') : t('turnLeft');
    const span = hint.querySelector('span');
    if (span.textContent !== label) span.textContent = label;
    if (hint.dataset.dir !== String(bend.dir)) hint.dataset.dir = bend.dir;
    hint.classList.toggle('ready', bend.accepted);
    const ratio = clamp((bend.at - simulation.distance) / Math.max(12, simulation.speed * 1.35));
    hint.querySelector('i').style.transform = 'scaleX(' + ratio + ')';
  }
  set('score', fmt(simulation.score));
  set('coins', fmt(simulation.coins));
  set('speed', String(Math.round(simulation.speed * 3.6)));
}
const spinInputs = new Set();
function resumeHeldSpin() {
  // Re-grabbing a finishing turn doesn't emit a second spin event. Restore
  // its wind if the card picker stopped it, without replaying the shout.
  if (
    mode === 'play' &&
    simulation.spin &&
    simulation.spinHeld &&
    !simulation.powers.firing &&
    !audio.wind &&
    !simulation.powers.choices
  )
    audio.play('spin');
}
function spinInput(id, held) {
  if (simulation.powers.charge || (held && simulation.powers.firing)) return;
  if (held) spinInputs.add(id);
  else spinInputs.delete(id);
  if (!spinInputs.size) shoutedDuringHold = false;
  simulation.holdSpin(spinInputs.size > 0);
  if (held) resumeHeldSpin();
}
function victory() {
  report.draw(simulation);
  const medals = atlas.medals(simulation);
  const banner = document.createElement('div');
  banner.className = 'hon-medals';
  const tr = lang === 'tr';
  const dailyBest = course?.day ? daily.best(course) : 0;
  const complete = simulation.badges === 7;
  banner.textContent = course?.day
    ? (tr ? 'Günün rekoru ' : 'Daily best ') + fmt(dailyBest)
    : complete
      ? tr
        ? 'Takım tamamlandı'
        : 'Set complete'
      : tr
        ? 'Sefer nişanları'
        : 'Run medals';
  banner.append(medals);
  $('victory').querySelector('.hon-award').append(banner);
}
function showSummary() {
  const s = simulation;
  const tr = lang === 'tr';
  const summary = $('runSummary');
  const dailyBest = course?.day ? daily.best(course) : 0;
  const trackLabel = course?.day ? (tr ? 'Günün parkuru' : 'Daily course') : placeName(s.startDistrict);
  const best = course?.day
    ? dailyBest
    : Math.max(report.best(s.startDistrict), book.pages[s.startDistrict].score);
  summary.hidden = s.completed;
  if (!summary.hidden) {
    summary.textContent = trackLabel + '   ·   ' + (tr ? 'Rekor ' : 'Best ') + fmt(best);
    summary.append(atlas.medals(s));
  }
  $('replay').hidden = mode !== 'end' || !course;
  $('replay').querySelector('span').textContent = tr ? 'Aynı parkur' : 'Same course';
  $('replay').title = (tr ? 'Aynı parkuru tekrarla' : 'Replay this course') + ' (R)';
}
function state(next) {
  frozenFrame = false;
  if (hitStop && next !== 'play' && next !== 'pause') {
    hitStop = 0;
    document.body.classList.remove('slap-contact');
  }
  const charge = simulation.powers.charge;
  if (charge && next === 'pause' && audio.voices.has('slapCharge')) audio.stopShouts();
  if (charge && mode === 'pause' && next === 'play') {
    old = Math.max(old, performance.now());
    audio.shout('slapCharge', 1, charge.elapsed);
  }
  if (mode === 'play' && next !== 'play') {
    touch = lastTap = null;
    spinInputs.clear();
    shoutedDuringHold = false;
    simulation.holdSpin(false);
    simulation.spinQueued = false;
    audio.stopWind();
    audio.leaveScene();
  }
  mode = next;
  audio.music(mode);
  $('curtain').hidden = mode !== 'intro';
  document.body.dataset.mode = mode === 'intro' ? 'menu' : mode;
  $('menu').inert = mode !== 'menu';
  const paused = mode === 'pause',
    modal = paused || mode === 'end';
  $('result').hidden = !modal;
  $('result').classList.toggle('won', next === 'end' && simulation.completed);
  $('victory').hidden = next !== 'end' || !simulation.completed;
  if (!$('victory').hidden) victory();
  if (modal) {
    showSummary();
    $('title').textContent = paused ? t('paused') : t(simulation.completed ? 'finished' : 'ended');
    $('tip').hidden = paused || simulation.completed;
    $('finalScore').textContent = fmt(simulation.score);
    $('finalCoins').textContent = fmt(simulation.coins);
    $('distance').textContent = fmt(simulation.metres) + ' m';
    $('again').querySelector('span').textContent = paused
      ? t('resume')
      : t(canContinue() ? 'onward' : 'again');
    $('again')
      .querySelector('use')
      .setAttribute('href', paused || canContinue() ? '#play' : '#retry');
  }
  document.activeElement?.blur();
}
function canContinue() {
  return simulation.completed && !locked(simulation.startDistrict + 1);
}
function start(skipIntro = false, fixed = null) {
  if (
    lostGraphics ||
    !loaded ||
    atlas.open ||
    options.open ||
    palace.panel ||
    mode === 'intro' ||
    mode === 'play' ||
    mode === 'fall'
  )
    return;
  if (locked(simulation.startDistrict)) return;
  if (!TEST_MODE && mode === 'menu') remember(simulation.startDistrict);
  audio.wake();
  if (mode !== 'pause') {
    audio.leaveScene();
    const onward = !fixed && canContinue();
    course = fixed ?? itinerary(simulation.startDistrict + Number(onward), preferences.limited);
    simulation.reset(course.seed, course.zone, course.limited);
    if (onward) {
      showPlace(simulation.startDistrict);
      if (!TEST_MODE) remember(simulation.startDistrict);
    }
    simulation.reachBonus = palace.shop.reach();
    simulation.powers.hasSlap = palace.shop.hasSlap();
    palace.career.start(simulation);
    onCampaign = true;
    acc = 0;
    impact = 0;
    recordCalled = false;
    openedAt = -Infinity;
    cursedAt = -Infinity;
    slidingOnGround = false;
    nextQuip = quipDelay(true);
  }
  if (mode === 'menu') {
    pose.yaw = turnSpeed = 0;
    if (skipIntro) front = 0;
  }
  if (mode === 'menu' && !skipIntro) {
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
  document.body.classList.remove('charging-palm', 'firing-gun');
  finishCampaign();
  pose.yaw = turnSpeed = 0;
  audio.leaveScene();
  course = null;
  simulation.reset();
  impact = 0;
  front = 1;
  state('menu');
}
function pause() {
  if (mode === 'play') state('pause');
  else if (mode === 'pause') start();
}
$('start').onclick = () => start();
$('slap').onclick = () => {
  if (mode !== 'play' || simulation.powers.choices) return;
  simulation.input('slap');
  $('slap').blur();
  updateHud();
};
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
  $('placeLabel').textContent = locked(id)
    ? t('locked', fmt(unlockMetres(id - 1)))
    : t('place', id + 1, districts.length) + report.badge(id);
  $('start').disabled = locked(id);
}
// Changing district slides the views: a snapshot of the old district moves
// away and fades while the new one, already built, slides in from the
// other side.
function select(delta) {
  if (!loaded || palace.panel || mode !== 'menu') return;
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
simulation.reset(Date.now(), place, preferences.limited);
showPlace(place);
const remember = (id) => {
  try {
    localStorage.setItem('ottoman:place', id);
  } catch {}
};
function unlockCheck() {
  if (TEST_MODE) return;
  const id = simulation.startDistrict;
  if (id !== opened - 1 || opened >= districts.length || simulation.metres < unlockMetres(id)) return;
  opened++;
  openedAt = simulation.time;
  try {
    localStorage.setItem('ottoman:open', opened);
  } catch {}
  remember(opened - 1);
  if (!simulation.completed) audio.flourish();
}
const atlas = createAtlas({
  book,
  report,
  locked,
  current: () => simulation.startDistrict,
  dayScore(id) {
    return daily.best(itinerary(id, preferences.limited, calendar()));
  },
  choose(id, day = false) {
    const delta = id - simulation.startDistrict;
    if (delta) select(delta);
    $('openAtlas').blur();
    if (day) start(false, itinerary(id, preferences.limited, calendar()));
  },
});
$('next').onclick = () => select(1);
$('prev').onclick = () => select(-1);
$('again').onclick = () => start();
$('replay').onclick = () => {
  if (mode === 'end' && course) start(true, course);
};
$('pauseBtn').onclick = pause;
$('back').onclick = menu;
function sound(on) {
  audio.enabled = on;
  options.save();
  if (audio.out) audio.out.gain.value = on ? 1 : 0;
  if (!on) {
    audio.stopLines();
    audio.stopAccents();
    audio.stopShouts();
  }
  audio.music(mode);
  audio.wake();
  if (on) resumeHeldSpin();
  $('sound')
    .querySelector('use')
    .setAttribute('href', audio.enabled ? '#snd' : '#mute');
  $('sound').setAttribute('aria-label', audio.enabled ? t('soundOff') : t('soundOn'));
  $('sound').blur();
}
const options = createOptions({
  audio,
  resize,
  sound,
  language,
  mode: () => mode,
  pause,
  blocked: () => !loaded || !!palace?.panel || mode === 'intro' || mode === 'fall' || !$('draft').hidden,
});
$('sound')
  .querySelector('use')
  .setAttribute('href', audio.enabled ? '#snd' : '#mute');
$('sound').onclick = () => sound(!audio.enabled);
if (audio.track) {
  for (const el of audio.songs()) {
    el.onplaying = () => {
      audio.blocked = false;
      if (audio.lobby) delete audio.lobby.dataset.blocked;
      audio.indicate();
    };
    el.onpause = () => audio.indicate();
  }
  $('music').onclick = () => {
    audio.musicEnabled = !audio.musicOn();
    options.save();
    if (!audio.enabled) sound(true);
    else audio.music(mode);
    audio.indicate();
    $('music').blur();
  };
  audio.music(mode);
  // Some browsers require a gesture before audible playback.
  for (const event of ['pointerdown', 'touchend', 'click', 'keydown'])
    window.addEventListener(event, (e) => {
      if (mode === 'menu' && audio.ctx?.state === 'suspended') audio.wake();
      if (
        mode === 'menu' &&
        (audio.lobby || audio.track).paused &&
        !e.target.closest?.('#sound,#music,#start')
      )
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
let padActive = false;
const footer = document.querySelector('footer');
const padHelp = document.createElement('div');
padHelp.className = 'pad-help';
function fillPadHints() {
  const labels = lang === 'tr' ? ['Atla', 'Kay', 'Hücum', 'Atlas'] : ['Jump', 'Slide', 'Spin', 'Atlas'];
  padHelp.innerHTML = ['A', 'B', 'X', 'Y']
    .map((key, i) => '<kbd>' + key + '</kbd>' + labels[i])
    .join('   ');
}
function padHints(show) {
  if (padActive === show) return;
  padActive = show;
  document.body.classList.toggle('using-pad', show);
  if (show) fillPadHints();
}
window.addEventListener('keydown', () => padHints(false));
window.addEventListener('pointerdown', () => padHints(false));
const padFrame = gamepad(
  (cmd) => {
    if (cmd === 'release') return spinInput('pad', false);
    if (!loaded || lostGraphics || document.hidden || !document.hasFocus()) return;
    padHints(true);
    const direction = cmd === 'left' ? -1 : cmd === 'right' ? 1 : 0;
    const accept = cmd === 'a' || cmd === 'start';
    if (options.open) {
      if (cmd === 'b') $('op-done').click();
      return;
    }
    if (atlas.open) return atlas.pad(cmd);
    if (palace.panel) {
      if (cmd === 'b') palace.close();
      return;
    }
    if (mode === 'menu') {
      if (direction) select(direction);
      if (cmd === 'y') atlas.show();
      if (accept) start();
      return;
    }
    if (mode === 'pause' || mode === 'end') {
      if (cmd === 'b') menu();
      else if (accept) start();
      else if (cmd === 'x' && mode === 'end') $('replay').click();
      return;
    }
    if (mode !== 'play') return;
    if (cmd === 'start') return pause();
    if (simulation.powers.choices) {
      if ($('draft').hidden) return;
      const cards = Array.from($('cards').children);
      const active = cards.indexOf(document.activeElement);
      if (direction) cards[(Math.max(0, active) + direction + cards.length) % cards.length]?.focus();
      if (cmd === 'a') draft.choose(Math.max(active, 0));
      return;
    }
    if (cmd === 'x') return spinInput('pad', true);
    const action = {
      left: 'left',
      right: 'right',
      up: 'jump',
      a: 'jump',
      down: 'slide',
      b: 'slide',
      y: 'slap',
    }[cmd];
    if (action) simulation.input(action);
  },
  () => {
    if (padActive && mode === 'play') pause();
    padHints(false);
  },
);
const trialKeys = { KeyO: 'arrows', KeyC: 'cannon', KeyV: 'giant', KeyZ: 'armor', KeyK: 'purse', KeyM: 'march' };
const keys = {
  KeyF: 'spin',
  KeyT: 'slap',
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
  if (lostGraphics || !loaded || options.open || atlas.open || e.defaultPrevented) return;
  if (palace.panel) {
    if (e.code === 'Escape') {
      e.preventDefault();
      palace.close();
    }
    return;
  }
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (mode === 'play' && simulation.powers.choices) {
    if (/^(Digit|Numpad)[123]$/.test(e.code) && !e.repeat) draft.choose(Number(e.code.at(-1)) - 1);
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
    if (e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.preventDefault();
    return;
  }
  if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
  if (mode === 'end' && e.code === 'KeyR' && !e.repeat) return $('replay').click();
  if (mode === 'menu' && e.code === 'KeyM' && !e.repeat) return atlas.show();
  if (e.code === 'KeyH' && !e.repeat) return fillPalms();
  if (trialKeys[e.code] && TEST_MODE && mode === 'play' && !e.repeat && !simulation.powers.charge && !simulation.powers.effects.length) {
    simulation.powers.cast(simulation, trialKeys[e.code]);
    return;
  }
  if (e.code === 'KeyG' && !e.repeat) return fillRage();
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
// Only a release over a posed body triangle counts, never a drag across
// the scenery. Recompute skinned bounds on demand, not on every frame.
function tappedHero(e) {
  const rect = stage.getBoundingClientRect();
  const ray = new T.Raycaster();
  ray.setFromCamera({
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
  }, cam);
  let hit = false;
  pose.root.traverseVisible((m) => {
    if (hit || !m.isSkinnedMesh) return;
    m.computeBoundingSphere();
    if (m.boundingBox) m.computeBoundingBox();
    hit = ray.intersectObject(m, false).length > 0;
  });
  return hit;
}
const menuInteractive = () => loaded && mode === 'menu' && !palace.panel && !atlas.open && !options.open;
const dragged = (e) => Math.hypot(e.clientX - grab.startX, e.clientY - grab.startY) > (e.pointerType === 'mouse' ? 5 : 10);
let grab,
  turnSpeed = 0;
stage.addEventListener('pointerdown', (e) => {
  if (!menuInteractive() || !e.isPrimary || e.button !== 0) return;
  grab = { id: e.pointerId, x: e.clientX, startX: e.clientX, startY: e.clientY, time: performance.now() };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('grabbing');
});
stage.addEventListener('pointermove', (e) => {
  if (grab?.id !== e.pointerId) return;
  if (!grab.dragging && !dragged(e)) return;
  grab.dragging = true;
  const now = performance.now(),
    turn = ((e.clientX - grab.x) / innerWidth) * 7;
  pose.yaw += turn;
  turnSpeed = turn / Math.max(0.008, (now - grab.time) / 1000);
  grab.x = e.clientX;
  grab.time = now;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  stage.addEventListener(event, (e) => {
    if (grab?.id !== e.pointerId) return;
    if (!grab.dragging && event === 'pointerup' && !dragged(e) && menuInteractive() && tappedHero(e))
      audio.menuReply();
    if (!grab.dragging || performance.now() - grab.time > 80) turnSpeed = 0;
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
let touch, lastTap;
stage.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || simulation.powers.choices || e.button !== 0) return;
  if (e.pointerType === 'mouse') {
    spinInput(e.pointerId, true);
  } else {
    if (!e.isPrimary) {
      touch = lastTap = null;
      return;
    }
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
  }
  stage.setPointerCapture(e.pointerId);
});
function swipe(e) {
  if (touch?.id !== e.pointerId) return;
  const dx = e.clientX - touch.x,
    dy = e.clientY - touch.y;
  const distance = Math.min(34, 0.06 * Math.min(innerWidth, innerHeight));
  const scale = preferences.swipe === 'short' ? 0.66 : preferences.swipe === 'long' ? 1.48 : 1;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.max(12, distance * scale)) return;
  if (mode === 'play' && !simulation.powers.choices)
    simulation.input(
      Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide',
    );
  touch = lastTap = null;
}
stage.addEventListener('pointermove', swipe);
stage.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') return spinInput(e.pointerId, false);
  swipe(e);
  if (touch?.id !== e.pointerId) return;
  const tap = touch;
  touch = null;
  if (mode !== 'play' || simulation.powers.choices || e.timeStamp - tap.time > 240) {
    lastTap = null;
    return;
  }
  // Wait for release so a swipe starting near a previous tap always wins.
  if (
    lastTap &&
    e.timeStamp - lastTap.time <= 330 &&
    Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= 48
  ) {
    lastTap = null;
    simulation.input('spin');
  } else lastTap = { ...tap, time: e.timeStamp };
});
for (const event of ['pointercancel', 'lostpointercapture'])
  stage.addEventListener(event, (e) => {
    if (e.pointerType === 'mouse') spinInput(e.pointerId, false);
    if (touch?.id === e.pointerId) touch = lastTap = null;
  });
if (matchMedia('(pointer:coarse)').matches)
  document.querySelector('footer').innerHTML =
    '<div>↔ <span data-text="keyLane"></span></div><div>↑ <span data-text="keyJump"></span></div>' +
    '<div>↓ <span data-text="keySlide"></span></div><div>↻ <span data-text="keySpin"></span></div>';
footer.append(padHelp);
// Turkish or English for every word on screen; the voice stays Turkish.
let lastTip = 'tipDodge';
function language() {
  applyText();
  options.translate();
  atlas.translate();
  fillPadHints();
  palace?.refresh();
  if (TEST_MODE) $('rage').title = lang === 'tr' ? 'Gazabı doldur (G)' : 'Fill rage (G)';
  $('fillPalms').title =
    lang === 'tr' ? 'Dört avuç doldur (H) · T ile vur' : 'Fill four palms (H) · Press T to strike';
  $('fillPalms').setAttribute('aria-label', $('fillPalms').title);
  $('slap').title = lang === 'tr' ? 'Osmanlı Tokadı (T)' : 'Ottoman Slap (T)';
  $('slap').setAttribute('aria-label', $('slap').title);
  $('lang').querySelector('b').textContent = lang.toUpperCase();
  showPlace(simulation.startDistrict);
  $('sound').setAttribute('aria-label', audio.enabled ? t('soundOff') : t('soundOn'));
  if (audio.track) audio.indicate();
  $('tip').textContent = t(lastTip);
  if (mode === 'end' && simulation.completed) victory();
  if (mode === 'pause' || mode === 'end') {
    showSummary();
    $('title').textContent =
      mode === 'pause' ? t('paused') : t(simulation.completed ? 'finished' : 'ended');
    $('again').querySelector('span').textContent =
      mode === 'pause' ? t('resume') : t(canContinue() ? 'onward' : 'again');
  }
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
  const giant = simulation.powers.growth;
  const shell = simulation.powers.effects.find(f => f.id === 'cannon');
  const recoil = shell && !simulation.powers.firing
    ? 1 - T.MathUtils.smoothstep(simulation.time - shell.time, .05, .63) : 0;
  const shake = !preferences.shake
    ? 0
    : mode === 'fall'
      ? Math.sin(impact * 71) * 0.088 * (1 - impact)
      : giant
        ? 0.043 * giant * Math.sin(simulation.time * 39)
        : 0;
  cam.fov = mix(fov, menuFov, t);
  cam.near = front || mode === 'intro' ? 0.08 : 1.2;
  cam.far = clamp(simulation.speed * 1.55 + 26, 135, 206);
  const follow = clamp(1 - a * 0.93, 0.32, 0.74);
  const bank = simulation.bank;
  const rise =
    (elevation(simulation, simulation.distance + 8) - elevation(simulation, simulation.distance - 3)) /
    11;
  cam.position.set(
    mix(simulation.x * follow, 0, t) + shake + 0.42 * bank,
    mix(
      3.68 + .98 * recoil +
        simulation.branchHeight +
        1.21 * giant +
        (simulation.falling ? impact * 0.96 : simulation.y * 0.17) +
        0.3 * Math.abs(bank),
      portrait ? 1.66 : 1.58,
      t,
    ),
    mix(
      (portrait ? 6.62 : 5.59) + 1.57 * giant - (simulation.falling ? impact * 2.48 : 0),
      menuZ,
      t,
    ),
  );
  cam.rotation.set(
    mix(
      -0.255 - .079 * recoil - 0.05 * Math.abs(bank) + rise * 0.47 - (simulation.falling ? 0.78 * impact : 0),
      portrait ? -0.041 : -0.063,
      t,
    ),
    0,
    shake * 0.16 + 0.047 * bank,
    'YXZ',
  );
  // Swing the chase camera around the runner as the road curves behind
  // him. A straight tangent can otherwise put it inside a shop or sign.
  if (!front && mode !== 'intro') {
    const rear = simulation.route.frame(simulation.distance)(simulation.distance - cam.position.z);
    const angle = Math.atan2(rear.x, rear.z) * 0.78;
    const x = cam.position.x - simulation.x,
      z = cam.position.z;
    cam.position.x = simulation.x + x * Math.cos(angle) + z * Math.sin(angle);
    cam.position.z = z * Math.cos(angle) - x * Math.sin(angle);
    cam.rotation.y = angle;
  }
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
  if (palace?.panel === 'shop') return 0;
  return Math.min(2.67, portrait ? 0 : a * menuHeight * 0.197);
}
function draw(now) {
  if (lostGraphics) {
    requestAnimationFrame(draw);
    return;
  }
  padFrame();
  let elapsed = Math.max(0, (now - old) / 1000);
  // Leave the rendered contact frame on screen. Consume the stopped
  // interval here so neither the runner nor the seal catches up afterwards.
  if (mode === 'play' && hitStop > 0) {
    const held = Math.min(hitStop, elapsed);
    elapsed -= held;
    hitStop -= held;
    if (hitStop > 0) {
      old = now;
      requestAnimationFrame(draw);
      return;
    }
    document.body.classList.remove('slap-contact');
    audio.play('blast');
  }
  const frameTime = Math.min(elapsed, 0.1);
  const dt = frameTime * draft.frame(frameTime, mode === 'play');
  old = now;
  const here = district(simulation, simulation.distance);
  audio.keepMusic(mode);
  const frozen =
    mode === 'pause' ||
    mode === 'end' ||
    (mode === 'menu' && (atlas.open || options.open)) ||
    (mode === 'play' && dt === 0 && !$('draft').hidden);
  if (frozen && frozenFrame) {
    requestAnimationFrame(draw);
    return;
  }
  frozenFrame = frozen;
  if (mode !== 'pause' && mode !== 'end') {
    time += dt;
    if (mode === 'intro') openingShot(elapsed);
    else if (mode === 'play' && (simulation.powers.charge || simulation.powers.firing)) {
      simulation.step(simulation.powers.firing ? frameTime : elapsed);
      updateHud();
    } else if (mode === 'play') {
      if ($('draft').hidden && !simulation.powers.choices) resolution.sample(elapsed);
      acc += dt;
      while (acc >= STEP) {
        simulation.step(STEP);
        if (simulation.completed) {
          acc = 0;
          break;
        }
        const grounded =
          simulation.slide > 0 && simulation.y === 0 && !simulation.dead && !simulation.falling;
        if (grounded && !slidingOnGround) audio.shout('slideCry');
        slidingOnGround = grounded;
        acc -= STEP;
        if (simulation.powers.choices && $('draft').hidden) {
          acc = 0;
          break;
        }
      }
      if (simulation.completed) {
        updateHud();
        requestAnimationFrame(draw);
        return;
      }
      for (const effect of simulation.powers.effects) {
        if (effect.id !== 'slap') continue;
        for (const o of effect.targets) {
          if (o.pendingImpact && simulation.time >= o.slapAt) {
            o.pendingImpact = false;
            // Offscreen contacts still score, but must not replace nearby debris.
            if (o.at - simulation.distance <= sight(simulation.speed))
              showImpact(o, o.launched !== undefined);
          }
        }
      }
      unlockCheck();
      if (onCampaign) palace.career.tick(simulation);
      // Announce a new best once per run, the moment it is passed.
      if (!recordCalled && record > 0 && simulation.score > record) {
        recordCalled = true;
        audio.shout('record');
        audio.flourish();
      }
      if ($('draft').hidden && simulation.time >= nextQuip) {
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
      const grounded =
        simulation.y < 0.02 && !simulation.slide && !simulation.falling && !simulation.dead;
      if ($('draft').hidden && stride !== lastStride && grounded) {
        if (simulation.powers.timers.giant) audio.play('stomp');
        else audio.footstep(here);
      }
      lastStride = stride;
      if ($('draft').hidden) {
        if (simulation.powers.timers.march) audio.march(simulation.time - simulation.powers.started.march);
        else audio.drums(simulation.speed * 3.6);
      }
      if (!simulation.spin || !$('draft').hidden) audio.stopWind();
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
    audio.ambience(
      here,
      (mode === 'play' && !simulation.powers.charge && $('draft').hidden) || mode === 'intro',
    );
    if (mode === 'menu' && !palace.panel) {
      settleTurn(dt);
      if (!grab && !options.open && !atlas.open && !document.hidden) audio.menuIdle(Math.min(elapsed, 0.5));
    }
    const homeX = camera();
    pose(simulation, dt, time, front, homeX, impact, mode === 'intro' && !front ? INTRO - introTime : 0);
    personality(
      simulation,
      dt,
      time,
      palace.panel || mode,
      audio.speechFrame(),
      cam,
      pose.showSlap ? (time - pose.showSlap.start) * 0.61 : undefined,
    );
    palace.shop.update(simulation, time);
    env.draw(simulation, time, dt, front, cam);
  } else {
    camera();
    audio.ambience(here, false);
  }
  const winding = simulation.powers.charge;
  const firing = simulation.powers.firing;
  if (winding) chargeShot.render(winding.elapsed, preferences.shake);
  else {
    const slap = simulation.powers.effects.findLast((effect) => effect.id === 'slap');
    if (slap && preferences.shake && !hitStop) {
      const age = simulation.time - slap.time;
      const kick = Math.sin(48 * age) * Math.exp(-12 * age);
      cam.rotation.x += kick * 0.036;
      cam.rotation.z -= kick * 0.019;
    }
    const shell = simulation.powers.effects.find((effect) => effect.id === 'cannon');
    if (shell && !firing && preferences.shake) {
      const age = simulation.time - shell.time;
      cam.rotation.x += .04 * Math.sin(age * 53) * Math.exp(-age * 10);
    }
    renderer.render(scene, cam);
    if (firing) gunShot(firing.age, cam.aspect, preferences.shake);
    if (slap) slapImpact(slap, simulation.time, hitStop > 0, preferences.shake);
  }
  requestAnimationFrame(draw);
}
// The browser prepares gradients, shadows and glyphs the first time an
// overlay is painted. Show each game screen for a few frames behind the
// loader, which is kept a hair short of opaque so nothing gets skipped.
async function warmInterface() {
  const loader = $('loader'),
    body = document.body;
  const shown = ['guide', 'turn', 'result', 'curtain'].map((id) => $(id));
  // Paint the layered speech bubble before an enemy can answer the opening line.
  const reply = $('pala-reply');
  if (reply) {
    reply.textContent = 'Pala Rıza';
    reply.style.cssText = 'transform:translate3d(20px,185px,0);opacity:.9;--tip:40px';
    shown.push(reply);
  }
  const wait = () => new Promise((done) => setTimeout(done, 60));
  loader.style.opacity = 0.995;
  $('guideLabel').textContent = t('guideGap');
  $('turn').querySelector('span').textContent = t('turnRight');
  $('curtain').style.cssText = '--fade:0.5;--bars:8vh';
  $('flash').style.opacity = 1;
  // Include the segmented rage meter. Its first paint needs the fill
  // percentage and label normally assigned when gameplay begins.
  draft.frame(0, true);
  updateHud();
  for (const look of ['menu', 'intro', 'opening', 'play', 'charging', 'active', 'fall', 'end']) {
    body.dataset.mode = { opening: 'intro', charging: 'play', active: 'play' }[look] || look;
    if (look === 'opening') $('curtain').style.setProperty('--fade', 0);
    $('menu').inert = look !== 'menu';
    $('music').setAttribute('aria-pressed', String(look !== 'menu'));
    for (const el of shown) el.hidden = false;
    $('spin').classList.toggle('charging', look === 'charging');
    $('spin').classList.toggle('active', look === 'active');
    $('title').textContent = t('ended');
    // A completely full ring and a zero-width progress bar skip their
    // partial-fill paint paths. Exercise those states before the first run.
    $('spin').style.setProperty(
      '--charge',
      look === 'charging' ? '137deg' : look === 'active' ? '36deg' : '360deg',
    );
    $('location').style.setProperty('--metres', 0.3);
    await wait();
    if (look === 'play' || look === 'active' || look === 'charging') {
      $('result').hidden = $('curtain').hidden = true;
      $('flash').style.opacity = 0;
      $('turn').hidden = look !== 'charging';
      $('guide').hidden = look === 'play';
      // Exercise both the initial counter widths and the wider layout
      // after picking up coins. Restore all values from the run below.
      const metres = look === 'play' ? 1 : look === 'charging' ? 5 : 16;
      const coins = look === 'play' ? 0 : look === 'charging' ? 1 : 6;
      $('coins').textContent = fmt(coins);
      $('score').textContent = fmt(metres + coins * 25);
      $('metres').textContent = fmt(metres) + ' / ' + fmt(FINISH) + ' m';
      $('location').style.setProperty('--metres', metres / FINISH);
    }
    if (look === 'menu' || look === 'fall') {
      // Unlocking audio on the first gesture changes the header's raster
      // layer. Cover both button appearances before the opening shot.
      $('music').setAttribute('aria-pressed', String(look === 'menu'));
      $('result').hidden = true;
      $('flash').style.opacity = look === 'fall' ? 0.64 : 0;
      $('curtain').hidden = true;
    }
    if (look === 'end') $('flash').style.opacity = 1;
    await wait();
  }
  $('spin').classList.remove('charging', 'active');
  updateHud();
  $('flash').style.opacity = '';
  $('curtain').style.cssText = '';
  for (const el of shown) el.hidden = true;
  body.dataset.mode = mode;
  $('menu').inert = false;
  if (audio.track) audio.indicate();
  loader.style.opacity = '';
}
// Warm the starting route and shared effects before the first run.
const nextTask = () => new Promise((done) => setTimeout(done, 0));
async function load() {
  const jobs = env.stock(simulation.startDistrict),
    total = jobs.length + 5;
  let done = 0;
  const step = async (text) => {
    window.loading?.(0.5 + (0.5 * done++) / total, text);
    await nextTask();
  };
  await step(t('loadHero'));
  pose = await makeHero(scene);
  gunShot = bombardScene(renderer);
  chargeShot = makeChargeShot(scene, renderer, cam, pose.root);
  slapImpact = makeSlapImpact(renderer, cam, pose.root);
  pose.guards = titanGuards(pose.root);
  pose.moves = poseMoves;
  palace = createPalace({ pose, testMode: TEST_MODE, sim: simulation, audio });
  personality = createPersonality({ root: pose.root, scene, lang: () => lang });
  lightActor(pose.root);
  await step(t('loadRaiders'));
  await Promise.all([loadHazards(), artworkReady]);
  for (const job of jobs) {
    const id = districts.findIndex((d) => d.name === job.label);
    await step(t('building', id < 0 ? t('loadRoads') : placeName(id)));
    job.run();
  }
  await step(t('loadSounds'));
  await Promise.all([audio.prepare(), palace.career.prepare()]);
  await step(t('loadLamps'));
  camera();
  pose(simulation, 0, 0, front, 0, 0);
  env.draw(simulation, 0, 0, front, cam);
  await env.warm(renderer, cam);
  chargeShot.render(1.2, false);
  gunShot(BOMBARD.ignite + .05, cam.aspect, false);
  renderer.render(scene, cam);
  // Let the driver finish the full-screen passes before the browser
  // paints the short-lived interface states under the loading screen.
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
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
