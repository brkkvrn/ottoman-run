import { branchOffset } from './branches.js';
import { branchArt } from './branch-art.js';
import { moveArt } from './move-art.js';
import { createWeather } from './weather.js';

export const expeditionArt = {
  offset: branchOffset,
  create(scene, lights) {
    const weather = createWeather(scene, lights);
    const branches = branchArt(scene);
    const moves = moveArt(scene);
    return (sim, local, t, home, camera, dt) => {
      branches(sim, local, t, home);
      moves(sim, local, t, home);
      weather(sim, camera, dt, t, home, sim.weather || 'sunset');
    };
  },
};
