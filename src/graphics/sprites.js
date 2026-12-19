import { tones } from '../core/weapons.js';
import { circle, glow, path } from './geometry.js';
import { lime } from '../core/tunnel.js';
import { pi } from '../core/math.js';
import { colours } from '../core/aliens.js';
import { devourer } from '../core/campaign.js';

export function drawSupply(game, i) {
  const ink = tones[i],
    r = 0.38 + 0.025 * Math.sin(5 * game.view.time);
  glow(game, 0, 0, 0.71, ink, 160 / 255);
  circle(game, 0, 0, r, '#050e25');
  game.ctx.lineWidth = 0.045;
  game.ctx.strokeStyle = ink;
  game.ctx.stroke();
  game.ctx.save();
  game.ctx.scale(0.019, 0.019);
  game.ctx.translate(-16, -16);
  game.ctx.strokeStyle = ink;
  game.ctx.lineWidth = 3.5;
  game.ctx.lineJoin = game.ctx.lineCap = 'round';
  game.ctx.stroke(game.ui.pickupArt[i]);
  game.ctx.restore();
}

export function drawHeart(game) {
  const size = 1 + 0.08 * Math.sin(game.view.time * 6);
  game.ctx.scale(size, size);
  glow(game, 0, 0, 0.72, '#ff1557ed');
  game.ctx.beginPath();
  game.ctx.moveTo(0, 0.34);
  game.ctx.bezierCurveTo(-0.68, -0.05, -0.23, -0.52, 0, -0.2);
  game.ctx.bezierCurveTo(0.23, -0.52, 0.68, -0.05, 0, 0.34);
  game.ctx.fillStyle = '#ff255d';
  game.ctx.fill();
  game.ctx.lineWidth = 0.044;
  game.ctx.strokeStyle = '#fff5f8';
  game.ctx.stroke();
  circle(game, -0.16, -0.16, 0.057, 'white');
}

export function drawGenerator(game, g) {
  const ink =
    game.player.power > 0
      ? lime
      : g.flash > 0
        ? '#ffffff'
        : g.waves >= 3
          ? '#8792a5'
          : g.spec.colour;
  const pulse = g.warning && game.player.power <= 0 ? 0.5 + 0.5 * Math.sin(game.view.time * 22) : 0;
  glow(game, 0, 0, 0.72 + 0.22 * pulse, ink, 0.6);
  circle(game, 0, 0, 0.43, '#06091e');
  game.ctx.lineWidth = 0.034;
  game.ctx.strokeStyle = ink;
  game.ctx.stroke();
  game.ctx.save();
  game.ctx.rotate(game.view.time * (g.type === 3 ? -1 : 1));
  for (let i = 0; i < 6; i++) {
    game.ctx.rotate(pi / 3);
    path(
      game,
      [
        [-0.1, -0.36],
        [0, -0.49],
        [0.1, -0.36],
      ],
      ink,
    );
  }
  game.ctx.restore();
  game.ctx.lineWidth = 0.045;
  game.ctx.strokeStyle = ink;
  if (g.type === 0) {
    for (let i = 0; i < 3; i++) {
      game.ctx.rotate((2 * pi) / 3);
      circle(game, 0, -0.15, 0.093, ink);
    }
  } else if (g.type === 1) {
    for (const y of [-0.1, 0.08])
      path(
        game,
        [
          [-0.22, y + 0.1],
          [0, y - 0.09],
          [0.22, y + 0.1],
          [0.22, y + 0.19],
          [0, y],
          [-0.22, y + 0.19],
        ],
        ink,
      );
  } else if (g.type === 2) {
    for (let i = 0; i < 6; i++) {
      game.ctx.rotate(pi / 3);
      circle(game, 0, -0.2, 0.064, ink);
    }
    circle(game, 0, 0, 0.09, ink);
  } else {
    game.ctx.rotate(-game.view.time * 2);
    for (let j = 0; j < 3; j++) {
      game.ctx.rotate(0.45);
      let r = 0.21 - j * 0.06;
      game.ctx.strokeRect(-r, -r, r * 2, r * 2);
    }
  }
  if (g.warning && game.player.power <= 0) {
    game.ctx.lineWidth = 0.025;
    circle(game, 0, 0, 0.1 + 0.12 * pulse, '#fff');
    game.ctx.beginPath();
    game.ctx.arc(0, 0, 0.54 + 0.13 * pulse, 0, 2 * pi);
    game.ctx.stroke();
  }
  const size = 0.88 / g.spec.hits;
  game.ctx.fillStyle = '#030918';
  game.ctx.fillRect(-0.48, -0.71, 0.96, 0.16);
  for (let i = 0; i < g.spec.hits; i++) {
    game.ctx.fillStyle = i < g.hp ? ink : '#374158';
    game.ctx.fillRect(-0.44 + i * size, -0.68, size - 0.023, 0.095);
  }
}

export function drawEnemy(game, o) {
  const id = o.kind || 0,
    edible = game.player.power > 0 && !game.ui.aftermath,
    ink = '#120d2e',
    base = colours[id],
    col = edible ? lime : base;
  game.ctx.rotate(pi);
  game.ctx.translate(0, 0.035 * Math.sin(5 * game.view.time + o.x));
  if (id === 6) game.ctx.scale(1.85, 1.85);
  if (id === 7) game.ctx.scale(0.62, 0.62);
  if (o.shell > 0) game.ctx.globalAlpha = 0.68;
  glow(game, 0, 0, 0.72, col, 0.6);
  if (edible) {
    game.ctx.strokeStyle = game.player.power < 1.5 ? '#fff5ab' : lime;
    game.ctx.lineWidth = 0.029;
    game.ctx.beginPath();
    game.ctx.arc(0, 0, 0.45, -pi / 2, (pi * 2 * game.player.power) / 6 - pi / 2);
    game.ctx.stroke();
  }
  const body = (shape) =>
    path(game, shape, col, edible ? base : '#ffffffae', edible ? 0.046 : 0.02);
  const eye = (r = 0.135) => {
    circle(game, 0, 0, r, ink);
    circle(game, 0, 0, r * 0.52, 'white');
    circle(game, 0, 0.01, r * 0.25, base);
  };
  if (id === 1) {
    body([
      [-0.42, -0.34],
      [0, -0.15],
      [0.42, -0.34],
      [0.21, 0.12],
      [0, 0.41],
      [-0.21, 0.12],
    ]);
    eye(0.16);
  } else if (id === 2) {
    body([
      [-0.34, -0.27],
      [0.34, -0.27],
      [0.34, 0.19],
      [0.12, 0.19],
      [0.12, 0.4],
      [-0.12, 0.4],
      [-0.12, 0.19],
      [-0.34, 0.19],
    ]);
    eye(0.17);
    game.ctx.fillStyle = ink;
    game.ctx.fillRect(-0.06, 0.23, 0.12, 0.16);
  } else if (id === 3) {
    // A swept delta with detached fins that separate when phasing.
    const shift = o.blink > 0 ? 0.14 : 0.035 + 0.022 * Math.sin(game.view.time * 6);
    game.ctx.globalAlpha = o.blink > 0 ? 0.65 : 1;
    for (const sign of [-1, 1]) {
      game.ctx.save();
      game.ctx.scale(sign, 1);
      body([
        [0.03, 0.29],
        [0.52, -0.14],
        [0.34, -0.09],
        [0.12, -0.25],
      ]);
      path(
        game,
        [
          [0.2, -0.23 - shift],
          [0.52, -0.19 - shift],
          [0.29, -0.34 - shift],
        ],
        edible ? lime : '#adfaff',
      );
      game.ctx.restore();
    }
    body([
      [0, 0.47],
      [0.145, -0.07],
      [0, -0.39],
      [-0.145, -0.07],
    ]);
    path(
      game,
      [
        [0, 0.27],
        [0.068, -0.07],
        [0, -0.18],
        [-0.068, -0.07],
      ],
      ink,
    );
    path(
      game,
      [
        [-0.035, -0.35],
        [0, -0.55],
        [0.035, -0.35],
      ],
      'white',
    );
  } else if (id === 4 || id === 7) {
    body([
      [0, -0.4],
      [0.39, 0],
      [0, 0.4],
      [-0.39, 0],
    ]);
    path(
      game,
      [
        [-0.02, -0.34],
        [0.085, -0.05],
        [0, 0.02],
        [0.06, 0.32],
        [-0.09, 0.02],
        [0, -0.05],
      ],
      ink,
    );
    for (let x of [-0.175, 0.175]) circle(game, x, 0, 0.069, ink);
  } else if (id === 5) {
    for (let i = 0; i < 4; i++) {
      game.ctx.rotate(pi / 2);
      body([
        [-0.21, 0.12],
        [0, 0.42],
        [0.21, 0.12],
      ]);
    }
    circle(game, 0, 0, 0.23, col);
    eye(0.17);
  } else if (id === 6) {
    // Armoured gyroscope. The three outer vanes rotate around the reactor.
    game.ctx.save();
    game.ctx.rotate(game.view.time * (o.hull <= o.max / 2 ? 1.65 : 0.85));
    for (let i = 0; i < 3; i++) {
      game.ctx.rotate((2 * pi) / 3);
      body([
        [-0.35, -0.22],
        [-0.16, -0.48],
        [0.25, -0.46],
        [0.4, -0.32],
        [0.08, -0.32],
        [-0.1, -0.22],
      ]);
      path(
        game,
        [
          [-0.19, -0.36],
          [-0.12, -0.425],
          [0.17, -0.405],
          [0.04, -0.365],
        ],
        ink,
      );
      path(
        game,
        [
          [0.24, -0.27],
          [0.42, -0.23],
          [0.32, -0.12],
        ],
        edible ? lime : '#ffc946',
      );
    }
    game.ctx.restore();
    circle(game, 0, 0, 0.305, ink);
    game.ctx.lineWidth = 0.048;
    game.ctx.strokeStyle = col;
    game.ctx.stroke();
    game.ctx.save();
    game.ctx.rotate(-game.view.time * 1.75);
    for (let j = 0; j < 4; j++) {
      game.ctx.rotate(pi / 2);
      path(
        game,
        [
          [-0.085, -0.24],
          [0.085, -0.24],
          [0, -0.15],
        ],
        col,
      );
    }
    game.ctx.restore();
    glow(game, 0, 0, 0.23, col);
    circle(game, 0, 0, 0.125 + 0.022 * Math.sin(game.view.time * 9), edible ? lime : '#ffcc50');
    circle(game, 0, 0, 0.073, 'white');
    if (!devourer(game))
      for (let i = 0; i < 5; i++) {
        game.ctx.fillStyle = i < (5 * o.hull) / (o.max || 5) ? 'white' : ink;
        game.ctx.fillRect(-0.36 + i * 0.15, -0.6, 0.12, 0.073);
      }
  } else {
    body([
      [-0.38, -0.28],
      [-0.15, -0.18],
      [0.15, -0.18],
      [0.38, -0.28],
      [0.32, 0.1],
      [0.17, 0.28],
      [0, 0.19],
      [-0.17, 0.28],
      [-0.32, 0.1],
    ]);
    path(
      game,
      [
        [-0.29, -0.1],
        [0, -0.02],
        [0.29, -0.1],
        [0.2, 0.12],
        [-0.2, 0.12],
      ],
      ink,
    );
    for (let x of [-0.13, 0.13]) circle(game, x, 0.031, 0.059, 'white');
  }
}
