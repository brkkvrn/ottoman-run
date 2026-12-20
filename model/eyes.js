import { MathUtils } from 'three';

// Keep the original iris, highlights and lid colours throughout. Drive the
// local face grid itself, avoiding a second visible shell over the portrait.
const { smoothstep: smooth } = MathUtils;
function socket(x, y, z) {
  return (
    smooth(z, 52, 74) *
    (1 - smooth(Math.abs(Math.abs(x) - 30), 16, 28)) *
    smooth(y, 224, 237) *
    (1 - smooth(y, 271, 281))
  );
}
export function blink(part, x, y, z) {
  if (part !== 'face') return;
  const amt = socket(x, y, z);
  const arc = 258 - 4 * ((Math.abs(x) - 30) / 18) ** 2;
  const dy = (arc - y) * amt * 0.992;
  return [0, dy, 0.16 * dy + 1.3 * amt];
}
export function gaze(part, x, y, z) {
  if (part !== 'face') return;
  const dx = 2.3 * socket(x, y, z) * (1 - smooth(Math.abs(y - 254), 6, 18));
  return [dx, 0, (-dx * x) / 68];
}
