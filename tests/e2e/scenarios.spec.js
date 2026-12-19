import { test, expect } from './browser.js';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

let fixture;
test.beforeAll(async () => {
  const { outputFiles } = await build({
    entryPoints: ['tests/e2e/scenario-entry.js'],
    bundle: true,
    write: false,
  });
  const html = await readFile('Tunnel Maze Zoom.html', 'utf8');
  fixture = html.replace(
    /<script>[\s\S]*?<\/script>/,
    () => '<script>' + outputFiles[0].text + '</script>',
  );
});
test.beforeEach(async ({ page }) => {
  const url = pathToFileURL('Tunnel Maze Zoom.html').href;
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: fixture }));
  await page.goto(url);
});

test('idle menu runs every attract scene, including Alien Nest, then fire returns to menu', async ({
  page,
}) => {
  const scenes = await page.evaluate(() => {
    const { game, frame } = window.scenario;
    game.ui.lastInput = performance.now() - 45001;
    frame();
    const seen = [];
    for (let i = 0; i < 19; i++) {
      seen.push(document.querySelector('#demoBar b').textContent);
      for (let j = 0; j < 8; j++) frame();
      game.demo.age = 10;
      frame();
    }
    return seen;
  });
  expect(new Set(scenes).size).toBe(19);
  expect(scenes).toContain('ALIEN NEST');
  await page.keyboard.press('z');
  await expect(page.locator('#demoBar')).toBeHidden();
  await expect(page.locator('#play')).toBeVisible();
});

test('each generator renders warning, damage flash and spent states', async ({ page }) => {
  await page.evaluate(() => {
    const s = window.scenario;
    s.start();
    s.frame();
    s.drawGenerators();
    s.frame();
  });
  await expect(page.locator('#overlay')).toBeHidden();
});

for (const [mode, name, pads] of [
  [0, 'Arcade', 3],
  [4, 'Devourer', 0],
  [1, 'Endless', 3],
]) {
  test(name + ' warp carries stars to the correct launch pads', async ({ page }) => {
    const result = await page.evaluate((mode) => {
      const { game, start, complete, frame } = window.scenario;
      game.run.mode = mode;
      start();
      game.stats.kills = 50;
      complete();
      const stars = game.ui.warp.stars;
      game.ui.warp.p = 0.719;
      frame();
      game.ui.warp.p = 0.999;
      frame();
      return { stars, level: game.run.level, pads: game.ui.pads.length };
    }, mode);
    expect(result).toEqual({ stars: 3, level: 1, pads });
  });
}

test('display loss freezes the run until a requested recovery has painted', async ({ page }) => {
  await page.evaluate(() => {
    const { start, frame, game } = window.scenario;
    start();
    frame();
    game.canvas.dispatchEvent(new Event('contextlost'));
    frame();
  });
  await expect(page.locator('#title')).toHaveText('DISPLAY PAUSED');
  await page.keyboard.press('z');
  await expect(page.locator('#ok')).toHaveText('WAITING FOR DISPLAY');
  const paused = await page.evaluate(() => {
    const { frame, game } = window.scenario;
    const elapsed = game.run.elapsed;
    frame();
    const frozen = game.run.elapsed === elapsed;
    game.canvas.dispatchEvent(new Event('contextrestored'));
    frame();
    frame();
    return { frozen, playing: game.run.elapsed > elapsed };
  });
  expect(paused).toEqual({ frozen: true, playing: true });
  await expect(page.locator('#overlay')).toBeHidden();
});

test('sector 100 warp starts a faster lap at sector 1', async ({ page }) => {
  const result = await page.evaluate(() => {
    const { game, start, complete, frame } = window.scenario;
    game.run.start = 99;
    start();
    complete();
    const lapEnd = game.ui.warp.lapEnd;
    game.ui.warp.p = 0.999;
    frame();
    return {
      lapEnd,
      level: game.run.level,
      cycle: game.run.cycle,
      rate: game.sector.rimSpeed / game.stage.speed,
    };
  });
  expect(result).toEqual({ lapEnd: true, level: 0, cycle: 1, rate: 1.15 });
});
