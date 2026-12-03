# Sudoku PWA

A responsive, installable Sudoku game built with vanilla HTML, CSS and JavaScript.

## Features

- **Three difficulty levels**: Easy, Medium and Hard
- **Fresh puzzles** from an external puzzle API, fetched through a small serverless proxy so the API key never reaches the browser
- **Local puzzle generator** as a fallback when the puzzle service is unreachable (offline, server down) – every generated puzzle has exactly one solution
- **Notes (pencil marks)**, **Clear** and **Undo** – placing a number removes that note from its row, column and box automatically
- **Finished numbers are disabled** on the number pad once all nine are placed
- **Progress is saved** automatically – a refresh or closed app picks up where you left off via **Continue**
- **Highlighting**: selected row/column, every cell with the same number, and rule conflicts in red
- **Win detection** with a completion screen, plus Menu / Continue / New Game flow
- **Keyboard controls** (see below)
- **Installable PWA** with an offline-capable app shell (service worker)
- **Mobile-first** layout: full-width board on phones, large number-pad targets within thumb reach, safe-area aware when installed, no double-tap zoom or pull-to-refresh while playing
- **In-app confirmation sheet** before discarding a game, and an **update notice** when a new version is deployed

## Project structure

| Path                      | Purpose                                                                    |
| ------------------------- | -------------------------------------------------------------------------- |
| `index.html`, `style.css` | Page markup and styles                                                     |
| `js/main.js`              | Entry point – holds the single game state and wires everything together    |
| `js/game.js`              | Pure game state and Sudoku rules (no DOM): moves, notes, undo, validation  |
| `js/generator.js`         | Solver and unique-solution puzzle generator (no DOM)                       |
| `js/api.js`               | Loads a puzzle from the service, falls back to the generator               |
| `js/ui.js`                | DOM layer – builds the board once and renders it from state                |
| `js/storage.js`           | Saves/restores the game in progress via `localStorage` (validated on load) |
| `test/`                   | Unit tests for `game.js`, `generator.js` and `storage.js` (`npm test`)     |
| `api/puzzle.js`           | Vercel serverless function that calls the puzzle API with the secret key   |
| `service-worker.js`       | Caches the app shell; bump `CACHE_VERSION` when shell files change         |
| `manifest.json`, `icons/` | PWA metadata and icons                                                     |

## Setup

### Deploy (Vercel)

1. Import the repo into Vercel (no build step needed).
2. Add an environment variable `SUDOKU_API_KEY` with your puzzle API key.
3. Deploy. The game calls `api/puzzle?difficulty=easy|medium|hard`.

### Local development

- **Full stack:** copy `.env.example` to `.env`, fill in `SUDOKU_API_KEY`, then run `npx vercel dev`.
- **Frontend only:** `python -m http.server 8123` and open http://localhost:8123. Without the API function the game generates puzzles locally. (ES modules need a server – opening `index.html` as a file won't work.)
- **Tests:** `npm test` (Node 18+, no dependencies).

`test.http` (VS Code REST Client) reads the key from `.env`, which is git-ignored. Never commit API keys.

## Keyboard controls

| Key                    | Action                                   |
| ---------------------- | ---------------------------------------- |
| Arrow keys             | Move the selection                       |
| 1–9                    | Enter a number (or a note in notes mode) |
| Backspace / Delete / 0 | Clear the cell                           |
| N                      | Toggle notes mode                        |
| Ctrl/⌘ + Z             | Undo                                     |
| Esc                    | Deselect                                 |

## TODO

Accessibility pass, CSS cleanup, timer / mistake counter / hints, CI and linting.
