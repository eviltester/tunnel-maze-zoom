import { circle, glow, path, point, wall } from './geometry.js';
import { cyan, lime } from '../core/tunnel.js';
import { mod, pi, smooth } from '../core/math.js';
import { chainLength } from '../core/scoring.js';
import { drawHud, updateOverlays } from '../presentation/hud.js';
import { drawExit, drawWarp } from './warp.js';
import { showPads } from '../presentation/launch.js';
import { drawAlarm, drawBlast, drawDefeats, drawRim } from './effects.js';
import { faceColours, faceRanks } from '../core/campaign.js';
import { drawEnemy, drawGenerator, drawHeart, drawSupply } from './sprites.js';
import { pos } from '../core/movement.js';

function drawWorld(game, sprite) {
  if (game.ui.menu || game.ui.aftermath) return;
  for (const v of game.portals)
    if (!v.used && Math.abs(game.view.depth - v.z) < 10)
      sprite(v.x, v.z, () => {
        glow(game, 0, 0, 0.65, '#ffb938ad');
        game.ctx.rotate(game.view.time * 2);
        game.ctx.strokeStyle = '#ffdb66';
        game.ctx.lineWidth = 0.052;
        for (let i = 0; i < 3; i++) {
          game.ctx.rotate((pi * 2) / 3);
          game.ctx.beginPath();
          game.ctx.arc(0, 0, 0.38, 0, 1.7);
          game.ctx.stroke();
        }
        path(
          game,
          [
            [0, -0.26],
            [0.18, 0],
            [0, 0.26],
            [-0.18, 0],
          ],
          '#fff4a0',
        );
      });
  for (const f of game.fields) {
    if (Math.abs(game.view.depth - f.z) > 10) continue;
    if (f.type === 'arc')
      sprite(f.x, f.z, () => {
        const live = Math.sin(game.run.elapsed * 3 + f.phase) > 0.12;
        game.ctx.strokeStyle = live ? '#ff568a' : '#7284ac';
        game.ctx.lineWidth = live ? 0.08 : 0.03;
        game.ctx.beginPath();
        for (let j = 0; j < 7; j++)
          game.ctx.lineTo((j - 3) * 0.13, Math.sin(j * 2.6 + game.view.time * 20) * 0.15);
        game.ctx.stroke();
        for (let sign of [-1, 1]) circle(game, 0.41 * sign, 0, 0.07, 'white');
      });
    if (f.type === 'slide' || (f.type === 'collapse' && f.x >= 0)) {
      const d = f.type === 'slide' ? 0.5 + 0.5 * Math.sin(game.run.elapsed * f.rate + f.phase) : 1;
      const color = f.type === 'slide' ? (d > 0.5 ? '#ffab47' : cyan) : '#ff6c32';
      game.ctx.save();
      game.ctx.strokeStyle = color;
      game.ctx.lineWidth = Math.max(
        1,
        game.view.radius *
          game.sector.depthScale *
          Math.exp((game.view.depth - f.z) * game.sector.depthScale) *
          0.13,
      );
      game.ctx.beginPath();
      game.ctx.moveTo(...point(game, f.x - 0.5, f.z + 0.5));
      game.ctx.lineTo(...point(game, f.x - 0.5 + d, f.z + 0.5));
      game.ctx.stroke();
      game.ctx.restore();
    }
    if (f.type === 'flip' && !f.used)
      for (let i = 0; i < game.sector.lanes; i += 3)
        sprite(i, f.z, () => {
          path(
            game,
            [
              [-0.19, 0],
              [0, 0.18],
              [0.19, 0],
              [0, 0.32],
            ],
            '#ff9eee',
          );
        });
  }
  for (let i = game.view.trail.length - 1; i >= 1; i--) {
    const a = 1 - i / game.view.trail.length;
    sprite(...game.view.trail[i], () => {
      game.ctx.globalAlpha = a * 0.65;
      circle(
        game,
        0,
        0.35,
        0.2 * a,
        chainLength(game) > 1
          ? 'hsl(' + ((i * 14 + game.view.time * 75) % 360) + ' 94% 66%)'
          : cyan,
      );
    });
  }
  for (const b of game.enemyRounds)
    sprite(b.x, b.z, () => {
      glow(game, 0, 0, 0.63, '#ff003c');
      circle(game, 0, 0, 0.17, '#ff5260');
      circle(game, 0, 0, 0.08, 'white');
    });
  for (const ring of game.view.rings) {
    const [x, y] = point(game, ...ring.at);
    game.ctx.save();
    game.ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 7; j++) {
      const u = (ring.age - j * 0.026) / 0.61;
      if (u <= 0 || u > 1) continue;
      game.ctx.globalAlpha = (1 - u) * 0.84;
      game.ctx.strokeStyle = 'hsl(' + j * 48 + ' 98% 65%)';
      game.ctx.lineWidth = game.display.size * 0.005;
      game.ctx.beginPath();
      game.ctx.arc(x, y, game.display.size * 0.62 * (1 - (1 - u) ** 2), 0, pi * 2);
      game.ctx.stroke();
    }
    game.ctx.restore();
  }
}

function drawPopups(game) {
  if (game.ui.warp) return;
  game.ctx.save();
  game.ctx.textAlign = 'center';
  game.ctx.font = '900 italic ' + Math.max(14, game.display.size * 0.025) + 'px Arial';
  game.ctx.lineWidth = 4;
  game.ctx.strokeStyle = '#04091a';
  for (const v of game.view.labels) {
    const [x, y] = point(game, v.x, v.z),
      u = game.display.width / 2 + x * Math.cos(game.view.spin) - y * Math.sin(game.view.spin),
      b =
        game.display.height / 2 +
        x * Math.sin(game.view.spin) +
        y * Math.cos(game.view.spin) -
        game.display.size * (0.045 + 0.09 * v.age);
    game.ctx.globalAlpha = Math.min(1, 2 * (1 - v.age));
    game.ctx.fillStyle = v.col;
    game.ctx.strokeText(v.text, u, b);
    game.ctx.fillText(v.text, u, b);
  }
  game.ctx.restore();
}

export function drawFrame(game) {
  updateOverlays(game);
  game.ctx.fillStyle = '#020510';
  game.ctx.fillRect(0, 0, game.display.width, game.display.height);
  if (game.ui.warp && game.ui.warp.p >= 0.16 && game.ui.warp.p <= 0.73) {
    drawWarp(game, game.ui.warp);
    return;
  }
  let portrait = game.display.width <= game.display.height;
  game.ctx.save();
  game.ctx.translate(
    game.ui.menu
      ? portrait
        ? game.display.width / 2
        : game.display.width * 0.708
      : game.display.width / 2,
    game.ui.menu
      ? portrait
        ? game.display.height * 0.19
        : game.display.height * 0.49
      : game.display.height * 0.5,
  );
  game.view.radius = game.ui.menu
    ? portrait
      ? game.display.size * 0.36
      : Math.min(game.display.width * 0.229, game.display.height * 0.36)
    : (game.display.size * 0.32) /
      Math.max(1, Math.abs(Math.cos(game.view.spin)) + Math.abs(Math.sin(game.view.spin)) - 0.13);
  if (game.demo.active && game.ui.launch && game.display.height <= 800) game.view.radius *= 0.8;
  showPads(game);
  if (game.ui.warp && !game.ui.stillWarp) {
    const scale = game.ui.warp.entered
      ? 0.96 + 0.04 * smooth((game.ui.warp.p - 0.73) / 0.27)
      : 1 + 0.06 * smooth(game.ui.warp.p / 0.16);
    game.ctx.scale(scale, scale);
  }
  if (game.ui.crash) {
    let b = game.ui.crash.age - 0.61,
      jolt = b < 0 ? 0 : game.display.size * 0.012 * Math.exp(-b * 7);
    game.ctx.translate(jolt * Math.sin(b * 121), jolt * Math.cos(b * 88));
  }
  game.ctx.rotate(game.view.spin);
  glow(game, 0, 0, game.view.radius * 1.9, '#123c8290');
  for (let [a, b, f] of game.view.stars) {
    let r = mod(b + game.view.time * 0.017, 1) * game.display.width;
    circle(game, Math.cos(a * 6.28) * r, Math.sin(a * 6.28) * r, f * 1.25, '#affaff88');
  }
  const racing = !game.ui.menu;
  const remaining = game.stage.rings - game.hero.z;
  drawWalls(game, racing);
  const sprite = drawActors(game, racing);
  if (
    !game.ui.menu &&
    !game.demo.active &&
    !game.ui.aftermath &&
    !game.ui.warp &&
    !game.ui.launch &&
    !game.ui.crash &&
    !game.boss?.active
  )
    drawRim(game);
  drawLaunch(game);
  drawShip(game, sprite);
  game.ctx.restore();
  if (!game.ui.menu && !game.ui.aftermath) {
    drawHud(game, racing, remaining);
    drawPopups(game);
    let text =
      game.ui.ttl > 0
        ? game.ui.notice
        : game.player.power > 0
          ? 'DEVOUR  ' + game.player.power.toFixed(1) + 's'
          : '';
    if (game.ui.warp || game.ui.launch || game.demo.active) text = '';
    if (game.ui.crash)
      text =
        game.ui.crash.age < 0.61
          ? game.ui.crash.rim
            ? 'RIM IMPACT'
            : 'DIRECT HIT'
          : game.ui.crash.age < 1.05
            ? ''
            : game.ui.crash.fatal
              ? 'SHIP DESTROYED'
              : 'LIFE LOST  •  ' + game.run.lives + ' LEFT';
    else if (!game.ui.warp && game.sector.warning <= 3) {
      text = '';
      drawAlarm(game);
    }
    if (text) {
      game.ctx.font = '900 italic ' + Math.max(16, game.display.size * 0.03) + 'px Arial';
      game.ctx.textAlign = 'center';
      game.ctx.lineWidth = 6;
      game.ctx.strokeStyle = '#020510';
      game.ctx.strokeText(text, game.display.width / 2, game.display.height * 0.49);
      game.ctx.fillStyle = game.ui.crash ? '#ff7351' : lime;
      game.ctx.fillText(text, game.display.width / 2, game.display.height * 0.49);
    }
    if (game.ui.warp) drawWarp(game, game.ui.warp);
    else if (game.view.flash > 0) {
      game.ctx.fillStyle = 'rgba(255,30,65,' + game.view.flash + ')';
      game.ctx.fillRect(0, 0, game.display.width, game.display.height);
    }
  }
}
// Keep the title and showcase running on blur. onblur pauses a live run.

function drawLaunch(game) {
  if (game.ui.launch && !game.ui.warp) {
    for (let face = 0; face < 4; face++) {
      if (game.ui.pads.some((p) => p.face === face)) continue;
      const rank = faceRanks[face],
        mid = (face + 0.5) * game.stage.width - 0.5;
      game.ctx.save();
      game.ctx.translate(...point(game, mid, -0.93));
      game.ctx.rotate(-game.view.spin);
      game.ctx.textAlign = 'center';
      game.ctx.font = 'bold ' + Math.max(10, game.display.size * 0.017) + 'px Consolas,monospace';
      game.ctx.fillStyle = faceColours[rank];
      game.ctx.strokeStyle = '#030717';
      game.ctx.lineWidth = 4;
      const tag = '●'.repeat(rank + 1);
      game.ctx.strokeText(tag, 0, 0);
      game.ctx.fillText(tag, 0, 0);
      game.ctx.restore();
    }
    let [x, y] = point(game, game.hero.x, 0);
    game.ctx.save();
    game.ctx.translate(x, y);
    game.ctx.rotate(Math.atan2(-x, y));
    game.ctx.lineWidth = 2;
    game.ctx.strokeStyle = lime;
    game.ctx.beginPath();
    for (let sign of [-1, 1]) {
      game.ctx.moveTo(
        sign * game.view.radius * game.sector.depthScale * 0.63,
        -game.view.radius * game.sector.depthScale * 0.22,
      );
      game.ctx.lineTo(sign * game.view.radius * game.sector.depthScale * 0.49, 0);
      game.ctx.lineTo(
        sign * game.view.radius * game.sector.depthScale * 0.63,
        game.view.radius * game.sector.depthScale * 0.22,
      );
    }
    game.ctx.stroke();
    game.ctx.restore();
  }
}

function drawWalls(game, racing) {
  for (
    let z = Math.min(
      racing ? game.stage.rings - 1 : game.walls.length - 1,
      Math.floor(game.view.depth + 3.6 / game.sector.depthScale),
    );
    z >= Math.max(-7, Math.floor(game.view.depth - 1.15 / game.sector.depthScale));
    z--
  ) {
    let r = game.view.radius * Math.exp((game.view.depth - z) * game.sector.depthScale),
      row = game.walls[z] || game.walls[16 + z];
    game.ctx.globalAlpha = Math.min(1, (r / game.view.radius) * 5);
    for (let i = 0; i < game.sector.lanes; i++) {
      let h = Math.round(
        game.stage.hue +
          (game.run.mode === 1 ? game.run.elapsed * 8 + z * 7 : 0) +
          (game.sector.rainbow
            ? z * 24 + i * 5 + game.view.time * 65
            : Math.sin(i * 0.2 + z * 0.6) * 13),
      );
      if (row[i].r) wall(game, i + 0.5, z, false, h, r);
      if (row[i].b && !row[i].slider) wall(game, i, z + 0.5, true, h, r);
    }
  }
  game.ctx.globalAlpha = 1;
  if (racing) drawExit(game);
  else {
    glow(game, 0, 0, game.view.radius * 0.18, '#90ccff');
    circle(game, 0, 0, game.view.radius * 0.018, 'white');
  }
}

function drawActors(game, racing) {
  function sprite(x, z, draw) {
    let [u, v] = point(game, x, z),
      s =
        game.view.radius *
        Math.exp((game.view.depth - z) * game.sector.depthScale) *
        game.sector.depthScale;
    if (s < 3 || s > game.view.radius * 0.56) return;
    game.ctx.save();
    game.ctx.translate(u, v);
    game.ctx.rotate(Math.atan2(-u, v));
    game.ctx.scale(s, s);
    draw();
    game.ctx.restore();
  }
  for (let o of game.items)
    if (
      (!racing || o.z < game.stage.rings) &&
      o.z > game.view.depth - 3 &&
      o.z < game.view.depth + 14
    )
      sprite(o.x, o.z, () => {
        if (o.arena) {
          game.ctx.strokeStyle = '#ffe868';
          game.ctx.lineWidth = 0.035;
          game.ctx.beginPath();
          game.ctx.arc(0, 0, 0.39 + 0.05 * Math.sin(game.view.time * 7), 0, pi * 2);
          game.ctx.stroke();
        }
        if (o.heart) {
          drawHeart(game);
        } else if (o.gun != null) {
          drawSupply(game, o.gun);
        } else if (o.bolt) {
          glow(game, 0, 0, 0.62, '#f331ffcc');
          path(
            game,
            [
              [0, -0.34],
              [0.29, -0.17],
              [0.29, 0.17],
              [0, 0.34],
              [-0.29, 0.17],
              [-0.29, -0.17],
            ],
            '#731a99',
            '#fa88ff',
            0.035,
          );
          path(
            game,
            [
              [0.04, -0.26],
              [-0.18, 0.04],
              [-0.04, 0.04],
              [-0.09, 0.25],
              [0.18, -0.04],
              [0.04, -0.04],
              [0.12, -0.26],
            ],
            'white',
          );
        } else if (o.pill) {
          glow(game, 0, 0, 0.58, '#ffbb00dc');
          game.ctx.rotate(0.6);
          game.ctx.lineCap = 'round';
          game.ctx.lineWidth = 0.24;
          game.ctx.strokeStyle = '#ffad00';
          game.ctx.beginPath();
          game.ctx.moveTo(0, -0.12);
          game.ctx.lineTo(0, 0.12);
          game.ctx.stroke();
          game.ctx.strokeStyle = '#fff9b2';
          game.ctx.beginPath();
          game.ctx.moveTo(0, -0.12);
          game.ctx.lineTo(0, -0.045);
          game.ctx.stroke();
        } else {
          glow(game, 0, 0, 0.19, '#00deff');
          circle(game, 0, 0, 0.047, '#cfffff');
        }
      });
  if (!game.ui.menu && !game.ui.aftermath)
    for (const g of game.generators)
      if (g.z > game.view.depth - 3 && g.z < game.view.depth + 14)
        sprite(g.x, g.z, () => drawGenerator(game, g));
  for (let o of game.enemies)
    if (
      (!racing || o.z < game.stage.rings) &&
      o.z > game.view.depth - 3 &&
      o.z < game.view.depth + 12
    )
      sprite(...pos(o), () => {
        drawEnemy(game, o);
      });
  for (let b of game.hazards)
    sprite(...pos(b), () => {
      if (!b.mine) {
        glow(game, 0, 0, 0.45, '#ff2600');
        circle(game, 0, 0, 0.15, '#ff581b');
        circle(game, 0, 0, 0.079, 'white');
        return;
      }
      game.ctx.rotate(game.view.time * 1.6);
      let col = b.life > 3.7 ? '#ffe488' : '#ff4455';
      glow(game, 0, 0, 0.48, col, 146 / 255);
      for (let i = 0; i < 4; i++) {
        game.ctx.rotate(pi / 2);
        path(
          game,
          [
            [-0.1, 0.1],
            [0, 0.36],
            [0.1, 0.1],
          ],
          col,
        );
      }
      circle(game, 0, 0, 0.19, col);
      circle(game, 0, 0, 0.12, '#25062c');
      circle(game, 0, 0, 0.065, 'white');
    });
  for (let b of game.shots)
    sprite(...pos(b), () => {
      if (b.laser) {
        game.ctx.fillStyle = cyan;
        game.ctx.fillRect(-0.045, -0.6, 0.09, 1.25);
      }
      glow(game, 0, 0, 0.5, [cyan, lime, '#ff53ff'][b.type]);
      circle(game, 0, 0, 0.106, 'white');
    });
  drawWorld(game, sprite);
  drawDefeats(game);
  for (let o of game.view.particles) sprite(o.x, o.z, () => circle(game, 0, 0, o.l * 0.115, o.col));
  return sprite;
}

function drawShip(game, sprite) {
  if (!game.ui.aftermath && (!game.ui.crash || !game.ui.crash.boom))
    sprite(...pos(game.hero), () => {
      let col = game.player.power > 0 ? lime : cyan;
      glow(game, 0, 0, 0.85, col, 171 / 255);
      if (!game.ui.menu && (game.player.shield > 0 || game.player.power > 0)) {
        game.ctx.strokeStyle = col;
        game.ctx.lineWidth = 0.025;
        game.ctx.beginPath();
        game.ctx.arc(0, 0, 0.465 + 0.025 * Math.sin(game.view.time * 10), 0, pi * 2);
        game.ctx.stroke();
      }
      path(
        game,
        [
          [-0.11, 0.18],
          [0, 0.72 + 0.13 * Math.sin(game.view.time * 33)],
          [0.11, 0.18],
        ],
        col,
      );
      path(
        game,
        [
          [0, -0.46],
          [0.35, 0.31],
          [0, 0.18],
          [-0.35, 0.31],
        ],
        'white',
        col,
        0.04,
      );
      path(
        game,
        [
          [0, -0.29],
          [0.12, 0.2],
          [0, 0.12],
          [-0.12, 0.2],
        ],
        '#123268',
      );
      circle(game, 0, 0.01, 0.052, col);
    });
  if (game.ui.crash) drawBlast(game, game.ui.crash);
}
