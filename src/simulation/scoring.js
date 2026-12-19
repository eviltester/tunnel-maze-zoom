import { advanceChain, milestones, factors, sectorSide } from '../core/scoring.js';
import { gainLife } from '../simulation/lives.js';
import { floatText } from '../graphics/effects.js';
import { spatial } from '../platform/audio.js';
import { kinds } from '../core/aliens.js';

export function award(game, base) {
  const value = base * factors[sectorSide(game)];
  game.stats.sideBonus += value - base;
  addPoints(game, value);
  return value;
}

export function addPoints(game, value) {
  const before = game.run.score;
  game.run.score += value;
  if (game.demo.active) return;
  const { pickups, lives } = milestones(before, game.run.score);
  game.run.pendingHearts += pickups;
  for (let i = 0; i < lives; i++) gainLife(game, true);
}

export function bonusScore(game, n) {
  addPoints(game, n);
  game.stats.extraScore += n;
}

export function killScore(game, devoured, q, o) {
  const streak = advanceChain(game, devoured);
  const score = award(game, devoured ? 250 : 100),
    value = Math.round(score * streak.count * (game.run.difficulty === 2 ? 1.5 : 1));
  bonusScore(game, value - score);
  floatText(game, q, '+' + value + (streak.count > 1 ? '  ×' + streak.count : ''), streak.colour);
  spatial(game, kinds[o.kind], q, 0.18);
}
