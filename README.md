# DQ Tetris Game

A polished, self-contained browser Tetris clone built with plain HTML, CSS, and JavaScript.

## Files

- `index.html` — game layout and UI
- `styles.css` — responsive styling and visual polish
- `script.js` — gameplay loop, tetromino logic, scoring, controls, and rendering

## Features

- Falling tetrominoes with a 7-bag randomizer
- Keyboard controls for movement, soft drop, rotation, hard drop, and restart
- Touch-friendly on-screen controls for mobile and tablet play
- Line clearing with score, level, and speed progression
- Next piece preview
- Ghost piece landing preview for cleaner play
- Game over overlay with restart action
- Responsive card-based layout with readable instructions

## Local Run Instructions

You can open the game directly or serve it locally.

### Option 1: Open directly

1. Open `dq-tetris-game/index.html` in a browser.

### Option 2: Serve locally with Python

```bash
cd dq-tetris-game
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Controls

- `←` / `→` — move left or right
- `↓` — soft drop
- `↑` or `X` — rotate clockwise
- `Space` — hard drop
- `R` — restart

## Notes

- No build step or package manager is required.
- The game is fully client-side and uses no backend.
