import { kinds } from '../core/aliens.js';
import { mod, randomStream } from '../core/math.js';
import { actor, dirs, move, near, open, pos, step } from '../core/movement.js';
import { noise, spatial } from '../platform/audio.js';
import { hit } from './run.js';
import { burst, defeat } from '../graphics/effects.js';
import { depthAt, devourer, fixedRun, pace, rankAt } from '../core/campaign.js';
import { routeMap } from '../core/maze.js';
import { killScore } from './scoring.js';

export function equip(o, kind, wait = 1) {
  return Object.assign(o, {
    kind,
    wait,
    hull: kind === 6 ? 5 : 1,
    blink: 0,
  });
}

export function populate(game) {
  game.hazards = [];
  game.sector.routes = null;
  game.sector.routeKey = -1;
  const random = randomStream(game.sector.seed ^ 0x3257ac9),
    max = Math.min(5, game.run.level + 1);
  for (const o of game.enemies) {
    const kind = random() < 0.48 ? 0 : 1 + Math.floor(random() * max);
    equip(o, kind, 0.65 + random() * 1.8);
  }
  // Guarantee an early encounter independently of procedural rolls.
  for (let i = 1; i <= max; i++) {
    const o = game.enemies.find((m) => m.z === 2 + max - i);
    if (o) equip(o, i);
  }
  if ((game.run.level + 1) % 10 === 0) {
    let z = game.stage.rings - 5;
    const boss = game.enemies
      .filter((o) => o.z === z)
      .sort((a, b) => Math.abs(a.x - game.hero.x) - Math.abs(b.x - game.hero.x))[0];
    if (boss) equip(boss, 6, 0.75);
  }
}

function aim(game, o) {
  for (let d in dirs) {
    let x = o.x,
      z = o.z;
    for (let i = 0; i < 6 && open(game, x, z, d); i++) {
      x = mod(x + dirs[d][0], game.sector.lanes);
      z += dirs[d][1];
      if (x === game.hero.x && z === game.hero.z) return d;
    }
  }
}

function attack(game, o) {
  if (
    game.ui.crash ||
    game.player.power > 0 ||
    game.ui.aftermath ||
    o.wait > 0 ||
    Math.abs(game.hero.z - o.z) > 6
  )
    return;
  if (o.kind === 5) {
    spatial(game, 'Trapper', pos(o), 0.2);
    game.hazards.push({
      ...actor(o.x, o.z),
      mine: true,
      life: 4.3,
    });
    o.wait = 3.1;
  } else if (o.kind === 2 || o.kind === 6) {
    const d = aim(game, o);
    if (!d) return;
    spatial(game, 'Gunner', pos(o), 0.26);
    game.hazards.push({
      ...actor(o.x, o.z),
      dir: d,
      life: 1.55,
    });
    o.wait = o.kind === 6 ? 1.1 : 2.4;
  }
}

export function advanceHazards(game, dt, p) {
  game.hazards = game.hazards.filter((b) => {
    if (game.player.power > 0 || (b.life -= dt) <= 0) return false;
    if (!b.mine) {
      move(game, b, dt * 4.3);
      if (b.p === 1) {
        if (!open(game, b.x, b.z, b.dir)) return false;
        step(b, b.dir);
      }
    }
    const q = pos(b);
    if (q[1] < game.sector.rimDepth) return false;
    if (b.mine && b.life > 3.7) return true;
    if (!game.ui.crash && near(game, q, p)) {
      hit(game, false, b.mine ? 'MINE DETONATION' : 'GUNNER FIRE');
      burst(game, q, '#ff8353');
      return false;
    }
    return true;
  });
}

export function patrolStep(game, o, dt) {
  const scared = game.player.power > 0 && !game.ui.aftermath;
  o.blink = Math.max(0, o.blink - dt);
  if (scared && o.kind === 2) return;
  o.wait -= dt;
  const speed = [1, 1.15, 0.75, 0.92, 0.89, 0.88, 1.07, 1.38][o.kind] || 1;
  move(
    game,
    o,
    dt *
      speed *
      (0.84 + 0.26 * depthAt(game, o.z) + 0.045 * rankAt(game, o.x)) *
      [0.76, 1, 1.23][game.run.difficulty] *
      (1.25 + game.sector.tier * 0.16) *
      (fixedRun(game) ? pace(game) : 1) *
      (scared ? 0.69 : 1),
  );
  if (o.p !== 1) return;
  attack(game, o);
  const phase = !scared && o.kind === 3 && o.wait <= 0;
  let ways = Object.keys(dirs).filter((d) => {
    let z = o.z + dirs[d][1];
    return (
      z >= 0 &&
      z < game.stage.rings &&
      (game.ui.aftermath || z >= game.sector.rimDepth) &&
      (phase || open(game, o.x, o.z, d))
    );
  });
  if (!ways.length) return;
  const reverse = {
    a: 'd',
    d: 'a',
    s: 'w',
    w: 's',
  }[o.dir];
  if (!game.ui.aftermath && (o.kind === 1 || o.kind === 6 || (scared && o.kind === 5))) {
    const map = routeMap(game),
      value = (d) =>
        map[(o.z + dirs[d][1]) * game.sector.lanes + mod(o.x + dirs[d][0], game.sector.lanes)];
    ways.sort((a, b) => (value(a) - value(b)) * (scared ? -1 : 1));
    step(o, ways[0]);
    return;
  }
  if (phase) {
    o.wait = 2.3;
    const shortcuts = ways.filter((d) => !open(game, o.x, o.z, d));
    if (shortcuts.length) {
      ways = shortcuts;
      o.blink = 0.55;
    }
  }
  if (ways.length > 1) ways = ways.filter((d) => d !== reverse);
  step(o, ways[Math.floor(game.sector.patrol() * ways.length)]);
}

export function resolveCombat(game, dt, p) {
  advanceHazards(game, dt, p);
  if (game.ui.crash) return;
  const fragments = [];
  game.enemies = game.enemies.filter((o) => {
    if (o === game.boss || game.ui.crash || o.z < game.view.depth - 4 || o.z > game.view.depth + 13)
      return true;
    patrolStep(game, o, dt);
    if (o.shell > 0 && game.player.power <= 0) {
      o.shell -= dt;
      return true;
    }
    let q = pos(o);
    if (q[1] < game.sector.rimDepth) return false;
    if (near(game, p, q)) {
      if (game.player.power > 0) {
        game.stats.eaten++;
        game.stats.kills++;
        game.run.runKills++;
        killScore(game, true, q, o);
        defeat(game, q, o, true);
        noise(game, 920, 0.2, 0.04);
        return false;
      }
      if (game.player.shield <= 0) {
        hit(game, false, kinds[o.kind].toUpperCase() + ' COLLISION');
        burst(game, q, '#ff3046');
        return devourer(game) || o.kind === 6;
      }
    }
    for (let b of game.shots)
      if (b.life > 0 && near(game, pos(b), q)) {
        if (o.kind === 4 && game.player.power <= 0) {
          const ways = Object.keys(dirs).filter(
            (d) => open(game, o.x, o.z, d) && o.z + dirs[d][1] < game.stage.rings,
          );
          for (let i = 0; i < 2; i++) {
            const child = equip(actor(o.x, o.z), 7);
            child.shell = 0.29;
            if (ways.length) step(child, ways[i % ways.length]);
            fragments.push(child);
          }
        }
        game.stats.kills++;
        game.run.runKills++;
        killScore(game, false, q, o);
        defeat(game, q, o, false);
        if (b.type == 1 && !b.bounces) b.life = 0;
        return false;
      }
    return true;
  });
  game.enemies.push(...fragments);
}
