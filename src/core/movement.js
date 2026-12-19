import { mod } from './math.js';

export function actor(x, z) {
  return {
    x,
    z,
    X: x,
    Z: z,
    p: 1,
    dir: 'w',
  };
}

export const dirs = {
  a: [-1, 0],
  d: [1, 0],
  w: [0, 1],
  s: [0, -1],
};

export function open(game, x, z, d) {
  let a = game.walls[z],
    i = mod(x, game.sector.lanes);
  if (!a) return false;
  return d == 'a'
    ? !a[mod(i - 1, game.sector.lanes)].r
    : d == 'd'
      ? !a[i].r
      : d == 'w'
        ? !a[i].b
        : z > 0 && !game.walls[z - 1][i].b;
}

export function step(o, d) {
  let [a, b] = dirs[d];
  o.X = o.x + a;
  o.Z = o.z + b;
  o.dir = d;
  o.p = 0;
}

export function move(game, o, s) {
  o.p = Math.min(1, o.p + s);
  if (o.p == 1) {
    o.X = o.x = mod(o.X, game.sector.lanes);
    o.z = o.Z;
  }
}

export function pos(o) {
  return [o.x + (o.X - o.x) * o.p, o.z + (o.Z - o.z) * o.p];
}

export function near(game, a, b) {
  let dx = Math.abs(a[0] - b[0]);
  return Math.min(dx, game.sector.lanes - dx) ** 2 + (a[1] - b[1]) ** 2 < 0.39;
}
