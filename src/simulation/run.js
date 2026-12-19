import { audio, explosionSound, noise, quiet } from '../platform/audio.js';
import { clearTouches } from '../platform/controls.js';
import { $ } from '../platform/dom.js';
import {
  campaignLength,
  combatGoal,
  starsEarned,
  devourer,
  fixedRun,
  motor,
  onPace,
  sectorID,
  speedLimit,
  timeBonus,
} from '../core/campaign.js';
import { resetExtras, resetRim } from './world.js';
import { actor, pos } from '../core/movement.js';
import { cyan, entryAngle } from '../core/tunnel.js';
import { generateMaze } from '../core/maze.js';
import { advanceHazards, patrolStep, populate } from './enemies.js';
import { placePads } from '../presentation/launch.js';
import { announce } from '../presentation/notice.js';
import { capacity, flyShot } from '../core/weapons.js';
import { best, screen } from '../presentation/menu.js';
import { refreshDisplay } from '../platform/display.js';
import { addPoints } from './scoring.js';
import { resetChains } from '../core/scoring.js';
import { pi, rand, smooth } from '../core/math.js';
import { showGameOver } from '../presentation/results.js';

export function setup(game, pickupCount = 0) {
  quiet(game);
  game.boss = null;
  game.weapons.reload = [0, 0, 0];
  game.ui.aftermath = null;
  clearTouches(game);
  game.ui.crash = null;
  game.sector.warning = Infinity;
  $('#overlay').classList.remove('over');
  Object.assign(game.stats, {
    sideBonus: 0,
    bolts: 0,
    boltPoints: 0,
    sparks: 0,
    pills: 0,
    eaten: 0,
    kills: 0,
    hits: 0,
    entryScore: game.run.score,
  });
  if (game.ui.menu) {
    game.ui.warp = null;
    document.body.classList.remove('warping');
  }
  generateMaze(game);
  resetRim(game, 0);
  game.view.depth = 0;
  game.ui.launch = game.ui.menu
    ? null
    : {
        left: 5,
        delay: 0,
      };
  game.view.spin = game.ui.menu ? 0 : entryAngle(game, game.hero.x);

  game.shots = [];
  game.view.particles = [];
  game.view.defeats = [];
  game.player.power = game.weapons.cooldown = game.run.elapsed = game.view.flash = 0;
  game.player.shield = 2;
  game.input.keys = {};
  game.input.queue = '';

  populate(game);
  resetExtras(game);
  placePads(game, pickupCount);
  const title = (game.run.level + 1) % 10 === 0 ? 'GUARDIAN' : game.stage.name;
  $('#entryName').textContent = sectorID(game) + ' / ' + title;
  announce(
    game,
    (fixedRun(game) && game.run.cycle && game.run.level == 0
      ? 'LAP ' + (game.run.cycle + 1) + '  •  '
      : '') + game.stage.name,
  );
}

export function play(game) {
  game.run.pendingHearts = game.view.lifeFlash = 0;
  game.weapons.upgrades = [false, false, false];
  game.stats.killChain.best = game.stats.devourChain.best = 0;
  game.weapons.ammo = capacity.slice();
  game.weapons.regen = 0;
  game.run.runKills = game.run.clears = game.run.runStars = 0;
  game.run.lapStars = game.run.lapCount = 0;
  audio(game);
  screen(game, false);
  game.run.level = game.run.start;
  game.run.lives = game.run.difficulty === 0 ? 5 : 3;
  game.run.score = game.weapons.selected = game.run.cycle = 0;
  setup(game);
  noise(game, 320, 0.35);
}

export function nextSector(game) {
  game.run.level++;
  if (fixedRun(game) && game.run.level === campaignLength) {
    game.run.level = 0;
    game.run.cycle++;
    game.run.lapStars = game.run.lapCount = 0;
  }
  screen(game, false);
  setup(game, game.ui.warp.pickupCount);
  refreshDisplay(game);
  noise(game, 950, 0.5);
}

export function complete(game) {
  quiet(game);
  clearTouches(game);
  game.run.clears++;
  game.sector.warning = Infinity;
  const stars = starsEarned(game),
    speedBonus = timeBonus(game),
    bonus = 500 + stars * 500 + speedBonus,
    lapEnd = fixedRun(game) && game.run.level === campaignLength - 1;
  const livesBefore = game.run.lives;
  game.run.runStars += stars;
  game.run.lapStars += stars;
  game.run.lapCount++;
  addPoints(game, bonus);
  best(game, true);
  noise(game, 1250, 0.45, 0.16);
  let record = false,
    personal = game.run.elapsed;
  if (!game.demo.active)
    try {
      const id =
          'worlds-' +
          (game.run.mode === 1
            ? 'tmz-endless-time-rings-' + game.stage.rings
            : (devourer(game) ? 'devourer-time-' : 'riftline-time-') +
              game.run.cycle +
              '-' +
              game.run.level) +
          '-d' +
          game.run.difficulty,
        old = Number(localStorage.getItem(id));
      if (old) personal = Math.min(old, game.run.elapsed);
      if (!old || game.run.elapsed < old) {
        localStorage.setItem(id, game.run.elapsed);
        record = !!old;
      }
    } catch {}
  game.ui.warp = {
    age: 0,
    lifeBonus: game.run.lives > livesBefore,
    fastEnough: onPace(game),
    limit: speedLimit(game),
    goal: combatGoal(game),
    pickupCount: devourer(game) || game.demo.active ? 0 : stars,
    p: 0,
    readyAt: performance.now() + 2000,
    name: game.stage.name,
    speedBonus,
    personal: personal.toFixed(2),
    par: game.stage.rings,
    score: game.run.score,
    sideBonus: game.stats.sideBonus,
    extraScore: game.stats.extraScore,
    bolts: game.stats.bolts,
    boltPoints: game.stats.boltPoints,
    sparks: game.stats.sparks,
    pills: game.stats.pills,
    eaten: game.stats.eaten,
    hits: game.stats.hits,
    hp: game.run.lives,
    entered: false,
    stars,
    bonus,
    record,
    lapEnd,
    seconds: game.run.elapsed.toFixed(2),
    number: sectorID(game),
    lap: game.run.cycle + 1,
    total: game.run.lapStars,
    count: game.run.lapCount,
    kills: game.stats.kills,
    gain: game.run.score - game.stats.entryScore,
    hue: game.stage.hue,
  };
  document.body.classList.add('warping');
}

export function hit(game, rim, cause = 'ENEMY COLLISION') {
  if (game.ui.crash || (!rim && game.player.shield > 0)) return;
  game.stats.closeArmed = false;
  resetChains(game);
  game.view.slow = 0;
  game.stats.hits++;
  game.run.lives--;
  game.player.shield = 2.25;
  quiet(game);
  game.view.trail = [];
  game.view.labels = [];
  game.view.rings = [];
  game.view.particles = [];
  clearTouches(game);
  game.view.defeats = [];
  game.sector.warning = Infinity;
  game.ui.ttl = game.view.flash = 0;
  game.input.queue = '';
  game.input.buffer = 0;
  game.ui.crash = {
    rim,
    cause,
    age: 0,
    from: game.view.depth,
    loc: pos(game.hero),
    fatal: game.run.lives <= 0,
    debris: Array.from(
      {
        length: 155,
      },
      (_, i) => ({
        a: rand() * pi * 2,
        v: 0.04 + rand() * 0.38,
        l: 0.46 + rand() * 0.88,
        size: 0.003 + rand() * 0.009,
        colour: ['#ff6224', '#ffe378', '#ffffff', cyan, '#ff344d'][i % 5],
      }),
    ),
  };
  noise(game, 320, 0.54, 0.1);
}

export function drift(game, dt) {
  const scene = game.ui.aftermath;
  game.view.time += dt;
  scene.age += dt;
  const blend = 1 - Math.exp(-scene.age * 0.75);
  game.view.spin += (game.stage.rotation < 0 ? -1 : 1) * 0.16 * dt;
  game.view.depth =
    scene.origin + blend * (scene.focus - scene.origin + 0.85 * Math.sin(scene.age * 0.55));
  for (const o of game.enemies)
    if (o.z > game.view.depth - 4 && o.z < game.view.depth + 13) patrolStep(game, o, dt * 0.78);
}

function endRun(game, reason) {
  game.ui.aftermath = {
    origin: game.view.depth,
    focus: Math.min(game.stage.rings - 2, game.hero.z + 1.4),
    age: 0,
  };
  game.shots = [];
  game.view.particles = [];
  game.view.defeats = [];
  game.hazards = [];
  game.player.power = 0;
  for (const id of ['#zones', '#touch', '#hud']) $(id).hidden = true;
  best(game, true);
  const row = (label, value) => '<div class="pair">' + label + '<b>' + value + '</b></div>';
  const body =
    '<div class="reason">' +
    reason +
    ' &nbsp; / &nbsp; ' +
    game.stage.name +
    '</div><div class="tally"><small>FINAL SCORE</small>' +
    game.run.score.toLocaleString() +
    '</div>' +
    row(
      'Sector ' + sectorID(game) + (fixedRun(game) ? '  ·  Lap ' + (game.run.cycle + 1) : ''),
      game.hero.z + ' / ' + game.stage.rings + ' rings',
    ) +
    row('Sectors cleared', game.run.clears) +
    row('Enemies defeated', game.run.runKills) +
    row('Stars earned', '★ ' + game.run.runStars) +
    (devourer(game) ? '' : row('Best kill chain', game.stats.killChain.best + '×')) +
    row('Best devour chain', game.stats.devourChain.best + '×');
  showGameOver(game, body);
}

export function crashStep(game, dt) {
  const a = game.ui.crash;
  a.age += dt;
  const recover = a.fatal ? 0 : smooth((a.age - 1.25) / 0.66);
  const rate = 1 - 0.93 * smooth(a.age / 0.23) * (1 - recover),
    delta = dt * rate;
  // The action slows around the explosion. Keep the rim and scoring clock held.
  game.view.time += delta;
  game.view.spin += motor(game) * delta;
  game.view.exitPhase += delta * 0.1;
  for (const o of game.enemies)
    if (o !== game.boss && o.z >= game.view.depth - 4 && o.z <= game.view.depth + 13)
      patrolStep(game, o, delta);
  for (const b of game.enemyRounds) b.z -= delta * 2.8;
  advanceHazards(game, delta, a.loc);
  game.shots = game.shots.filter((b) => flyShot(game, b, delta));
  if (a.age >= 0.61 && !a.boom) {
    a.boom = true;
    explosionSound(game);
  }
  const pull = smooth(a.age / 0.78);
  game.view.depth =
    a.from +
    (a.loc[1] - 0.34 / game.sector.depthScale - a.from) * pull +
    (0.34 / game.sector.depthScale + game.hero.z - a.loc[1]) * recover;
  if (a.age < (a.fatal ? 2.45 : 1.92)) return;
  game.ui.crash = null;
  if (a.fatal) {
    endRun(game, a.rim ? 'CAUGHT BY THE RIM' : a.cause);
    return;
  }
  game.hero = actor(game.hero.x, game.hero.z);
  game.view.depth = game.hero.z;
  if (a.rim || game.sector.rimDepth >= game.hero.z) resetRim(game, game.hero.z);
  game.player.shield = 2.25;
  game.player.power = 0;
  game.hazards = [];
  game.enemyRounds = [];
  game.shots = [];
  game.input.queue = '';
  game.input.buffer = 0;
  announce(game, game.run.lives === 1 ? 'LAST LIFE' : 'BACK IN', 1.15);
}
