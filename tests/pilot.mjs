// Deterministic test driver. No edits to distance, lane, shield or powers.
// Makes decisions only for the next row, using the same moves as the keyboard.
import { action, pickup, landmarks } from '../src/journey.js';
export function pilot() {
  let last = 0,
    row = null;
  const history = [];
  return function step(s) {
    if (s.dead || s.completed) return;
    if (row && s.distance >= row.at - 0.38 * s.speed) {
      const { o, at } = row;
      if (o && !o.taken && o.launched === undefined) s.input(action(o.kind));
      history.push([Math.round(at), s.lane, o?.kind]);
      if (history.length > 4) history.shift();
      last = at;
      row = null;
    }
    if (row || s.distance < last + 1.55) return;
    const hazards = s.objects.filter(
      (o) => o.at > last && !o.taken && o.launched === undefined && !pickup(o),
    );
    const at = Math.min(...hazards.map((o) => o.at));
    if (at - s.distance > 0.87 * s.speed) return;
    const group = hazards.filter((o) => o.at === at);
    const exits = [-1, 0, 1]
      .map((lane) => ({ lane, o: group.find((o) => o.wide || o.lane === lane) }))
      .filter(({ o }) => !o || action(o.kind) !== 'dodge');
    const cost = ({ lane, o }) =>
      Math.abs(s.lane - lane) + (o ? (landmarks.includes(o.kind) ? -4 : 4) : 0);
    exits.sort((a, b) => cost(a) - cost(b));
    if (!exits.length) throw Error('No exit after ' + JSON.stringify(history));
    row = { at, ...exits[0] };
    for (let i = 0; i < 2 && s.lane !== row.lane; i++) s.input(row.lane < s.lane ? 'left' : 'right');
  };
}
