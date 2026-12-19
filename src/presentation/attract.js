import { $ } from '../platform/dom.js';
import { aligned, ignite, padNames, placePads, rotateEntry } from './launch.js';
import { boosted } from '../core/weapons.js';
import { factors, sectorSide } from '../core/scoring.js';
import { cyan, entryAngle, lime } from '../core/tunnel.js';
import { play } from '../simulation/run.js';
import { colours } from '../core/aliens.js';
import { equip } from '../simulation/enemies.js';
import { actor, step } from '../core/movement.js';
import { mod } from '../core/math.js';
import { installGenerator } from '../simulation/generators.js';
import { choose, screen, select } from './menu.js';

export function updateLesson(game) {
  const status = $('#demoBar output'),
    tip = $('#demoBar span');
  if (!status) return;
  let text = '',
    hint = showcase[game.demo.scene][1],
    time = 0;
  if (game.demo.scene === 12 || game.demo.scene === 13) {
    const streak = game.demo.scene === 12 ? game.stats.killChain : game.stats.devourChain;
    text = streak.count
      ? '×' + streak.count + '   •   ' + game.run.score.toLocaleString() + ' PTS'
      : streak.best
        ? 'BEST ×' + streak.best
        : game.demo.scene === 12
          ? '100 PTS PER KILL'
          : '250 PTS PER DEVOUR';
    if (streak.count) time = Math.max(0, (streak.until - game.run.elapsed) / streak.window);
    if (game.demo.age > 3.1)
      hint =
        game.demo.scene === 12
          ? 'The timer shrinks with each kill. Eating ends the chain.'
          : 'Firing ends this chain, even if you miss.';
  } else if (game.demo.scene === 14) {
    text = !game.fields[0]?.used
      ? 'WATCH THE PINK ARROWS'
      : game.sector.gravity > 0
        ? 'GRAVITY REVERSED'
        : '180° FLIP';
    if (game.fields[0]?.used) hint = 'An open path behind you lets gravity pull you back one ring.';
  } else if (game.demo.scene === 15) {
    text = game.ui.launch
      ? aligned(game)
        ? padNames[aligned(game).id] + '  •  FIRE'
        : '★ ★ ★   •   3 CHOICES'
      : '8-WAY NOVA ONLINE';
    if (game.demo.age > 2)
      hint = game.ui.launch
        ? 'Rotate to pick one. Fire or wait for launch.'
        : 'Earn stars for speed, no damage and meeting your combat goal.';
  } else if (game.demo.scene === 16) {
    text = boosted(game, 0) ? 'LASER  •  ' + Math.ceil(game.weapons.chargeTime[0]) + 's' : 'PULSE';
    time = game.weapons.chargeTime[0] / 6;
  } else if (game.demo.scene === 18) {
    const side = sectorSide(game),
      factor = factors[side];
    text =
      ['BOTTOM', 'RIGHT', 'TOP', 'LEFT'][side] + '  ×' + factor + '  •  ' + factor * 10 + ' PTS';
    if (game.demo.age > 2) hint = 'Both sides pay double. The top pays 1.5×.';
  } else if (game.demo.scene === 17) {
    text = '♥ × ' + game.run.lives + ' LIVES';
    if (game.demo.age > 2.4) hint = 'Every 40,000 points also adds a life automatically.';
  }
  if (status.textContent !== text) status.textContent = text;
  if (tip.textContent !== hint) tip.textContent = hint;
  status.style.setProperty('--time', time * 100 + '%');
}

const showcase = [
  ['SENTRY', 'Patrols corridors. Time your shot.'],
  ['HUNTER', 'Tracks you through the maze. Keep moving.'],
  ['GUNNER', 'Fires down open lanes. Sidestep the shot.'],
  ['PHANTOM', 'Slips through solid walls.'],
  ['SPLITTER', 'Shoot one and two shards break free.'],
  ['TRAPPER', 'Leaves live mines along its route.'],
  ['GUARDIAN', 'Dodge the volleys. Break the core to unlock the warp.'],
  ['DEVOUR PILL', 'Eat lime enemies for six seconds.'],
  ['TRIDENT', 'Pick up the green arrows to fire three ways.'],
  ['NOVA', 'Grab the pink cross to blast through walls.'],
  ['WARP', 'Follow the green arrows through the last gap.'],
  ['ALIEN NEST', 'Three hits destroy the nest. Devour Pills let you eat it.'],
  ['KILL CHAIN', 'Shoot enemies within two seconds to build a multiplier.', 0, 6.6, '#ffcc4b'],
  ['DEVOUR CHAIN', 'Grab a Devour Pill. Keep eating before the timer runs out.', 0, 6.6, lime],
  ['REVERSE GRAVITY', 'Cross the pink arrows and the maze flips upside down.', 0, 5.7, '#ff9eee'],
  ['LAUNCH BOOSTS', 'Each star adds a choice next launch in Arcade and Endless.', 1, 7.3, lime],
  ['LIGHTNING', 'A bolt boosts your current weapon for six seconds.', 0, 4.8, '#ef98ff'],
  ['EXTRA LIVES', 'Find hidden hearts. Another spawns every 10,000 points.', 0, 5.4, '#ff83ad'],
  ['SIDE BONUS', 'Spark values change as you move around the screen.', 0, 6.6, cyan],
];

const reel = [0, 12, 1, 7, 13, 2, 14, 3, 15, 4, 8, 5, 9, 16, 11, 17, 18, 6, 10];

export function startDemo(game) {
  game.demo.previousMenu = [game.run.mode, game.run.start, game.run.difficulty];
  document.body.classList.remove('devourer');
  game.demo.active = true;
  game.run.mode = 0;
  game.run.difficulty = 1;
  showScene(game, 0);
}

function showScene(game, index) {
  game.ui.warp = null;
  document.body.classList.remove('warping');
  game.demo.scene = index % showcase.length;
  game.demo.age = 0;
  game.run.start =
    showcase[game.demo.scene][2] ??
    (game.demo.scene === 6
      ? 9
      : game.demo.scene === 10
        ? 44
        : game.demo.scene === 11
          ? 10
          : game.demo.scene * 10);
  play(game);
  if (game.demo.scene !== 15) ignite(game);
  game.ui.ttl = 0;
  $('#hud').hidden = true;
  $('#zones').hidden = $('#touch').hidden = true;
  const [name, tip] = showcase[game.demo.scene],
    bar = $('#demoBar');
  bar.classList.toggle('picking', game.demo.scene === 15);
  bar.style.setProperty(
    '--accent',
    showcase[game.demo.scene][4] ||
      colours[game.demo.scene] ||
      [lime, cyan, '#ff70ff', lime, '#ff6851'][game.demo.scene - 7],
  );
  bar.innerHTML =
    '<b>' +
    name +
    '</b><span>' +
    tip +
    '</span><em></em><output></output><i>FIRE OR TAP FOR MAIN MENU</i>';
  if (game.demo.scene === 15) {
    game.demo.sceneX = game.hero.x;
    game.demo.sceneZ = 0;
    game.enemies = [];
    game.fields = [];
    game.portals = [];
    game.items = [];
    game.boss = null;
    placePads(game, 3);
    return;
  }
  // Stage a short encounter in a clear section of the actual sector.
  const x = (game.demo.sceneX = game.hero.x),
    z = (game.demo.sceneZ =
      game.demo.scene === 6
        ? game.stage.rings - 5
        : game.demo.scene === 10
          ? game.stage.rings - 6
          : 3);
  game.hero = actor(x, z);
  game.view.depth = z;
  game.view.spin = entryAngle(game, x);
  game.fields = [];
  game.portals = [];
  game.items = [];
  game.enemies = [];
  game.hazards = [];
  game.sector.tier = 2;
  game.sector.rimDepth = z - 10;
  for (let i = z - 1; i < Math.min(z + 7, game.stage.rings); i++)
    for (let j = x - 4; j <= x + 4; j++) {
      Object.assign(game.walls[i][j], {
        r: false,
        b: false,
        slider: false,
      });
    }
  const put = (dx, dz, id, dir = 's') => {
    const o = equip(actor(x + dx, z + dz), id, 0.35);
    o.dir = dir;
    game.enemies.push(o);
    return o;
  };
  if (game.demo.scene === 6) {
    game.boss = put(0, 4, 6);
    Object.assign(game.boss, {
      max: 8,
      hull: 8,
      volley: 0,
      wait: 0.55,
      active: false,
    });
    return;
  }
  game.boss = null;
  if ([0, 3, 5].includes(game.demo.scene)) {
    for (let j = x - 4; j <= x + 4; j++) game.walls[z + 1][j].b = game.walls[z + 2][j].b = true;
    game.walls[z + 2][x - 4].r = game.walls[z + 2][x + 3].r = true;
    if (game.demo.scene === 0) game.walls[z + 1][x].b = false;
    put(-3, 2, game.demo.scene, 'd');
  }
  if (game.demo.scene === 1) put(-3, 3, 1);
  if (game.demo.scene === 2 || game.demo.scene === 4) {
    for (let i = z + 1; i <= z + 4; i++) game.walls[i][x - 1].r = game.walls[i][x].r = true;
    put(0, 4, game.demo.scene);
  }
  if (game.demo.scene === 7) {
    game.items.push({
      x,
      z: z + 1,
      pill: true,
    });
    for (let i = 2; i <= 4; i++) {
      put(0, i, 2);
      game.walls[z + i][x - 1].r = game.walls[z + i][x].r = true;
    }
    game.walls[z + 1][x].b = true;
    for (const o of game.enemies) o.wait = 9;
  }
  if (game.demo.scene === 8 || game.demo.scene === 9) {
    game.items.push({
      x,
      z: z + 1,
      gun: game.demo.scene - 7,
    });
    for (const [dx, dz] of [
      [-3, 0],
      [3, 0],
      [0, 3],
    ]) {
      const o = put(dx, dz, 2);
      o.wait = 9;
    }
    if (game.demo.scene === 9) for (let j = x - 1; j <= x + 1; j++) game.walls[z + 1][j].b = true;
  }
  if (game.demo.scene === 13) {
    game.items.push({
      x,
      z: z + 1,
      pill: true,
    });
    for (let i = 2; i <= 6; i++) {
      put(0, i, 2).wait = 9;
      game.walls[z + i][x - 1].r = game.walls[z + i][x].r = true;
      game.walls[z + i - 1][x].b = game.walls[z + i][x].b = true;
    }
  }
  if (game.demo.scene === 14)
    game.fields.push({
      type: 'flip',
      z: z + 2,
      x,
      used: false,
    });
  if (game.demo.scene === 16) {
    game.items.push({
      x,
      z: z + 1,
      bolt: true,
    });
    game.walls[z + 2][x].b = true;
    put(0, 4, 0);
  }
  if (game.demo.scene === 18) {
    for (const cell of game.walls[z]) cell.r = false;
    for (let i = 1; i <= 24; i++)
      game.items.push({
        x: mod(x + i, game.sector.lanes),
        z,
      });
  }
  if (game.demo.scene === 17)
    game.items.push({
      x,
      z: z + 1,
      heart: true,
    });
  if (game.demo.scene === 11) installGenerator(game, 0, x, z + 2);
  if (game.demo.scene === 10)
    for (let j = x - 4; j <= x + 4; j++) game.walls[game.stage.rings - 1][j].b = j !== x;
}

export function stopDemo(game) {
  if (!game.demo.active) return;
  game.demo.active = false;
  [game.run.mode, game.run.start, game.run.difficulty] = game.demo.previousMenu;
  game.ui.warp = null;
  screen(game, true);
  choose(game, game.run.mode);
  select(game, game.demo.previousMenu[1]);
  game.ui.lastInput = performance.now();
  $('#demoBar').hidden = true;
  $('#bossHud').hidden = true;
}

function wake(game, event) {
  game.ui.lastInput = performance.now();
  if (game.demo.active) {
    event.stopImmediatePropagation();
    event.preventDefault();
    stopDemo(game);
  }
}

export function driveDemo(game, dt) {
  game.demo.age += dt;
  const duration =
    showcase[game.demo.scene][3] ?? (game.demo.scene === 6 ? 6 : game.demo.scene === 10 ? 4 : 4.6);
  if (game.demo.age >= duration || game.ui.crash || game.ui.aftermath) {
    showScene(game, reel[(reel.indexOf(game.demo.scene) + 1) % reel.length]);
    return;
  }
  $('#demoBar em').style.transform = 'scaleX(' + game.demo.age / duration + ')';
  if (game.ui.warp) return;
  const a = game.demo.age,
    x = game.demo.sceneX,
    z = game.demo.sceneZ;
  game.input.keys = {};
  game.player.shield = 0;
  game.sector.rimDepth = z - 10;
  if (game.demo.scene !== 14 && game.demo.scene !== 15)
    game.view.spin = entryAngle(game, x) + 0.075 * Math.sin(a * 1.1);
  // The launch scene uses the normal selector and equips a real sector boost.
  if (game.demo.scene === 15) {
    if (game.ui.launch) {
      const target = game.ui.pads.find((p) => p.id === 2);
      if (a > 2.1 && a < 4.1 && game.hero.x !== target.x && game.ui.launch.delay <= 0)
        rotateEntry(game, 1);
      if (a >= 4.3) ignite(game);
    } else game.input.keys[' '] = a < 6.4;
    return;
  }
  if (game.demo.scene === 12) {
    // Each incoming sentry crosses the firing lane a little sooner.
    const startTimes = [0.28, 1.62, 2.77, 3.74, 4.55];
    for (let i = 0; i < startTimes.length; i++) {
      const u = a - startTimes[i];
      if (u >= 0 && u < dt) {
        const sign = i % 2 ? 1 : -1,
          enemy = equip(actor(x + sign, z + 2), 0);
        step(enemy, sign === 1 ? 'a' : 'd');
        game.enemies.push(enemy);
      }
      if (u > 0.26 && u < 0.38) game.input.keys[' '] = true;
    }
  }
  if (game.demo.scene === 13) {
    if (a > 0.55 && game.hero.Z === z) game.input.keys.w = true;
    for (const [i, when] of [1.5, 2.55, 3.48, 4.29, 5].entries()) {
      if (a > when && game.hero.Z === z + i + 1) {
        game.walls[z + i + 1][x].b = false;
        game.input.keys.w = true;
      }
    }
  }
  if (game.demo.scene === 14) {
    game.input.keys.w =
      (a > 0.85 && a < 2 && game.hero.Z < z + 2) || (a > 3.7 && game.hero.Z < z + 5);
  }
  if (game.demo.scene === 18)
    game.input.keys.d = a > 0.8 && mod(game.hero.X - x, game.sector.lanes) < 24;
  if (game.demo.scene === 16 || game.demo.scene === 17) {
    if (a > 1.05 && game.hero.Z === z) game.input.keys.w = true;
    if (game.demo.scene === 16) game.input.keys[' '] = a > 1.75 && a < 3.75;
  }
  const side = (n) => {
    if (game.hero.X !== x + n) game.input.keys[game.hero.X < x + n ? 'd' : 'a'] = true;
  };
  if (game.demo.scene === 0) game.input.keys[' '] = a > 1.35 && a < 2.4;
  if (game.demo.scene === 1) side(a < 2 ? 2 : -2);
  if (game.demo.scene === 2) {
    side(a < 0.66 ? 0 : 2);
    if (a > 2.1 && game.hero.Z === z) game.input.keys.w = true;
  }
  if (game.demo.scene === 3 || game.demo.scene === 5) side(a < 2 ? -1 : 1);
  if (game.demo.scene === 4) {
    game.input.keys[' '] = a > 1.12 && a < 1.23;
    if (a > 2) side(2);
  }
  if (game.demo.scene === 6) {
    side(a < 0.8 ? 0 : a < 1.42 ? 2 : 4);
    game.input.keys[' '] = a > 2.08 && !!game.boss;
  }
  if (game.demo.scene === 7) {
    if (a > 1 && game.hero.Z === z) game.input.keys.w = true;
    if (a > 2) {
      game.walls[z + 1][x].b = false;
      game.input.keys.w = game.hero.Z < z + 5;
    }
  }
  if (game.demo.scene === 8 || game.demo.scene === 9) {
    game.input.keys.w = a > 0.72 && game.hero.Z === z;
    game.input.keys[' '] = a > 1.1 && a < 3;
  }
  if (game.demo.scene === 11) game.input.keys[' '] = a > 2.55 && game.generators.length > 0;
  if (game.demo.scene === 10) game.input.keys.w = a > 1.65;
}

export function bindAttract(game) {
  window.addEventListener('keydown', wake.bind(null, game), true);
  window.addEventListener('pointerdown', wake.bind(null, game), true);
  window.addEventListener(
    'wheel',
    () => {
      game.ui.lastInput = performance.now();
    },
    {
      passive: true,
    },
  );
}
