import { routeMap } from '../core/maze.js';
import { mod } from '../core/math.js';
import { actor, dirs, near, open, pos, step } from '../core/movement.js';
import { burst, defeat, floatText } from '../graphics/effects.js';
import { bearing, noise, spatial } from '../platform/audio.js';
import { bonusScore } from './scoring.js';
import { lime } from '../core/tunnel.js';
import { equip } from './enemies.js';

const generatorTypes = [
  {
    name: 'Nest',
    colour: '#ff6851',
    hits: 3,
    delay: 4,
    spawn: [0],
    points: 300,
  },
  {
    name: 'Factory',
    colour: '#ce83ff',
    hits: 4,
    delay: 5,
    spawn: [1],
    points: 500,
  },
  {
    name: 'Hive',
    colour: '#ffce47',
    hits: 4,
    delay: 5,
    spawn: [7, 7, 7],
    points: 600,
  },
  {
    name: 'Gate',
    colour: '#52dfff',
    hits: 5,
    delay: 4.5,
    spawn: [0, 1],
    points: 800,
  },
];

export function installGenerator(game, type, x, z) {
  const spec = generatorTypes[type];
  game.generators.push({
    type,
    x,
    z,
    spec,
    hp: spec.hits,
    flash: 0,
    timer: 1.6,
    waves: 0,
    warning: false,
  });
  game.items = game.items.filter((o) => o.x !== x || o.z !== z);
}

function generatorSpot(game, x, z) {
  return (
    !game.items.some(
      (o) => o.x === x && o.z === z && (o.heart || o.pill || o.bolt || o.gun != null),
    ) &&
    !game.portals.some((o) => o.x === x && o.z === z) &&
    !game.fields.some((o) => o.x === x && o.z === z)
  );
}

export function placeGenerators(game) {
  if (game.sector.world < 1) return;
  const count =
    1 +
    Number(game.sector.world >= 3 && game.sector.pressure > 0.35) +
    Number(game.sector.world >= 6 && game.sector.pressure > 0.68);
  const last = game.stage.rings - (game.boss ? 8 : 3),
    types = Math.min(3, game.sector.world);
  // Prefer clear firing lanes just off the starting route. Leave the central lane open.
  const routes = routeMap(game);
  for (let i = 0; i < count; i++) {
    const target = Math.round(4 + ((last - 4) * (i + 0.38)) / count);
    const lane = mod(
      game.hero.x +
        (i % 2 ? -1 : 1) *
          (1 + mod(game.sector.chapter + game.sector.world, 3) + i * game.stage.width),
      game.sector.lanes,
    );
    let high = -Infinity,
      spot;
    for (let z = Math.max(3, target - 2); z <= Math.min(last, target + 2); z++)
      for (let x = 0; x < game.sector.lanes; x++) {
        if (
          routes[z * game.sector.lanes + x] === 30000 ||
          !open(game, x, z, 's') ||
          game.walls[z - 1][x].slider ||
          !generatorSpot(game, x, z)
        )
          continue;
        if (game.generators.some((g) => Math.abs(g.z - z) < 3)) continue;
        const weight =
          -Math.abs(z - target) * 3 -
          Math.abs(
            mod(x - lane + game.sector.lanes / 2, game.sector.lanes) - game.sector.lanes / 2,
          ) +
          (open(game, x, z - 1, 's') ? 3 : 0) +
          (open(game, x, z, 'a') && open(game, x, z, 'd') ? 2 : 0);
        if (weight > high) {
          high = weight;
          spot = {
            x,
            z,
          };
        }
      }
    if (spot)
      installGenerator(
        game,
        mod(game.sector.world - 1 + game.sector.chapter + i, types),
        spot.x,
        spot.z,
      );
  }
}

export function placeGate(game) {
  if (!game.sector.world || game.demo.active) return;
  const z = game.stage.rings - 3;
  for (const dx of [2, -2, 3, -3, 4, -4]) {
    const x = mod(game.hero.x + dx, game.sector.lanes);
    if (generatorSpot(game, x, z)) {
      installGenerator(game, 3, x, z);
      break;
    }
  }
}

export function updateGenerators(game, dt, p) {
  if (!game.generators.length) return;
  game.generators = game.generators.filter((g) => {
    if (g.z < game.sector.rimDepth || (g.type === 3 && !game.boss)) return false;
    const q = [g.x, g.z],
      spec = g.spec;
    g.flash = Math.max(0, g.flash - dt);
    const eaten = game.player.power > 0 && near(game, p, q);
    if (!eaten)
      for (const b of game.shots)
        if (b.life > 0 && near(game, pos(b), q)) {
          b.life = 0;
          g.flash = 0.14;
          g.hp--;
          burst(game, q, spec.colour);
          noise(game, 170, 0.1, 0.06);
          if (!g.hp) break;
        }
    if (eaten || !g.hp) {
      bonusScore(game, spec.points);
      defeat(
        game,
        q,
        {
          kind: [0, 1, 4, 3][g.type],
        },
        eaten,
      );
      floatText(
        game,
        q,
        (g.type === 3 ? 'PORTAL' : spec.name.toUpperCase()) + ' +' + spec.points,
        eaten ? lime : spec.colour,
      );
      noise(game, eaten ? 930 : 125, 0.36, 0.14);
      return false;
    }
    if (game.player.power > 0) {
      g.timer = Math.max(1.1, g.timer);
      g.warning = false;
      return true;
    }
    const distance = bearing(game, q).distance;
    if (g.waves >= 3) return true;
    if (distance > (g.type === 2 ? 3.5 : 6.5)) {
      g.timer = Math.max(1.1, g.timer);
      g.warning = false;
      return true;
    }
    g.timer -= dt;
    if (g.timer <= 1 && !g.warning) {
      g.warning = true;
      spatial(game, spec.name, q, 0.32);
    }
    if (g.timer > 0 || distance < 1.4) return true;
    // Cap nearby pressure and never create an enemy on the ship.
    let room = 6;
    for (const o of game.enemies) {
      const [x, z] = pos(o);
      if (
        Math.hypot(
          mod(x - g.x + game.sector.lanes / 2, game.sector.lanes) - game.sector.lanes / 2,
          z - g.z,
        ) < 2.6
      )
        room--;
    }
    if (room <= 0) {
      g.timer = 1.4;
      g.warning = false;
      return true;
    }
    const lanes = ['a', 'd', 's', 'w'].filter(
      (d) =>
        open(game, g.x, g.z, d) &&
        g.z + dirs[d][1] > game.sector.rimDepth &&
        g.z + dirs[d][1] < game.stage.rings,
    );
    if (!lanes.length) return true;
    const size = Math.min(room, spec.spawn.length);
    for (let i = 0; i < size; i++) {
      const o = equip(actor(g.x, g.z), spec.spawn[i]);
      o.shell = 0.32;
      step(o, lanes[(i + g.waves) % lanes.length]);
      game.enemies.push(o);
    }
    g.timer = spec.delay;
    g.waves++;
    g.warning = false;
    g.flash = 0.18;
    burst(game, q, spec.colour);
    spatial(game, spec.name, q, 0.35);
    return true;
  });
}
