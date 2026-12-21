// Gameplay modules own their own timing. Only one may replace a given straight.
import { resetBranches, buildBranch, stepBranches } from './branches.js';
import { resetMoves, buildMove, moveInput, stepMoves } from './moves.js';
import { layInsignia } from './insignia.js';
import { FINISH } from './journey.js';

export const expedition = {
  finishAt: FINISH,
  decorate: layInsignia,
  reset(sim) {
    sim.regularLeg = 0;
    resetBranches(sim);
    resetMoves(sim);
  },
  build(sim, leg, start, end) {
    if (end > FINISH - 15) return false;
    const slot = sim.regularLeg++;
    if (slot % 4 === 2) return buildBranch(sim, leg, start, end, true);
    if (slot % 4 === 3 || slot === 5) return buildMove(sim, leg, start, end, true);
    return false;
  },
  input: moveInput,
  step(sim, dt) {
    stepBranches(sim, dt);
    stepMoves(sim, dt);
  },
};
