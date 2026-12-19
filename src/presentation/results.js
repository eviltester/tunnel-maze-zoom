import { boardKey, boardLabel, dialValue, letters, tagText } from '../core/leaderboard.js';
import { scores } from '../platform/storage.js';
import { back, modal, screen } from './menu.js';
import { $ } from '../platform/dom.js';
import { play } from '../simulation/run.js';
import { mod, pi, rand } from '../core/math.js';
import { cyan, lime } from '../core/tunnel.js';
import { fireSound } from '../platform/audio.js';
import { fireKeys } from '../platform/controls.js';

function highScores(game) {
  const rows = scores(game);
  modal(
    game,
    'HIGH SCORES',
    '<small>' +
      boardLabel(game) +
      ' · THIS BROWSER</small>' +
      (rows.length
        ? '<table id="board"><tr><th>#</th><th>TAG</th><th>SCORE</th><th>CLEARS</th></tr>' +
          rows
            .map(
              (r, i) =>
                '<tr><td>' +
                (i + 1) +
                '</td><td><strong>' +
                r.tag +
                '</strong></td><td>' +
                r.score.toLocaleString() +
                '</td><td>' +
                r.clears +
                '</td></tr>',
            )
            .join('') +
          '</table>'
        : '<p>Finish a run with points to claim the first spot.</p>'),
    'BACK',
    () => screen(game, true),
  );
}

function showTitleZoom(game, title, after) {
  game.ui.finale = {
    arriving: true,
    ready: performance.now() + 1500,
    after,
  };
  const overlay = $('#overlay');
  overlay.classList.add('over', 'arrival');
  overlay.classList.toggle('loss', title === 'GAME OVER');
  modal(game, title, '', '', () => {});
  $('#home').hidden = $('#ok').hidden = true;
}

export function showGameOver(game, body) {
  const qualifies =
    !game.demo.active &&
    game.run.score > 0 &&
    scores(game).filter((r) => r.score >= game.run.score).length < 10;
  showTitleZoom(game, 'GAME OVER', () => {
    const now = performance.now();
    game.ui.finale = {
      qualifies,
      ready: now + 1000,
      deadline: now + 20000,
    };
    $('#overlay').classList.add('finale');
    modal(game, 'GAME OVER', body, '', () => advanceFinale(game, false));
    $('#home').hidden = true;
    tickFinale(game);
  });
}

export function advanceFinale(game, auto) {
  if (!game.ui.finale || game.ui.finale.arriving || performance.now() < game.ui.finale.ready)
    return;
  $('#overlay').classList.remove('finale');
  if (!game.ui.finale.qualifies) {
    game.ui.finale = null;
    if (auto) back(game);
    else play(game);
    return;
  }
  showTitleZoom(game, 'HIGH SCORE', finishScore.bind(null, game));
}

export function tickFinale(game) {
  const now = performance.now(),
    button = $('#ok');
  if (game.ui.finale.arriving) {
    if (now < game.ui.finale.ready) return;
    const after = game.ui.finale.after;
    game.ui.finale = null;
    $('#overlay').classList.remove('arrival', 'loss');
    button.hidden = false;
    button.disabled = false;
    after();
    return;
  }
  button.disabled = now < game.ui.finale.ready;
  if (now >= game.ui.finale.deadline) {
    advanceFinale(game, true);
    return;
  }
  const label =
    (game.ui.finale.qualifies ? 'CONTINUE' : 'RUN AGAIN') +
    '  •  FIRE  /  ' +
    Math.ceil((game.ui.finale.deadline - now) / 1000) +
    's';
  if (button.textContent !== label) button.textContent = label;
}

function finishScore(game) {
  const rank = scores(game).filter((r) => r.score >= game.run.score).length + 1;
  function results(note = '') {
    game.ui.tagEntry = null;
    $('#overlay').classList.remove('tagging');
    modal(
      game,
      'RUN COMPLETE',
      note +
        '<div class="tally"><small>FINAL SCORE</small>' +
        game.run.score.toLocaleString() +
        '</div>',
      'RUN AGAIN  ↵',
      play.bind(null, game),
    );
    game.ui.restartAt = performance.now() + 2000;
  }
  game.ui.tagEntry = {
    index: 0,
    values: [0, 0, 0],
    readyAt: 0,
    results,
  };
  $('#overlay').classList.add('tagging');
  modal(
    game,
    'HIGH SCORE',
    '<small>' +
      boardLabel(game) +
      ' · #' +
      rank +
      '</small><div id="tagPoints">' +
      game.run.score.toLocaleString() +
      '</div><div id="dial"><div id="rotor">' +
      letters
        .map((l, i) => '<button tabindex="-1" style="--i:' + i + '">' + l + '</button>')
        .join('') +
      '</div><div id="initials" aria-live="polite"></div></div><div id="dialKeys"><button aria-label="Previous letter">‹</button><span>ROTATE  ← →<br>FIRE TO LOCK</span><button aria-label="Next letter">›</button></div>',
    'LOCK LETTER',
    lockLetter.bind(null, game),
  );
  $('#home').hidden = true;
  $('#body').insertAdjacentHTML('beforeend', '<button id="undoTag">SKIP</button>');
  $('#undoTag').onclick = undoLetter.bind(null, game);
  $('#dialKeys button').onclick = () => turnLetter(game, -1);
  $('#dialKeys button:last-child').onclick = () => turnLetter(game, 1);
  [...$('#rotor').children].forEach(
    (b, i) =>
      (b.onclick = () =>
        turnLetter(
          game,
          mod(i - game.ui.tagEntry.values[game.ui.tagEntry.index] + 13, letters.length) - 13,
        )),
  );
  paintTag(game);
}

function paintTag(game) {
  const { values, index } = game.ui.tagEntry,
    n = values[index];
  const ending = dialValue(n) === 'END';
  $('#rotor').style.setProperty('--slots', letters.length);
  $('#rotor').style.setProperty('--angle', (-n * 360) / letters.length + 'deg');
  [...$('#rotor').children].forEach((b, i) =>
    b.classList.toggle('current', i === mod(n, letters.length)),
  );
  $('#initials').innerHTML = values
    .map(
      (v, i) =>
        '<b class="' +
        (i === index ? 'current' : '') +
        '">' +
        (i > index || (i === index && ending) ? '-' : dialValue(v)) +
        '</b>',
    )
    .join('');
  $('#undoTag').textContent = index ? 'BACK ONE LETTER' : 'SKIP';
  $('#ok').textContent = ending
    ? 'SAVE TAG  •  ' + tagText(game.ui.tagEntry)
    : index === 2
      ? 'SAVE TAG'
      : 'LOCK LETTER  ' + (index + 1) + ' / 3';
}

function turnLetter(game, step) {
  game.ui.tagEntry.values[game.ui.tagEntry.index] += step;
  paintTag(game);
}

function undoLetter(game) {
  if (game.ui.tagEntry.index) {
    game.ui.tagEntry.index--;
    paintTag(game);
  } else game.ui.tagEntry.results();
}

function letterStorm(game, final) {
  const box = $('#initials .current').getBoundingClientRect();
  const layer = document.createElement('canvas'),
    ctx = layer.getContext('2d');
  if (!ctx) return;
  const radius = Math.min(390, box.height * (final ? 5.5 : 3.7)),
    dpr = Math.min(2, devicePixelRatio);
  layer.width = layer.height = Math.ceil(radius * 2 * dpr);
  layer.style.cssText =
    'pointer-events:none;z-index:20;inset:auto;width:' +
    radius * 2 +
    'px;height:' +
    radius * 2 +
    'px;left:' +
    (box.left + box.width / 2 - radius) +
    'px;top:' +
    (box.top + box.height / 2 - radius) +
    'px';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  ctx.setTransform(dpr, 0, 0, dpr, radius * dpr, radius * dpr);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const born = performance.now(),
    duration = final ? 850 : 580;
  const sparks = Array.from(
    {
      length: final ? 240 : 130,
    },
    (_, i) => ({
      angle: rand() * 2 * pi,
      speed: 0.28 + 0.63 * rand(),
      life: 0.48 + 0.52 * rand(),
      width: 0.8 + rand() * 2.2,
      length: i % 4 ? rand() * 0.045 : 0.15,
      colour: [lime, cyan, '#fff', '#9a72ff', final ? '#ffb636' : lime][i % 5],
    }),
  );
  function frame(now) {
    const t = Math.max(0, (now - born) / duration);
    if (t >= 1 || !game.ui.aftermath) {
      layer.remove();
      return;
    }
    ctx.clearRect(-radius, -radius, radius * 2, radius * 2);
    if (t < 0.52) {
      ctx.globalAlpha = (1 - t / 0.52) ** 2;
      ctx.strokeStyle = lime;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.08 + t * 1.1), 0, 2 * pi);
      ctx.stroke();
    }
    for (const s of sparks) {
      const u = t / s.life;
      if (u >= 1) continue;
      const a = s.angle + u * 0.38,
        x = Math.cos(a),
        y = Math.sin(a);
      const r = radius * (0.05 + s.speed * (1 - (1 - u) ** 3)),
        tail = Math.max(0, r - radius * s.length * (1 - u));
      ctx.globalAlpha = 1 - u * u;
      ctx.strokeStyle = s.colour;
      ctx.lineWidth = s.width * (1 - u * 0.72);
      ctx.beginPath();
      ctx.moveTo(x * tail, y * tail);
      ctx.lineTo(x * r, y * r);
      ctx.stroke();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function lockLetter(game) {
  const entry = game.ui.tagEntry;
  const now = performance.now();
  if (now < entry.readyAt) return;
  const finish = entry.index === 2 || dialValue(entry.values[entry.index]) === 'END';
  fireSound(game);
  letterStorm(game, finish);
  if (!finish) {
    entry.readyAt = now + 300;
    entry.values[entry.index + 1] = entry.values[entry.index];
    entry.index++;
    paintTag(game);
    return;
  }
  const tag = tagText(entry),
    rows = scores(game),
    record = {
      tag,
      score: game.run.score,
      clears: game.run.clears,
    };
  rows.push(record);
  rows.sort((a, b) => b.score - a.score);
  const rank = rows.indexOf(record) + 1;
  let message = 'SCORE NOT SAVED';
  if (rank <= 10)
    try {
      localStorage.setItem('tmz:' + boardKey(game), JSON.stringify(rows.slice(0, 10)));
      message = '#' + rank + ' · ' + tag + ' · ' + boardLabel(game);
    } catch {}
  entry.results('<strong>' + message + '</strong>');
}

export function tagKey(game, k) {
  if (k === 'a' || k === 'd') turnLetter(game, k === 'a' ? -1 : 1);
  else if (k === 'escape' || k === 'backspace' || k === 'q' || k === 'back') undoLetter(game);
  else if (k === 'enter' || fireKeys.includes(k)) lockLetter(game);
}

export function bindScores(game) {
  $('#boardBtn').onclick = highScores.bind(null, game);
}
