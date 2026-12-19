import { expect, it } from 'vitest';
import { createGame } from '../../src/state.js';
import { generateMaze } from '../../src/core/maze.js';
import {
  advanceChain,
  chainLength,
  expireChain,
  milestones,
  sectorSide,
  factors,
} from '../../src/core/scoring.js';
import { starsEarned, combatGoal, timeBonus } from '../../src/core/campaign.js';
import { entryAngle } from '../../src/core/tunnel.js';

it('switching chain type discards the previous streak and preserves its best', () => {
  const game = createGame();
  advanceChain(game, false);
  advanceChain(game, false);
  expect(advanceChain(game, true).count).toBe(1);
  expect(game.stats.killChain).toMatchObject({ count: 0, best: 2 });
  expect(advanceChain(game, false).count).toBe(1);
  expect(game.stats.devourChain.count).toBe(0);
});
it('allows the exact deadline and expires on the next tick', () => {
  const game = createGame();
  advanceChain(game, false);
  game.run.elapsed = 2;
  expireChain(game);
  expect(chainLength(game)).toBe(1);
  game.run.elapsed += 1 / 60;
  expireChain(game);
  expect(chainLength(game)).toBe(0);
});
it('continues past 100 kills with shrinking windows', () => {
  const game = createGame();
  let previous = Infinity;
  for (let i = 1; i <= 110; i++) {
    const streak = advanceChain(game, false);
    expect(streak.count).toBe(i);
    expect(streak.window).toBeLessThan(previous);
    previous = streak.window;
  }
});
it('counts all crossed pickup and automatic life boundaries once', () => {
  expect(milestones(39999, 81000)).toEqual({ pickups: 5, lives: 2 });
  expect(milestones(40000, 49999)).toEqual({ pickups: 0, lives: 0 });
});
it('uses screen position after rotation for the score multiplier', () => {
  const game = createGame();
  generateMaze(game);
  const start = entryAngle(game, game.hero.x);
  const scores = [0, 1, 2, 3].map((turn) => {
    game.view.spin = start + (turn * Math.PI) / 2;
    return factors[sectorSide(game)];
  });
  expect(scores).toEqual([1, 2, 1.5, 2]);
});
it('awards three independent stars with a 40% speed margin', () => {
  const g = createGame();
  generateMaze(g);
  g.run.elapsed = g.stage.rings * 1.4;
  g.stats.kills = combatGoal(g);
  expect(starsEarned(g)).toBe(3);
  expect(timeBonus(g)).toBe(0);
  g.run.elapsed += 0.01;
  expect(starsEarned(g)).toBe(2);
  g.stats.hits = 1;
  expect(starsEarned(g)).toBe(1);
  g.stats.kills--;
  expect(starsEarned(g)).toBe(0);
  g.run.elapsed = g.stage.rings - 1.5;
  expect(timeBonus(g)).toBe(150);
});
