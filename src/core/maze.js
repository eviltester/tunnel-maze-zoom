import { actor, dirs, open } from './movement.js';
import { mod, randomStream } from './math.js';
import { configureSector, depthAt, devourer, faceRanks, fixedRun } from './campaign.js';

export function routeMap(game) {
  const start = game.hero.z * game.sector.lanes + game.hero.x;
  if (game.sector.routeKey === start && game.sector.routes) return game.sector.routes;
  game.sector.routeKey = start;
  game.sector.routes = new Int16Array(game.sector.lanes * game.stage.rings);
  game.sector.routes.fill(30000);
  game.sector.routes[start] = 0;
  let list = [start];
  for (let i = 0; i < list.length; i++) {
    const id = list[i],
      x = id % game.sector.lanes,
      z = Math.floor(id / game.sector.lanes);
    for (let d in dirs) {
      if (!open(game, x, z, d)) continue;
      const j = (z + dirs[d][1]) * game.sector.lanes + mod(x + dirs[d][0], game.sector.lanes);
      if (game.sector.routes[j] === 30000) {
        game.sector.routes[j] = game.sector.routes[id] + 1;
        list.push(j);
      }
    }
  }
  return game.sector.routes;
}

function patternTurn(game, style, z, face, size) {
  const a = z + game.sector.chapter + face,
    triangle = (i, n) => Math.abs(mod(i, 2 * n) - n);
  const step = triangle(a, size);
  switch (style) {
    case 0:
      return step;
    case 1:
      return Math.floor(a / 2) % 2 ? size : 0;
    case 2:
      return a % 4 < 2 ? step : size - step;
    case 3:
      return triangle(Math.floor(a / 2), size);
    case 4:
      return a % 3 === 0 ? Math.floor(size / 2) : a % 2 ? size : 0;
    case 5:
      return mod(a, size + 1);
    case 6:
      return face % 2 ? step : size - step;
    case 7:
      return mod(step + Math.floor(a / 3) * 2, size + 1);
    case 8:
      return Math.round(size / 2 + (a % 2 ? 1 : -1) * (size / 2) * (1 - mod(a, 5) / 5));
    default:
      return patternTurn(game, [1, 5, 7, 8][Math.floor(z / 5) % 4], z, face, size);
  }
}

function patternRow(game, z) {
  const width = game.stage.width,
    row = Array.from(
      {
        length: game.sector.lanes,
      },
      () => ({
        r: false,
        b: true,
      }),
    );
  const deep = depthAt(game, z),
    band = deep < 0.33 ? 0 : deep < 0.7 ? 1 : 2;
  // Every separated bay has a permanent exit. Sliding doors only add shortcuts.
  for (let face = 0; face < 4; face++) {
    const offset = face * width,
      rank = faceRanks[face];
    const difficulty = (game.sector.world / 9) * 0.45 + game.sector.pressure * 0.3 + deep * 0.65;
    const gallery = z >= 3 && mod(z + face + game.sector.chapter, 7) === 0;
    const turn = patternTurn(game, game.sector.design, z, face, width - 1);
    const openings = Math.max(
      1,
      Math.min(width, Math.round(width * ([0.79, 0.64, 0.49, 0.34][rank] - 0.176 * difficulty))),
    );
    const single =
      gallery ||
      ((game.sector.design === 1 || game.sector.design === 5 || game.sector.design === 8) &&
        rank > 1 &&
        z % 3 !== 0);
    const bays = single
      ? 1
      : Math.min(openings, rank >= 2 && band > 0 ? 2 : 1 + Number((z + face) % 4 < 2));
    for (let j = 0; j < bays; j++) {
      const from = Math.floor((j * width) / bays),
        to = Math.floor(((j + 1) * width) / bays),
        len = to - from;
      const gaps = Math.max(1, Math.floor((openings + j) / bays));
      // Galleries group gates together at opposite ends on successive passes.
      const span = len - gaps;
      let pos = Math.round((turn / (width - 1)) * span);
      if (j % 2) pos = span - pos;
      if (gallery) pos = Math.floor((z + face + game.sector.chapter) / 7) % 2 ? 0 : span;
      for (let q = 0; q < gaps; q++) row[offset + from + pos + q].b = false;
      if (j + 1 < bays) row[offset + to - 1].r = true;
    }
    // One gentle offset pair on the first two training routes.
    if (
      fixedRun(game) &&
      game.sector.world === 0 &&
      game.sector.chapter < 2 &&
      rank < 2 &&
      (z === 5 || z === 6)
    ) {
      for (let j = 0; j < width; j++) {
        row[offset + j].r = false;
        row[offset + j].b =
          rank === 0 ? (z === 5 ? j >= width / 2 : j < width / 2) : z === 5 ? j >= 3 : j < 5;
      }
    }
    if (z > 1 && !gallery && mod(z + face + game.sector.chapter, 5) < 2)
      row[offset + width - 1].r = true;
  }
  return row;
}

function encounterLanes(game, z) {
  const width = game.stage.width,
    depth = depthAt(game, z),
    out = [];
  // Roving formations arrive from opposite sides in staggered groups.
  for (let rank = 0; rank < 4; rank++) {
    const face = faceRanks.indexOf(rank),
      base = face * width;
    const count =
      0.28 +
      0.19 * rank +
      0.32 * depth +
      (0.21 * game.sector.world) / 9 +
      0.19 * game.sector.pressure;
    const number = Math.floor(
      count + mod((z + 1) * 0.618 + face * 0.357 + game.sector.chapter * 0.21, 1),
    );
    for (let j = 0; j < number; j++) {
      const lane =
        base +
        mod(
          patternTurn(game, game.sector.design, z, face, width - 1) + j * Math.floor(width / 2) + 2,
          width,
        );
      if (z >= 3 || Math.abs(lane - game.hero.x) > 2) out.push(lane);
    }
  }
  return out;
}

export function placeFields(game, z, rank) {
  const width = game.stage.width,
    deep = depthAt(game, z);
  const selector = mod(Math.floor(z / 3) + game.sector.chapter + game.sector.world, 5);
  const side = selector === 0 ? 0 : selector % 2 ? 3 : 1;
  const lane = side * width + patternTurn(game, game.sector.design, z, side, width - 1);
  // Shutters sweep from cell to cell across a contiguous run, never across a permanent gap.
  if (rank >= 1 && z % 3 === 1) {
    let groups = [];
    for (const face of [side, (side + 1) % 4, (side + 2) % 4, (side + 3) % 4]) {
      let run = [];
      for (let i = face * width; i < (face + 1) * width; i++) {
        if (game.walls[z][i].b) {
          run.push(i);
          if (run.length >= 2) groups.push(run.slice());
        } else run = [];
      }
      if (groups.length) break;
    }
    const best = groups.sort((a, b) => b.length - a.length)[0] || [];
    const lanes = best.slice(0, 2 + Math.floor(deep * 2));
    for (let j = 0; j < lanes.length; j++) {
      const x = lanes[j];
      game.walls[z][x].slider = true;
      game.fields.push({
        type: 'slide',
        x,
        z,
        phase: z * 0.82 + (side % 2 ? 1 : -1) * j * 0.86,
        rate: 1.42 + deep * 0.75 + game.sector.pressure * 0.39,
      });
    }
  }
  if (rank >= 2 && z % 5 === 2)
    game.fields.push({
      type: 'collapse',
      z,
      x: -1,
      until: 0,
    });
  if (rank >= 3 && z % 4 === 1)
    for (let i = 0; i < 1 + Math.floor(2.8 * deep); i++) {
      const x = side * width + mod(lane + i * 2, width);
      game.fields.push({
        type: 'arc',
        z,
        x,
        phase: z * 0.61 + i * 0.87,
      });
    }
  if (rank >= 5 && z % 17 === 10)
    game.fields.push({
      type: 'flip',
      z,
      x: lane,
      used: false,
    });
}

// Each acoustic signature is a short synthesized sound effect, in seconds and Hz.
// Band-limited noise, motor sweeps and impulse trains are rendered once per audio context.

export function generateMaze(game) {
  const random = configureSector(game);
  game.sector.lanes = game.stage.width * 4;
  game.sector.depthScale = 1.55 / game.stage.width;
  game.sector.routes = null;
  game.hero = actor(Math.floor(game.sector.lanes * 0.625), 0);
  game.items = [];
  game.enemies = [];
  game.walls = [];
  buildRings(game, random);
}
function buildRings(game, rand) {
  function addRings(first, end) {
    for (let z = first; z < end; z++) {
      let row = patternRow(game, z);
      game.walls.push(row);
      let h = game.hero.x;
      if (z < 2) {
        row[h].b = false;
        row[h].r = false;
        row[h - 1].r = false;
      }
      if (z === 2) {
        row[h].b = true;
        row[h].r = false;
        row[h - 1].r = false;
        row[h + 1].b = false;
        row[h - 1].b = false;
      }
      if (!row.some((o) => !o.b)) row[h].b = false;
      let pill = z % 3 == 1 ? (z == 1 ? h : Math.floor(rand() * game.sector.lanes)) : -1;
      for (let x = 0; x < game.sector.lanes; x++)
        if (x == pill || rand() < 0.37)
          game.items.push({
            x,
            z,
            pill: x == pill,
          });
      if (z > 0) for (let x of encounterLanes(game, z)) game.enemies.push(actor(x, z));
    }
  }
  addRings(0, game.stage.rings + 28);
  if (!game.ui.menu) {
    game.enemies = game.enemies.filter((o) => o.z < game.stage.rings);
    game.items = game.items.filter((o) => o.z < game.stage.rings);
  }
  if (game.ui.menu) {
    game.enemies.push(actor(game.hero.x - 2, 0), actor(game.hero.x + 3, 1));
    game.items.push({
      x: game.hero.x + 2,
      z: 0,
      pill: true,
    });
  }
  // Use a separate seed so adding ammo does not change any existing maze.
  const supply = randomStream(game.sector.seed ^ 0x430face);
  function addSupplies(first, end) {
    for (let z = first + mod(3 - first, 5); z < end; z += 5) {
      let x = Math.floor(supply() * game.sector.lanes);
      // The first fork has two open entries. Put a weapon on one of them.
      if (z === 3 && !devourer(game)) x = game.hero.x + (x % 2 ? 1 : -1);
      for (let j = 0; j < 3; j++) {
        x = mod(x + (j ? Math.floor(game.sector.lanes / 3) : 0), game.sector.lanes);
        if (game.items.some((o) => o.x === x && o.z === z && o.pill))
          x = mod(x + 1, game.sector.lanes);
        game.items = game.items.filter((o) => o.z !== z || o.x !== x);
        // Keep a lightning bolt in every group. Rotate the weapon pair with depth.
        const group = (z - 3) / 5,
          slot = group === 0 ? mod(j + 1, 3) : mod(j + group + game.run.level, 3);
        const gun = mod(game.run.level + 2 * group + slot - 1, 3);
        game.items.push(
          devourer(game) || slot === 0
            ? {
                x,
                z,
                bolt: true,
              }
            : {
                x,
                z,
                gun,
              },
        );
      }
    }
  }
  addSupplies(0, game.stage.rings);
}
