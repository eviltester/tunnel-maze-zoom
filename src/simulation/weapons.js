import { burst, shockwave } from '../graphics/effects.js';
import { dirs, near, open } from '../core/movement.js';
import { mod } from '../core/math.js';
import { announce } from '../presentation/notice.js';
import { devourer } from '../core/campaign.js';
import { capacity, tryFire, refillNova, tones, weaponName } from '../core/weapons.js';
import { fireSound, noise } from '../platform/audio.js';
import { award } from './scoring.js';

import { gainLife } from './lives.js';
import { cyan } from '../core/tunnel.js';
import { fireKeys } from '../platform/controls.js';

function activatePill(game) {
  shockwave(game);
  const fresh = game.player.power <= 0;
  game.player.power = 6;
  game.hazards = [];
  for (const o of game.enemies) {
    if (
      fresh &&
      (o.kind === 1 ||
        o.kind === 6 ||
        o.kind === 5 ||
        (o.kind === 3 && o.p < 1 && !open(game, o.x, o.z, o.dir)))
    ) {
      if (o.p === 0) {
        o.X = o.x;
        o.Z = o.z;
        o.p = 1;
      } else if (o.p < 1) {
        let z = o.z;
        o.x = mod(o.X, game.sector.lanes);
        o.z = o.Z;
        o.X = o.x - dirs[o.dir][0];
        o.Z = z;
        o.p = 1 - o.p;
        o.dir = {
          w: 's',
          s: 'w',
          a: 'd',
          d: 'a',
        }[o.dir];
      }
    }
    if (o.kind === 2 || o.kind === 5 || o.kind === 6) o.wait = 1;
  }
  announce(
    game,
    !devourer(game) && refillNova(game, 1) ? 'DEVOUR PILL  •  NOVA +1' : 'DEVOUR PILL  •  6s',
    0.8,
  );
  noise(game, 1250, 0.32);
}

export function selectWeapon(game, i) {
  if (devourer(game)) return;
  if (game.ui.crash || game.ui.warp || game.ui.paused || game.ui.menu) return;
  if (!game.weapons.ammo[i]) {
    announce(game, i === 2 ? 'NOVA • FIND A NOVA ICON' : 'TRIDENT CHARGING', 1);
    noise(game, 150);
    return;
  }
  game.weapons.selected = i;
  noise(game, 650);
  announce(game, weaponName(game, i), 0.55);
}

export function swap(game) {
  if (devourer(game)) return;
  for (let n = 1; n <= 3; n++) {
    let i = (game.weapons.selected + n) % 3;
    if (game.weapons.ammo[i]) {
      selectWeapon(game, i);
      return;
    }
  }
}

function supplyPickup(game, o, p) {
  const direct = o.gun != null,
    i = direct ? o.gun : game.weapons.selected;
  const added = devourer(game) || i === 0 ? 0 : Math.min(2, capacity[i] - game.weapons.ammo[i]);
  const extra = (2 - added) * 50;
  game.stats.bolts++;
  game.stats.boltPoints += extra;
  const earned = award(game, extra);
  if (!devourer(game)) {
    game.weapons.ammo[i] += added;
    if (direct) game.weapons.selected = i;
    if (!game.weapons.upgrades[i] && (!direct || i === 0)) game.weapons.chargeTime[i] = 6;
    game.weapons.reload[i] = 0;
    announce(
      game,
      weaponName(game, i) +
        (added ? ' +' + added : '') +
        (game.weapons.chargeTime[i] === 6 ? '  •  6s' : '') +
        (earned ? '  +' + earned + ' PTS' : ''),
      0.94,
    );
  } else announce(game, 'BOLT +' + earned + ' PTS', 0.85);
  noise(game, direct ? [1350, 880, 560][i] : 1100, 0.18);
  burst(game, p, direct ? tones[i] : tones[2]);
}

export function collectPickups(game, p) {
  game.items = game.items.filter((o) => {
    if (o.z < game.sector.rimDepth || !near(game, p, [o.x, o.z])) return true;
    if (o.heart) {
      gainLife(game, false);
      return false;
    }
    if (o.bolt || o.gun != null) {
      supplyPickup(game, o, p);
      return false;
    }
    if (o.pill) game.stats.pills++;
    else game.stats.sparks++;
    award(game, o.pill ? 50 : 10);
    if (o.pill) {
      activatePill(game);
    } else noise(game, 780, 0.06);
    burst(game, p, o.pill ? '#ffda45' : cyan);
    return false;
  });
}

export function fireWeapon(game) {
  if (!fireKeys.some((key) => game.input.keys[key])) return;
  const shot = tryFire(game);
  if (!shot) return;
  fireSound(game);
  if (shot.spent)
    announce(
      game,
      shot.spent + ' EMPTY • ' + weaponName(game, game.weapons.selected).toUpperCase(),
      1,
    );
}
