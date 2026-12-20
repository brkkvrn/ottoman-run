import { Vector3 } from 'three';
import { LANE, clamp } from './runner.js';
import { elevation } from './journey.js';

// One silent aside, from one visible opponent. Keep each line short enough
// to read in a single glance on the approach.
const retorts = {
  first: ['Hele bi’ dur!', 'Hold it!'],
  second: ['Kimi eziyorsun?', 'Crush who?'],
  quipA: ['Bir de çay iste!', 'Want tea too?'],
  quipB: ['Hani mühür?', 'Where’s the seal?'],
  quipC: ['Demli olsun!', 'Strong tea, then!'],
  quipD: ['Kınında dursun!', 'Keep it sheathed!'],
  quipE: ['Aman, başım!', 'Mind my head!'],
  spin: ['Başım döndü!', 'I’m dizzy!'],
  slideCry: ['Yerler ıslak!', 'Wet floor!'],
  kill: ['Çekildik ya!', 'We did move!'],
  killAlt: ['Ben yolcuyum!', 'Just passing!'],
  record: ['Bi’ soluklan!', 'Take a breath!'],
};
const sentry = [
  ['Fermanın var mı?', 'Got a permit?'],
  ['Geçiş bir akçe!', 'One coin, please!'],
  ['Parola, bre!', 'Password!'],
];
const raider = [
  ['Yavaş be Pala!', 'Easy, Pala!'],
  ['Bıyığa bak!', 'What a ’stache!'],
  ['Yol benim!', 'My road!'],
  ['Nereye böyle?', 'Off somewhere?'],
];

function makeLabel() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const node = document.createElement('div');
  node.id = 'pala-reply';
  node.setAttribute('aria-hidden', 'true');
  node.hidden = true;
  const css = document.createElement('style');
  css.textContent = `
    #pala-reply {
      position:fixed; left:0; top:0; pointer-events:none;
      width:8.7em; padding:.3em .48em .39em; border-radius:1.18em;
      font:600 1em/1.15 Barlow,sans-serif; text-align:center; white-space:nowrap;
      color:#521b28; text-shadow:0 1px #fff9d4;
      background:
        radial-gradient(ellipse at 45% 12%,#fffbe6cc,transparent 80%),
        repeating-linear-gradient(32deg,#9f4f1410 0 1px,transparent 1px 3px),
        repeating-linear-gradient(-32deg,#b4752212 0 1px,transparent 1px 4px),
        linear-gradient(#ffda8b,#fff0c4 36%,#ffe4a3 89%,#eba543);
      box-shadow:inset 0 0 0 1px #fffad8,inset 0 0 0 2px #bd6d30,
        0 0 0 2px #ffc458,0 0 0 3.5px #491a2a,0 4px 7px #1e0717ad;
    }
    #pala-reply::before {
      content:""; position:absolute; top:-.27em; left:calc(50% - .3em);
      width:.6em; height:.6em; transform:rotate(45deg); border-radius:20%;
      background:radial-gradient(circle at 32% 30%,#b8ffef,#128279 36%,#104442 60%);
      box-shadow:0 0 0 1.5px #ffd367,0 0 0 2.5px #812e20;
    }
    #pala-reply::after {
      content:""; position:absolute; left:var(--tip); bottom:-.39em;
      width:.67em; height:.67em; border-radius:0 0 2px 0;
      transform:translateX(-50%) rotate(45deg);
      background:linear-gradient(135deg,#ffe9b4,#ffda8b 72%,#db8635);
      box-shadow:2px 2px #ffbf54,3.3px 3.3px #491a2a;
    }
    body:not([data-mode="play"]) #pala-reply { display:none }
  `;
  document.head.append(css);
  stage.after(node); // Below the HUD, turn cues and all interactive controls.
  return node;
}

export function createReplies(lang) {
  const point = new Vector3();
  const label = typeof document !== 'undefined' ? makeLabel() : null;
  let speaker,
    phrase,
    next = 0,
    started = 0,
    last = '',
    response,
    expires;
  let guardIndex = 0,
    raiderIndex = 0,
    tail;
  function hide() {
    if (label && !label.hidden) label.hidden = true;
    speaker = null;
  }
  return (sim, playing, name, camera, reset) => {
    if (reset) {
      hide();
      started = -Infinity;
      next = 0;
      last = '';
      response = null;
    }
    if (!playing || !camera || typeof document === 'undefined') return hide();
    const { time, speed, distance } = sim;
    if (name !== last && retorts[name]) {
      response = retorts[name];
      expires = time + 3.6;
      next = Math.max(started + 5, time + 0.35);
    }
    last = name;
    if (
      speaker &&
      (speaker.taken ||
        speaker.launched !== undefined ||
        time - started >= 1.38 ||
        speaker.at - distance < 1.8 ||
        !sim.objects.includes(speaker))
    )
      hide();
    if (!speaker && time < next) return;
    if (sim.turn || sim.moveHint || sim.branchHint || sim.powers.choices || sim.powers.timers.giant)
      return hide();
    if (!speaker) {
      let nearest = Math.min(31, 2 + speed * 1.56);
      for (const o of sim.objects) {
        if (o.kind !== 'raider' && o.kind !== 'sentinel') continue;
        const dz = o.at - distance;
        if (
          o.taken ||
          o.branch ||
          o.onScreen === false ||
          o.launched !== undefined ||
          dz > nearest ||
          dz < 2 + speed * 0.74
        )
          continue;
        nearest = dz;
        speaker = o;
      }
      if (!speaker) return;
      tail = null;
      phrase =
        response && time <= expires
          ? response
          : speaker.kind === 'sentinel'
            ? sentry[guardIndex++ % sentry.length]
            : raider[raiderIndex++ % raider.length];
      response = null;
      started = time;
      next = time + 10;
    }
    const at = speaker.at;
    const { x, z } = sim.route.frame(distance)(at, speaker.lane * LANE);
    const y = elevation(sim, at) - elevation(sim, distance) + 2.83;
    camera.updateMatrixWorld();
    point.set(x, y, z).project(camera);
    if (Math.abs(point.x) > 0.94 || Math.abs(point.z) > 1 || point.y > 0.63 || point.y < -0.08)
      return hide();
    if (!label) return hide();
    const w = window.innerWidth,
      h = window.innerHeight;
    const size = clamp(Math.min(w * 0.04, h * 0.025), 14, 20);
    const anchor = (w * (point.x + 1)) / 2,
      width = 8.7 * size;
    // Keep the same side as the camera tracks a lane change.
    tail ??= point.x < 0 ? 0.76 : 0.24;
    const left = clamp(anchor - width * tail, 9, w - width - 9);
    const top = ((1 - point.y) * h) / 2 - size * 2.45;
    if (top < (h > w ? 104 : 68) || (sim.y > 0.65 && Math.abs(point.x) < 0.26)) return hide();
    const age = time - started;
    const opacity = clamp(
      Math.min(age / 0.1, (1.38 - age) / 0.16, (at - distance - 1.8) / (0.15 * speed)),
    );
    const line = phrase[lang() === 'en' ? 1 : 0];
    if (label.textContent !== line) label.textContent = line;
    label.style.fontSize = size + 'px';
    label.style.setProperty('--tip', clamp(anchor - left, size, width - size) + 'px');
    label.style.transform =
      'translate3d(' + Math.round(left) + 'px,' + Math.round(top + 5 * (1 - opacity)) + 'px,0)';
    label.style.opacity = opacity;
    label.hidden = false;
  };
}
