import { mod } from './math.js';
export const lime = '#c1ff39';

export const cyan = '#54efff';

export function entryAngle(game, x) {
  const f = mod(x + 0.5, game.sector.lanes) / game.stage.width;
  return Math.PI + (Math.floor(f) * Math.PI) / 2 + Math.atan(2 * (f % 1) - 1);
}
