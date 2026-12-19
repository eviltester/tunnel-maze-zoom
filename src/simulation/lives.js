import { announce } from '../presentation/notice.js';
import { burst } from '../graphics/effects.js';
import { dirs, open, pos } from '../core/movement.js';
import { mod } from '../core/math.js';
import { rankAt } from '../core/campaign.js';

export function gainLife(game, automatic) {
  game.run.lives++;
  game.view.lifeFlash = 1.25;
  announce(game, automatic ? '40K  •  +1 LIFE' : '+1 LIFE', 1.25);
  burst(game, pos(game.hero), '#ff417d');
  if (!game.audio.enabled || !game.audio.context || game.demo.active) return;
  // A short, bright metallic ping.
  const now = game.audio.context.currentTime;
  for (const [frequency, level, length] of [
    [1320, 0.14, 0.48],
    [3437, 0.045, 0.22],
    [5420, 0.016, 0.1],
  ]) {
    const osc = game.audio.context.createOscillator(),
      vol = game.audio.context.createGain();
    osc.frequency.value = frequency;
    vol.gain.setValueAtTime(0, now);
    vol.gain.linearRampToValueAtTime(level, now + 0.004);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(vol).connect(game.audio.context.destination);
    osc.start(now);
    osc.stop(now + length);
  }
}

export function placeHeart(game, reward) {
  // Search permanent passages without requiring a retreat, shutter or teleport.
  const z0 = game.hero.z,
    end = game.stage.rings,
    last = reward ? Math.min(z0 + 6, end - 2) : Math.floor(end * 0.76);
  if (last < z0 + 2) return false;
  const preferred = [2, 3, 1, 3, 2][mod(game.sector.seed + game.run.level, 5)];
  const avoid = new Set(),
    taken = new Set(),
    id = (x, z) => z * game.sector.lanes + x;
  for (const o of game.items)
    if (o.pill || o.bolt || o.gun != null || o.heart) taken.add(id(o.x, o.z));
  for (const g of game.generators) taken.add(id(g.x, g.z));
  for (const v of game.portals) if (!v.used) avoid.add(id(v.x, v.z));
  for (const f of game.fields) if (f.type === 'arc' || f.type === 'slide') taken.add(id(f.x, f.z));
  const queue = [[game.hero.x, z0, 0]],
    seen = new Set([id(game.hero.x, z0)]);
  let best = -Infinity,
    spot;
  for (let i = 0; i < queue.length; i++) {
    const [x, z, d] = queue[i],
      cell = id(x, z),
      depth = z - z0;
    if (depth >= (reward ? 2 : Math.floor(end * 0.38)) && !taken.has(cell)) {
      const detour = d - depth,
        rank = rankAt(game, x);
      const weight = reward
        ? -Math.abs(depth - 3) * 4 - Math.abs(detour - 2)
        : (rank === preferred ? 12 : rank * 2) +
          Math.min(detour, 10) +
          (game.walls[z][x].b ? 4 : 0) -
          Math.abs(z - end * 0.6) * 0.7 -
          Math.max(0, detour - 13) * 2;
      if (weight > best) {
        best = weight;
        spot = {
          x,
          z,
          heart: true,
          reward,
        };
      }
    }
    for (const dir of ['w', 'a', 'd']) {
      if (!open(game, x, z, dir) || (dir === 'w' && game.walls[z][x].slider)) continue;
      const [dx, dz] = dirs[dir],
        nx = mod(x + dx, game.sector.lanes),
        nz = z + dz,
        next = id(nx, nz);
      if (nz > last || seen.has(next) || avoid.has(next)) continue;
      seen.add(next);
      queue.push([nx, nz, d + 1]);
    }
  }
  if (!spot) return false;
  game.items = game.items.filter((o) => o.x !== spot.x || o.z !== spot.z);
  game.items.push(spot);
  return true;
}

export function deliverHearts(game) {
  while (game.run.pendingHearts > 0 && placeHeart(game, true)) {
    game.run.pendingHearts--;
    if (!game.ui.launch && game.view.lifeFlash <= 0) announce(game, '♥  LIFE AHEAD', 1.1);
  }
}
