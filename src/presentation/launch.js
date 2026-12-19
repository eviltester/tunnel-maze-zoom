import { $ } from '../platform/dom.js';
import { devourer } from '../core/campaign.js';
import { mod, pi } from '../core/math.js';
import { actor, open } from '../core/movement.js';
import { capacity, tones } from '../core/weapons.js';
import { noise } from '../platform/audio.js';
import { cyan, entryAngle } from '../core/tunnel.js';
import { point } from '../graphics/geometry.js';
import { burst } from '../graphics/effects.js';
import { releaseTouch } from '../platform/controls.js';
import { announce } from '../presentation/notice.js';

export const padNames = ['LASER', 'RICOCHET', '8-WAY NOVA'];

export const padArt = [
  'M16 29V4M11 11L16 4L21 11M10 26V17M22 26V17',
  'M3 26L12 5L20 25L29 6M20 8L29 6L31 15',
  'M16 2V30M2 16H30M6 6L26 26M6 26L26 6',
];

export function placePads(game, count) {
  game.weapons.upgrades.fill(false);
  game.weapons.chargeTime.fill(0);
  game.ui.pads = [];
  $('#pads').replaceChildren();
  if (!game.ui.launch || !count || devourer(game)) return;
  // Rotate the first unlocked weapon each sector, keeping its face consistent.
  const first = mod(game.run.cycle * 100 + game.run.level - 1, 3);
  for (const [id, face] of [1, 0, 3].entries()) {
    if (mod(id - first, 3) >= count) continue;
    const mid = face * game.stage.width + (game.stage.width - 1) / 2;
    const x = Array.from(
      {
        length: game.stage.width,
      },
      (_, i) => face * game.stage.width + i,
    )
      .filter((x) => open(game, x, 0, 'w'))
      .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    const button = document.createElement('button');
    button.style.setProperty('--ink', tones[id]);
    button.title = 'Rotate to ' + padNames[id];
    button.innerHTML =
      '<svg viewBox="0 0 32 32" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      padArt[id] +
      '"/></svg><span>' +
      padNames[id] +
      '</span>';
    button.onclick = () => {
      if (game.ui.launch && !game.ui.warp && !game.ui.paused) {
        button.blur();
        game.hero = actor(x, 0);
        game.ui.launch.delay = 0.45;
        noise(game, 490, 0.07);
      }
    };
    $('#pads').appendChild(button);
    game.ui.pads.push({
      x,
      id,
      face,
      button,
    });
  }
}

export function aligned(game) {
  return game.ui.pads.find((p) => p.x === game.hero.x);
}

export function showPads(game) {
  $('#pads').hidden = !game.ui.launch || !!game.ui.warp || game.ui.paused || !game.ui.pads.length;
  if (!game.ui.launch || game.ui.warp || game.ui.paused) return;
  const selected = aligned(game);
  $('#padHint').textContent = selected
    ? '✓ ' + padNames[selected.id] + ' READY'
    : game.ui.pads.length
      ? '← ROTATE TO A BOOST →'
      : '← ROTATE MAZE →';
  $('#padHint').style.color = selected ? tones[selected.id] : cyan;
  for (const p of game.ui.pads) {
    const [u, v] = point(game, p.x, 0),
      b = p.button;
    const x = game.display.width / 2 + u * Math.cos(game.view.spin) - v * Math.sin(game.view.spin),
      y = game.display.height / 2 + u * Math.sin(game.view.spin) + v * Math.cos(game.view.spin);
    b.classList.toggle('aligned', p === selected);
    b.setAttribute('aria-pressed', String(p === selected));
    b.style.left = Math.max(44, Math.min(game.display.width - 44, x)) + 'px';
    b.style.top =
      Math.max(28, Math.min(game.display.height - 28, y + (game.display.size < 530 ? 8 : 12))) +
      'px';
  }
}

export function rotateEntry(game, dir) {
  if (!game.ui.launch || game.ui.warp || game.ui.paused) return;
  let x = game.hero.x;
  do {
    x = mod(x + dir, game.sector.lanes);
  } while (!open(game, x, 0, 'w'));
  game.hero = actor(x, 0);
  game.ui.launch.delay = aligned(game) ? 0.47 : 0.135;
}

export function ignite(game) {
  if (!game.ui.launch || game.ui.paused || game.ui.warp) return;
  const boost = aligned(game);
  if (boost) {
    game.weapons.selected = boost.id;
    game.weapons.upgrades[game.weapons.selected] = true;
    game.weapons.ammo[game.weapons.selected] = capacity[game.weapons.selected];
    burst(game, [game.hero.x, 0], tones[game.weapons.selected]);
    noise(game, 950, 0.27);
  }
  $('#pads').hidden = true;
  for (const [id, value] of game.input.fingers) if (value != ' ') releaseTouch(game, id);
  game.view.spin = entryAngle(game, game.hero.x);
  game.ui.launch = null;
  $('#launch').hidden = true;
  game.input.keys.a = game.input.keys.d = false;
  game.input.queue = '';
  game.input.buffer = 0;
  announce(game, boost ? padNames[boost.id] + ' ONLINE' : 'GO!', boost ? 1 : 0.5);
  noise(game, 520, 0.18);
}

export function readyStep(game, dt) {
  game.ui.launch.left -= dt;
  game.ui.launch.delay -= dt;
  if (game.ui.launch.left < 1e-7) {
    ignite(game);
    return;
  }
  if (game.ui.launch.delay <= 0 && !!game.input.keys.a !== !!game.input.keys.d)
    rotateEntry(game, game.input.keys.d ? 1 : -1);
  const diff = mod(entryAngle(game, game.hero.x) - game.view.spin + pi, 2 * pi) - pi;
  game.view.spin += diff * (1 - Math.exp(-dt * 24));
}

export function bindLaunch(game) {
  $('#port').onclick = () => rotateEntry(game, -1);
  $('#starboard').onclick = () => rotateEntry(game, 1);
  $('#ignite').onclick = ignite.bind(null, game);
}
