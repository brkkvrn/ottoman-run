import water from '../audio/ortam-su.mp3';
import wood from '../audio/ortam-tahta.mp3';
import forge from '../audio/ortam-ors.mp3';
import crowd from '../audio/ortam-carsi.mp3';
import drum from '../audio/ortam-davul.mp3';
import sword from '../audio/ortam-kilic.mp3';

// Fade short excerpts in and out with quiet gaps between them. Keep workshop sounds intact.
// Only decode a recording when visiting a district that uses it.
const plans = [
  [crowd, 0.36, [forge, 0.095], ['copper', 0.042]],
  [water, 0.42, [wood, 0.19], ['gull', 0.067], [forge, 0.12]],
  [crowd, 0.19, ['bird', 0.05], [wood, 0.11]],
  [crowd, 0.15, ['gull', 0.04], [wood, 0.14]],
  [water, 0.53, ['drip', 0.1]],
  [water, 0.32, ['bird', 0.05]],
  [null, 0, [sword, 0.13], [drum, 0.09]],
  [water, 0.27, ['gull', 0.055]],
  [crowd, 0.25, [wood, 0.1], ['gull', 0.05]],
  [water, 0.49, ['gull', 0.06]],
].map(([bed, volume, ...events]) => ({ bed, volume, events }));

export function createFieldAudio(ctx, out, cue) {
  const cache = new Map();
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(out);
  let zone = -1,
    current,
    nextExcerpt = 0,
    lastLevel = 0,
    next = 0,
    event = 0;
  const load = (bytes) => {
    if (!cache.has(bytes))
      cache.set(
        bytes,
        typeof bytes === 'string'
          ? cue(bytes)
          : ctx.decodeAudioData(bytes.slice().buffer).catch(() => null),
      );
    return cache.get(bytes);
  };
  async function start(channel, bytes, volume, excerpt = false) {
    const buffer = await load(bytes);
    if (!buffer || channel !== current) return;
    const node = ctx.createBufferSource(),
      gain = ctx.createGain();
    node.buffer = buffer;
    gain.gain.value = volume;
    node.connect(gain).connect(channel.gain);
    node.onended = () => channel.sources.delete(node);
    channel.sources.add(node);
    const now = ctx.currentTime;
    if (!excerpt) return node.start(now);
    const duration = Math.min(8, buffer.duration);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume * 0.5, now + duration * 0.2);
    gain.gain.setValueAtTime(volume * 0.5, now + duration * 0.65);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    node.start(now, Math.random() * (buffer.duration - duration), duration);
  }
  return (id, on, speaking) => {
    const now = ctx.currentTime;
    const level = !on ? 0 : speaking ? 0.31 : 1;
    if (level !== lastLevel) {
      bus.gain.setTargetAtTime(level, now, level < lastLevel ? 0.08 : 0.48);
      lastLevel = level;
    }
    if (!on) return;
    const { bed, volume, events } = plans[id] ?? plans[0];
    if (zone !== id) {
      if (current) {
        current.gain.gain.setTargetAtTime(0, now, 0.23);
        for (const source of current.sources) source.stop(now + 1.5);
      }
      zone = id;
      current = { gain: ctx.createGain(), sources: new Set() };
      current.gain.gain.value = 0;
      current.gain.connect(bus);
      current.gain.gain.setTargetAtTime(1, now, 0.65);
      nextExcerpt = now;
      next = now + 4.7;
      event = 0;
    }
    if (bed && !speaking && now >= nextExcerpt) {
      start(current, bed, volume, true);
      nextExcerpt = now + 21 + Math.random() * 7;
    }
    if (events.length && !speaking && now >= next) {
      const [bytes, amount] = events[event++ % events.length];
      start(current, bytes, amount);
      next =
        now +
        (typeof bytes === 'string' ? 10 : bytes === sword ? 14 : bytes === wood ? 17 : 24) +
        Math.random() * 9;
    }
  };
}
