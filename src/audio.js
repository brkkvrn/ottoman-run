import firstLine from '../audio/haydebre.mp3';
import secondLine from '../audio/ezelim gafilleri.mp3';
import spinLine from '../audio/hobaaa.mp3';
import speedLine from '../audio/cekiln yoldan deyyuslar.mp3';
import { effectSamples } from './effects.js';

export class AudioFX {
  enabled = true;
  musicEnabled = true;
  track = document.getElementById('fanfare');
  buffers = new Map();
  calls = new Map();
  voices = new Map();
  music(mode) {
    const track = this.track;
    if (!track) return;
    clearInterval(this.fade);
    const audible = this.enabled && this.musicEnabled && !document.hidden;
    if (!audible) {
      track.pause();
      return;
    }
    const target = this.lines ? 0.23 : mode === 'menu' || mode === 'intro' ? 0.75 : 1;
    if (track.paused) {
      track.volume = target;
      track.play().catch(() => this.indicate());
    } else if (track.volume !== target) {
      const start = performance.now(),
        volume = track.volume;
      this.fade = setInterval(() => {
        const remaining = Math.max(0, 1 - (performance.now() - start) / (target === 0.23 ? 90 : 430));
        track.volume = target + remaining * (volume - target);
        if (!remaining) clearInterval(this.fade);
      }, 30);
    }
  }
  indicate() {
    const button = document.getElementById('music');
    const on = !this.track.paused;
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Musikiyi sustur' : 'Musikiyi çal';
    button.setAttribute('aria-label', button.title);
  }
  wake() {
    if (!this.enabled || !window.AudioContext) return;
    this.ctx ??= new AudioContext();
    if (!this.out) {
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    for (const [name, data] of [['spin', spinLine], ['speed', speedLine]]) {
      if (this.calls.has(name)) continue;
      this.calls.set(name, this.ctx.decodeAudioData(data.slice().buffer).catch((error) => {
        console.warn('Nida yüklenemedi', name, error);
        return null;
      }));
    }
  }
  stopShouts() {
    for (const voice of this.voices.values()) if (voice.buffer) voice.stop();
    this.voices.clear();
  }
  async shout(name) {
    if (!this.enabled || !this.ctx) return;
    const previous = this.voices.get(name);
    if (previous?.buffer) previous.stop();
    const source = this.ctx.createBufferSource();
    this.voices.set(name, source);
    const clip = await this.calls.get(name);
    if (!clip || this.voices.get(name) !== source) return;
    source.buffer = clip;
    source.connect(this.out);
    source.onended = () => {
      if (this.voices.get(name) === source) this.voices.delete(name);
    };
    source.start();
  }
  stopLines() {
    this.lines?.forEach((node) => node.stop());
    this.lines = null;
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
    this.stopLines();
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx,
      sources = [];
    this.lines = sources;
    const finish = () => {
      if (this.lines === sources) {
        this.lines = null;
        onEnd();
      }
    };
    try {
      const clips = await this.clips;
      if (this.lines !== sources) return;
      if (!clips?.length) return finish();
      this.music('intro');
      let at = ctx.currentTime + 0.01;
      for (const clip of clips) {
        const voice = ctx.createBufferSource();
        voice.buffer = clip;
        voice.connect(this.out);
        voice.start(at);
        sources.push(voice);
        at += clip.duration;
      }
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
  play(action) {
    if (action === 'spinEnd') return this.stopWind();
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (['spin', 'strike', 'smash'].includes(action)) {
      if (!this.buffers.has(action)) {
        const pcm = effectSamples(action, ctx.sampleRate);
        const buffer = ctx.createBuffer(2, pcm[0].length, ctx.sampleRate);
        pcm.forEach((samples, i) => buffer.copyToChannel(samples, i));
        this.buffers.set(action, buffer);
      }
      const source = ctx.createBufferSource();
      source.buffer = this.buffers.get(action);
      if (action === 'spin') {
        this.stopWind();
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.91, ctx.currentTime + 0.06);
        source.loop = true;
        this.wind = { gain, source };
        source.connect(gain).connect(this.out);
      } else source.connect(this.out);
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
      osc.connect(gain).connect(this.out);
      osc.start(at);
      osc.stop(at + len + 0.03);
    };
    if (action === 'splash')
      for (let i = 0; i < 8; i++) tone(105 + i * 26, 510 + i * 39, 0.15, 0.042, 'sine', i * 0.023);
    if (action === 'jump') tone(210, 760, 0.28, 0.12, 'triangle');
    if (action === 'seal') [660, 880, 1320].forEach((f, i) => tone(f, f, 0.32, 0.07, 'sine', i * 0.075));
    if (action === 'save') tone(1200, 165, 0.44, 0.13, 'triangle');
    if (action === 'turn') {
      tone(494, 659, 0.13, 0.09, 'triangle');
      tone(740, 988, 0.18, 0.08, 'sine', 0.08);
    }
    if (action === 'slide') tone(255, 50, 0.22, 0.07, 'triangle');
    if (action === 'land') tone(98, 51, 0.105, 0.12);
    if (action === 'hit') {
      tone(140, 28, 0.5, 0.22, 'triangle');
      tone(95, 35, 0.36, 0.13, 'sawtooth');
    }
    if (action === 'coin') {
      tone(988, 988, 0.18, 0.095);
      tone(1480, 1480, 0.23, 0.072, 'sine', 0.065);
    }
  }
}
