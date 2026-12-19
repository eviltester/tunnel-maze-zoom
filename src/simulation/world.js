import { pace } from '../core/campaign.js';
import { expireChain, chainLength, resetChains } from '../core/scoring.js';
import { bonusScore } from './scoring.js';
import { mod, pi, randomStream } from '../core/math.js';
import { equip } from './enemies.js';
import { actor, near, open, pos, step } from '../core/movement.js';
import { deliverHearts, placeHeart } from './lives.js';
import { placeGenerators } from './generators.js';
import { placeFields } from '../core/maze.js';
import { noise, spatial } from '../platform/audio.js';
import { announce } from '../presentation/notice.js';
import { shockwave } from '../graphics/effects.js';
import { refillNova } from '../core/weapons.js';
import { hit } from './run.js';
import { bossStep } from './guardian.js';

const rimLead = 5;

export function resetRim(game, z) {
  game.sector.rimSpeed = game.stage.speed * pace(game) * [0.66, 1, 1.32][game.run.difficulty];
  game.sector.rimDepth = z - rimLead * game.sector.rimSpeed;
  game.sector.warning = rimLead;
}

export function resetExtras(game) {
  game.generators = [];
  resetChains(game);
  game.stats.extraScore = game.view.slow = game.audio.beat = game.sector.gravity = 0;
  game.stats.lastEscape = -10;
  game.stats.closeArmed = false;
  game.view.trail = [];
  game.view.labels = [];
  game.view.rings = [];
  game.fields = [];
  game.portals = [];
  game.enemyRounds = [];
  game.boss = game.enemies.find((o) => o.kind === 6) || null;
  if (game.boss) {
    game.boss.hull = game.boss.max = 8 + Math.min(8, Math.floor(game.run.level / 10));
    game.boss.active = false;
    game.boss.z = game.boss.Z = game.stage.rings - 1;
    game.boss.volley = 0;
    game.boss.wait = 1.35;
  }
  const rng = randomStream(game.sector.seed ^ 0xb527d);
  if (game.run.difficulty === 0)
    game.enemies = game.enemies.filter((o) => o === game.boss || rng() > 0.35);
  if (game.run.difficulty === 2)
    for (let z = 4; z < game.stage.rings; z += 2)
      game.enemies.push(
        equip(actor(Math.floor(rng() * game.sector.lanes), z), 1 + Math.floor(rng() * 5)),
      );
  addFeatures(game, 0, game.stage.rings);
  if (!game.ui.menu && !game.demo.active) {
    placeHeart(game, false);
    placeGenerators(game);
    deliverHearts(game);
  }
}

function addFeatures(game, first, end) {
  const rng = randomStream(game.sector.seed ^ first ^ 0x77961);
  const rank = game.run.level;
  for (let z = Math.max(4, first); z < end - (game.boss ? 8 : 3); z++) {
    const x = Math.floor(rng() * game.sector.lanes);
    if (z % 15 === 6) {
      // Put caches behind longer detours, alternating left and right.
      const face = mod(Math.floor(z / 15) + game.sector.chapter, 2) ? 1 : 3;
      const options = game.walls[z]
        .map((a, i) => i)
        .filter((i) => Math.floor(i / game.stage.width) === face && game.walls[z][i].b);
      const lane = options[Math.floor(options.length / 2)] ?? x;
      game.portals.push({
        x: lane,
        z,
        used: false,
      });
    }
    placeFields(game, z, rank);
  }
}

export function updateExtras(game, dt) {
  expireChain(game);
  game.view.trail.unshift(pos(game.hero));
  game.view.trail.length = Math.min(game.view.trail.length, 45, 5 + chainLength(game) * 4);
  game.view.labels = game.view.labels.filter((o) => (o.age += dt) < 0.94);
  game.view.rings = game.view.rings.filter((o) => (o.age += dt) < 0.78);
  if (game.sector.warning <= 3 && !game.boss?.active) {
    game.audio.beat -= dt;
    if (game.audio.beat <= 0) {
      spatial(game, 'rim', [game.hero.x, game.sector.rimDepth], 0.29);
      game.audio.beat = 0.29 + game.sector.warning * 0.16;
    }
    if (game.sector.warning < 0.5 && game.run.elapsed - game.stats.lastEscape > 3)
      game.stats.closeArmed = true;
  } else game.audio.beat = 0;
  if (
    game.stats.closeArmed &&
    game.sector.warning > 0.65 &&
    game.hero.dir === 'w' &&
    game.hero.p < 1 &&
    !game.boss?.active
  ) {
    game.stats.closeArmed = false;
    game.stats.lastEscape = game.run.elapsed;
    bonusScore(game, 500);
    game.view.slow = 0.55;
    announce(game, 'CLOSE CALL  +500', 1.2);
    shockwave(game);
  }
  if (game.run.mode === 1) game.view.spin += dt * 0.14 * Math.sin(game.run.elapsed * 0.64);
  for (const f of game.fields) {
    if (f.type === 'slide') {
      const shut = Math.sin(game.run.elapsed * f.rate + f.phase) > 0;
      if (game.walls[f.z][f.x].b !== shut) {
        game.walls[f.z][f.x].b = shut;
        game.sector.routeKey = -1;
      }
    } else if (f.type === 'collapse' && f.x >= 0 && game.run.elapsed >= f.until) {
      game.walls[f.z][f.x].b = false;
      f.x = -1;
      game.sector.routeKey = -1;
    }
  }
}

export function worldStep(game, p, dt) {
  if (!game.boss?.active)
    for (const v of game.portals)
      if (!v.used && near(game, p, [v.x, v.z])) {
        v.used = true;
        game.hero = actor(v.x, v.z + 3);
        game.view.depth = game.hero.z - 1;
        game.player.shield = Math.max(game.player.shield, 1.25);
        game.weapons.ammo[1] = 6;
        refillNova(game, 2);
        bonusScore(game, 350);
        shockwave(game);
        announce(game, 'SECRET CACHE  +350', 1.35);
        noise(game, 860, 0.44);
        p = pos(game.hero);
        break;
      }
  for (const f of game.fields) {
    if (Math.abs(f.z - p[1]) > 2) continue;
    if (
      f.type === 'arc' &&
      Math.sin(game.run.elapsed * 3 + f.phase) > 0.12 &&
      near(game, p, [f.x, f.z]) &&
      !powerActive(game) &&
      game.player.shield <= 0
    ) {
      hit(game, false, 'ELECTRIC ARC');
      if (game.ui.crash) return;
    }
    if (
      f.type === 'collapse' &&
      f.x < 0 &&
      game.hero.z === f.z + 1 &&
      game.hero.dir === 'w' &&
      game.hero.x === game.hero.X &&
      !game.walls[f.z][game.hero.x].b
    ) {
      f.x = game.hero.x;
      spatial(game, 'collapse', [f.x, f.z], 0.17);
      f.until = game.run.elapsed + 2;
      game.walls[f.z][f.x].b = true;
      game.sector.routeKey = -1;
    }
    if (f.type === 'flip' && !f.used && game.hero.z === f.z) {
      spatial(game, 'flip', pos(game.hero), 0.22);
      f.used = true;
      game.sector.gravity = 0.8;
      announce(game, 'GRAVITY REVERSED', 1);
      if (
        open(game, game.hero.x, game.hero.z, 's') &&
        game.hero.z - 1 > game.sector.rimDepth + 0.4
      ) {
        game.hero = actor(game.hero.x, game.hero.z);
        step(game.hero, 's');
      }
    }
  }
  if (game.sector.gravity > 0) {
    game.view.spin -= (Math.min(dt, game.sector.gravity) * pi) / 0.8;
    game.sector.gravity -= dt;
  }
  if (game.boss) bossStep(game, dt, pos(game.hero));
}

function powerActive(game) {
  return game.player.power > 0;
}

export function rimTimer(game, z) {
  game.sector.warning = Math.max(
    0,
    Math.round(((z - game.sector.rimDepth) / game.sector.rimSpeed) * 1e7) / 1e7,
  );
}
