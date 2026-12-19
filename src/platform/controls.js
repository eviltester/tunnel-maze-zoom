import { $ } from './dom.js';
export function syncTouchUI(game) {
  $('#zones').hidden = $('#touch').hidden =
    !game.input.usingTouch || game.ui.menu || game.demo.active || !!game.ui.aftermath;
}

export function inputMode(game, touch) {
  if (touch === game.input.usingTouch) return;
  game.input.usingTouch = touch;
  if (!touch) {
    clearTouches(game);
    game.input.queue = '';
    game.input.buffer = 0;
  }
  syncTouchUI(game);
}

export function updateCursor(game) {
  const playing =
    !game.ui.menu && !game.ui.paused && !game.ui.aftermath && !game.demo.active && !game.ui.launch;
  if (playing && !game.input.wasPlaying) game.input.cursorUntil = 0;
  game.input.wasPlaying = playing;
  document.body.classList.toggle(
    'hideCursor',
    playing && performance.now() >= game.input.cursorUntil,
  );
}

export const fireKeys = [...' zxcvbnm'];

export function showTouches(game) {
  for (const b of document.querySelectorAll('[data-zone],[data-k]'))
    b.classList.toggle(
      'held',
      [...game.input.fingers.values()].includes(b.dataset.zone || b.dataset.k),
    );
}

export function releaseTouch(game, id) {
  const old = game.input.fingers.get(id);
  if (!old) return;
  game.input.fingers.delete(id);
  if (![...game.input.fingers.values()].includes(old)) game.input.keys[old] = false;
  showTouches(game);
}

export function clearTouches(game) {
  for (const id of game.input.fingers.keys()) releaseTouch(game, id);
}
