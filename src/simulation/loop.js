import { displayPause } from '../platform/display.js';
import { readPad } from '../platform/input.js';
import { driveDemo, startDemo } from '../presentation/attract.js';
import { exitCharge } from '../graphics/warp.js';
import { complete, crashStep, drift, hit, nextSector } from './run.js';
import { readyStep } from '../presentation/launch.js';
import { motor, sectorID } from '../core/campaign.js';
import { chargeWeapons, flyShot } from '../core/weapons.js';
import { rimTimer, updateExtras, worldStep } from './world.js';
import { listen } from '../platform/audio.js';
import { dirs, move, open, pos, step } from '../core/movement.js';
import { collectPickups, fireWeapon } from './weapons.js';
import { updateGenerators } from './generators.js';
import { resolveCombat } from './enemies.js';
import { deliverHearts } from './lives.js';

function update(game, dt) {
  // Stop before a delayed animation frame can simulate a whole burst of unseen action.
  if (
    !game.ui.paused &&
    !game.ui.menu &&
    !game.demo.active &&
    !game.ui.warp &&
    !game.ui.aftermath &&
    game.display.lastPaint &&
    performance.now() - game.display.lastPaint > 550
  ) {
    displayPause(game);
    return;
  }
  if (
    game.display.lost ||
    game.display.rebuilding ||
    game.ctx.isContextLost?.() ||
    !game.canvas.width ||
    !game.canvas.height ||
    !innerWidth ||
    !innerHeight
  ) {
    displayPause(game);
    // The menu and controller work even if the canvas cannot draw.
    if (game.ui.paused || game.ui.menu) readPad(game);
    return;
  }
  readPad(game);
  if (game.demo.active) driveDemo(game, dt);
  else if (game.ui.menu && !game.ui.paused && performance.now() - game.ui.lastInput >= 45000) {
    startDemo(game);
    return;
  }
  if (!game.ui.paused && game.view.slow > 0 && !game.ui.warp && !game.ui.crash) {
    game.view.slow -= dt;
    dt *= 0.38;
  }
  if (!game.ui.paused) game.view.lifeFlash = Math.max(0, game.view.lifeFlash - dt);
  if (!game.ui.menu && !game.ui.crash && (!game.ui.paused || game.ui.aftermath))
    game.view.exitPhase += dt * (0.08 + 0.14 * exitCharge(game));
  if (game.ui.aftermath) {
    drift(game, dt);
    return;
  }
  if (game.ui.paused) return;
  if (game.ui.crash) {
    crashStep(game, dt);
    return;
  }
  game.view.time += dt;
  if (game.ui.warp) {
    game.ui.warp.age += dt;
    game.ui.warp.p += dt / (game.ui.warp.fast ? 3 : game.ui.warp.lapEnd ? 9 : 7.5);
    if (game.ui.warp.p >= 0.72 && !game.ui.warp.entered) {
      game.ui.warp.entered = true;
      nextSector(game);
      game.input.queue = '';
      game.input.buffer = 0;
      if (!game.ui.warp) return;
    }
    if (!game.ui.warp) return;
    if (game.ui.warp.p >= 1) {
      game.ui.warp = null;
      document.body.classList.remove('warping');
    }
    return;
  }
  if (game.ui.menu) {
    game.view.spin = game.stage.rotation
      ? game.view.spin + game.stage.rotation * dt * 0.5
      : -0.08 + 0.035 * Math.sin(game.view.time * 0.4);
    game.view.depth = 0.16 * Math.sin(game.view.time * 0.7);
    return;
  }
  if (game.ui.launch) {
    readyStep(game, dt);
    return;
  }
  updatePlay(game, dt);
}

// Keep the title and showcase running on blur. onblur pauses a live run.
export function gameTick(game, dt) {
  try {
    update(game, dt);
  } catch (error) {
    console.error('Update failed in sector ' + sectorID(game), error);
    displayPause(game);
  }
}

function updatePlay(game, dt) {
  game.run.elapsed += dt;
  game.player.power -= dt;
  game.player.shield -= dt;
  game.view.flash -= dt;
  game.ui.ttl -= dt;
  game.weapons.cooldown -= dt;
  chargeWeapons(game, dt);
  game.input.buffer -= dt;
  updateExtras(game, dt);
  listen(game, dt);
  game.view.spin +=
    (motor(game) + (game.run.difficulty === 2 && game.stage.rotation === 0 ? 0.11 : 0)) *
    dt *
    [0.65, 1, 1.4][game.run.difficulty];
  // Only active simulation time advances the rim. Camera tracking cannot move it.
  if (!game.boss?.active) game.sector.rimDepth += game.sector.rimSpeed * dt;
  move(game, game.hero, dt * 5.7);
  if (game.hero.p == 1) {
    if (game.hero.z >= game.stage.rings) return complete(game);
    let d = [
      game.input.buffer > 0 ? game.input.queue : '',
      ...Object.keys(game.input.keys)
        .reverse()
        .filter((x) => game.input.keys[x]),
    ].find(
      (x) =>
        dirs[x] &&
        !(game.boss?.active && x === 'w' && game.hero.z >= game.stage.rings - 2) &&
        open(game, game.hero.x, game.hero.z, x),
    );
    if (d) {
      step(game.hero, d);
      if (d == game.input.queue) game.input.buffer = 0;
    }
  }
  let p = pos(game.hero);
  worldStep(game, p, dt);
  p = pos(game.hero);
  if (game.ui.crash) return;
  if (!game.boss?.active && game.sector.rimDepth >= p[1] - 1e-9) {
    hit(game, true);
    if (game.ui.crash) return;
  }
  if (game.boss?.active) game.sector.warning = Infinity;
  else rimTimer(game, p[1]);
  // Keep the ship in frame even when retreating. A slow drift preserves the tunnel zoom.
  const driftSpeed = 0.17 * game.sector.rimSpeed;
  game.view.depth = Math.min(
    p[1] + 0.055 / game.sector.depthScale,
    game.view.depth + dt * (driftSpeed + Math.max(0, p[1] - game.view.depth - 0.48) * 4),
  );
  collectPickups(game, p);
  fireWeapon(game);
  game.shots = game.shots.filter((b) => flyShot(game, b, dt));
  updateGenerators(game, dt, p);
  resolveCombat(game, dt, p);
  if (game.run.pendingHearts && !game.ui.crash) deliverHearts(game);
  game.view.defeats = game.view.defeats.filter((e) => (e.age += dt) < e.duration);
  game.view.particles = game.view.particles.filter((o) => {
    o.x += dt * o.u;
    o.z += dt * o.v;
    return (o.l -= dt) > 0;
  });
}
