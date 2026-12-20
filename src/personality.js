import { ShaderChunk, BufferAttribute, MathUtils, Quaternion, Vector3 } from 'three';
import { LANE, SLIDE, clamp } from './runner.js';
import { action, contactAt, GAP_HALF, laneAt, pickup } from './journey.js';
import { createReplies } from './replies.js';

const { abs, sin, cos, max } = Math;
const { smoothstep: smooth, lerp } = MathUtils;
const pulse = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const unit = 0.00204; // PalaRiza bind units, model/sculpt.js

// In source seconds so Bedesten voice rates keep the same accents.
function menuExpression(name, t) {
  if (name === 'menu')
    return max(0.54 * pulse(t, 0, 0.25, 0.61, 0.94), pulse(t, 2.41, 2.78, 4.01, 4.73));
  if (name === 'menuWait')
    return max(pulse(t, 0.52, 0.83, 1.93, 2.3), 0.81 * pulse(t, 2.31, 2.54, 2.97, 3.29));
  if (name === 'menuHands') return 0.66 * pulse(t, 0.08, 0.43, 1.14, 1.52);
  if (name === 'menuCoins')
    return max(0.55 * pulse(t, 0.29, 0.78, 1.36, 1.75), 0.93 * pulse(t, 1.75, 1.99, 2.26, 2.51));
  return 0;
}

// The teeth, mouth shadow and lower lip are painted into the face island.
// Spread the two rings bracketing the mouth, easing back into the chin well
// before the collar. Keep the original skin, atlas and draw call.
function bindJaw(face) {
  const geometry = face.geometry;
  const shapes = geometry.morphAttributes.position;
  const { position, uv } = geometry.attributes;
  let slot = shapes.findIndex((shape) => shape.name === 'JawOpen');
  if (slot < 0) {
    const delta = new BufferAttribute(new Float32Array(position.count * 3), 3);
    delta.name = 'JawOpen';
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i) * 2048,
        v = uv.getY(i) * 2048;
      const x = abs(position.getX(i)) / unit;
      if (v > 1920 && u < 640) {
        // Lift the roots of both whiskers slightly with the upper lip.
        delta.setY(i, unit * 7 * (1 - smooth(x, 18, 95)));
      } else if (u > 120 && u < 408 && v > 1060 && v < 1230) {
        const lip = pulse(v, 1060, 1090, 1109, 1132) * (1 - smooth(x, 14, 52));
        const chin = pulse(v, 1109, 1132, 1151, 1230) * (1 - smooth(x, 14, 74));
        delta.setXYZ(
          i,
          -position.getX(i) * 0.1 * chin,
          unit * (7 * lip - 23 * chin),
          unit * (2 * lip - 4 * chin),
        );
      }
    }
    slot = shapes.push(delta) - 1;
  }
  face.morphTargetDictionary.JawOpen = slot;
  face.morphTargetInfluences[slot] = 0;
}

// JawOpen alone cannot close teeth painted into the resting atlas.
// Compress that narrow band to a curved lip line while the jaw rests.
// Both texture reads follow the same coordinates, even after a wardrobe swap.
function bindLips(face) {
  const closed = { value: 1 };
  const mat = face.material;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.restLips = closed;
    shader.fragmentShader =
      'uniform float restLips;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 lipUV=vMapUv;
      vec2 p=lipUV*2048.-vec2(264.,1113.);
      float delta=p.y+.0025*p.x*p.x;
      float width=1.-smoothstep(47.,75.,abs(p.x));
      float seal=restLips*width*(1.-smoothstep(1.,47.,abs(delta)));
      lipUV.y+=smoothstep(-1.2,1.2,delta)*seal*16.5/1024. - seal*16.5/2048.;
      ${ShaderChunk.map_fragment.replaceAll('vMapUv', 'lipUV')}
    `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          ShaderChunk.emissivemap_fragment.replaceAll('vEmissiveMapUv', 'lipUV'),
        );
  };
  return closed;
}

// The regular Brows target raises both arches. Tilt just the inner ends
// for a scowl and keep the outer tips above the lids.
function bindScowl(face) {
  const g = face.geometry,
    attrs = g.morphAttributes.position;
  const arch = attrs[face.morphTargetDictionary.Brows];
  const p = g.attributes.position;
  const delta = new BufferAttribute(new Float32Array(3 * p.count), 3);
  for (let i = 0; i < p.count; i++) {
    if (!arch.getZ(i)) continue;
    const x = p.getX(i) / unit,
      inner = 1 - smooth(abs(x), 8, 49);
    delta.setXYZ(i, -Math.sign(x) * inner * unit * 2.2, (6 - 23 * inner) * unit, unit * 4);
  }
  delta.name = 'Scowl';
  const index = attrs.push(delta) - 1;
  face.morphTargetDictionary.Scowl = index;
  face.morphTargetInfluences[index] = 0;
  return index;
}

// Reach the right whisker in spine space. The other hand is already busy
// patting the sash in performance.js. Follow the head even during a glance.
function whiskerStroke(head, { arm, elbow, hand }) {
  const wrist = new Vector3(),
    aim = new Vector3(),
    pole = new Vector3();
  const upper = new Quaternion(),
    lower = new Quaternion(),
    palm = new Quaternion();
  const up = new Vector3(0, 1, 0),
    forward = new Vector3(0, 0, 1);
  const curlIn = new Quaternion().setFromAxisAngle(up, 0.26);
  const grip = new Quaternion().setFromAxisAngle(up, Math.PI + 0.35);
  const local = new Quaternion(),
    lift = new Quaternion();
  const a = elbow.position.length(),
    b = hand.position.length();
  const first = elbow.position.clone().normalize(),
    second = hand.position.clone().normalize();
  return (t, weight) => {
    const sweep = smooth(t, 0.54, 1.32);
    const curl = pulse(t, 1.05, 1.37, 1.43, 1.76);
    local.copy(arm.parent.quaternion).invert();
    wrist
      .set(-190 - 74 * sweep, 22 - 33 * sweep + 24 * curl, 201 - 44 * sweep)
      .multiplyScalar(unit)
      .applyQuaternion(head.quaternion)
      .add(head.position)
      .sub(arm.parent.position)
      .applyQuaternion(local)
      .sub(arm.position);
    const d = MathUtils.clamp(wrist.length(), abs(a - b) + 0.001, a + b - 0.001);
    const along = (a * a - b * b + d * d) / (2 * d);
    aim.copy(wrist).normalize();
    pole.set(-0.85, -1, 0.92);
    pole.addScaledVector(aim, -pole.dot(aim)).setLength(Math.sqrt(max(0, a * a - along * along)));
    pole.addScaledVector(aim, along);
    wrist.sub(pole).normalize();
    upper.setFromUnitVectors(first, pole.normalize());
    palm
      .copy(local)
      .multiply(head.quaternion)
      .multiply(curlIn)
      .multiply(lift.setFromAxisAngle(forward, 2.02 + 0.1 * curl))
      .multiply(grip);
    // Aim from the palm back to the elbow. The forearm's bind direction
    // becomes antiparallel to this reach as the fingers curl around the tip.
    lower.setFromUnitVectors(aim.copy(second).applyQuaternion(palm), wrist).multiply(palm);
    arm.quaternion.slerp(upper, weight);
    elbow.quaternion.slerp(upper.invert().multiply(lower), weight);
    hand.quaternion.slerp(lower.invert().multiply(palm), weight);
  };
}

// Record the smallest clearance during contact, but react only once the
// whole collision window is behind us. An ordinary jump isn't a close call.
function closePasses() {
  const tight = new WeakSet();
  let lastD = 0,
    lastX = 0,
    lastY = 0,
    lastSlide = 0,
    lastTime = 0;
  let nextMiss = 0,
    nextStartle = 0,
    lastCoins = 0;
  return (sim, state) => {
    const { distance, x, y, slide, time, coins, powers } = sim;
    let missed = false,
      close = false;
    const gathered = coins > lastCoins;
    if (gathered) state.sad = 0;
    for (const o of sim.objects) {
      if (o.taken || o.launched !== undefined || o.at > distance + 2 || o.at < lastD - 2) continue;
      if (pickup(o)) {
        // Some rows offer one trail per lane. Picking any one counts.
        if (
          o.kind === 'coin' &&
          lastD < o.at + 0.77 &&
          distance >= o.at + 0.77 &&
          !sim.objects.some((p) => p.kind === 'coin' && p.at === o.at && p.taken)
        )
          missed = true;
        continue;
      }
      if (sim.grace || powers.timers.giant || powers.timers.horse) continue;
      const kind = action(o.kind),
        gap = o.kind === 'gap';
      const edge = gap ? GAP_HALF : kind === 'slide' ? 0.76 : 0.93;
      const before = lastD - contactAt(o, lastTime),
        now = distance - contactAt(o, time);
      if (before >= edge || now < -edge || now <= before) continue;
      const leaving = now >= edge;
      const f = clamp(((leaving ? edge : -edge) - before) / (now - before));
      const width = kind === 'dodge' ? 1.08 : 1.19;
      const dx = o.wide ? 0 : abs(lerp(lastX, x, f) - LANE * laneAt(o, distance));
      const clearance = lerp(lastY, y, f) - (gap ? 0.04 : 0.92);
      const duck = slide > lastSlide ? slide : lerp(lastSlide, slide, f);
      if (
        dx >= width
          ? dx < width + 0.32
          : (kind === 'jump' && clearance >= 0 && clearance < 0.29) ||
            (kind === 'slide' && duck > 0 && (duck < 0.09 || duck > SLIDE - 0.09))
      )
        tight.add(o);
      if (leaving && tight.has(o)) close = true;
    }
    if (close && time >= nextStartle) {
      state.shock = 0.65;
      state.sad = 0;
      nextStartle = time + 1.55;
    } else if (missed && !gathered && !state.shock && time >= nextMiss) {
      state.sad = 0.92;
      nextMiss = time + 4.5;
    }
    lastD = distance;
    lastX = x;
    lastY = y;
    lastSlide = slide;
    lastTime = time;
    lastCoins = coins;
  };
}

// Windmill, try to balance on a tightrope, or grab at the departing fez.
// Keep the existing hip trajectory, planted feet and water entry intact.
function tumble(rig, age, variant, gap) {
  const w = smooth(age, 0, 0.17);
  const beat = age * (gap ? 17 : 21);
  const side = variant === 1 ? -1 : 1;
  rig.spine.rotation.z += w * side * (0.24 + 0.16 * sin(beat));
  rig.spine.rotation.x += w * (variant === 1 ? 0.36 : -0.18) * (1 - 0.4 * cos(beat));
  rig.head.rotation.y += w * side * (0.68 + 0.16 * cos(beat));
  rig.head.rotation.z -= w * side * 0.31;
  rig.tassel.rotation.z += w * 0.58 * sin(beat - 0.72);
  for (const { arm, elbow, hand, s } of rig.arms) {
    if (variant === 0) {
      arm.rotation.x = lerp(arm.rotation.x, -1.14 + s * 1.04 * sin(beat), w);
      arm.rotation.z = lerp(arm.rotation.z, s * 0.97 + 0.42 * cos(beat), w);
      elbow.rotation.x -= w * (0.52 + s * 0.5 * cos(beat));
    } else if (variant === 1) {
      arm.rotation.z = lerp(arm.rotation.z, s * 1.04 + 0.39 * sin(beat), w);
      arm.rotation.x = lerp(arm.rotation.x, 0.16 * s, w);
      hand.rotation.z += s * w * 0.61 * cos(beat);
    } else {
      arm.rotation.z = lerp(arm.rotation.z, s * (1.68 + 0.19 * sin(beat)), w);
      arm.rotation.x = lerp(arm.rotation.x, -0.19, w);
      elbow.rotation.z += s * w * (1.16 + 0.16 * cos(beat));
      hand.rotation.z += s * w * 0.38;
    }
  }
}

// Call once after applyPose, perform and the optional stunt pose. Those
// writers restore the base rotations and five original expressions each frame.
export function createPersonality({ root, lang }) {
  const part = (name) => root.getObjectByName(name);
  const face = part('Portrait');
  bindJaw(face);
  const lips = bindLips(face);
  const scowl = bindScowl(face);
  const shapes = face.morphTargetInfluences;
  const { JawOpen, Smile, Whiskers, Brows, Gaze, Blink } = face.morphTargetDictionary;
  const rig = {
    head: part('Head'),
    spine: part('Spine'),
    tassel: part('Tassel'),
    arms: ['R', 'L'].map((side, i) => ({
      arm: part('UpperArm' + side),
      elbow: part('Forearm' + side),
      hand: part('Hand' + side),
      s: i ? 1 : -1,
    })),
  };
  const { head, spine, tassel } = rig;
  const comb = whiskerStroke(head, rig.arms[0]);
  const reply = createReplies(lang);
  const state = { shock: 0, sad: 0 };
  let detect,
    route,
    lastMode,
    lastLine = '',
    lastTime = 0;
  let emphasis = 0;
  let volume = 0,
    idle = 0,
    quiet = 0,
    falling = 0,
    variant = -1;
  let turnStart = -Infinity,
    side = 1,
    pendingUntil = -Infinity;

  return function animate(sim, dt, time, mode, speech, camera, previewTime) {
    const name = speech?.name || '';
    const playing = mode === 'play' && !sim.dead;
    const reset = route !== sim.route || sim.time < lastTime || !detect;
    if (reset) {
      route = sim.route;
      detect = closePasses();
      turnStart = pendingUntil = -Infinity;
      state.shock = state.sad = volume = 0;
      lastLine = '';
    }
    lastTime = sim.time;
    reply(sim, playing, name, camera, reset);
    if (mode === 'pause') return;

    const level = name ? clamp(speech.level || 0) : 0;
    volume = lerp(volume, level, 1 - Math.exp(-dt * (level > volume ? 65 : 30)));
    if (volume < 0.002) volume = 0;
    let jaw = volume,
      lift = -0.32 * volume,
      grin = 0.17 * volume;
    idle = mode === 'menu' ? idle + dt : 0;
    quiet = name ? 0 : quiet + dt;
    if (mode === 'menu') {
      // A short inhale leads the yawn and the lids reopen after the jaw closes.
      const cycle = (idle + 14) % 18;
      const stroke = pulse(cycle, 0, 0.55, 1.46, 2.08);
      const twist = pulse(cycle, 0.58, 1.37, 1.49, 1.93);
      const rest = smooth(quiet, 0, 0.55);
      const yawn = pulse(cycle, 7, 7.82, 8.54, 9.24) * rest;
      const lids = pulse(cycle, 7.06, 7.62, 8.79, 9.39) * rest;
      head.rotation.x +=
        0.12 * stroke -
        (0.31 + 0.012 * sin(time * 14)) * yawn +
        0.095 * pulse(cycle, 9, 9.36, 9.44, 9.92) * rest;
      head.rotation.z += 0.065 * stroke - 0.085 * yawn;
      spine.rotation.x -= 0.085 * yawn;
      rig.arms[0].arm.rotation.z -= 0.39 * yawn;
      rig.arms[0].elbow.rotation.x -= 0.39 * yawn;
      shapes[Blink] = max(shapes[Blink], lids);
      shapes[Brows] += 0.47 * yawn + 0.32 * twist;
      jaw = max(jaw, yawn, 0.35 * pulse(cycle, 15.7, 15.99, 16.11, 16.5) * rest);
      lift += 0.5 * yawn - 1.12 * twist;
      grin += 0.76 * twist - yawn;
      if (stroke) comb(cycle, stroke);
    }
    if (playing) {
      state.shock = max(0, state.shock - dt);
      state.sad = max(0, state.sad - dt);
      detect(sim, state);
      const shock = pulse(state.shock, 0, 0.42, 0.55, 0.65);
      const sad = pulse(state.sad, 0, 0.39, 0.7, 0.92);
      const busy =
        sim.y ||
        sim.vy ||
        sim.slide ||
        sim.spin ||
        sim.moves?.ride ||
        sim.moves?.shoulder ||
        sim.moves?.roll ||
        sim.powers.charge ||
        sim.powers.choices;
      if (name !== lastLine && /^(quip[A-E]|kill|killAlt|record)$/.test(name)) {
        pendingUntil = sim.time + 1.25;
      }
      if (!name) pendingUntil = -Infinity;
      if (!busy && sim.time < pendingUntil && !state.shock) {
        turnStart = sim.time;
        pendingUntil = -Infinity;
        side = Math.sign(sim.x) || -side;
      }
      if (busy) turnStart = -Infinity;
      const turn = pulse(sim.time - turnStart, 0, 0.32, 0.76, 1.14);
      if (!busy) {
        spine.rotation.y += side * 0.42 * turn;
        head.rotation.y += side * 1.36 * turn;
        head.rotation.x += 0.32 * sad - 0.25 * shock - turn * (0.16 + 0.08 * volume);
        head.rotation.z += side * (0.21 * sad + 0.12 * turn - 0.16 * shock);
        tassel.rotation.z += side * (0.32 * shock - 0.23 * turn);
      }
      shapes[Gaze] += side * 0.91 * turn;
      shapes[Blink] += 0.42 * sad - 0.19 * shock;
      shapes[Brows] += 1.25 * shock + 0.49 * turn + 0.58 * sad;
      if (!name) jaw = max(jaw, 0.81 * shock);
      lift += 1.1 * sad - 0.98 * shock;
      grin += 0.68 * turn - 1.12 * sad - 0.85 * shock;
    }
    if (mode === 'fall' || (mode === 'end' && lastMode === 'fall')) {
      if (lastMode !== 'fall') {
        variant = (variant + 1) % 3;
        falling = 0;
      }
      falling += dt;
      tumble(rig, falling, variant, sim.falling);
      if (!name) jaw = max(jaw, pulse(falling, 0, 0.08, 0.31, 0.52));
      lift -= 0.63 * sin(falling * 24);
    }
    const charge = sim.powers.charge;
    const slap = sim.powers.effects.findLast((f) => f.id === 'slap');
    const strength = chargingOrStrike();
    function chargingOrStrike() {
      if (previewTime != null) return pulse(previewTime, 0, 0.08, 0.35, 0.66);
      if (!playing) return 0;
      if (charge) return smooth(charge.elapsed, 0, 0.23);
      return slap ? 1 - smooth(sim.time - slap.time, 0.28, 0.65) : 0;
    }
    const seconds = speech?.seconds ?? 0;
    const accent = mode === 'menu' ? menuExpression(name, seconds) * (0.78 + 0.22 * level) : 0;
    if (mode === 'menu' && name === 'menuHands')
      shapes[Brows] += 0.54 * pulse(seconds, 1.7, 2.21, 2.97, 3.32);
    emphasis = lerp(emphasis, accent, 1 - Math.exp(-dt * (accent > emphasis ? 11 : 5)));
    const frown = max(
      strength,
      emphasis,
      mode === 'menu' ? 0.39 * pulse((idle + 14) % 18, 0.62, 1, 1.32, 1.79) : 0,
    );
    shapes[scowl] = frown;
    shapes[Brows] *= 1 - frown;
    shapes[Blink] += frown * 0.12;
    grin -= frown * 0.66;
    // JawOpen is owned only here, always write it absolutely, including silence.
    lips.value = 1 - smooth(jaw, 0.015, 0.39);
    shapes[JawOpen] = jaw;
    shapes[Whiskers] = clamp(shapes[Whiskers] + lift, -1.45, 1.45);
    shapes[Smile] = clamp(shapes[Smile] + grin, -1.15, 1.15);
    shapes[Brows] = clamp(shapes[Brows], -1, 1.2);
    shapes[Gaze] = clamp(shapes[Gaze], -1, 1);
    shapes[Blink] = clamp(shapes[Blink], -0.17, 1);
    lastMode = mode;
    lastLine = name;
  };
}
