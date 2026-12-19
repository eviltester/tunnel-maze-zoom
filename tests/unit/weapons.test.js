import { expect, it } from 'vitest';
import { createGame } from '../../src/state.js';
import { generateMaze } from '../../src/core/maze.js';
import { tryFire, chargeWeapons, refillNova, flyShot } from '../../src/core/weapons.js';
import { advanceChain, chainLength } from '../../src/core/scoring.js';

function armed(selected = 0) {
  const game = createGame();
  generateMaze(game);
  game.weapons.selected = selected;
  return game;
}
it.each([
  [0, 1],
  [1, 3],
  [2, 4],
])('weapon %i fires %i shots and enforces cooldown', (id, count) => {
  const g = armed(id);
  tryFire(g);
  expect(g.shots).toHaveLength(count);
  expect(tryFire(g)).toBeNull();
  expect(g.shots).toHaveLength(count);
});
it('Octo fires eight shots then falls back past empty Trident', () => {
  const g = armed(2);
  g.weapons.upgrades[2] = true;
  g.weapons.ammo = [Infinity, 0, 1];
  expect(tryFire(g).spent).toBe('OCTO');
  expect(g.shots).toHaveLength(8);
  expect(g.weapons.selected).toBe(0);
  chargeWeapons(g, 1.5);
  expect(g.weapons.ammo).toEqual([Infinity, 1, 0]);
  expect(refillNova(g, 10)).toBe(4);
});
it('laser collides at the fourth ring and stops before the fifth', () => {
  const g = armed();
  g.weapons.chargeTime[0] = 1;
  tryFire(g);
  const shot = g.shots[0];
  for (let tick = 0; tick < 60; tick++) if (!flyShot(g, shot, 1 / 60)) break;
  expect(shot.z).toBe(4);
  expect(flyShot(g, shot, 1 / 60)).toBe(false);
});
it('Devourer blocks shots even during a guardian battle', () => {
  const g = armed();
  g.run.mode = 4;
  g.boss = { hp: 5 };
  expect(tryFire(g)).toBeNull();
  expect(g.shots).toHaveLength(0);
});
it('firing ends a devour chain even on a miss', () => {
  const g = armed();
  advanceChain(g, true);
  tryFire(g);
  expect(chainLength(g)).toBe(0);
});
