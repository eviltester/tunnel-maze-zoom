import {
  combatGoal,
  devourer,
  faceColours,
  faceNames,
  fixedRun,
  onPace,
  rankAt,
  sectorID,
  speedLimit,
  timeBonus,
} from '../core/campaign.js';
import { pos } from '../core/movement.js';
import { boosted, capacity, guns, interval, tones, weaponName } from '../core/weapons.js';
import { padArt } from './launch.js';
import { updateLesson } from './attract.js';
import { $ } from '../platform/dom.js';
import { cyan, lime } from '../core/tunnel.js';
import { point } from '../graphics/geometry.js';
import { chainLength, factors, sectorSide } from '../core/scoring.js';
import { tickFinale } from './results.js';
import { updateCursor } from '../platform/controls.js';
import { selectWeapon, swap } from '../simulation/weapons.js';

function faceLabel(game) {
  const rank = rankAt(game, pos(game.hero)[0] + 0.5);
  return (
    '<small style="letter-spacing:0;color:' +
    faceColours[rank] +
    '">' +
    faceNames[rank] +
    ' ' +
    '●'.repeat(rank + 1) +
    '</small>'
  );
}

const icons = [
  'M16 27V4M9 11L16 4L23 11',
  'M16 27V4M11 9L16 4L21 9M16 18H2L7 13M2 18L7 23M16 18H30L25 13M30 18L25 23',
  'M16 2V30M11 7L16 2L21 7M11 25L16 30L21 25M2 16H30M7 11L2 16L7 21M25 11L30 16L25 21',
];

const info = [
  'Unlimited piercing shots',
  'Six bursts. Recovers one every 1.5 seconds',
  'Four wall-piercing bursts. Collect Nova icons, Devour Pills or lightning while equipped',
];

function drawRack(game) {
  for (let i = 0; i < 3; i++) {
    const b = game.ui.slots[i],
      num = i ? game.weapons.ammo[i] + '/' + capacity[i] : '∞';
    const active = boosted(game, i),
      art = active ? padArt[i] : icons[i],
      icon = b.querySelector('path');
    if (icon.getAttribute('d') !== art) icon.setAttribute('d', art);
    b.classList.toggle('charged', active);
    const timer = game.weapons.chargeTime[i] > 0 ? Math.ceil(game.weapons.chargeTime[i]) + 's' : '';
    if (timer !== (b.dataset.time || '')) {
      if (timer) b.dataset.time = timer;
      else delete b.dataset.time;
    }
    b.querySelector('span').textContent = weaponName(game, i);
    b.setAttribute('aria-pressed', String(i === game.weapons.selected));
    b.disabled = !game.weapons.ammo[i];
    b.classList.toggle('empty', b.disabled);
    const badge = b.querySelector('b');
    if (badge.textContent !== num) badge.textContent = num;
    const fill = game.weapons.ammo[i]
      ? 1 - game.weapons.reload[i] / interval[i]
      : i === 1
        ? game.weapons.regen / 1.5
        : 0;
    b.querySelector('u').style.transform = 'scaleX(' + Math.max(0, Math.min(1, fill)) + ')';
  }
}

function updatePanels(game) {
  if (game.demo.active && game.demo.scene >= 12) updateLesson(game);
  $('#demoBar').hidden = !game.demo.active;
  $('#bossHud').hidden = !(
    game.boss?.active &&
    !game.demo.active &&
    !game.ui.menu &&
    !game.ui.warp &&
    !game.ui.paused &&
    !game.ui.aftermath
  );
  if (!$('#bossHud').hidden) {
    if (devourer(game)) {
      const pill = game.items.find((o) => o.arena);
      $('#bossHud span').textContent =
        game.player.power > 0
          ? 'LINE UP WITH THE CORE'
          : pill
            ? 'GUARDIAN • GET THE DEVOUR PILL'
            : 'NEXT DEVOUR PILL • ' + Math.max(0, game.boss.pillDelay).toFixed(1) + 's';
      $('#bossHud i').style.background = game.player.power > 0 ? lime : '#ffdc54';
      $('#bossHud i').style.transform =
        'scaleX(' +
        (game.player.power > 0 ? game.player.power / 6 : pill ? 1 : 1 - game.boss.pillDelay / 3) +
        ')';
      return;
    }
    $('#bossHud i').style.background = '';
    $('#bossHud span').textContent =
      'GUARDIAN  ' +
      game.boss.hull +
      ' / ' +
      game.boss.max +
      (game.player.power > 0 ? '  •  DEVOUR' : '  •  ' + (game.boss.volley % 2 ? 'FAN' : 'BURST'));
    $('#bossHud i').style.transform = 'scaleX(' + game.boss.hull / game.boss.max + ')';
  }
}

export function drawHud(game, racing, remaining) {
  $('#life').style.filter = game.view.lifeFlash > 0 ? 'drop-shadow(0 0 6px #ff3377)' : '';
  $('#life').innerHTML =
    '<small>Lives</small><strong>' +
    (game.run.lives > 5 ? '♥ ×' + game.run.lives : '♥'.repeat(Math.max(0, game.run.lives))) +
    '</strong>' +
    faceLabel(game);
  $('#depth').innerHTML =
    '<small>Sector ' +
    sectorID(game) +
    (fixedRun(game) ? ' · Lap ' + (game.run.cycle + 1) : '') +
    '</small>' +
    (racing
      ? remaining +
        ' TO GO' +
        '<span class="track"><i style="width:' +
        (100 * game.hero.z) / game.stage.rings +
        '%"></i></span><small style="margin:5px 0 0;letter-spacing:0">' +
        (game.stats.hits ? 'Hit' : '<strong>★ Clean</strong>') +
        ' · ' +
        (game.stats.kills >= combatGoal(game)
          ? '<strong>★ ' + game.stats.kills + (devourer(game) ? ' eaten' : ' kills') + '</strong>'
          : game.stats.kills + '/' + combatGoal(game) + (devourer(game) ? ' eaten' : ' kills')) +
        '</small>'
      : game.hero.z + ' / ' + game.stage.rings);
  const side = sectorSide(game),
    mult = factors[side];
  $('#score').innerHTML =
    '<small style="letter-spacing:0">Score <b style="color:' +
    (mult === 2 ? lime : mult > 1 ? '#ffdc59' : cyan) +
    '">' +
    mult +
    '×</b></small>' +
    String(game.run.score).padStart(6, '0') +
    (racing
      ? '<small style="letter-spacing:0;margin:5px 0 0">' +
        game.run.elapsed.toFixed(1) +
        ' / ' +
        game.stage.rings +
        's</small><small style="color:' +
        lime +
        ';letter-spacing:0;margin:0">Time +' +
        timeBonus(game) +
        '</small><small style="color:' +
        (onPace(game) ? lime : '#ff9475') +
        ';letter-spacing:0;margin:0">' +
        (onPace(game) ? '★' : '☆') +
        ' Speed ≤ ' +
        speedLimit(game) +
        's</small>'
      : '');
  if (devourer(game))
    $('#appetite').innerHTML =
      game.player.power > 0
        ? '<strong>DEVOUR ' + game.player.power.toFixed(1) + 's</strong>'
        : 'DODGE';
  if (chainLength(game) > 1) {
    const streak = game.stats.activeChain;
    const fraction = Math.min(1, Math.max(0, (streak.until - game.run.elapsed) / streak.window));
    $('#score').innerHTML +=
      '<small style="color:' +
      streak.colour +
      ';letter-spacing:0;padding-bottom:2px;background:linear-gradient(currentColor,currentColor) left bottom / ' +
      100 * fraction +
      '% 2px no-repeat">' +
      streak.label +
      ' chain ×' +
      streak.count +
      '</small>';
  }
  drawRack(game);
  $('#gapTime').textContent = game.boss?.active
    ? 'RIM HELD'
    : !game.ui.crash && !game.ui.warp
      ? 'RIM ' + (Math.ceil(game.sector.warning * 10 - 1e-7) / 10).toFixed(1) + 's'
      : '';
  $('#gapTime').style.color = game.sector.warning <= 3 ? '#ff7952' : '#ffbc71';
  // Fade only the portion of the HUD directly over the ship.
  const [hx, hy] = pos(game.hero),
    [u, v] = point(game, hx, hy);
  const shipX =
    game.display.width * 0.48 + u * Math.cos(game.view.spin) - v * Math.sin(game.view.spin);
  const shipY =
    game.display.height * 0.48 + u * Math.sin(game.view.spin) + v * Math.cos(game.view.spin);
  const radius =
    game.view.radius *
    Math.exp((game.view.depth - hy) * game.sector.depthScale) *
    game.sector.depthScale;
  if (!$('#zones').hidden)
    $('#zones').style.maskImage =
      'radial-gradient(circle at ' +
      (shipX + 0.02 * game.display.width) +
      'px ' +
      (shipY + 0.02 * game.display.height) +
      'px,transparent ' +
      radius * 0.66 +
      'px,black ' +
      radius * 1.08 +
      'px)';
  $('#hud').style.maskImage =
    shipY < 240 + radius
      ? 'radial-gradient(circle at ' +
        shipX +
        'px ' +
        shipY +
        'px,transparent ' +
        radius * 0.42 +
        'px,black ' +
        radius * 0.91 +
        'px)'
      : 'none';
}

export function updateOverlays(game) {
  if (game.ui.finale) tickFinale(game);
  updateCursor(game);
  updatePanels(game);
  $('#zones').classList.toggle('choosing', !!game.ui.launch);
  $('#launch').hidden = !game.ui.launch || !!game.ui.warp || game.ui.paused || game.demo.active;
  if (game.ui.launch && !game.ui.warp && !game.ui.paused) {
    $('#entryFace').innerHTML = faceLabel(game);
    $('#count b').textContent = Math.ceil(game.ui.launch.left - 1e-8);
    $('#count').style.setProperty('--left', game.ui.launch.left * 20 + '%');
  }
  if (
    game.ui.paused &&
    performance.now() >= game.ui.restartAt &&
    $('#ok').textContent === 'RUN AGAIN  ↵'
  )
    $('#ok').textContent = 'RUN AGAIN  •  FIRE / ↵';
  document.body.classList.toggle(
    'skipReady',
    !!game.ui.warp && !game.ui.warp.fast && performance.now() >= game.ui.warp.readyAt,
  );
}

export function bindWeapons(game) {
  game.ui.slots = guns.map((name, i) => {
    let b = document.createElement('button');
    b.style.setProperty('--tone', tones[i]);
    b.title = i + 1 + ' • ' + name + ' — ' + info[i];
    b.innerHTML =
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      icons[i] +
      '"/></svg><span>' +
      name.toUpperCase() +
      '</span><b></b><i><u></u></i>';
    b.onclick = () => {
      b.blur();
      selectWeapon(game, i);
    };
    $('#rack').appendChild(b);
    return b;
  });
  game.ui.pickupArt = [padArt[0], icons[1], icons[2]].map((d) => new Path2D(d));
  $('#swap').onclick = swap.bind(null, game);
}
