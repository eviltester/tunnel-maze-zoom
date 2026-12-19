import { it, expect, vi } from 'vitest';
import { createGame } from '../../src/state.js';
import { generateMaze, routeMap } from '../../src/core/maze.js';
import { pace } from '../../src/core/campaign.js';
import { actor, open, move, step, pos, near } from '../../src/core/movement.js';

function sector(level, mode = 0) {
  const game = createGame();
  game.ui.menu = false;
  Object.assign(game.run, { level, mode });
  generateMaze(game);
  return game;
}

it.each(Array.from({ length: 100 }, (_, level) => level))(
  'Arcade sector index %i has a path from spawn through an exit',
  (level) => {
    const game = sector(level);
    const last = game.stage.rings - 1;
    const distances = routeMap(game).slice(-game.sector.lanes);
    expect(
      distances.some((distance, lane) => distance < 30000 && open(game, lane, last, 'w')),
    ).toBe(true);
  },
);

it('replays fixed layouts and pickups on faster laps', () => {
  const first = sector(67),
    next = sector(67);
  next.run.cycle = 1;
  generateMaze(next);
  expect(next.walls).toEqual(first.walls);
  expect(next.items).toEqual(first.items);
  expect(pace(next)).toBeCloseTo(1.15);
});
it('Endless assigns a fresh seed even when two starts share a millisecond', () => {
  const time = vi.spyOn(Date, 'now').mockReturnValue(1740000000000);
  try {
    const game = sector(0, 1);
    expect(game.sector.seed).toBe(1740000000000);
    generateMaze(game);
    expect(game.sector.seed).toBe(1740000000001);
  } finally {
    time.mockRestore();
  }
});
it('Devourer retains pills but removes gun pickups', () => {
  const game = sector(17, 4);
  expect(game.items.some((item) => item.pill)).toBe(true);
  expect(game.items.some((item) => item.gun !== undefined)).toBe(false);
});
it('moves continuously across the seam and collides across it', () => {
  const game = sector(0);
  const hero = actor(0, 1);
  step(hero, 'a');
  move(game, hero, 0.5);
  expect(pos(hero)).toEqual([-0.5, 1]);
  expect(near(game, pos(hero), [game.sector.lanes - 1, 1])).toBe(true);
  move(game, hero, 0.5);
  expect(pos(hero)).toEqual([game.sector.lanes - 1, 1]);
});
it('a wall blocks movement from either adjacent cell', () => {
  const g = sector(0);
  g.walls[0][0].b = true;
  expect(open(g, 0, 0, 'w')).toBe(false);
  expect(open(g, 0, 1, 's')).toBe(false);
  expect(open(g, 0, 0, 's')).toBe(false);
});
