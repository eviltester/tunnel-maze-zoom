import { entryAngle } from './tunnel.js';
import { pos } from './movement.js';
import { mod, pi } from './math.js';
export function sectorSide(game) {
  // Screen angle measured from the bottom, after rotating the tunnel.
  const angle = entryAngle(game, pos(game.hero)[0]) - game.view.spin;
  return mod(Math.floor(angle / (pi / 2) + 0.5 + 1e-10), 4);
}

export const factors = [1, 2, 1.5, 2];

export function resetChains(game) {
  if (game.stats.activeChain) game.stats.activeChain.count = 0;
  game.stats.activeChain = null;
}

export function chainLength(game) {
  return game.stats.activeChain?.count || 0;
}

export function milestones(before, after) {
  const crossed = (interval) => Math.floor(after / interval) - Math.floor(before / interval);
  return { pickups: crossed(10000), lives: crossed(40000) };
}
export function expireChain(game) {
  if (game.stats.activeChain && game.run.elapsed > game.stats.activeChain.until + 1e-8)
    resetChains(game);
}
export function advanceChain(game, devoured) {
  expireChain(game);
  const streak = devoured ? game.stats.devourChain : game.stats.killChain;
  if (game.stats.activeChain !== streak) {
    resetChains(game);
    game.stats.activeChain = streak;
  }
  streak.count++;
  // Shrink the window smoothly while leaving time for a single movement step.
  streak.window = 0.25 + 1.75 / (1 + 0.15 * (streak.count - 1));
  streak.until = game.run.elapsed + streak.window;
  streak.best = Math.max(streak.best, streak.count);

  return streak;
}
