import { mod, randomStream } from './math.js';

export const campaignLength = 100;
const arcadeSeeds = Array.from(
  {
    length: campaignLength,
  },
  (_, i) => (0x52494654 + Math.imul(i, 0x9e3779b9)) >>> 0,
);

export function sectorID(game) {
  return String(game.run.level + 1).padStart(2, '0');
}

// Numeric IDs are part of the on-disk high score keys.
export const Mode = Object.freeze({ ARCADE: 0, ENDLESS: 1, DEVOURER: 4 });

export function devourer(game) {
  return game.run.mode === Mode.DEVOURER;
}

export function fixedRun(game) {
  return game.run.mode === Mode.ARCADE || devourer(game);
}

export function pace(game) {
  return fixedRun(game)
    ? 1 + 0.15 * game.run.cycle
    : 1 + 0.32 * (1 - Math.exp(-game.run.level / 50));
}

export function combatGoal(game) {
  // Follow each world's peaks and recovery sectors. Short Endless maps cap the quota.
  const target = 5 + game.sector.world + Math.round(5 * rhythm[game.sector.chapter]);
  if (devourer(game)) return Math.max(4, Math.ceil(target * 0.6));
  return fixedRun(game) ? target : Math.min(target, Math.ceil(game.stage.rings * 0.55));
}

export function speedLimit(game) {
  return (game.stage.rings * 14) / 10;
}

export function onPace(game) {
  return game.run.elapsed <= speedLimit(game) + 1e-8;
}

export function timeBonus(game) {
  return Math.max(0, game.stage.rings * 100 - Math.round(game.run.elapsed * 100));
}

const worlds = [
  { name: 'The Awakening', hue: 207, width: 8, pattern: 'Steps', motion: 'drift' },
  { name: 'Solar Furnace', hue: 20, width: 9, pattern: 'Switchbacks', motion: 'pulse' },
  { name: 'Toxic Gardens', hue: 112, width: 9, pattern: 'Forks', motion: 'weave' },
  { name: 'Phantom Zone', hue: 267, width: 10, pattern: 'Echoes', motion: 'drift' },
  { name: 'Electric Dreams', hue: 186, width: 10, pattern: 'Combs', motion: 'pulse' },
  { name: 'Gravity Well', hue: 314, width: 10, pattern: 'Helix', motion: 'weave' },
  { name: 'Mirror Universe', hue: 229, width: 11, pattern: 'Mirrors', motion: 'reverse' },
  { name: 'Chromatic Chaos', hue: 341, width: 11, pattern: 'Braids', motion: 'pulse' },
  { name: 'The Singularity', hue: 14, width: 12, pattern: 'Funnels', motion: 'reverse' },
  { name: 'Event Horizon', hue: 275, width: 12, pattern: 'Labyrinth', motion: 'weave' },
];

const rhythm = [0, 0.19, 0.4, 0.23, 0.48, 0.64, 0.79, 0.55, 1, 0.77];

const chapters = [
  'Arrival',
  'Ascent',
  'Rush',
  'Haven',
  'Crossing',
  'Surge',
  'Chase',
  'Drift',
  'Overdrive',
  'Guardian',
];

export const faceNames = ['Bottom', 'Top', 'Left', 'Right'];

export const faceColours = ['#8cfcaf', '#56d9ff', '#ffbf64', '#ff7791'];

export const faceRanks = [1, 2, 0, 3];

export function rankAt(game, x) {
  return faceRanks[Math.floor(mod(x, game.sector.lanes) / game.stage.width)];
}

function designStage(game) {
  game.sector.world = Math.floor(game.run.level / 10);
  game.sector.chapter = game.run.level % 10;
  const { name, hue, width, motion } = worlds[game.sector.world];
  game.sector.pressure = rhythm[game.sector.chapter];
  game.sector.design = game.sector.world;
  const rings =
    17 +
    Math.floor(game.sector.world * 1.45) +
    Math.round(game.sector.pressure * 7) +
    (game.sector.chapter === 9 ? 3 : 0);
  const rate = 0.36 + 0.046 * game.sector.world + 0.148 * game.sector.pressure;
  const spinRate =
    game.run.level === 0
      ? 0
      : (game.sector.chapter % 2 ? -1 : 1) *
        (0.044 + 0.017 * game.sector.world + 0.074 * game.sector.pressure);
  game.stage = {
    name: name.toUpperCase(),
    width,
    hue: hue + game.sector.chapter * 2,
    speed: rate,
    rotation: spinRate,
    rings,
  };
  game.sector.tier = Math.min(5, Math.floor(game.sector.world * 0.4 + game.sector.pressure * 2.15));
  game.sector.rainbow =
    game.sector.world === 7 || game.sector.world === 9 || game.sector.chapter === 8;
  game.sector.wave = motion === 'weave';
}

export function depthAt(game, z) {
  const end = game.stage.rings - (fixedRun(game) && game.sector.chapter === 9 ? 6 : 1);
  return Math.max(0, Math.min(1, z / Math.max(1, end)));
}

export function motor(game) {
  if (!fixedRun(game))
    return game.stage.rotation * (game.sector.wave ? Math.cos(game.run.elapsed * 0.45) * 1.8 : 1);
  const phase = game.run.elapsed * (0.64 + 0.023 * game.sector.world),
    style = worlds[game.sector.world].motion;
  let curve = 1;
  if (style === 'pulse') curve = 0.22 + 1.65 * Math.pow(Math.sin(phase), 4);
  if (style === 'weave') curve = 1.6 * Math.cos(phase);
  if (style === 'reverse') curve = 1.24 * Math.tanh(3 * Math.sin(phase));
  return game.stage.rotation * curve * (0.77 + 0.52 * depthAt(game, game.hero.z));
}

export function worldLabel(game) {
  return fixedRun(game)
    ? 'W' +
        (game.sector.world + 1) +
        '  ·  ' +
        worlds[game.sector.world].pattern +
        '  /  ' +
        chapters[game.sector.chapter]
    : '';
}

export function configureSector(game) {
  if (game.run.mode === Mode.ENDLESS)
    game.sector.lastTime = Math.max(Date.now(), game.sector.lastTime + 1);
  game.sector.seed = fixedRun(game) ? arcadeSeeds[game.run.level] : game.sector.lastTime;
  const rand = randomStream((game.sector.seed ^ Math.floor(game.sector.seed / 4294967296)) >>> 0);
  game.sector.patrol = randomStream(game.sector.seed ^ 0x1a73c8);
  game.sector.tier = Math.min(5, game.run.level);
  game.sector.rainbow = game.run.level >= 4;
  game.sector.wave = game.run.level == 5;
  if (fixedRun(game)) designStage(game);
  else {
    const pick = (a) => a[Math.floor(rand() * a.length)];
    const name =
      pick('NEON VOID CRYO NOVA LUNAR ECHO ION SOLAR FLUX DEEP DARK GLASS'.split(' ')) +
      ' ' +
      pick('REEF GATE HAZE RIFT TIDE PULSE DUST VEIL ARC RUSH DRIFT STAR'.split(' '));
    const difficulty = 1 - Math.exp(-game.run.level / 23);
    game.sector.tier = Math.min(5, Math.floor(1 + rand() * 3 + difficulty * 2));
    game.sector.rainbow = rand() < 0.48;
    game.sector.wave = rand() < 0.32;
    // Preserve the historical Endless seed sequence.
    rand();
    rand();
    game.stage = {
      name,
      width: 7 + Math.floor(rand() * 6),
      hue: Math.floor(rand() * 360),
      speed: 0.41 + 0.32 * difficulty + rand() * 0.18,
      rotation: (rand() < 0.5 ? -1 : 1) * (0.04 + rand() * 0.21 + 0.09 * difficulty),
      rings: 18 + Math.floor(rand() * 11 + difficulty * 10),
    };
  }
  if (!fixedRun(game)) {
    game.sector.world = Math.min(9, Math.floor(game.run.level / 5));
    game.sector.chapter = game.run.level % 10;
    game.sector.pressure = 0.25 + 0.7 * (1 - Math.exp(-game.run.level / 25));
    game.sector.design = mod(game.sector.seed, 10);
  }
  return rand;
}

export function starsEarned(game) {
  return (
    Number(onPace(game)) + Number(!game.stats.hits) + Number(game.stats.kills >= combatGoal(game))
  );
}
