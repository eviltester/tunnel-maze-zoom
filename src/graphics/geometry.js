import { mod, pi } from '../core/math.js';

export function point(game, x, z) {
  let f = mod(x + 0.5, game.sector.lanes) / game.stage.width,
    r = game.view.radius * Math.exp((game.view.depth - z) * game.sector.depthScale),
    a = ((f % 1) * 2 - 1) * r;
  return f < 1 ? [-a, -r] : f < 2 ? [-r, a] : f < 3 ? [a, r] : [r, -a];
}

export function path(game, ps, col, stroke, w = 1) {
  game.ctx.beginPath();
  for (let p of ps) game.ctx.lineTo(...p);
  game.ctx.closePath();
  game.ctx.fillStyle = col;
  game.ctx.fill();
  if (stroke) {
    game.ctx.strokeStyle = stroke;
    game.ctx.lineWidth = w;
    game.ctx.stroke();
  }
}

export function circle(game, x, y, r, col) {
  game.ctx.beginPath();
  game.ctx.arc(x, y, r, 0, pi * 2);
  game.ctx.fillStyle = col;
  game.ctx.fill();
}

export function glow(game, x, y, r, col, opacity = 1) {
  // Opacity is independent of the colour syntax, including shorthand hex.
  const gradient = game.ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, col);
  gradient.addColorStop(1, 'transparent');
  const alpha = game.ctx.globalAlpha;
  game.ctx.globalAlpha = alpha * opacity;
  game.ctx.fillStyle = gradient;
  game.ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  game.ctx.globalAlpha = alpha;
}

export function wall(game, x, z, horiz, h, r) {
  let a = horiz ? 0.59 : 0.099,
    b = horiz ? 0.115 : 0.61;
  let face = [
      point(game, x - a, z - b),
      point(game, x + a, z - b),
      point(game, x + a, z + b),
      point(game, x - a, z + b),
    ],
    inner = face.map(([x, y]) => [x * 0.956, y * 0.956]);
  if (r < game.view.radius * 0.18) {
    path(game, face, 'hsl(' + Math.round(h) + ' 94% 55%)');
    return;
  }
  let col = (l) => 'hsl(' + h + ' 94% ' + l + '%)';
  path(game, inner, col(17));
  for (let i = 0; i < 4; i++) {
    let j = (i + 1) % 4;
    path(game, [face[i], inner[i], inner[j], face[j]], col(i % 2 ? 29 : 23));
  }
  path(game, face, col(horiz ? 53 : 47), col(74), Math.min(1.65, r * 0.008));
}
