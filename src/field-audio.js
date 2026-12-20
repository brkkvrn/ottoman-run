import water from '../audio/ortam-su.mp3';
import wood from '../audio/ortam-tahta.mp3';
import forge from '../audio/ortam-ors.mp3';
import crowd from '../audio/ortam-carsi.mp3';
import drum from '../audio/ortam-davul.mp3';
import sword from '../audio/ortam-kilic.mp3';

// Continuous water or market ambience, plus spaced sounds from passing workshops.
// Only decode a recording when visiting a district that uses it.
const plans = [
  [crowd, 0.36, [forge, 0.095]],
  [water, 0.42, [wood, 0.19], [forge, 0.12]],
  [crowd, 0.19, [wood, 0.11]],
  [crowd, 0.15, [wood, 0.14]],
  [water, 0.53],
  [water, 0.32],
  [null, 0, [sword, 0.13], [drum, 0.09]],
  [water, 0.27],
  [crowd, 0.25, [wood, 0.1]],
  [water, 0.49],
];

export function createFieldAudio(ctx, out) {
  const cache = new Map();
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(out);
  let zone = -1,
    current,
    lastLevel = 0,
    next = 0,
    event = 0;
  const load = (bytes) => {
    if (!cache.has(bytes))
      cache.set(
        bytes,
        ctx.decodeAudioData(bytes.slice().buffer).catch(() => null),
      );
    return cache.get(bytes);
  };
  async function start(channel, bytes, volume, loop) {
    const buffer = await load(bytes);
    if (!buffer || channel !== current) return;
    const node = ctx.createBufferSource(),
      gain = ctx.createGain();
    node.buffer = buffer;
    node.loop = loop;
    gain.gain.value = volume;
    node.connect(gain).connect(channel.gain);
    node.onended = () => channel.sources.delete(node);
    channel.sources.add(node);
    node.start(ctx.currentTime, loop ? Math.random() * buffer.duration : 0);
  }
  return (id, on, speaking) => {
    const now = ctx.currentTime;
    const level = !on ? 0 : speaking ? 0.31 : 1;
    if (level !== lastLevel) {
      bus.gain.setTargetAtTime(level, now, level < lastLevel ? 0.08 : 0.48);
      lastLevel = level;
    }
    if (!on) return;
    const [bed, volume, ...events] = plans[id] ?? plans[0];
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
      if (bed) start(current, bed, volume, true);
      next = now + 4.7;
      event = 0;
    }
    if (events.length && !speaking && now >= next) {
      const [bytes, amount] = events[event++ % events.length];
      start(current, bytes, amount, false);
      next = now + (bytes === sword ? 5 : bytes === wood ? 8 : 15) + 9 + Math.random() * 9;
    }
  };
}
