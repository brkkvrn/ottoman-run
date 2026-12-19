// Metres along the bridge. A positive angle turns clockwise towards +X.
export const TILE = 12;
const bends = new Map();
// Ease curvature at either end. Integrating a unit tangent preserves speed.
function curve(bend) {
  if (bends.has(bend)) return bends.get(bend);
  const samples = [{ x: 0, z: 0, yaw: 0 }],
    n = 96,
    ramp = 0.19;
  const angle = (t) =>
    (bend *
      (t < ramp
        ? (t * t) / (2 * ramp)
        : t > 1 - ramp
          ? 1 - ramp - (1 - t) ** 2 / (2 * ramp)
          : t - ramp / 2)) /
    (1 - ramp);
  for (let i = 1; i <= n; i++) {
    const p = samples[i - 1],
      a = angle((i - 0.5) / n);
    samples.push({
      x: p.x + (TILE / n) * Math.sin(a),
      z: p.z - (TILE / n) * Math.cos(a),
      yaw: angle(i / n),
    });
  }
  bends.set(bend, samples);
  return samples;
}
export function arc(distance, bend, lane = 0) {
  if (!bend) return { x: lane, z: -distance, yaw: 0 };
  const grid = curve(bend),
    f = Math.min(1, Math.max(0, distance / TILE)) * (grid.length - 1);
  const i = Math.min(Math.floor(f), grid.length - 2),
    u = f - i;
  const lerp = (k) => grid[i][k] * (1 - u) + grid[i + 1][k] * u;
  const yaw = lerp('yaw');
  return { x: lerp('x') + lane * Math.cos(yaw), z: lerp('z') + lane * Math.sin(yaw), yaw };
}
function from(base, p) {
  const c = Math.cos(base.yaw),
    s = Math.sin(base.yaw);
  return { x: base.x + c * p.x - s * p.z, z: base.z + s * p.x + c * p.z, yaw: base.yaw + p.yaw };
}
export class Route {
  constructor(random) {
    this.random = random;
    this.turns = [];
    this.extend(0);
  }
  extend(d) {
    while (this.turns.length > 1 && this.turns[1].at < d - 48) this.turns.shift();
    while (!this.turns.length || this.turns.at(-1).at < d + 174) {
      const prev = this.turns.at(-1),
        id = prev ? prev.id + 1 : 0;
      const at = prev
        ? prev.at + TILE * ((id < 4 ? 5 : id < 8 ? 6 : 8) + Math.floor(this.random() * 3))
        : 72;
      const dir = !prev
        ? 1
        : id === 1
          ? -1
          : this.turns.at(-2)?.dir === prev.dir
            ? -prev.dir
            : this.random() < 0.5
              ? -1
              : 1;
      const bend = dir * (id % 3 === 2 ? Math.PI / 4 : Math.PI / 2);
      const entry = prev ? from(prev.exit, arc(at - prev.at - TILE, 0)) : arc(at, 0);
      const exit = from(entry, arc(TILE, bend));
      this.turns.push({ at, id, dir, bend, entry, exit, accepted: false });
    }
  }
  sample(at, lane = 0) {
    const turn = this.turns.findLast((t) => t.at <= at);
    if (!turn) return arc(at, 0, lane);
    const d = at - turn.at;
    return d < TILE
      ? from(turn.entry, arc(d, turn.bend, lane))
      : from(turn.exit, arc(d - TILE, 0, lane));
  }
  // Keep all rendering close to the camera even on very long runs.
  frame(distance) {
    const origin = this.sample(distance);
    const c = Math.cos(origin.yaw),
      s = Math.sin(origin.yaw);
    return (at, lane = 0) => {
      const p = this.sample(at, lane),
        dx = p.x - origin.x,
        dz = p.z - origin.z;
      return { x: c * dx + s * dz, z: c * dz - s * dx, yaw: origin.yaw - p.yaw };
    };
  }
}
