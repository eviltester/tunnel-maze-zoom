import { resetChains } from './scoring.js';
import { cyan, lime } from './tunnel.js';
import { devourer } from './campaign.js';
import { mod } from './math.js';
import { actor, dirs, move, open, step } from './movement.js';

export const guns = ['Pulse', 'Trident', 'Nova'];

export const capacity = [Infinity, 6, 4];

export const interval = [0.16, 0.29, 0.62];

export const tones = [cyan, lime, '#fa78ff'];

export function boosted(game, i) {
  return game.weapons.upgrades[i] || game.weapons.chargeTime[i] > 0;
}

export function weaponName(game, i) {
  return boosted(game, i) ? evolved[i] : guns[i].toUpperCase();
}

export function refillNova(game, amount) {
  if (devourer(game)) return 0;
  const added = Math.min(amount, capacity[2] - game.weapons.ammo[2]);
  game.weapons.ammo[2] += added;
  return added;
}

export function chargeWeapons(game, dt) {
  for (let i = 0; i < 3; i++) {
    game.weapons.reload[i] = Math.max(0, game.weapons.reload[i] - dt);
    game.weapons.chargeTime[i] = Math.max(0, game.weapons.chargeTime[i] - dt);
  }
  if (game.weapons.ammo[1] < capacity[1]) {
    game.weapons.regen += dt;
    if (game.weapons.regen >= 1.5 - 1e-8) {
      game.weapons.ammo[1]++;
      game.weapons.regen = 0;
    }
  }
}

const evolved = ['LASER', 'BOUNCE', 'OCTO'];

export const laserRange = 4;

export function flyShot(game, o, dt) {
  // Leave the last ring in play for one collision check.
  if (o.laser && o.z >= o.stopZ) return false;
  if ((o.life -= dt) <= 0) return false;
  if (o.dx) {
    o.x = o.X = mod(o.x + o.dx * dt * 6.4, game.sector.lanes);
    o.z = o.Z = o.z + o.dz * dt * 6.4;
    return o.z >= -4;
  }
  move(game, o, dt * (o.laser ? 24 : o.type === 2 ? 9 : 13));
  if (o.p === 1) {
    if (o.laser && o.z >= o.stopZ) return true;
    if (o.type !== 2 && !o.laser && !open(game, o.x, o.z, o.dir)) {
      if (!o.bounces) return false;
      o.bounces--;
      const reverse = {
        s: 'w',
        w: 's',
        a: 'd',
        d: 'a',
      }[o.dir];
      o.dir = Object.keys(dirs).find((d) => d !== reverse && open(game, o.x, o.z, d)) || reverse;
      if (!open(game, o.x, o.z, o.dir)) return false;
    }
    step(o, o.dir);
  }
  return true;
}

export function tryFire(game) {
  if (
    !devourer(game) &&
    game.weapons.cooldown <= 0 &&
    game.weapons.reload[game.weapons.selected] <= 0 &&
    game.weapons.ammo[game.weapons.selected] > 0
  ) {
    if (game.stats.activeChain === game.stats.devourChain) resetChains(game);
    if (game.weapons.selected === 2 && boosted(game, 2))
      for (let dx of [-1, 1])
        for (let dz of [-1, 1])
          game.shots.push({
            ...actor(game.hero.x, game.hero.z),
            dx,
            dz,
            type: 2,
            life: 0.54,
          });
    for (let d of [['w'], ['a', 'w', 'd'], ['a', 'w', 'd', 's']][game.weapons.selected]) {
      let o = actor(
        game.hero.p > 0.5 ? game.hero.X : game.hero.x,
        game.hero.p > 0.5 ? game.hero.Z : game.hero.z,
      );
      o.type = game.weapons.selected;
      o.bounces = game.weapons.selected === 1 && boosted(game, 1) ? 3 : 0;
      o.laser = game.weapons.selected === 0 && boosted(game, 0);
      if (o.laser) o.stopZ = o.z + laserRange;
      o.dir = d;
      o.life = game.weapons.selected == 2 ? 0.54 : 1.1;
      game.shots.push(o);
    }
    game.weapons.cooldown = 0.12;
    game.weapons.reload[game.weapons.selected] = interval[game.weapons.selected];

    if (game.weapons.selected && --game.weapons.ammo[game.weapons.selected] === 0) {
      const spent = weaponName(game, game.weapons.selected);
      do {
        game.weapons.selected--;
      } while (game.weapons.selected > 0 && !game.weapons.ammo[game.weapons.selected]);
      return { spent };
    }
    return { spent: null };
  }
  return null;
}
