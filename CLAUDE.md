# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris. Three files, no dependencies, no build step, no package.json: `index.html` (DOM/canvas structure), `style.css` (dark/retro arcade theme), `game.js` (all game logic, ~300 lines).

## Running / testing

There is no build, lint, or test tooling in this repo. To try changes, open `index.html` directly in a browser, or serve it locally:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
# or
npx serve .
```

There are no automated tests — verify changes by playing the game in a browser.

## Architecture (`game.js`)

- **Board model**: `board` is a `ROWS × COLS` matrix; each cell is `0` (empty) or a color index `1–7` identifying which piece locked there.
- **Pieces**: `PIECES` are square matrices. Rotation (`rotateCW`) is transpose + row-reverse, not a lookup table.
- **Collision** (`collide`): checks a shape against board bounds and existing locked cells.
- **Wall kicks** (`tryRotate`): on a colliding rotation, retries the shape shifted ±1 and ±2 columns before giving up on the rotation.
- **Game loop** (`loop`): driven by `requestAnimationFrame`; accumulates elapsed time in `dropAccum` and drops the piece one row once `dropInterval` is exceeded.
- **Line clear** (`clearLines`): scans bottom-to-top; full rows are removed and empty rows unshifted at the top.
- **Scoring**: `LINE_SCORES = [0, 100, 300, 500, 800]` multiplied by current level; hard drop adds 2 pts/row traveled, soft drop 1 pt/row.
- **Level/speed**: level increments every 10 cleared lines; `dropInterval = max(100, 1000 - (level - 1) * 90)` ms.
- **Ghost piece** (`ghostY`): projects the current piece straight down to its landing row, drawn at `globalAlpha = 0.2`.
- Game over is triggered from `spawn()` when a freshly spawned piece already collides with the board.

Tunable constants live at the top of `game.js`: `COLS`, `ROWS`, `BLOCK`, `COLORS`, `LINE_SCORES`, `dropInterval`. If `COLS`, `ROWS`, or `BLOCK` change, update the `width`/`height` attributes of `<canvas id="board">` in `index.html` to match (`COLS × BLOCK` and `ROWS × BLOCK`).
