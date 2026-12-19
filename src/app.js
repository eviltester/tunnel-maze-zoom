import { createGame } from './state.js';
import { bindFullscreen, bindWarp, render, setupDisplay } from './platform/display.js';
import { setupSound } from './platform/audio.js';
import { bindLaunch } from './presentation/launch.js';
import { bindMenus, bindModes, choose } from './presentation/menu.js';
import { bindAudio, bindControls } from './platform/input.js';
import { bindWeapons } from './presentation/hud.js';
import { bindScores } from './presentation/results.js';
import { bindAttract } from './presentation/attract.js';
import { GameLoop } from 'kontra';
import { gameTick } from './simulation/loop.js';

export function createApp() {
  const game = createGame();
  setupDisplay(game);
  setupSound(game);
  bindLaunch(game);
  bindModes(game);
  bindAudio(game);
  bindFullscreen(game);
  bindMenus(game);
  bindWeapons(game);
  bindControls(game);
  bindScores(game);
  bindAttract(game);
  choose(game, 0);
  bindWarp(game);
  return {
    game,
    loop: GameLoop({
      update: gameTick.bind(null, game),
      render: render.bind(null, game),
      clearCanvas: false,
      blur: true,
    }),
  };
}
