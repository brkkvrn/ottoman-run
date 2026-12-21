// Long-running check for daily generation. This deliberately exercises cards
// and real player controls with normal collisions, no grace-period override.
import { Runner, STEP } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { calendar, itinerary } from '../src/itinerary.js';
import { FINISH, landmarks } from '../src/journey.js';
import { pilot } from './pilot.mjs';
const year = Number(process.argv[2] || 2028);
const count = Number(process.argv[3] || (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
const total = { runs: 0, saves: 0, failed: 0, missingBadges: 0, missingCraft: 0, offers: 0 };
let cause;
const sim = new Runner((type, o) => {
  if (type === 'save') total.saves++;
  if (type === 'hit') cause = o.kind;
}, expedition);
for (let d = 0; d < count; d++) {
  const date = calendar(new Date(year, 0, 1 + d, 12));
  for (const limited of [false, true])
    for (let zone = 0; zone < 10; zone++) {
      const { seed } = itinerary(zone, limited, date);
      cause = '';
      sim.reset(seed, zone, limited);
      const drive = pilot();
      let seen = false;
      while (!sim.completed && !sim.dead && sim.time < 180) {
        const cards = sim.powers.choices;
        if (cards) {
          // Avoid changing the spin cycle used by the driver when possible.
          const choice = cards.findIndex((c) => c.perk !== 'duration' && c.id !== 'armor');
          sim.powers.choose(sim, Math.max(0, choice));
          total.offers++;
        }
        drive(sim);
        sim.step(STEP);
        if (!seen && sim.metres % 7 === 0) seen = sim.objects.some((o) => o.kind === landmarks[zone]);
      }
      total.runs++;
      const failed = !sim.completed || sim.metres !== FINISH;
      const missing = !failed && sim.nextBadge !== 3;
      if (failed) total.failed++;
      if (missing) total.missingBadges++;
      if (!failed && !seen) total.missingCraft++;
      if (failed || missing || !seen)
        console.log('REVIEW', date, zone, limited, sim.metres, cause, sim.nextBadge, seen);
    }
  if ((d + 1) % 30 === 0 || d + 1 === count) console.log(date, JSON.stringify(total));
}
if (total.failed || total.missingBadges || total.missingCraft) process.exitCode = 1;
