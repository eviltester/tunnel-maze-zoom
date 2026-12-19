// This entry point replaces main.js only inside the browser test fixture.
// Advance Kontra's update/render callbacks explicitly, without wall-clock races.
import { createApp } from '../../src/app.js';
import { gameTick } from '../../src/simulation/loop.js';
import { render } from '../../src/platform/display.js';
import { play, complete } from '../../src/simulation/run.js';
import { ignite } from '../../src/presentation/launch.js';
import { installGenerator } from '../../src/simulation/generators.js';
import { drawGenerator } from '../../src/graphics/sprites.js';
const { game } = createApp();
game.audio.enabled = false;
window.scenario = {
  game,
  frame(dt = 1 / 60) {
    gameTick(game, dt);
    render(game);
  },
  start() {
    play(game);
    ignite(game);
  },
  complete() {
    complete(game);
  },
  drawGenerators() {
    for (let type = 0; type < 4; type++) {
      installGenerator(game, type, game.hero.x, 2);
      const generator = game.generators.at(-1);
      for (const state of [{ warning: true }, { flash: 1 }, { flash: 0, waves: 3 }]) {
        game.ctx.save();
        drawGenerator(game, Object.assign(generator, state));
        game.ctx.restore();
      }
    }
  },
};
