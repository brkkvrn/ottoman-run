// Keep touch detection independent of viewport orientation and the chosen quality.
export const touchDevice = globalThis.matchMedia?.('(pointer: coarse)')?.matches === true;

export function graphicsProfile(quality, touch = touchDevice) {
  if (quality === 'high') return { maxRatio: 3, pixels: 3600000, shadow: 1536, compact: false };
  if (quality === 'eco') return { maxRatio: 0.9, pixels: 850000, shadow: 512, compact: true };
  if (touch) return { maxRatio: 1.25, pixels: 630000, shadow: 768, compact: true, adaptive: true };
  return { maxRatio: 1.75, pixels: 2600000, shadow: 1536, compact: false };
}

// Sample only active running time. Require a longer stable interval to raise
// resolution so a small change in frame cost can't keep resizing the canvas.
export function resolutionControl(renderer) {
  let profile, width, height, target, level, frames, seconds, stable;
  function apply() {
    renderer.setDrawingBufferSize(width, height, target * (1 - 0.1 * level));
  }
  function resize(next, w, h, ratio) {
    profile = next;
    width = w;
    height = h;
    target = Math.min(ratio, profile.maxRatio, Math.sqrt(profile.pixels / (w * h)));
    level = frames = seconds = stable = 0;
    apply();
  }
  function sample(dt) {
    if (!profile.adaptive || !Number.isFinite(dt) || dt <= 0) return;
    // Include persistent severe stalls, but don't let one interruption drive a resize.
    dt = Math.min(0.1, dt);
    frames++;
    seconds += dt;
    if (seconds < 1.5) return;
    const average = seconds / frames;
    frames = seconds = 0;
    stable = average < 0.0185 ? stable + 1 : 0;
    if (average > 0.026 && level < 3) level++;
    else if (level && stable >= 4) {
      level--;
      stable = 0;
    } else return;
    apply();
  }
  return { resize, sample };
}
