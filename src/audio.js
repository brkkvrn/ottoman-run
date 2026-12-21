import { collisionSound } from './collision-sound.js';
import { createFieldAudio } from './field-audio.js';
import { t } from './lang.js';
import firstLine from '../audio/haydebre.mp3';
import secondLine from '../audio/ezelim gafilleri.mp3';
import spinLine from '../audio/hobaaa.mp3';
import killLine from '../audio/cekiln yoldan deyyuslar.mp3';
import fallLine from '../audio/eyvayyandik.mp3';
import recordLine from '../audio/osmanliduramaz.mp3';
import menuLine from '../audio/anamenupala.mp3';
import menuWait from '../audio/palarizabeklemez.mp3';
import menuHands from '../audio/ellerimkuruyacak.mp3';
import menuCoins from '../audio/bekleyeneakcedusmez.mp3';
import slapCharge from '../audio/osmanlitokadi.mp3';
import slapImpact from '../audio/tokatsesi.mp3';
import giantLine from '../audio/kudret_truva.mp3';
import marchLine from '../audio/kudret_mehter.mp3';
import cannonLine from '../audio/kudret_sahi.mp3';
import arrowsLine from '../audio/kudret_ok.mp3';
import armorLine from '../audio/kudret_zirh.mp3';
import purseLine from '../audio/kudret_kese.mp3';
import quipA from '../audio/senisteben.mp3';
import quipB from '../audio/fermanpadisahindir.mp3';
import quipC from '../audio/deminedevranina.mp3';
import quipD from '../audio/kahrimizkilicimiz.mp3';
import quipE from '../audio/basuryan.mp3';
import killAlt from '../audio/gafillercekulun.mp3';
import slideLine from '../audio/haydeee.mp3';

export const QUIPS = ['quipA', 'quipB', 'quipC', 'quipD', 'quipE'];
// Add new menu recordings here in playback order.
const MENU_LINES = [
  ['menu', menuLine],
  ['menuWait', menuWait],
  ['menuHands', menuHands],
  ['menuCoins', menuCoins],
];
import { effectSamples, powerLevels } from './effects.js';
import { districtCue, footstep, stroke, mehter, FLOORS, ROOMS, BEAT, FIRST_BEAT } from './soundscape.js';
// Hicaz on D: the coin streak climbs this scale one note per coin.
const HICAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19, 20, 22, 24].map((k) => 587.33 * 2 ** (k / 12));

export class AudioFX {
  levels = { music: 100, voice: 100, effects: 100, ambience: 100 };
  setLevels(values) {
    Object.assign(this.levels,values);
    if (this.channels) {
      for (const [key,bus] of Object.entries(this.channels)) bus.gain.setTargetAtTime(this.levels[key]/100,this.ctx.currentTime,.02);
    }
    if (this.mode) this.mixSpeech();
  }
  enabled = true;
  musicEnabled = true;
  track = document.getElementById('fanfare');
  buffers = new Map();
  calls = new Map();
  voices = new Map();
  voiceRate = 1;
  speech = { name: '', level: 0 };
  nextSpeech = 0;
  nextKill = 'kill';
  // Palace Courtyard plays in the menu, Welcome Fanfare on the run.
  lobby = document.getElementById('lobby');
  songs() {
    return [this.track, this.lobby].filter(Boolean);
  }
  playSong(song) {
    song
      .play()
      .then(() => {
        this.blocked = false;
        this.indicate();
      })
      .catch((error) => {
        if (error.name === 'NotAllowedError') this.blocked = true;
        this.indicate();
      });
  }
  musicLevel() {
    const normal = this.mode === 'menu' || this.mode === 'intro' ? 0.75 : 1;
    const level = !this.levels.voice ? normal : this.lines ? 0.23 : this.voices.size ? normal * 0.45 : normal;
    return level * (this.levels.music / 100);
  }
  mixSpeech() {
    // Only change gain. A line ending must never resume muted music or undo a crash fade.
    if (!this.enabled || !this.musicEnabled || document.hidden || this.silenced) return;
    const song = this.mode === 'menu' && this.lobby ? this.lobby : this.track;
    if (!song || song.paused || song.leaving) return;
    this.fadeTo(song, this.musicLevel(), this.quiet() ? 430 : 90);
  }
  music(mode) {
    this.mode = mode;
    const track = this.track;
    if (!track) return;
    const audible = this.enabled && this.musicEnabled && !document.hidden;
    // A crash fades the music out. The next run starts the fanfare from the
    // top and fades it back in; the menu brings its own song back the same way.
    if (mode === 'fall' || mode === 'end') {
      this.silenced = true;
      for (const el of this.songs()) if (!el.paused) this.fadeTo(el, 0, 1400, () => el.pause());
      return;
    }
    if (!audible) {
      for (const el of this.songs()) {
        clearInterval(el.fade);
        el.pause();
      }
      return;
    }
    const song = mode === 'menu' && this.lobby ? this.lobby : track;
    for (const other of this.songs())
      if (other !== song && !other.paused && !other.leaving) {
        // Hand over: the old song fades out while the new one fades in.
        // Only once: a second call during the fade must not restart the
        // new song again.
        other.leaving = true;
        this.fadeTo(other, 0, 900, () => {
          other.leaving = false;
          other.pause();
        });
        song.fresh = true;
      }
    song.leaving = false;
    const target = this.musicLevel();
    if (this.silenced || song.fresh) {
      this.silenced = false;
      song.fresh = false;
      clearInterval(song.fade);
      song.currentTime = 0;
      song.volume = 0;
      song.raised = performance.now();
      this.playSong(song);
      this.fadeTo(song, target, 1600);
    } else if (song.paused) {
      clearInterval(song.fade);
      song.volume = target;
      this.playSong(song);
    } else this.fadeTo(song, target, this.quiet() ? 430 : 90);
  }
  // Checked once a second while the game draws. A browser can pause the
  // music on its own (a phone call or another app taking the audio, the
  // audio context being interrupted on iOS, a stalled media element), and
  // nothing else would start it again until the next screen change.
  keepMusic(mode) {
    const now = performance.now();
    if (now - (this.watched ?? 0) < 1000) return;
    this.watched = now;
    if (!this.track || mode === 'fall' || mode === 'end' || mode === 'pause') return;
    if (!this.enabled || !this.musicEnabled || document.hidden) return;
    // A run under way must never stay silenced after a restart.
    if (this.silenced) return this.music(mode);
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const song = mode === 'menu' && this.lobby ? this.lobby : this.track;
    if (song.paused) {
      if (song.leaving) return;
      if (!this.blocked) this.playSong(song);
      this.stalled = null;
      return;
    }
    // Left quiet by a fade that was cut short: bring it back up.
    const target = this.musicLevel();
    if (!song.leaving && song.volume < target * 0.5 && performance.now() - (song.raised ?? 0) > 2500) {
      song.raised = performance.now();
      this.fadeTo(song, target, 600);
    }
    // Playing but not moving for two checks in a row: nudge it.
    if (this.stalled && this.stalled.song === song && this.stalled.at === song.currentTime) {
      if (++this.stalled.count >= 2) {
        song.currentTime = (song.currentTime + 0.05) % (song.duration || 1);
        song.play().catch(() => {});
        this.stalled = null;
      }
    } else this.stalled = { song, at: song.currentTime, count: 0 };
  }
  fadeTo(el, target, ms, done) {
    clearInterval(el.fade);
    const start = performance.now(),
      volume = el.volume;
    el.fade = setInterval(() => {
      const remaining = Math.max(0, 1 - (performance.now() - start) / ms);
      el.volume = target + remaining * (volume - target);
      if (!remaining) {
        clearInterval(el.fade);
        done?.();
      }
    }, 30);
  }
  // On while it plays, and also while it waits silenced for the next run.
  musicOn() {
    return (
      this.songs().some((el) => !el.paused) ||
      (!this.blocked && !this.lobby?.dataset?.blocked && this.enabled && this.musicEnabled)
    );
  }
  indicate() {
    const button = document.getElementById('music');
    const on = this.musicOn();
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? t('musicOff') : t('musicOn');
    button.setAttribute('aria-label', button.title);
  }
  wake() {
    if (!this.enabled || !window.AudioContext) return;
    this.ctx ??= new AudioContext();
    if (!this.out) {
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended')
      this.ctx
        .resume()
        .then(() => this.routeMusic())
        .catch(() => {});
    else this.routeMusic();
    this.prepareScape();
    this.decodeCalls();
  }
  decodeCalls() {
    this.slapHit ??= this.ctx.decodeAudioData(slapImpact.slice().buffer)
      .then((clip) => { this.slapBuffer = clip; })
      .catch((error) => console.warn('Tokat efekti yüklenemedi', error));
    for (const [name, data] of [
      ['slapCharge', slapCharge],
      ['card_giant', giantLine],
      ['card_march', marchLine],
      ['card_cannon', cannonLine],
      ['card_arrows', arrowsLine],
      ['card_armor', armorLine],
      ['card_purse', purseLine],
      ['spin', spinLine],
      ['sample', firstLine],
      ['kill', killLine],
      ['killAlt', killAlt],
      ['slideCry', slideLine],
      ['fall', fallLine],
      ['record', recordLine],
      ...MENU_LINES,
      ['quipA', quipA],
      ['quipB', quipB],
      ['quipC', quipC],
      ['quipD', quipD],
      ['quipE', quipE],
    ]) {
      if (this.calls.has(name)) continue;
      this.calls.set(
        name,
        this.ctx.decodeAudioData(data.slice().buffer).catch((error) => {
          console.warn('Nida yüklenemedi', name, error);
          return null;
        }),
      );
    }
  }
  // Decode every voice line and render every effect before the first run.
  // An AudioContext created before a gesture stays suspended until wake().
  async prepare() {
    if (!window.AudioContext) return;
    try {
      this.ctx ??= new AudioContext();
      if (!this.out) {
        this.out = this.ctx.createGain();
        this.out.connect(this.ctx.destination);
      }
      for (const action of ['spin', 'strike', 'smash', ...Object.keys(powerLevels)]) this.effect(action);
      this.prepareScape();
      this.decodeCalls();
      this.prepareLines();
      await Promise.all([...this.calls.values(), this.clips, this.slapHit]);
    } catch (e) {
      console.warn('Sesler önceden hazırlanamadı', e);
    }
  }
  buffer(pcm) {
    const buffer = this.ctx.createBuffer(2, pcm[0].length, this.ctx.sampleRate);
    pcm.forEach((samples, i) => buffer.copyToChannel(samples, i));
    return buffer;
  }
  prepareScape() {
    if (this.scape) return;
    this.channels={};
    for(const key of ['voice','effects','ambience']){
      const g=this.ctx.createGain();
      g.gain.value=this.levels[key]/100;
      g.connect(this.out);
      this.channels[key]=g;
    }
    const rate = this.ctx.sampleRate;
    this.scape = {
      steps: FLOORS.map((floor) => [0, 1, 2].map((v) => this.buffer(footstep(floor, v, rate)))),
      strokes: Object.fromEntries(['düm', 'tek', 'zil'].map((k) => [k, this.buffer(stroke(k, rate))])),
      mehter: this.buffer(mehter(rate)),
      hall: this.ctx.createBuffer(2, Math.round(rate * 2.6), rate),
    };
    // Impulse response of the hall the music echoes in, built here rather
    // than on the first tap.
    for (let c = 0; c < 2; c++) {
      const x = this.scape.hall.getChannelData(c);
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp((-i / rate) * 2.4);
    }
    // Ambience and davul each get their own level.
    // Build the convolution kernel during loading, before the first click.
    this.hall = this.ctx.createConvolver();
    this.hall.buffer = this.scape.hall;
    this.fieldAudio = createFieldAudio(this.ctx, this.channels.ambience, (kind) =>
      this.buffer(districtCue(kind, rate)),
    );
    this.drumBus = this.ctx.createGain();
    this.drumBus.connect(this.out);
  }
  one(buffer, volume = 1, rate = 1, at = 0, bus = this.channels?.effects ?? this.out) {
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start(at || this.ctx.currentTime);
    return source;
  }
  // Field recordings and short accents share the ambience bus. Music keeps its own acoustics.
  ambience(id, on) {
    this.fieldAudio?.(id, on && this.enabled && !document.hidden, this.levels.voice > 0 && !this.quiet());
    id = [0, 1, 2, 3, 4, 5, 2, 1, 1, 1][id];
    if (!on || !this.wet || id === this.roomId) return;
    this.roomId = id;
    const now = this.ctx.currentTime;
    this.wet.gain.setTargetAtTime(ROOMS[id].wet, now, 0.8);
    this.tone.frequency.setTargetAtTime(ROOMS[id].cutoff, now, 0.8);
  }
  footstep(id) {
    id = [0, 1, 2, 3, 4, 5, 0, 0, 1, 2][id];
    if (!this.scape || !this.enabled || this.ctx.state !== 'running') return;
    const set = this.scape.steps[id];
    this.one(
      set[Math.floor(Math.random() * set.length)],
      0.3 + 0.12 * Math.random(),
      0.92 + 0.16 * Math.random(),
    );
  }
  flourish() {
    if (this.scape && this.enabled && this.ctx.state === 'running') this.one(this.scape.mehter, 0.75);
  }
  // Route the fanfare through Web Audio so districts can colour it. Only
  // after a gesture: a suspended context would silence the element.
  routeMusic() {
    if (this.musicSource || !this.track || !this.scape || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    this.musicSource = ctx.createMediaElementSource(this.track);
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 17000;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.06;
    const hall = this.hall;
    this.musicSource.connect(this.tone);
    this.tone.connect(this.out);
    this.tone.connect(this.wet).connect(hall).connect(this.out);
  }
  // As the run speeds up a davul joins the fanfare on its beat: düm from
  // 45 km/h, tek between the beats from 90, a zil splash from 140.
  drums(kmh) {
    const track = this.track;
    if (
      !this.scape ||
      !this.enabled ||
      this.ctx?.state !== 'running' ||
      !track ||
      track.paused ||
      !this.quiet()
    ) {
      this.nextBeat = null;
      return;
    }
    const level = (from, span) => Math.min(1, Math.max(0, (kmh - from) / span));
    const dum = level(45, 55),
      tek = level(90, 60),
      zil = level(140, 80);
    if (!dum) return (this.nextBeat = null);
    const now = this.ctx.currentTime,
      song = track.currentTime;
    // Half-beat grid in song time; rebuild it after a seek or the loop wraps.
    const grid = (k) => FIRST_BEAT + (k * BEAT) / 2;
    if (this.nextBeat == null || song < this.songAt - 0.05 || grid(this.nextBeat) < song - 0.3)
      this.nextBeat = Math.ceil(((song - FIRST_BEAT) * 2) / BEAT);
    this.songAt = song;
    const fade = track.volume;
    while (grid(this.nextBeat) < song + 0.18) {
      const at = grid(this.nextBeat);
      if (at > track.duration - 0.05) break;
      const when = now + (at - song) / (track.playbackRate || 1);
      if (when >= now) {
        const k = this.nextBeat;
        if (k % 2 === 0) this.one(this.scape.strokes['düm'], 0.55 * dum * fade, 1, when, this.drumBus);
        else if (tek) this.one(this.scape.strokes.tek, 0.3 * tek * fade, 1, when, this.drumBus);
        if (zil && k % 4 === 2)
          this.one(this.scape.strokes.zil, 0.22 * zil * fade, 1, when, this.drumBus);
      }
      this.nextBeat++;
    }
  }
  accents = new Set();
  accent(buffer, volume, rate = 1) {
    if (!this.enabled || !this.levels.effects || this.ctx?.state !== 'running') return;
    const node = this.one(buffer, volume * (this.quiet() ? 1 : .76), rate);
    this.accents.add(node);
    node.onended = () => this.accents.delete(node);
  }
  stopAccents() {
    for (const node of this.accents) node.stop();
    this.accents.clear();
    this.marchBeat = -1;
  }
  march(time) {
    if (!this.scape) return;
    const beat = Math.floor(time / .238);
    if (beat === this.marchBeat) return;
    this.marchBeat = beat;
    if (beat < 4) return;
    const sound = ['düm', 'tek', 'tek', 'zil', 'düm', 'tek', 'düm', 'tek'][beat % 8];
    this.accent(this.scape.strokes[sound], sound === 'zil' ? .22 : .37);
  }
  effect(action) {
    if (!this.buffers.has(action)) {
      const ctx = this.ctx,
        pcm = effectSamples(action, ctx.sampleRate);
      const buffer = ctx.createBuffer(2, pcm[0].length, ctx.sampleRate);
      pcm.forEach((samples, i) => buffer.copyToChannel(samples, i));
      this.buffers.set(action, buffer);
    }
    return this.buffers.get(action);
  }
  stopShouts() {
    this.pendingCard = null;
    for (const voice of this.voices.values()) if (voice.buffer) voice.stop();
    this.voices.clear();
    this.mixSpeech();
  }
  // Let a spoken line finish, discard requests that are still decoding.
  leaveScene() {
    this.stopAccents();
    this.pendingCard = null;
    for (const [key, voice] of this.voices) {
      if (voice.buffer && voice.begins <= this.ctx.currentTime) continue;
      if (voice.buffer) voice.stop();
      this.voices.delete(key);
    }
    this.mixSpeech();
  }
  speaking(name) {
    const source = this.voices.get(name);
    return !!source && source.begins <= this.ctx.currentTime && this.ctx.currentTime < source.ends;
  }
  // The same Web Audio clock drives the animation and the scheduled voice.
  // Read only a short window of the decoded clip, never music or sound effects.
  speechFrame() {
    const speech = this.speech;
    const now = this.ctx?.currentTime;
    let source;
    if (this.enabled && this.levels.voice && this.ctx?.state === 'running') {
      source = this.lines?.find((s) => s.begins <= now && now < s.ends);
      if (!source) {
        for (const voice of this.voices.values())
          if (voice.begins <= now && now < voice.ends) {
            source = voice;
            break;
          }
      }
    }
    speech.name = source?.lineName ?? '';
    speech.level = 0;
    speech.seconds = source ? (now - source.begins) * source.playbackRate.value + source.offset : 0;
    if (!source) return speech;
    const data = source.buffer.getChannelData(0);
    const from = Math.floor(speech.seconds * source.buffer.sampleRate);
    const end = Math.min(data.length, from + Math.floor(source.buffer.sampleRate * 0.035));
    let total = 0;
    for (let i = from; i < end; i += 4) total += data[i] * data[i];
    speech.level = Math.min(1, 6 * Math.sqrt((total * 4) / Math.max(1, end - from)));
    return speech;
  }
  scheduleSpeech(source, name, clip, at, rate = this.voiceRate, offset = 0) {
    source.buffer = clip;
    source.lineName = name;
    source.playbackRate.value = rate;
    source.connect(this.channels?.voice ?? this.out);
    source.begins = at;
    // haydeee.mp3 has 140 ms of near-silence before the aspirated H.
    source.offset = name === 'slideCry' ? 0.14 : offset;
    source.ends = at + (clip.duration - source.offset) / source.playbackRate.value;
    source.start(at, source.offset);
  }
  // Nobody is talking: no voice line and no opening dialogue.
  quiet() {
    return !this.voices.size && !this.lines;
  }
  menuDelay = 3;
  menuIndex = 0;
  menuReply() {
    if (!this.enabled || !this.levels.voice || !this.quiet()) return;
    this.wake();
    if (!this.ctx) return;
    const options = [...MENU_LINES.map(([key]) => key), ...QUIPS].filter(
      (key) => key !== this.lastMenuLine && this.calls.has(key),
    );
    if (!options.length) return;
    this.lastMenuLine = options[Math.floor(Math.random() * options.length)];
    this.menuDelay = 35 + Math.random() * 20;
    this.shout(this.lastMenuLine, this.voiceRate, 0, true);
  }
  menuIdle(dt) {
    if (!this.enabled || !this.levels.voice || this.ctx?.state !== 'running') return;
    this.menuDelay -= dt;
    if (this.menuDelay > 0 || !this.quiet() || this.ctx.currentTime < this.nextSpeech) return;
    if (MENU_LINES[this.menuIndex][0] === this.lastMenuLine)
      this.menuIndex = (this.menuIndex + 1) % MENU_LINES.length;
    this.lastMenuLine = MENU_LINES[this.menuIndex][0];
    this.shout(this.lastMenuLine);
    this.menuIndex = (this.menuIndex + 1) % MENU_LINES.length;
    this.menuDelay = 35 + Math.random() * 20;
  }
  // The cinematic has a fixed duration. Fade any previous remark out in
  // the quiet lead-in before the first syllable of "Ya Allah".
  clearForSlap() {
    this.pendingCard = null;
    const now = this.ctx.currentTime;
    for (const voice of [...this.voices.values(), ...(this.lines || [])]) {
      if (!voice.buffer) continue;
      const fade = this.ctx.createGain();
      voice.disconnect();
      voice.connect(fade).connect(this.channels?.voice ?? this.out);
      fade.gain.setValueAtTime(1, now);
      fade.gain.linearRampToValueAtTime(0, now + 0.06);
      voice.stop(now + 0.06);
    }
    this.voices.clear();
    this.lines = null;
  }
  // A quick card choice can arrive while the previous attack is still audible.
  // Keep only the latest choice, and only until the player leaves this scene.
  playPendingCard() {
    if (!this.pendingCard || !this.quiet()) return;
    const name = this.pendingCard;
    this.pendingCard = null;
    this.shout(name);
  }
  async shout(name, rate = this.voiceRate, offset = 0, tapped = false) {
    if (!this.enabled || !this.levels.voice || !this.ctx) return;
    const charge = name === 'slapCharge';
    const card = name.startsWith('card_');
    if (charge) {
      if (this.voices.has(name)) return;
      if (!this.quiet()) this.clearForSlap();
      rate = 1;
    } else if (!this.quiet()) {
      if (card) this.pendingCard = name;
      return;
    }
    const preview = name === 'sample';
    const now = this.ctx.currentTime;
    if (!charge && !preview && !card && !tapped && now < this.nextSpeech) return;
    const victory = name === 'kill';
    if (victory) name = this.nextKill;
    const source = this.ctx.createBufferSource();
    this.voices.set(name, source);
    const clip = await this.calls.get(name);
    if (this.voices.get(name) !== source) return;
    const finish = () => {
      if (this.voices.get(name) !== source) return;
      this.voices.delete(name);
      if (source.buffer && !preview) this.nextSpeech = this.ctx.currentTime + 1.15;
      this.playPendingCard();
      this.mixSpeech();
    };
    if (!clip || !this.enabled || this.lines || (!preview && this.ctx.currentTime - now > 0.15)) return finish();
    source.onended = finish;
    this.scheduleSpeech(source, name, clip, this.ctx.currentTime + (name === 'fall' ? 0.19 : 0), rate, offset);
    if (victory) this.nextKill = name === 'kill' ? 'killAlt' : 'kill';
    this.mixSpeech();
  }
  stopLines() {
    this.lines?.forEach((node) => node.stop());
    this.lines = null;
    this.mixSpeech();
  }
  prepareLines() {
    if (!this.ctx || !this.enabled) return;
    this.clips ??= Promise.all(
      [firstLine, secondLine].map((data) => this.ctx.decodeAudioData(data.slice().buffer)),
    ).catch((e) => {
      console.warn('Sefer nidası yüklenemedi', e);
      return [];
    });
  }
  async opening(onEnd) {
    if (!this.enabled || !this.levels.voice || !this.ctx || this.lines) return;
    const ctx = this.ctx,
      sources = [];
    this.lines = sources;
    const finish = () => {
      if (this.lines === sources) {
        this.lines = null;
        this.nextSpeech = ctx.currentTime + 0.85;
        this.playPendingCard();
        onEnd();
      }
    };
    try {
      const clips = await this.clips;
      if (this.lines !== sources) return;
      if (!clips?.length) return finish();
      this.mixSpeech();
      let at = ctx.currentTime + 0.01;
      for (const voice of this.voices.values()) at = Math.max(at, voice.ends || 0);
      for (const clip of clips) {
        const voice = ctx.createBufferSource();
        this.scheduleSpeech(voice, sources.length ? 'second' : 'first', clip, at);
        sources.push(voice);
        at = voice.ends;
      }
      sources.ends = at;
      sources.at(-1).onended = finish;
    } catch (e) {
      finish();
      this.clips = null;
      console.warn('Açılış sesleri yüklenemedi', e);
    }
  }
  stopWind() {
    if (!this.wind) return;
    const { source, gain } = this.wind;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.015);
    source.stop(now + 0.08);
    this.wind = null;
  }
  play(action, kind) {
    if (action === 'spinEnd') return this.stopWind();
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (Object.hasOwn(powerLevels, action)) {
      if (!this.levels.effects) return;
      const vary = ['stomp', 'shellHit', 'drawCoin', 'arrowFlight', 'arrowLand'].includes(action);
      this.accent(this.effect(action), powerLevels[action], vary ? .95 + Math.random() * .1 : 1);
      return;
    }
    if (action === 'slapImpact') {
      if (!this.slapBuffer || !this.levels.effects) return;
      const hit = ctx.createBufferSource();
      hit.buffer = this.slapBuffer;
      hit.connect(this.channels?.effects ?? this.out);
      // The crack begins 47 ms into tokatsesi.mp3.
      hit.start(ctx.currentTime, 0.045);
      return;
    }
    if (['spin', 'strike', 'smash'].includes(action)) {
      const source = ctx.createBufferSource();
      source.buffer = this.effect(action);
      if (action === 'spin') {
        this.stopWind();
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.78, ctx.currentTime + 0.06);
        gain.gain.setTargetAtTime(0.42, ctx.currentTime + 0.24, 0.16);
        source.loop = true;
        this.wind = { gain, source };
        source.connect(gain).connect(this.channels.effects);
      } else source.connect(this.channels.effects);
      source.start();
      return;
    }
    const tone = (a, b, len, vol, type = 'sine', delay = 0) => {
      const at = ctx.currentTime + delay,
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(a, at);
      osc.frequency.exponentialRampToValueAtTime(b, at + len);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(vol, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(gain).connect(this.channels.effects);
      osc.start(at);
      osc.stop(at + len + 0.03);
    };
    if (action === 'purchase') {
      // Drawer latch, a pair of loose coins, then the brass bell.
      tone(440, 79, 0.063, 0.13, 'triangle');
      tone(190, 47, 0.105, 0.13, 'triangle', 0.043);
      for (const [delay, hz, length] of [
        [0.071, 2060, 0.13],
        [0.124, 2510, 0.12],
        [0.166, 1440, 0.49],
      ]) {
        tone(hz, hz * 0.998, length, 0.085, 'sine', delay);
        tone(hz * 1.57, hz * 1.566, length * 0.63, 0.041, 'sine', delay);
        tone(hz * 2.31, hz * 2.3, length * 0.34, 0.024, 'sine', delay);
      }
    }
    if (action === 'splash')
      for (let i = 0; i < 8; i++) tone(105 + i * 26, 510 + i * 39, 0.15, 0.042, 'sine', i * 0.023);
    if (action === 'jump') tone(210, 760, 0.28, 0.12, 'triangle');
    if (action === 'blast') {
      tone(171, 31, 0.61, 0.24, 'triangle');
      tone(84, 24, 0.48, 0.15, 'sawtooth');
      if (this.scape) this.one(this.scape.strokes['düm'], 0.84);
    }
    if (action === 'seal') [660, 880, 1320].forEach((f, i) => tone(f, f, 0.32, 0.07, 'sine', i * 0.075));
    if (action === 'seal' && this.scape) {
      this.one(this.scape.strokes['düm'], 0.7);
      this.one(this.scape.strokes.zil, 0.3, 1, ctx.currentTime + 0.15);
    }
    if (action === 'insignia') {
      [587, 740, 880, 1175].forEach((f,i)=>tone(f,f,.23+i*.05,.068,'sine',i*.062));
    }
    if (action === 'save') tone(1200, 165, 0.44, 0.13, 'triangle');
    if (action === 'turn') {
      tone(494, 659, 0.13, 0.09, 'triangle');
      tone(740, 988, 0.18, 0.08, 'sine', 0.08);
    }
    if (action === 'slide') tone(255, 50, 0.22, 0.07, 'triangle');
    if (action === 'land') tone(98, 51, 0.105, 0.12);
    if ((action === 'hit' || action === 'save') && kind !== 'gap' && this.levels.effects) {
      this.one(collisionSound(ctx, kind), action==='save' ? 0.68 : 1);
    }
    if (action === 'coin') {
      // A streak of coins climbs the Hicaz scale; a pause starts it over.
      if (ctx.currentTime - (this.coinAt ?? -9) > 1.6) this.coinRun = 0;
      this.coinAt = ctx.currentTime;
      const f = HICAZ[Math.min(this.coinRun++, HICAZ.length - 1)];
      tone(f, f, 0.2, 0.09, 'triangle');
      tone(f * 2, f * 2, 0.16, 0.04, 'sine', 0.035);
      if (this.coinRun > HICAZ.length) tone(f * 3, f * 3, 0.12, 0.025, 'sine', 0.07);
    }
  }
}
