import { $ } from './dom.js';
import { mod, pi, rand } from '../core/math.js';
import { pos } from '../core/movement.js';
import { entryAngle } from '../core/tunnel.js';
import { kinds } from '../core/aliens.js';
import { boosted } from '../core/weapons.js';

export function noise(game, f, d = 0.1, v = 0.05) {
  if (!game.audio.enabled || !game.audio.context || game.demo.active) return;
  let a = game.audio.context.createOscillator(),
    g = game.audio.context.createGain(),
    n = game.audio.context.currentTime;
  a.type = 'triangle';
  a.frequency.setValueAtTime(f, n);
  a.frequency.exponentialRampToValueAtTime(f * 0.14, n + d);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.0001, n + d);
  a.connect(g).connect(game.audio.context.destination);
  a.start();
  a.stop(n + d);
}

export function audio(game) {
  if (game.demo.active) return;
  try {
    game.audio.context ??= new AudioContext();
    game.audio.context.resume();
  } catch {}
}

function volume(game) {
  $('#sound').innerHTML =
    '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M3 9H7L12 5V19L7 15H3Z ' +
    (game.audio.enabled ? 'M15 8Q19 12 15 16M18 5Q25 12 18 19' : 'M16 9L22 15M16 15L22 9') +
    '"/></svg>';
}

const signatures = {
  Nest: [0.39, 284, 68, 0.58, 3, 1.6],
  Factory: [0.46, 107, 1070, 0.37, 4, 1.8],
  Hive: [0.32, 1740, 360, 0.72, 8, 1.4],
  Gate: [0.58, 473, 59, 0.34, 5, 1.8],
  Sentry: [0.23, 860, 120, 0.42, 2, 1.48],
  Hunter: [0.35, 165, 790, 0.22, 3, 0.98],
  Gunner: [0.17, 1320, 85, 0.75, 2, 1.6],
  Phantom: [0.56, 1520, 270, 0.61, 1, 2.1],
  Splitter: [0.21, 1930, 450, 0.39, 4, 1.3],
  Trapper: [0.31, 420, 235, 0.58, 6, 1.72],
  Guardian: [0.7, 125, 39, 0.36, 2, 1.14],
  Shard: [0.16, 2380, 970, 0.58, 2, 1.25],
  arc: [0.32, 2710, 970, 0.86, 9, 0.82],
  slide: [0.52, 240, 74, 0.7, 1, 1.61],
  collapse: [0.38, 490, 41, 0.93, 3, 1.44],
  flip: [0.59, 75, 1690, 0.4, 1, 1.12],
  mine: [0.13, 1150, 550, 0.22, 2, 0.71],
  bolt: [0.18, 2000, 190, 0.36, 1, 0.7],
  rim: [0.22, 92, 33, 0.12, 2, 1],
};

function soundBuffer(game, key) {
  if (game.audio.samples.has(key)) return game.audio.samples.get(key);
  const [seconds, start, end, mix, pulses] = signatures[key],
    rate = game.audio.context.sampleRate;
  const buf = game.audio.context.createBuffer(1, Math.floor(seconds * rate), rate),
    data = buf.getChannelData(0);
  let phase = 0,
    filter = 0,
    noiseSample = 0,
    peak = 0.0001;
  for (let i = 0; i < data.length; i++) {
    const u = i / data.length,
      part = (u * pulses) % 1;
    const f = start * Math.pow(end / start, u) * (1 + 0.07 * Math.sin(u * 39));
    phase += (2 * pi * f) / rate;
    noiseSample = 0.93 * noiseSample + 0.07 * (rand() * 2 - 1);
    filter += Math.min(0.95, (f * 5 + 120) / rate) * (rand() * 2 - 1 - filter);
    const raw = key === 'arc' ? rand() * 2 - 1 : filter * 2 + noiseSample;
    const envelope = Math.pow(Math.sin(pi * part), 0.55) * (1 - u * 0.8);
    data[i] = envelope * (mix * raw + (1 - mix) * Math.sin(phase + 2 * noiseSample));
    peak = Math.max(peak, Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  game.audio.samples.set(key, buf);
  return buf;
}

export function bearing(game, loc) {
  const [hx, hz] = pos(game.hero),
    [x, z] = loc;
  const dx = mod(x - hx + game.sector.lanes / 2, game.sector.lanes) - game.sector.lanes / 2,
    distance = Math.hypot(dx, z - hz);
  const gain = Math.max(0, 1 - distance / 8) ** 2 / (1 + 0.16 * distance);
  return {
    distance,
    gain,
    pan: Math.sin(entryAngle(game, x) - game.view.spin) * 0.84,
  };
}

export function spatial(game, key, loc, level = 0.105, source = null) {
  if (
    !game.audio.enabled ||
    game.demo.active ||
    !game.audio.context ||
    !signatures[key] ||
    game.audio.spatialVoices.size >= 12
  )
    return;
  const b = bearing(game, loc);
  if (b.gain < 0.004) return;
  const src = game.audio.context.createBufferSource(),
    vol = game.audio.context.createGain(),
    pan = game.audio.context.createStereoPanner();
  src.buffer = soundBuffer(game, key);
  vol.gain.value = b.gain * level;
  pan.pan.value = b.pan;
  src.connect(vol).connect(pan).connect(game.audio.context.destination);
  const voice = {
    src,
    vol,
    pan,
    source,
    level,
    loc,
    key,
  };
  game.audio.spatialVoices.add(voice);
  src.onended = () => {
    game.audio.spatialVoices.delete(voice);
    pan.disconnect();
  };
  src.start();
}

export function quiet(game) {
  game.audio.nextListen = 0;
  for (const v of game.audio.spatialVoices) {
    v.src.stop();
    v.pan.disconnect();
  }
  game.audio.spatialVoices.clear();
}

export function listen(game, dt) {
  if (
    !game.audio.enabled ||
    game.demo.active ||
    !game.audio.context ||
    game.audio.context.state !== 'running'
  )
    return;
  game.audio.nextListen -= dt;
  if (game.audio.nextListen > 0) return;
  game.audio.nextListen = 0.065;
  const candidates = [];
  function consider(o, key, loc, priority = 0) {
    if (loc[1] < game.sector.rimDepth || Math.abs(loc[1] - game.hero.z) > 8) return;
    const b = bearing(game, loc);
    if (b.gain < 0.015) return;
    if ((o.due || 0) <= game.run.elapsed)
      candidates.push({
        o,
        key,
        loc,
        priority: b.gain + priority,
      });
  }
  for (const v of game.audio.spatialVoices) {
    const b = bearing(
      game,
      v.source ? (v.source.p == null ? [v.source.x, v.source.z] : pos(v.source)) : v.loc,
    );
    v.vol.gain.setTargetAtTime(v.level * b.gain, game.audio.context.currentTime, 0.026);
    v.pan.pan.setTargetAtTime(b.pan, game.audio.context.currentTime, 0.026);
  }
  if (game.player.power <= 0)
    for (const g of game.generators) if (g.waves < 3) consider(g, g.spec.name, [g.x, g.z], 0.21);
  for (const o of game.enemies)
    if (Math.abs(o.z - game.hero.z) < 9) consider(o, kinds[o.kind], pos(o));
  for (const f of game.fields) {
    if (f.used || f.x < 0 || Math.abs(f.z - game.hero.z) > 7) continue;
    if (f.type === 'arc' && Math.sin(game.run.elapsed * 3 + f.phase) < -0.35) continue;
    consider(f, f.type, [f.type === 'flip' ? game.hero.x : f.x, f.z], 0.08);
  }
  for (const b of game.hazards) consider(b, b.mine ? 'mine' : 'bolt', pos(b), 0.15);
  for (const b of game.enemyRounds) consider(b, 'bolt', [b.x, b.z], 0.14);
  candidates.sort((a, b) => b.priority - a.priority);
  const used = new Set([...game.audio.spatialVoices].map((v) => v.key));
  let added = 0;
  for (const { o, key, loc } of candidates) {
    if (used.has(key) || game.audio.spatialVoices.size >= 5) continue;
    spatial(
      game,
      key,
      loc,
      o.kind != null ? 0.087 : 0.12,
      o.p != null || key === 'bolt' ? o : null,
    );
    o.due = game.run.elapsed + signatures[key][5] + 0.14 * mod(loc[0], 3);
    used.add(key);
    if (++added === 2) break;
  }
}

export function unlockEffects(game) {
  if (game.audio.enabled && !game.demo.active && game.audio.context?.state === 'suspended')
    game.audio.context.resume().catch(() => {});
}

export function fireSound(game) {
  noise(
    game,
    (boosted(game, game.weapons.selected) ? [1050, 550, 125] : [530, 340, 210])[
      game.weapons.selected
    ],
    0.16,
    0.1,
  );
}

export function explosionSound(game) {
  if (!game.audio.enabled || !game.audio.context || game.demo.active) return;
  const src = game.audio.context.createBufferSource(),
    filter = game.audio.context.createBiquadFilter(),
    gain = game.audio.context.createGain(),
    now = game.audio.context.currentTime;
  src.buffer = game.audio.context.createBuffer(
    1,
    game.audio.context.sampleRate,
    game.audio.context.sampleRate,
  );
  let data = src.buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(4300, now);
  filter.frequency.exponentialRampToValueAtTime(70, now + 0.85);
  gain.gain.setValueAtTime(0.32, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1);
  src.connect(filter).connect(gain).connect(game.audio.context.destination);
  src.start();
  noise(game, 116, 0.84, 0.27);
}

export function setupSound(game) {
  volume(game);
  $('#sound').onclick = () => {
    audio(game);
    game.audio.enabled = !game.audio.enabled;
    quiet(game);
    volume(game);
    noise(game, 500);
  };
}
