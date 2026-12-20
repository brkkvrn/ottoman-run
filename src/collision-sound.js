// A single, short impact per collision. Preserve the attack on small speakers.
export function collisionSound(ctx, kind) {
  const metal = ['chain', 'portcullis', 'cannon', 'roller', 'hoist'].includes(kind);
  const wood = [
    'cart',
    'crate',
    'barrel',
    'trolley',
    'coffer',
    'freight',
    'cargo',
    'spices',
    'drum',
    'trellis',
  ].includes(kind);
  const soft = ['sentinel', 'vendor', 'raider', 'rug', 'laundry', 'awning'].includes(kind);
  const clip = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.55), ctx.sampleRate);
  const data = clip.getChannelData(0);
  const tau = Math.PI * 2;
  let grain = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    const noise = 2 * Math.random() - 1;
    grain += 0.27 * (noise - grain);
    const bass = 0.52 * Math.sin(tau * (58 * t + 2.6 * (1 - Math.exp(-57 * t)))) * Math.exp(-10 * t);
    const crack = (soft ? 0.21 : 0.42) * (grain + noise * 0.38) * Math.exp(-33 * t);
    let ring = 0;
    if (metal)
      ring = (0.18 * Math.sin(tau * 1037 * t) + 0.1 * Math.sin(tau * 1602 * t)) * Math.exp(-9 * t);
    else if (wood)
      ring =
        (0.32 * Math.sin(tau * 315 * t) + 0.13 * Math.sin(tau * 534 * t)) * Math.exp(-28 * t) +
        0.26 * grain * Math.exp(-36 * Math.abs(t - 0.064));
    else
      ring =
        (soft ? 0.16 : 0.31) * Math.sin(tau * 212 * t) * Math.exp(-23 * t) +
        0.38 * grain * Math.exp(-14 * t);
    data[i] = Math.tanh(bass + crack + ring) * Math.min(1, t * 680, (0.55 - t) * 80);
  }
  return clip;
}
