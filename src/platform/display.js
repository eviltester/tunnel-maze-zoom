import { pause, screen } from '../presentation/menu.js';
import { $ } from './dom.js';
import { drawFrame } from '../graphics/scene.js';
import { sectorID } from '../core/campaign.js';
import { init } from 'kontra';
import { read } from './storage.js';

export function resize(game) {
  game.display.width = Math.max(1, innerWidth);
  game.display.height = Math.max(1, innerHeight);
  game.display.size = Math.min(game.display.height, game.display.width);
  game.display.pixelScale = Math.min(
    2,
    devicePixelRatio || 1,
    Math.sqrt(4800000 / (game.display.width * game.display.height)),
    8192 / Math.max(game.display.width, game.display.height),
  );
  game.canvas.width = Math.round(game.display.width * game.display.pixelScale);
  game.canvas.height = Math.round(game.display.height * game.display.pixelScale);
  game.canvas.style.width = game.display.width + 'px';
  game.canvas.style.height = game.display.height + 'px';
  game.ctx.setTransform(game.display.pixelScale, 0, 0, game.display.pixelScale, 0, 0);
  game.display.previousSample = null;
  game.display.lastPaint = game.display.nextProbe = 0;
}

export function displayPause(game) {
  game.display.rebuilding = true;
  if (!game.ui.menu && !game.ui.paused && !game.demo.active && !game.ui.aftermath) {
    pause(game);
    if (!game.ui.warp) {
      document.body.classList.remove('hideCursor');
      $('#title').textContent = 'DISPLAY PAUSED';
    }
  }
}

function sceneVisible(game, checkMotion = false) {
  // Sample the actual maze, excluding the separate HTML controls.
  game.display.probeContext.clearRect(0, 0, 48, 32);
  game.display.probeContext.drawImage(game.canvas, 0, 0, 48, 32);
  const data = game.display.probeContext.getImageData(0, 0, 48, 32).data;
  let regions = 0,
    bright = 0,
    changes = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (data[i + 3] && Math.max(r, g, b) > 60 && Math.max(r, g, b) - Math.min(r, g, b) > 18) {
      bright++;
      regions |= 1 << ((i % 192 >= 96 ? 1 : 0) + (i >= 3072 ? 2 : 0));
    }
    if (
      game.display.previousSample &&
      (r !== game.display.previousSample[i] ||
        g !== game.display.previousSample[i + 1] ||
        b !== game.display.previousSample[i + 2])
    )
      changes++;
  }
  if (bright < 8 || (regions & (regions - 1)) === 0) return false;
  if (checkMotion) {
    const now = performance.now();
    if (!game.display.previousSample || changes > 3) game.display.stillSince = now;
    game.display.previousSample = data;
    if (now - game.display.stillSince > 550) return false;
  }
  return true;
}

export function refreshDisplay(game) {
  if (!innerWidth || !innerHeight) {
    displayPause(game);
    return;
  }
  resize(game);
}

function syncFullscreen(game) {
  const active = !!(document.fullscreenElement || document.webkitFullscreenElement);
  for (const button of [game.ui.fullscreenButton, game.ui.pauseFullscreen]) {
    button.textContent = active ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
    button.setAttribute('aria-pressed', String(active));
  }
}

export async function toggleFullscreen(game) {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else
      await (game.ui.root.requestFullscreen || game.ui.root.webkitRequestFullscreen).call(
        game.ui.root,
      );
    syncFullscreen(game);
  } catch {
    (game.ui.paused && !game.ui.menu
      ? game.ui.pauseFullscreen
      : game.ui.fullscreenButton
    ).textContent = 'UNAVAILABLE';
    setTimeout(syncFullscreen.bind(null, game), 1800);
  }
}

function showWarpChoice(game) {
  const b = $('#warpStyle');
  b.textContent = game.ui.stillWarp ? 'WARP: STILL' : 'WARP: SOFT';
  b.setAttribute('aria-pressed', String(game.ui.stillWarp));
  b.title = game.ui.stillWarp ? 'Switch to slow warp trails' : 'Switch to a still warp background';
}

export function render(game) {
  if (game.display.lost || game.ctx.isContextLost?.() || !innerWidth || !innerHeight) {
    displayPause(game);
    return;
  }
  try {
    if (
      game.display.rebuilding ||
      game.display.width !== innerWidth ||
      game.display.height !== innerHeight ||
      !game.canvas.width ||
      !game.canvas.height
    )
      resize(game);
    game.ctx.setTransform(game.display.pixelScale, 0, 0, game.display.pixelScale, 0, 0);
    drawFrame(game);
    const now = performance.now();
    if (
      !game.ui.menu &&
      !game.demo.active &&
      !game.ui.warp &&
      !game.ui.aftermath &&
      now >= game.display.nextProbe
    ) {
      if (game.ui.paused || game.ui.launch || game.ui.crash) game.display.previousSample = null;
      if (!sceneVisible(game, !game.ui.paused && !game.ui.launch && !game.ui.crash))
        throw new Error('Missing or stalled maze image');
      game.display.nextProbe = now + 250;
    }
    game.display.lastPaint = performance.now();
    game.display.rebuilding = game.display.renderFault = false;
    if (game.display.resumeRequested && game.ui.paused && document.hasFocus()) screen(game, false);
  } catch (error) {
    if (!game.display.renderFault)
      console.error('Maze render failed in sector ' + sectorID(game), error);
    game.display.renderFault = true;
    displayPause(game);
    // Clear saved transforms and clips before retrying on the next frame.
    if (!game.ctx.isContextLost?.()) resize(game);
  }
}

export function setupDisplay(game) {
  game.canvas = $('canvas');
  game.canvas.getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  });
  game.ctx = init(game.canvas).context;
  game.display.probe = document.createElement('canvas');
  game.display.probe.width = 48;
  game.display.probe.height = 32;
  game.display.probeContext = game.display.probe.getContext('2d', {
    willReadFrequently: true,
  });
  window.addEventListener('resize', refreshDisplay.bind(null, game));
  for (const event of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(event, () => {
      if (
        !game.ui.menu &&
        !game.ui.paused &&
        !game.demo.active &&
        !game.ui.aftermath &&
        !game.ui.warp &&
        !game.ui.launch
      )
        pause(game);
      refreshDisplay(game);
    });
  game.canvas.addEventListener('contextlost', () => {
    game.display.lost = true;
    displayPause(game);
  });
  game.canvas.addEventListener('contextrestored', () => {
    game.display.lost = false;
    refreshDisplay(game);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(game);
    else refreshDisplay(game);
  });
  resize(game);
}

export function bindFullscreen(game) {
  game.ui.fullscreenButton = $('#fullscreen');
  game.ui.pauseFullscreen = $('#pauseFullscreen');
  game.ui.root = document.documentElement;
  game.ui.pauseFullscreen.onclick = toggleFullscreen.bind(null, game);
  game.ui.pauseFullscreen.hidden = game.ui.fullscreenButton.hidden = !(
    document.fullscreenEnabled || document.webkitFullscreenEnabled
  );
  game.ui.fullscreenButton.onclick = () => {
    game.ui.fullscreenButton.blur();
    toggleFullscreen(game);
  };
  for (const event of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(event, syncFullscreen.bind(null, game));
  syncFullscreen(game);
}

export function bindWarp(game) {
  game.canvas.addEventListener('pointerdown', () => {
    if (game.ui.warp) {
      game.ui.paused = !game.ui.paused;
      game.input.keys = {};
    }
  });
  game.ui.motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  game.ui.stillWarp = game.ui.motionQuery.matches || read('stillWarp', false);
  $('#warpStyle').onclick = () => {
    game.ui.stillWarp = !game.ui.stillWarp;
    try {
      localStorage.setItem('tmz:stillWarp', JSON.stringify(game.ui.stillWarp));
    } catch {}
    showWarpChoice(game);
  };
  game.ui.motionQuery.addEventListener?.('change', () => {
    game.ui.stillWarp = game.ui.motionQuery.matches || read('stillWarp', false);
    showWarpChoice(game);
  });
  showWarpChoice(game);
}
