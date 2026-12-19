import { Mode, campaignLength } from '../core/campaign.js';
import { $ } from '../platform/dom.js';
import { devourer, fixedRun, sectorID, worldLabel } from '../core/campaign.js';
import { mod } from '../core/math.js';
import { play, setup } from '../simulation/run.js';
import { clearTouches, fireKeys, syncTouchUI } from '../platform/controls.js';
import { quiet } from '../platform/audio.js';
import { resize } from '../platform/display.js';

export function best(game, save = false) {
  let b = 0;
  try {
    let id =
      'riftline-v1-' + game.run.mode + (game.run.difficulty === 1 ? '' : '-' + game.run.difficulty);
    b = +localStorage.getItem(id) || 0;
    if (save && !game.demo.active && game.run.score > b)
      localStorage.setItem(id, (b = game.run.score));
  } catch {}
  $('#best').innerHTML = '<small>BEST SCORE</small>' + String(b).padStart(6, '0');
}

export function select(game, n) {
  game.run.start = fixedRun(game) ? mod(n, campaignLength) : 0;
  game.run.level = game.run.start;
  game.run.cycle = 0;
  setup(game);
  $('#zone').innerHTML = fixedRun(game)
    ? '<em>' +
      sectorID(game) +
      '</em>' +
      game.stage.name +
      '<small>' +
      worldLabel(game) +
      '</small>'
    : 'FRESH TIME SEED';
}

export function choose(game, i) {
  game.run.mode = i;
  menuPrefs(game);
  best(game);
  [...$('#modes').children].forEach((b, j) =>
    b.classList.toggle('chosen', i === game.ui.modeOrder[j]),
  );
  $('#desc').textContent = {
    [Mode.ARCADE]: 'Reach the green warp. Earn up to 3 stars per sector.',
    [Mode.ENDLESS]: 'Each new sector uses the current date and time as its seed.',
    [Mode.DEVOURER]: 'No guns. Dodge or eat enemies, including Guardians.',
  }[i];
  document.body.classList.toggle('devourer', devourer(game));
  $('#ignite').textContent = devourer(game) ? 'START NOW' : 'FIRE TO START';
  $('#starting').textContent = i === Mode.ENDLESS ? 'Sector generation' : 'Starting sector';
  $('#prev').hidden = $('#next').hidden = i === Mode.ENDLESS;
  select(game, 0);
}

export function screen(game, home) {
  game.display.resumeRequested = false;
  game.ui.lastInput = performance.now();
  game.ui.restartAt = Infinity;
  document.activeElement.blur();
  game.ui.menu = home;
  game.ui.paused = false;
  $('#overlay').hidden = true;
  for (let s of ['main', 'header', 'footer', '#credit', '#veil']) $(s).hidden = !home;
  $('#hud').hidden = home;
  syncTouchUI(game);
}

export function modal(game, title, body, ok, fn) {
  document.activeElement.blur();
  quiet(game);
  clearTouches(game);
  game.ui.paused = true;
  game.input.keys = {};
  $('#overlay').hidden = false;
  $('#title').textContent = title;
  $('#body').innerHTML = body;
  $('#ok').textContent = ok;
  $('#ok').onclick = fn;
  $('#home').hidden = game.ui.menu;
  $('#home').textContent = title === 'PAUSED' ? 'QUIT GAME' : 'MAIN MENU';
  $('#overlay').classList.toggle('compact', title === 'PAUSED');
  $('#overlay article').scrollTop = 0;
  if (!game.input.usingTouch && (title === 'PAUSED' || title === 'RUN COMPLETE')) $('#ok').focus();
}

export function back(game) {
  game.ui.lastInput = performance.now();
  screen(game, true);
  select(game, game.run.start);
  menuPrefs(game);
  best(game);
}

function resumePlay(game) {
  if (game.display.rebuilding || game.display.lost || game.ctx.isContextLost?.()) {
    // Keep the run frozen until a replacement frame is actually visible.
    game.display.resumeRequested = true;
    $('#ok').textContent = 'WAITING FOR DISPLAY';
    return;
  }
  screen(game, false);
}

export function pause(game) {
  if (game.ui.menu || game.ui.paused || game.demo.active) return;
  if (!game.display.rebuilding && !game.display.lost) resize(game);
  if (game.ui.warp) {
    game.ui.paused = true;
    game.input.keys = {};
    return;
  }
  const rows = [
    ['Move', '↑ ↓ ← →  /  WASD'],
    ['Fire', 'Space  /  Z X C V B N M'],
    ['Switch', 'Q F G H E R T Y  /  1 2 3'],
    ['Pause', 'P  /  Esc'],
  ];
  if (devourer(game)) rows.splice(1, 2, ['Start', 'Space  /  Fire']);
  const controls = rows
    .map(([label, k]) => '<div><span>' + label + '</span><b>' + k + '</b></div>')
    .join('');
  modal(
    game,
    'PAUSED',
    '<div id="keyGuide">' + controls + '</div><small>↑ ↓ SELECT  ·  FIRE TO CHOOSE</small>',
    'BACK TO GAME',
    resumePlay.bind(null, game),
  );
}

export function navigate(game, k) {
  if (!(game.ui.menu || game.ui.paused) || game.ui.warp || game.ui.tagEntry) return false;
  const fire = fireKeys.includes(k) || k === 'enter';
  if (!fire && !['w', 's', 'a', 'd'].includes(k)) return false;
  if (game.ui.menu && game.ui.paused && (k === 'w' || k === 's')) {
    const panel = $('#overlay article');
    if (panel.scrollHeight > panel.clientHeight) {
      panel.scrollBy(0, (k === 'w' ? -1 : 1) * panel.clientHeight * 0.7);
      return true;
    }
  }
  const buttons = [
    ...document.querySelectorAll(game.ui.paused ? '#overlay button' : 'header button,main button'),
  ].filter((b) => !b.disabled && b.getClientRects().length);
  const active = buttons.includes(document.activeElement)
    ? document.activeElement
    : $(game.ui.paused ? '#ok' : '#play');
  if (fire) {
    if (
      active.id === 'ok' &&
      game.ui.restartAt !== Infinity &&
      performance.now() < game.ui.restartAt &&
      k !== 'enter'
    )
      return true;
    active.click();
    return true;
  }
  if (k === 'a' || k === 'd') {
    if (!game.ui.paused && active.matches('#prev,#next,#play'))
      select(game, game.run.start + (k === 'a' ? -1 : 1));
    else if (!game.ui.paused) {
      const row = buttons.filter((b) => b.parentElement === active.parentElement);
      row[mod(row.indexOf(active) + (k === 'a' ? -1 : 1), row.length)]?.focus();
    }
    return true;
  }
  buttons[mod(buttons.indexOf(active) + (k === 'w' ? -1 : 1), buttons.length)]?.focus();
  return true;
}

function menuPrefs(game) {
  [...$('#difficulty').children].forEach((b, i) =>
    b.classList.toggle('chosen', i === game.run.difficulty),
  );
}

export function difficulty(game, i) {
  game.run.difficulty = i;
  menuPrefs(game);
  best(game);
  select(game, game.run.start);
}

export function bindModes(game) {
  game.ui.modeOrder = [...$('#modes').children].map((b) => Number(b.dataset.mode));
  [...$('#modes').children].forEach(
    (b, i) => (b.onclick = () => choose(game, game.ui.modeOrder[i])),
  );
  $('#prev').onclick = () => select(game, game.run.start - 1);
  $('#next').onclick = () => select(game, game.run.start + 1);
  [...$('#difficulty').children].forEach((b, i) => (b.onclick = () => difficulty(game, i)));
}

export function bindMenus(game) {
  $('#play').onclick = play.bind(null, game);
  $('#home').onclick = back.bind(null, game);
  document.addEventListener('focusin', (e) => {
    if (e.target.matches('button') && !game.input.usingTouch) e.target.classList.add('navFocus');
  });
  document.addEventListener('focusout', (e) => e.target.classList.remove('navFocus'));
  $('#pause').onclick = pause.bind(null, game);
  window.onblur = () => {
    game.input.keys = {};
    pause(game);
  };
}
