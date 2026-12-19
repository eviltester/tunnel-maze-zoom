import { mod, pi, smooth } from '../core/math.js';
import { circle, glow, path, point } from './geometry.js';
import { cyan, lime } from '../core/tunnel.js';
import { devourer, fixedRun, sectorID } from '../core/campaign.js';
import { open, pos } from '../core/movement.js';

// A fixed cool palette and continuous curves keep the tunnel free of cycling
// rings. Only the phase moves, independently of the fast-forward control.
function warpTrails(game, radius, phase, detail, opacity) {
  game.ctx.save();
  game.ctx.scale(radius, radius);
  game.ctx.lineCap = 'round';
  const colours = ['#38c6cb', '#4496ed', '#8973f2', '#638aff', '#3ae0cd', '#668bea', '#a179eb'];
  for (let i = 0; i < 7; i++) {
    const start = (i * 2 * pi) / 7 + 0.15 * Math.sin(i * 7) + phase;
    const ink = colours[i];
    const bend = 1.55 + 0.36 * Math.sin(i * 5 + 0.45 * phase);
    game.ctx.save();
    game.ctx.rotate(start);
    const ribbon = game.ctx.createLinearGradient(0, 0, 1, 0);
    ribbon.addColorStop(0, ink + '00');
    ribbon.addColorStop(0.4, ink + '42');
    ribbon.addColorStop(0.74, ink + '23');
    ribbon.addColorStop(1, ink + '00');
    game.ctx.globalAlpha = opacity;
    game.ctx.beginPath();
    game.ctx.moveTo(0, 0);
    game.ctx.bezierCurveTo(-0.13, bend * 0.33, 0.54, 0.61, 1.18, 0.08);
    game.ctx.bezierCurveTo(0.6, 0.38, -0.04, bend * 0.22, 0, 0);
    game.ctx.fillStyle = ribbon;
    game.ctx.fill();
    game.ctx.strokeStyle = ink;
    const count = detail ? 5 : 2;
    for (let j = 0; j < count; j++) {
      const offset = j / count;
      game.ctx.globalAlpha = opacity * (j === 0 ? 0.38 : 0.14);
      game.ctx.lineWidth = detail ? (j === 0 ? 0.002 : 0.001) : 0.009;
      game.ctx.beginPath();
      game.ctx.moveTo(0.012, 0.08);
      game.ctx.bezierCurveTo(
        -0.13 + 0.12 * offset,
        bend * (0.33 - 0.11 * offset),
        0.54,
        0.61 - 0.24 * offset,
        1.18,
        0.08,
      );
      game.ctx.stroke();
    }
    game.ctx.restore();
  }
  if (detail) {
    for (let i = 0; i < 100; i++) {
      const u = mod(i * 0.618034 + phase * 0.23, 1),
        a = i * 2.4 + phase * 0.4;
      const r = 0.15 + 0.85 * u;
      game.ctx.globalAlpha = opacity * 0.5 * Math.sin(u * pi);
      circle(game, r * Math.cos(a), r * Math.sin(a), 0.0009 + 0.0011 * (i % 3), '#98cce4');
    }
  }
  game.ctx.restore();
}

export function drawWarp(game, w) {
  const p = w.p,
    fade = smooth(p / 0.16) * (1 - smooth((p - 0.73) / 0.27));
  const phase = game.ui.stillWarp ? 0 : w.age * 0.072;
  game.ctx.save();
  game.ctx.translate(game.display.width / 2, game.display.height / 2);
  game.ctx.globalAlpha = fade;
  game.ctx.fillStyle = '#050e24';
  game.ctx.fillRect(
    -game.display.width / 2,
    -game.display.height / 2,
    game.display.width,
    game.display.height,
  );
  glow(
    game,
    -game.display.width * 0.34,
    -game.display.height * 0.22,
    game.display.size * 0.81,
    '#13496b99',
  );
  glow(
    game,
    game.display.width * 0.34,
    game.display.height * 0.23,
    game.display.size * 0.76,
    '#45278785',
  );
  warpTrails(game, Math.hypot(game.display.width, game.display.height) * 0.62, phase, true, fade);
  glow(game, 0, 0, game.display.size * 0.48, '#020614be');
  game.ctx.textAlign = 'center';
  game.ctx.textBaseline = 'middle';
  game.ctx.shadowColor = '#000';
  game.ctx.shadowBlur = 10;
  let size = Math.min(game.display.width / 554, game.display.height / 610, 1.35);
  game.ctx.scale(size, size);
  const opacity = smooth(p / 0.065) * (1 - smooth((p - 0.705) / 0.075)),
    white = '#f8fcff',
    muted = '#b4c8e5',
    gold = '#ffdc59';
  function print(text, x, y, n, color, style = 'bold ', align = 'center') {
    game.ctx.font = style + n + 'px ' + (style.includes('italic') ? 'Arial' : 'Consolas,monospace');
    game.ctx.textAlign = align;
    game.ctx.lineWidth = 3;
    game.ctx.lineJoin = 'round';
    game.ctx.strokeStyle = '#010415a8';
    game.ctx.strokeText(text, x, y);
    game.ctx.fillStyle = color;
    game.ctx.fillText(text, x, y);
  }
  function line(text, y, n, color, style) {
    print(text, 0, y, n, color, style);
  }
  function count(value, start) {
    return Math.round(value * (game.ui.stillWarp ? 1 : smooth((p - start) / 0.11))).toLocaleString(
      'en-US',
    );
  }
  game.ctx.save();
  game.ctx.globalAlpha = opacity;
  game.ctx.shadowBlur = 0;
  if (!game.ui.stillWarp)
    game.ctx.scale(0.97 + 0.03 * smooth(p / 0.1), 0.97 + 0.03 * smooth(p / 0.1));
  const outline = [
    [-241, -280],
    [211, -280],
    [241, -250],
    [241, 255],
    [216, 280],
    [-241, 280],
  ];
  path(game, outline, 'rgba(3,9,27,.48)', '#6580aa', 1);
  game.ctx.fillStyle = cyan;
  game.ctx.fillRect(-241, -281, 124, 3);
  game.ctx.fillStyle = lime;
  game.ctx.fillRect(97, 278, 119, 3);
  line(
    (devourer(game) ? 'DEVOURER' : game.run.mode === 1 ? 'ENDLESS' : 'LAP ' + w.lap) +
      '   /   SECTOR ' +
      w.number +
      '   /   ' +
      w.name,
    -251,
    15,
    cyan,
  );
  line(
    w.lapEnd ? 'LAP ' + w.lap + ' COMPLETE' : w.stars == 3 ? 'PERFECT CLEAR' : 'SECTOR CLEAR',
    -207,
    42,
    white,
    '900 italic ',
  );
  for (let j = 0; j < 3; j++) {
    let won = [w.fastEnough, !w.hits, w.kills >= w.goal][j],
      a = smooth((p - 0.04 - j * 0.035) / 0.047);
    game.ctx.save();
    game.ctx.translate((j - 1) * 143, -153);
    game.ctx.globalAlpha = opacity * a;
    game.ctx.shadowColor = gold;
    game.ctx.shadowBlur = won ? 12 : 0;
    line(
      won ? '★' : '☆',
      0,
      39 + (game.ui.stillWarp ? 0 : 4 * Math.sin(pi * a)),
      won ? gold : '#6a7a95',
    );
    game.ctx.shadowBlur = 0;
    line(
      [
        'SPEED ≤ ' + w.limit + 's',
        'NO DAMAGE',
        w.kills + '/' + w.goal + (devourer(game) ? ' EATEN' : ' KILLS'),
      ][j],
      32,
      14,
      won ? white : muted,
    );
    game.ctx.restore();
  }
  function rule(y) {
    game.ctx.fillStyle = '#263953';
    game.ctx.fillRect(-215, y, 430, 1);
  }
  rule(-99);
  const data = [
    ['TIME', w.seconds + 's'],
    ['TARGET', w.par + 's'],
    [
      w.record ? 'NEW BEST' : game.run.mode === 1 ? 'BEST / ' + w.par + ' RINGS' : 'BEST',
      w.personal + 's',
    ],
  ];
  data.forEach(([tag, val], j) => {
    game.ctx.globalAlpha = opacity * smooth((p - 0.1) / 0.055);
    print(tag, (j - 1) * 143, -77, 14, muted);
    print(val, (j - 1) * 143, -51, 23, j == 2 ? gold : white);
  });
  rule(-30);
  let rows = [
    ['Time bonus', w.speedBonus, cyan],
    ['Clear + stars', w.bonus - w.speedBonus, gold],
    [
      devourer(game)
        ? 'Enemies eaten   ' + w.eaten
        : 'Enemies    ' + (w.kills - w.eaten) + ' shot / ' + w.eaten + ' eaten',
      (w.kills - w.eaten) * 100 + w.eaten * 250,
      white,
    ],
    [
      w.sparks +
        ' sparks / ' +
        w.pills +
        ' Devour Pills / ' +
        w.bolts +
        (devourer(game) ? ' bolts' : ' supplies'),
      w.sparks * 10 + w.pills * 50 + w.boltPoints,
      white,
    ],
    ['Side multiplier bonus', w.sideBonus, lime],
    ['Combos + special bonuses', w.extraScore, gold],
  ];
  rows.forEach(([label, value, col], j) => {
    let start = 0.13 + j * 0.026,
      y = -17 + 21 * j,
      a = smooth((p - start) / 0.045);
    game.ctx.globalAlpha = opacity * a;
    print(
      label,
      -210 - (game.ui.stillWarp ? 0 : (1 - a) * 12),
      y,
      label.length > 36 ? 13 : 16,
      col,
      'bold ',
      'left',
    );
    print('+' + count(value, start), 210, y, 19, col, 'bold ', 'right');
  });
  game.ctx.globalAlpha = opacity;
  rule(110);
  game.ctx.globalAlpha = opacity * smooth((p - 0.24) / 0.055);
  print('SECTOR POINTS', -210, 139, 16, lime, 'bold ', 'left');
  print('+' + count(w.gain, 0.24), 210, 139, 33, lime, '900 italic ', 'right');
  print('RUN SCORE', -210, 175, 16, white, 'bold ', 'left');
  print(
    (
      w.score -
      w.gain +
      Math.round(w.gain * (game.ui.stillWarp ? 1 : smooth((p - 0.24) / 0.11)))
    ).toLocaleString('en-US'),
    210,
    175,
    22,
    white,
    'bold ',
    'right',
  );
  rule(199);
  line(
    'LIVES ' +
      w.hp +
      (w.lifeBonus ? ' (+1)' : '') +
      '   •   HITS ' +
      w.hits +
      (!fixedRun(game) ? '   •   RUN STARS ' : '   •   LAP STARS ') +
      w.total +
      '/' +
      3 * w.count,
    220,
    15,
    muted,
  );
  const skipReady = performance.now() >= w.readyAt;
  line(
    (game.ui.paused
      ? 'HELD  /  P TO CONTINUE'
      : 'NEXT IN ' + Math.ceil((1 - p) * (w.lapEnd ? 9 : 7.5)) + 's  /  P TO HOLD') +
      (skipReady ? '  •  FIRE TO ADVANCE' : ''),
    253,
    14,
    skipReady ? lime : cyan,
  );
  game.ctx.fillStyle = cyan;
  game.ctx.fillRect(-241, 278, 338 * Math.min(1, p / 0.78), 3);
  game.ctx.restore();
  if (w.entered) {
    game.ctx.globalAlpha = smooth((p - 0.78) / 0.055) * (1 - smooth((p - 0.93) / 0.07));
    line(
      'SECTOR ' +
        sectorID(game) +
        (game.run.mode === 1 ? '   •   ENDLESS' : '   •   LAP ' + (game.run.cycle + 1)),
      -32,
      18,
      lime,
    );
    line(game.stage.name, 15, 39, 'white', '900 italic ');
    line(
      w.pickupCount
        ? w.pickupCount +
            (w.pickupCount === 1 ? ' BOOST  •  ROTATE TO EQUIP' : ' BOOSTS  •  CHOOSE ONE')
        : 'CHOOSE YOUR ENTRY',
      58,
      19,
      lime,
    );
  }
  game.ctx.restore();
}

export function exitCharge(game) {
  return smooth(1 - (game.stage.rings - pos(game.hero)[1]) / 9);
}

export function drawExit(game) {
  const end = game.stage.rings,
    r = game.view.radius * Math.exp((game.view.depth - end) * game.sector.depthScale),
    locked = !!game.boss;
  const ink = locked ? '#e79d70' : '#a6e87b',
    charge = locked ? 0 : exitCharge(game),
    phase = game.ui.stillWarp ? 0 : game.view.exitPhase;
  game.ctx.save();
  if (r < 8) {
    circle(game, 0, 0, r, locked ? '#8d5848' : '#5ebcb1');
    game.ctx.restore();
    return;
  }
  game.ctx.scale(r, r);
  game.ctx.fillStyle = locked ? '#24172a' : '#071831';
  game.ctx.fillRect(-1, -1, 2, 2);
  game.ctx.save();
  game.ctx.beginPath();
  game.ctx.rect(-0.98, -0.98, 1.96, 1.96);
  game.ctx.clip();
  if (locked) {
    glow(game, 0, 0, 1.3, '#9d513754');
    game.ctx.strokeStyle = '#bf866b80';
    game.ctx.lineWidth = 0.025;
    for (const sign of [-1, 1]) {
      game.ctx.beginPath();
      game.ctx.moveTo(-1, sign);
      game.ctx.lineTo(1, -sign);
      game.ctx.stroke();
    }
  } else {
    glow(game, 0, 0, 1.4, '#1d5b9988');
    warpTrails(game, 1.36, phase, false, 0.54 + 0.35 * charge);
    glow(game, 0, 0, 0.44 + 0.18 * charge, '#40bfc4a6');
    circle(game, 0, 0, 0.063 + 0.022 * charge, '#87d8d8');
  }
  game.ctx.restore();
  game.ctx.strokeStyle = ink;
  game.ctx.lineWidth = Math.max(1.3 / r, 0.014);
  game.ctx.strokeRect(-0.99, -0.99, 1.98, 1.98);
  if (!locked && r > 38) {
    for (let i = 0; i < game.sector.lanes; i++)
      if (open(game, i, end - 1, 'w')) {
        const [x, y] = point(game, i, end),
          side = Math.floor(i / game.stage.width);
        game.ctx.save();
        game.ctx.translate(x / r, y / r);
        game.ctx.rotate((-side * pi) / 2);
        const width = 0.68 / game.stage.width,
          v = 0.08 + 0.022 * Math.sin(phase * 6);
        game.ctx.fillStyle = ink;
        game.ctx.fillRect(-width, 0, width * 2, 0.022);
        path(
          game,
          [
            [-width, v],
            [0, v + 0.05],
            [width, v],
            [width, v + 0.08],
            [0, v + 0.13],
            [-width, v + 0.08],
          ],
          ink,
        );
        game.ctx.restore();
      }
  }
  if (
    r > 42 &&
    !game.ui.warp &&
    !game.ui.crash &&
    game.sector.warning > 3 &&
    game.ui.ttl <= 0 &&
    game.player.power <= 0
  ) {
    game.ctx.rotate(-game.view.spin);
    game.ctx.scale(1 / r, 1 / r);
    game.ctx.font = '1000 italic ' + Math.min(34, Math.max(12, r * 0.21)) + 'px Arial';
    game.ctx.textAlign = 'center';
    game.ctx.textBaseline = 'middle';
    game.ctx.lineJoin = 'round';
    game.ctx.lineWidth = Math.max(4, r * 0.038);
    game.ctx.strokeStyle = '#03081e';
    game.ctx.fillStyle = ink;
    const label = locked
        ? 'LOCKED'
        : game.hero.z === end - 1 && !open(game, game.hero.x, game.hero.z, 'w')
          ? 'FIND GAP'
          : 'WARP',
      y = locked ? 0 : r * 0.39;
    game.ctx.strokeText(label, 0, y);
    game.ctx.fillText(label, 0, y);
  }
  game.ctx.restore();
}
