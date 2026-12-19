import { inputMode, clearTouches, fireKeys, releaseTouch, showTouches } from './controls.js';
import { $ } from './dom.js';
import { play } from '../simulation/run.js';
import { devourer } from '../core/campaign.js';
import { ignite, rotateEntry } from '../presentation/launch.js';
import { dirs } from '../core/movement.js';
import { advanceFinale, tagKey } from '../presentation/results.js';
import { stopDemo } from '../presentation/attract.js';
import { back, difficulty, navigate, pause } from '../presentation/menu.js';
import { selectWeapon, swap } from '../simulation/weapons.js';
import { unlockEffects } from './audio.js';
import { toggleFullscreen } from './display.js';

function resultFire(game, x) {
  if (!fireKeys.includes(x)) return false;
  if (game.ui.warp) {
    if (performance.now() >= game.ui.warp.readyAt && !game.ui.warp.fast) {
      game.ui.paused = false;
      game.ui.warp.fast = true;
      game.ui.warp.p = Math.max(0.705, game.ui.warp.p);
    }
    return true;
  }
  if (game.ui.paused && game.ui.restartAt !== Infinity) {
    if (performance.now() >= game.ui.restartAt) play(game);
    return true;
  }
  return false;
}

function press(game, x) {
  if (resultFire(game, x)) return;
  if (game.ui.paused || game.ui.warp || (devourer(game) && !game.ui.launch && fireKeys.includes(x)))
    return;
  if (game.ui.launch && !game.ui.warp) {
    if (fireKeys.includes(x)) {
      ignite(game);
      if (!devourer(game)) game.input.keys[x] = true;
      return;
    }
    if (x == 'a' || x == 'd') {
      rotateEntry(game, x == 'd' ? 1 : -1);
      game.ui.launch.delay = Math.max(0.26, game.ui.launch.delay);
    }
    game.input.keys[x] = true;
    return;
  }
  game.input.keys[x] = true;
  if (dirs[x]) {
    game.input.queue = x;
    game.input.buffer = 0.21;
  }
}

const key = (e) =>
  ({
    arrowleft: 'a',
    arrowright: 'd',
    arrowup: 'w',
    arrowdown: 's',
  })[e.key.toLowerCase()] || e.key.toLowerCase();

function touchKey(game, e, x) {
  if (game.input.fingers.get(e.pointerId) === x) return;
  releaseTouch(game, e.pointerId);
  game.input.fingers.set(e.pointerId, x);
  press(game, x);
  showTouches(game);
}

function region(game, e) {
  let x = e.clientX / game.display.width,
    y = e.clientY / game.display.height;
  if (game.ui.launch) return x < 0.5 ? 'a' : 'd';
  return x < 0.3 ? 'a' : x > 0.7 ? 'd' : y < 0.5 ? 'w' : 's';
}

export function readPad(game) {
  let pad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find(
      (g) => g && g.connected && g.mapping === 'standard',
    );
  } catch {
    return;
  }
  const down = (i) => !!pad?.buttons[i]?.pressed;
  const x = pad?.axes[0] || 0,
    y = pad?.axes[1] || 0;
  const now = {
    a: down(14) || x < -0.48,
    d: down(15) || x > 0.48,
    w: down(12) || y < -0.48,
    s: down(13) || y > 0.48,
    ' ': down(0) || down(7),
    q: down(1) || down(4) || down(5),
    p: down(9),
    back: down(8),
  };
  const was = game.input.padState;
  game.input.padState = now;
  for (const k of ['a', 'd', 'w', 's', ' ']) if (was[k] && !now[k]) game.input.keys[k] = false;
  if (!pad || !document.hasFocus()) return;
  for (const k in now) {
    if (!now[k] || was[k]) continue;
    inputMode(game, false);
    if (game.ui.finale) {
      if (k === ' ') advanceFinale(game, false);
      return;
    }
    if (game.ui.tagEntry) {
      tagKey(game, k);
      return;
    }
    if (game.demo.active) {
      stopDemo(game);
      return;
    }
    game.ui.lastInput = performance.now();
    if (k == 'back' && game.ui.paused && !game.ui.menu && !game.ui.warp) {
      if ($('#overlay').classList.contains('compact')) $('#ok').click();
      else back(game);
      return;
    }
    if (navigate(game, k) || (k == ' ' && resultFire(game, k))) return;
    if (game.ui.paused) {
      if (game.ui.warp) {
        if (k == 'p') game.ui.paused = false;
      } else if ((k == 'p' || k == ' ') && game.ui.restartAt === Infinity) $('#ok').click();
      return;
    }
    if (game.ui.menu) {
      if (k === 'q') difficulty(game, (game.run.difficulty + 1) % 3);
      if (k === 'p') {
        play(game);
        return;
      }
      if (k === 'back') $('#boardBtn').click();
    } else if (k == 'p') {
      pause(game);
      return;
    } else if (k == 'q') swap(game);
    else if (!game.ui.warp && !game.ui.crash && k != 'back') press(game, k);
  }
}

export function bindAudio(game) {
  window.addEventListener('pointerdown', unlockEffects.bind(null, game), true);
  window.addEventListener('keydown', unlockEffects.bind(null, game), true);
  window.addEventListener('pointerdown', (e) => inputMode(game, e.pointerType === 'touch'), true);
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse') {
        game.input.cursorUntil = performance.now() + 1500;
        document.body.classList.remove('hideCursor');
      }
    },
    true,
  );
}

export function bindControls(game) {
  window.onkeydown = (e) => {
    if (e.altKey && e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && !game.ui.fullscreenButton.hidden) toggleFullscreen(game);
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (!e.repeat) inputMode(game, false);
    let x = key(e);
    if (game.ui.finale) {
      e.preventDefault();
      if (!e.repeat && (fireKeys.includes(x) || x === 'enter')) advanceFinale(game, false);
      return;
    }
    if (game.ui.tagEntry) {
      if (x !== 'tab') {
        e.preventDefault();
        if (!e.repeat || x === 'a' || x === 'd') tagKey(game, x);
      }
      return;
    }
    if (x == ' ' || dirs[x] || (x === 'enter' && (game.ui.menu || game.ui.paused)))
      e.preventDefault();
    if (e.repeat) return;
    if (navigate(game, x)) {
      e.preventDefault();
      return;
    }
    if (resultFire(game, x)) return;
    if (game.ui.paused && game.ui.warp) {
      if (['escape', 'p', 'enter', ' '].includes(x)) game.ui.paused = false;
      return;
    }
    if (game.ui.paused) {
      if (x == 'enter' || x == 'escape' || x == 'p') {
        e.preventDefault();
        if (
          x == 'escape' &&
          !game.ui.menu &&
          !$('#home').hidden &&
          !$('#overlay').classList.contains('compact')
        )
          back(game);
        else $('#ok').click();
      }
      return;
    }
    if (game.ui.menu) {
      if (x === 'q') difficulty(game, (game.run.difficulty + 1) % 3);
      return;
    }
    if (['1', '2', '3'].includes(x)) selectWeapon(game, +x - 1);
    else if (x == 'p' || x == 'escape') pause(game);
    else if (x.length === 1 && 'qfgherty'.includes(x)) swap(game);
    else press(game, x);
  };
  window.onkeyup = (e) => (game.input.keys[key(e)] = false);
  for (const el of [game.canvas, ...document.querySelectorAll('[data-k]')]) {
    el.addEventListener('pointerdown', (e) => {
      if (
        game.ui.menu ||
        (game.ui.paused && !game.ui.warp) ||
        game.ui.crash ||
        (el === game.canvas && (game.ui.warp || e.button !== 0))
      )
        return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      touchKey(game, e, el === game.canvas ? region(game, e) : el.dataset.k);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(event, (e) => releaseTouch(game, e.pointerId));
  }
  game.canvas.addEventListener('pointermove', (e) => {
    if (
      !game.input.fingers.has(e.pointerId) ||
      game.ui.menu ||
      game.ui.paused ||
      game.ui.crash ||
      game.ui.warp
    )
      return;
    touchKey(game, e, region(game, e));
  });
  game.canvas.oncontextmenu = (e) => e.preventDefault();
  window.addEventListener('resize', clearTouches.bind(null, game));
}
