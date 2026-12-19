import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45000,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    trace: 'retain-on-failure',
    viewport: { width: 960, height: 640 },
  },
  projects: [
    { name: 'offline', testMatch: '**/game.spec.js', metadata: { file: 'Tunnel Maze Zoom.html' } },
    { name: 'pages', testMatch: '**/game.spec.js', metadata: { file: 'dist/index.html' } },
    { name: 'scenarios', testMatch: '**/scenarios.spec.js' },
  ],
});
