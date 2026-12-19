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

## Development and publishing

The editable game lives on the `main` branch. To try a change, edit the HTML file and reload it in the browser.

[Node.js](https://nodejs.org/) was used to assemble the single-file game and run browser checks through the Chrome DevTools Protocol. [Terser](https://terser.org/) minifies the JavaScript for the published version while preserving the library licence notice.

Git and the [GitHub CLI](https://cli.github.com/) manage the repository. GitHub Pages serves the minified `index.html` from the [gh-pages branch](https://github.com/eviltester/tunnel-maze-zoom/tree/gh-pages).

## Credits

Game Design 2026 - Alan Richardson - [https://eviltester.com](https://eviltester.com)

## Licence

Tunnel Maze Zoom is released under the [MIT Licence](LICENSE).

Kontra.js is copyright © 2015 Steven Lambert. Its MIT licence notice is included in the game file.
