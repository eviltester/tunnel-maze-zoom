import { open, pos } from '../core/movement.js';
import { circle, glow, path, point } from './geometry.js';
import { cyan, lime } from '../core/tunnel.js';
import { colours } from '../core/aliens.js';
import { mod, pi, rand, smooth } from '../core/math.js';

export function floatText(game, q, text, col) {
  game.view.labels.push({
    x: q[0],
    z: q[1],
    text,
    col,
    age: 0,
  });
  if (game.view.labels.length > 14) game.view.labels.shift();
}

export function shockwave(game) {
  game.view.rings.push({
    at: pos(game.hero),
    age: 0,
  });
}

export function defeat(game, p, o, devour) {
  const palette = devour
    ? [lime, '#faffaa', '#5affd1', '#dbff65']
    : ['#ff6629', '#ffcb56', '#fff8d4', colours[o.kind] || '#ff3358'];
  const count = devour ? 64 : 52;
  if (game.view.defeats.length >= 10) game.view.defeats.shift();
  const parts = Array.from(
    {
      length: count,
    },
    (_, i) => ({
      angle: devour ? ((i % 4) * pi) / 2 + rand() * 0.42 : (i * 2 * pi) / count + rand() * 0.11,
      reach: 0.48 + rand() * 1.28,
      life: 0.61 + rand() * 0.39,
      width: 0.029 + rand() * 0.052,
      col: palette[i % 4],
      spin: rand() * 9 - 4.5,
      shard: i % 4 === 0,
    }),
  );
  game.view.defeats.push({
    x: p[0],
    z: p[1],
    age: 0,
    duration: devour ? 0.73 : 0.57,
    devour,
    parts,
  });
}

export function drawDefeats(game) {
  if (!game.view.defeats.length) return;
  const [hx, hy] = point(game, ...pos(game.hero));
  game.ctx.save();
  game.ctx.globalCompositeOperation = 'lighter';
  game.ctx.lineCap = 'round';
  for (const event of game.view.defeats) {
    const [x, y] = point(game, event.x, event.z),
      u = event.age / event.duration;
    const size = Math.min(
      game.display.size * 0.088,
      Math.max(
        10,
        game.view.radius *
          Math.exp((game.view.depth - event.z) * game.sector.depthScale) *
          game.sector.depthScale,
      ),
    );
    if (event.devour) {
      const mix = smooth(u),
        cx = x + (hx - x) * mix,
        cy = y + (hy - y) * mix;
      game.ctx.globalAlpha = 0.58 * (1 - u);
      glow(game, cx, cy, size * 1.55, '#94ff2a');
      for (const d of event.parts) {
        const a = u / d.life;
        if (a >= 1) continue;
        const r =
          size * d.reach * (0.55 + 0.45 * Math.sin((Math.min(1, a * 4) * pi) / 2)) * (1 - a * a);
        const theta = d.angle + 5.3 * a + 1.85 * d.reach;
        const px = cx + r * Math.cos(theta),
          py = cy + r * Math.sin(theta);
        game.ctx.globalAlpha = Math.min(1, (1 - a) * 4) * 0.92;
        game.ctx.strokeStyle = d.col;
        game.ctx.lineWidth = Math.max(0.75, d.width * size * (1 - 0.6 * a));
        game.ctx.beginPath();
        game.ctx.arc(cx, cy, r, theta - 0.2, theta);
        game.ctx.stroke();
        circle(game, px, py, game.ctx.lineWidth * 0.72, d.col);
      }
      game.ctx.globalAlpha = (1 - u) * 0.8;
      game.ctx.strokeStyle = lime;
      game.ctx.lineWidth = 2;
      game.ctx.beginPath();
      game.ctx.arc(hx, hy, size * (0.36 + 0.8 * (1 - u)), 0, 2 * pi);
      game.ctx.stroke();
    } else {
      game.ctx.globalAlpha = Math.max(0, 1 - u * 2);
      glow(game, x, y, size * (0.7 + u), '#ff8436');
      game.ctx.globalAlpha = Math.max(0, 1 - u * 1.75);
      game.ctx.strokeStyle = '#ffbf67';
      game.ctx.lineWidth = 1.8;
      game.ctx.beginPath();
      game.ctx.arc(x, y, size * (0.26 + u * 2.6), 0, 2 * pi);
      game.ctx.stroke();
      for (const d of event.parts) {
        const a = u / d.life;
        if (a >= 1) continue;
        const dist = size * d.reach * (1 - (1 - a) ** 3),
          dx = Math.cos(d.angle),
          dy = Math.sin(d.angle);
        const px = x + dx * dist,
          py = y + dy * dist,
          w = size * d.width * (1 - a * 0.75);
        game.ctx.globalAlpha = Math.min(1, (1 - a) * 2);
        if (d.shard) {
          game.ctx.save();
          game.ctx.translate(px, py);
          game.ctx.rotate(d.angle + d.spin * a);
          path(
            game,
            [
              [w * 2.6, 0],
              [-w, w],
              [-w * 1.7, -w],
            ],
            d.col,
          );
          game.ctx.restore();
        } else {
          const len = size * (0.09 + 0.44 * (1 - a) ** 2);
          game.ctx.strokeStyle = d.col;
          game.ctx.lineWidth = Math.max(0.65, w * 0.88);
          game.ctx.beginPath();
          game.ctx.moveTo(px - dx * len, py - dy * len);
          game.ctx.lineTo(px, py);
          game.ctx.stroke();
        }
      }
    }
  }
  game.ctx.restore();
}

export function burst(game, p, col) {
  for (let i = 0; i < 14; i++)
    game.view.particles.push({
      x: p[0],
      z: p[1],
      u: rand() * 5 - 2.5,
      v: rand() * 5 - 2.5,
      col,
      l: 0.44,
    });
}

export function drawRim(game) {
  const r =
      game.view.radius *
      Math.exp((game.view.depth - game.sector.rimDepth) * game.sector.depthScale),
    far = game.display.width + game.display.height;
  if (r > far) return;
  const danger = game.sector.warning <= 3,
    col = danger ? '#ff482a' : '#ff963a';
  game.ctx.save();
  // Erase the tunnel outside the moving front, keeping a faint trail just behind it.
  game.ctx.beginPath();
  game.ctx.rect(-far, -far, far * 2, far * 2);
  game.ctx.rect(-r, -r, 2 * r, 2 * r);
  game.ctx.clip('evenodd');
  game.ctx.fillStyle = '#020512ee';
  game.ctx.fillRect(-far, -far, far * 2, far * 2);
  for (let i = 0; i < 4; i++) {
    game.ctx.rotate(pi / 2);
    const size = Math.max(24, game.display.size * 0.095);
    let grad = game.ctx.createLinearGradient(0, -r, 0, -r - size);
    grad.addColorStop(0, col + 'b0');
    grad.addColorStop(0.25, '#a717184d');
    grad.addColorStop(1, '#02051200');
    path(
      game,
      [
        [-r, -r],
        [r, -r],
        [r + size, -r - size],
        [-r - size, -r - size],
      ],
      grad,
    );
    game.ctx.fillStyle = col;
    for (let j = 0; j < 36; j++) {
      let phase = mod(j * 0.618 + game.view.time * 0.65, 1);
      game.ctx.globalAlpha = (1 - phase) * 0.85;
      game.ctx.fillRect((mod(j * 0.387, 1) * 2 - 1) * r, -r - phase * size, 1.8, 3 + phase * 6);
    }
    game.ctx.globalAlpha = 1;
  }
  game.ctx.restore();
  game.ctx.save();
  game.ctx.shadowColor = col;
  game.ctx.shadowBlur = 12;
  game.ctx.lineWidth = 4;
  game.ctx.strokeStyle = col;
  game.ctx.strokeRect(-r, -r, 2 * r, 2 * r);
  game.ctx.shadowBlur = 0;
  game.ctx.strokeStyle = '#ffe4aa';
  game.ctx.lineWidth = 1.3;
  game.ctx.strokeRect(-r, -r, 2 * r, 2 * r);
  game.ctx.strokeStyle = col;
  game.ctx.lineWidth = 2.3;
  for (let i = 0; i < 4; i++) {
    game.ctx.rotate(pi / 2);
    for (let j = -3; j <= 3; j++) {
      let x = (j * r) / 3.6,
        y = -r - 13 + 4 * Math.sin(game.view.time * 5);
      game.ctx.beginPath();
      game.ctx.moveTo(x - 6, y - 4);
      game.ctx.lineTo(x, y + 1);
      game.ctx.lineTo(x + 6, y - 4);
      game.ctx.stroke();
    }
  }
  game.ctx.restore();
}

export function drawAlarm(game) {
  const red = game.sector.warning < 1.15 ? '#ff493e' : '#ffac45',
    radius = Math.max(28, game.display.size * 0.058);
  game.ctx.save();
  game.ctx.translate(game.display.width / 2, game.display.height / 2);
  let v = game.ctx.createRadialGradient(
    0,
    0,
    game.display.size * 0.29,
    0,
    0,
    game.display.size * 0.62,
  );
  v.addColorStop(0, 'transparent');
  v.addColorStop(1, red + '35');
  game.ctx.fillStyle = v;
  game.ctx.fillRect(
    -game.display.width / 2,
    -game.display.height / 2,
    game.display.width,
    game.display.height,
  );
  circle(game, 0, 0, radius + 3, '#060915ef');
  game.ctx.strokeStyle = '#522836';
  game.ctx.lineWidth = 5;
  game.ctx.beginPath();
  game.ctx.arc(0, 0, radius, 0, 2 * pi);
  game.ctx.stroke();
  game.ctx.strokeStyle = red;
  game.ctx.beginPath();
  game.ctx.arc(0, 0, radius, -pi / 2, (2 * pi * game.sector.warning) / 3 - pi / 2);
  game.ctx.stroke();
  game.ctx.textAlign = 'center';
  game.ctx.textBaseline = 'middle';
  game.ctx.fillStyle = 'white';
  game.ctx.font = 'bold ' + radius * 0.8 + 'px Consolas,monospace';
  game.ctx.fillText((Math.ceil(game.sector.warning * 10 - 1e-7) / 10).toFixed(1), 0, 0);
  game.ctx.font = '900 ' + Math.max(12, radius * 0.36) + 'px Arial';
  game.ctx.fillStyle = red;
  game.ctx.lineWidth = 5;
  game.ctx.strokeStyle = '#030611';
  for (let [str, y] of [
    ['RIM IMPACT', -radius - 16],
    [open(game, game.hero.x, game.hero.z, 'w') ? 'DIVE  ↑' : 'FIND A GAP', radius + 17],
  ]) {
    game.ctx.strokeText(str, 0, y);
    game.ctx.fillText(str, 0, y);
  }
  game.ctx.restore();
}

export function drawBlast(game, a) {
  const b = a.age - 0.61;
  game.ctx.save();
  game.ctx.translate(...point(game, ...a.loc));
  game.ctx.globalCompositeOperation = 'lighter';
  if (b < 0) {
    const amt = a.age / 0.61;
    glow(game, 0, 0, game.display.size * (0.04 + amt * 0.086), '#ff4200bb');
    game.ctx.lineWidth = 2;
    game.ctx.strokeStyle = '#ffb472';
    game.ctx.beginPath();
    game.ctx.arc(0, 0, game.display.size * (0.16 - 0.125 * amt), 0, pi * 2);
    game.ctx.stroke();
  } else {
    for (let j = 0; j < 2; j++) {
      let u = (b - j * 0.08) / 0.72;
      if (u < 0 || u > 1) continue;
      game.ctx.globalAlpha = (1 - u) ** 2;
      game.ctx.lineWidth = game.display.size * 0.009 * (1 - u) + 1;
      game.ctx.strokeStyle = j ? cyan : '#ffb853';
      game.ctx.beginPath();
      game.ctx.arc(0, 0, game.display.size * (0.025 + 0.42 * (1 - (1 - u) ** 2)), 0, pi * 2);
      game.ctx.stroke();
    }
    game.ctx.globalAlpha = 1 - smooth(b / 0.72);
    glow(game, 0, 0, game.display.size * (0.14 + b * 0.32), '#ff5217');
    glow(game, 0, 0, game.display.size * 0.11, '#fff9da');
    for (const d of a.debris) {
      const u = b / d.l;
      if (u >= 1) continue;
      game.ctx.save();
      game.ctx.rotate(d.a);
      game.ctx.globalAlpha = 1 - u * u;
      let x = game.display.size * d.v * (1 - (1 - u) ** 3),
        r = game.display.size * d.size * (1 - u);
      game.ctx.translate(x, 0);
      game.ctx.fillStyle = d.col;
      if (d.v > 0.22) game.ctx.fillRect(-r * 5, -r * 0.22, r * 6, r * 0.44);
      else {
        game.ctx.rotate(b * 12 * d.l);
        path(
          game,
          [
            [r * 1.6, 0],
            [-r, -r],
            [0, r],
          ],
          d.col,
        );
      }
      game.ctx.restore();
    }
  }
  game.ctx.restore();
}
