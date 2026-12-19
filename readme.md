# Tunnel Maze Zoom

[**Play Tunnel Maze Zoom in your browser**](https://eviltester.github.io/tunnel-maze-zoom/)

*If it moves... avoid or destroy. WARP!*

![Tunnel Maze Zoom gameplay in Sector 71, with the ship firing through a rainbow maze while a Devour Pill is active](screenshots/tunnel-maze-zoom.png)

Race through a rotating tunnel maze as the rim closes in behind you. Shoot patrolling aliens, use Devour Pills to eat them, and find a gap in the warp gate.

- **Arcade** has 100 fixed sectors across ten worlds. Each lap gets faster.
- **Devourer** uses the Arcade campaign with no guns. Dodge enemies or eat them, including Guardians.
- **Endless** generates each new sector from a time-based seed.

## Run it locally

Download [Tunnel Maze Zoom.html](./Tunnel%20Maze%20Zoom.html) and open it in a modern browser. The single file includes the game code, styles and library. It runs offline without a server, package installation or build step.

Use the arrow keys or WASD to move, Space to fire, Q to change weapons and P to pause. Gamepad and touch controls are also supported. Leave the title screen idle for 45 seconds to see the game demonstrate its rules.

## Tools and libraries

Built using **GPT-6.3 Astra - medium**.

| Technology | Role in the game |
| --- | --- |
| HTML, CSS and JavaScript | Game logic, procedural mazes, enemy behaviour, responsive menus and the heads-up display. |
| [Kontra.js](https://github.com/straker/kontra) | Initialises the canvas and runs the update and render loop. The library is embedded in the HTML with its MIT licence notice. |
| Canvas 2D and SVG | JavaScript projects the maze onto nested squares to create tunnel depth. Canvas draws the maze, enemies and effects. SVG supplies the title and interface icons. |
| Web Audio API | Generates sound effects and adjusts volume and stereo position as enemies and hazards move. |
| Gamepad, Pointer Events and Fullscreen APIs | Support controllers, touch, mouse input and fullscreen play. |
| Web Storage | Saves high scores, initials, best times and the warp preference locally in the browser. |

## Development

Use Node.js 24 and npm. From the repository root, run the following commands.

~~~sh
npm ci
npx playwright install chromium --only-shell
npm run check
~~~

On Linux, use `npx playwright install --with-deps chromium --only-shell` if Chromium needs system libraries.

Edit [src/](src/), run `npm run build` and reload the offline game. Commit the generated **Tunnel Maze Zoom.html** alongside source changes so people can still download and play it directly. [esbuild](https://esbuild.github.io/) bundles the JavaScript, styles and licence notices. It also creates a minified `dist/index.html` for the separate [GitHub Pages branch](https://github.com/eviltester/tunnel-maze-zoom/tree/gh-pages).

### Where to make changes

| Area | Responsibility |
| --- | --- |
| [app.js](src/app.js) and [state.js](src/state.js) | Create the game state, connect browser controls and configure the Kontra loop. |
| [core](src/core/) | Maze generation, campaign progression, movement, scoring, weapons and score validation. These modules run directly in Node. |
| [simulation](src/simulation/) | Advance the world each tick, resolve encounters and manage run transitions. |
| [graphics](src/graphics/) | Project the tunnel onto the canvas and draw actors, particles and warp effects. |
| [presentation](src/presentation/) | Menus, launch choices, HUD, attract scenes and results. |
| [platform](src/platform/) | Input devices, sound, display recovery and local storage. |
| [index.html](src/index.html) and [styles.css](src/styles.css) | Page structure and responsive layout. |

### Tests

- `npm test` runs [Vitest unit tests](tests/unit/) without a browser. The maze suite checks that a route exists from spawn through an open exit in every fixed Arcade sector.
- `npm run build && npm run test:e2e` runs [Playwright tests](tests/e2e/) in Chromium. Both packaged games run from local files. A separate test entry point advances game frames on demand for scenarios such as a display interruption, the Alien Nest and the end of a lap. This entry point stays out of the shipped game.
- `npm run check` runs ESLint, Prettier checks, the build and both suites. Use `npm run format` to apply formatting.

[GitHub Actions](.github/workflows/test.yml) runs these checks on pushes and pull requests, excluding pushes to the published Pages branch. It also rebuilds the offline file and checks for differences. For browser failures, download the trace artifact and open a trace with `npx playwright show-trace path/to/trace.zip`.

## Credits

Game Design 2026 - Alan Richardson - [https://eviltester.com](https://eviltester.com)

## Licence

Tunnel Maze Zoom is released under the [MIT Licence](LICENSE).

Kontra.js is copyright © 2015 Steven Lambert. Its MIT licence notice is included in the game file.
