import { mod } from '../core/math.js';
import { explosionSound, noise, spatial } from '../platform/audio.js';
import { placeGate } from './generators.js';
import { devourer } from '../core/campaign.js';
import { announce } from '../presentation/notice.js';
import { near, pos } from '../core/movement.js';
import { hit } from './run.js';
import { burst, defeat } from '../graphics/effects.js';
import { bonusScore, killScore } from './scoring.js';
import { resetRim } from './world.js';

// Keep one reachable, renewable capsule in the open arena.
function spawnArenaPill(game) {
  const z = game.boss.z - 2;
  let x = mod(game.hero.x + (game.boss.pillSide ? 1 : -1), game.sector.lanes);
  while (
    game.generators.some((o) => o.x === x && o.z === z) ||
    game.items.some((o) => o.heart && o.z === z && o.x === x)
  )
    x = mod(x + 1, game.sector.lanes);
  game.boss.pillSide = !game.boss.pillSide;
  game.items = game.items.filter((o) => o.z !== z || o.x !== x);
  game.items.push({
    x,
    z,
    pill: true,
    arena: true,
  });
  game.boss.pillDelay = 3;
  noise(game, 840, 0.14);
}

export function bossStep(game, dt, p) {
  if (!game.boss.active && p[1] >= game.stage.rings - 6) {
    game.boss.active = true;
    game.boss.x = game.boss.X = game.hero.x;
    for (let z = game.stage.rings - 6; z < game.stage.rings; z++)
      for (const cell of game.walls[z]) cell.b = cell.r = false;
    placeGate(game);
    if (devourer(game)) {
      game.items = game.items.filter((o) => !o.pill || o.z < game.stage.rings - 6);
      spawnArenaPill(game);
    }
    game.sector.routeKey = -1;
    announce(game, devourer(game) ? 'EAT THE GUARDIAN' : 'GUARDIAN  •  EXIT LOCKED', 1.2);
    noise(game, 98, 0.6, 0.3);
  }
  if (!game.boss.active) return;
  if (devourer(game) && game.player.power <= 0 && !game.items.some((o) => o.arena)) {
    game.boss.pillDelay -= dt;
    if (game.boss.pillDelay <= 0) spawnArenaPill(game);
  }
  game.boss.wait -= dt;
  game.boss.blink -= dt;
  const rage = game.boss.hull <= game.boss.max / 2;
  if (game.boss.wait <= 0) {
    game.boss.wait = rage ? 0.93 : 1.5;
    game.boss.volley++;
    let lanes = game.boss.volley % 2 ? [0, -1, 1] : [-3, -2, 2, 3];
    if (game.player.power <= 0)
      for (const offset of lanes)
        game.enemyRounds.push({
          x: mod(game.boss.x + offset, game.sector.lanes),
          z: game.boss.z,
          life: 3,
        });
    game.boss.x = game.boss.X = game.hero.x;
    spatial(game, 'Guardian', pos(game.boss), 0.29);
  }
  if (game.player.power > 0) game.enemyRounds = [];
  for (const b of game.enemyRounds) {
    b.z -= dt * (rage ? 3.8 : 2.8);
    if (near(game, p, [b.x, b.z]) && game.player.shield <= 0) {
      hit(game, false, 'GUARDIAN VOLLEY');
      b.life = 0;
    }
  }
  game.enemyRounds = game.enemyRounds.filter((b) => b.life > 0 && b.z > 0);
  if (game.ui.crash) return;
  let eatenBoss =
    game.player.power > 0 &&
    p[1] >= game.boss.z - 1 &&
    Math.abs(
      mod(p[0] - game.boss.x + game.sector.lanes / 2, game.sector.lanes) - game.sector.lanes / 2,
    ) < 0.65;
  if (!devourer(game))
    for (const b of game.shots)
      if (b.life > 0 && near(game, pos(b), [game.boss.x, game.boss.z])) {
        b.life = 0;
        game.boss.hull--;
        game.boss.blink = 0.1;
        burst(game, pos(b), '#ffac56');
        if (game.boss.hull <= 0) break;
      }
  if (eatenBoss || (!devourer(game) && game.boss.hull <= 0)) {
    let q = pos(game.boss);
    if (eatenBoss) game.stats.eaten++;
    game.stats.kills++;
    game.run.runKills++;
    killScore(game, eatenBoss, q, game.boss);
    bonusScore(game, 1500);
    for (let i = 0; i < 5; i++)
      defeat(
        game,
        [q[0] + Math.cos(i * 1.256), q[1] + Math.sin(i * 1.256)],
        game.boss,
        i % 2 === 0,
      );
    game.view.rings.push({
      at: q,
      age: 0,
    });
    game.view.slow = 0.72;
    explosionSound(game);
    announce(game, 'GUARDIAN DOWN  +1500', 1.3);
    game.enemies = game.enemies.filter((o) => o !== game.boss);
    game.items = game.items.filter((o) => !o.arena);
    game.boss = null;
    game.enemyRounds = [];
    game.player.shield = 1.2;
    resetRim(game, game.hero.z);
  }
}
