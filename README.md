# Sudoku PWA

A responsive, installable Sudoku game built with vanilla HTML, CSS and JavaScript.

## Features

- **Three difficulty levels**: Easy, Medium and Hard
- **Fresh puzzles** from an external puzzle API, fetched through a small serverless proxy so the API key never reaches the browser
- **Local puzzle generator** as a fallback when the puzzle service is unreachable (offline, server down) – every generated puzzle has exactly one solution
- **Notes (pencil marks)**, **Clear** and **Undo** – placing a number removes that note from its row, column and box automatically
- **Correct numbers lock in**: once a placed number matches the solution it can't be cleared, changed or undone (Undo
  skips over it); wrong numbers stay editable
- **Haptic feedback**: a short buzz on every tap and a long one when a number breaks a rule; can be turned off in
  **Settings** (Android via the Vibration API, iOS 17.4+ via Safari's switch haptic)
- **Timer and best times**: the time shows under the difficulty while you play and pauses on the menu or when the
  app is in the background; the menu keeps the fastest finish for each difficulty. **Zen mode** in Settings hides the
  timer, and games finished in it don't count for best times
- **Finished numbers are disabled** on the number pad once all nine are placed
- **Progress is saved** automatically – a refresh or closed app picks up where you left off via **Continue**
- **Highlighting**: selected row/column, every cell with the same number, and rule conflicts in red. With a locked
  cell selected, tapping a number on the pad highlights that number everywhere instead
- **Win detection** with a completion screen, plus Menu / Continue / New Game flow
- **Keyboard controls** (see below)
- **Installable PWA** with an offline-capable app shell (service worker)
- **Mobile-first** layout: full-width board on phones, large number-pad targets within thumb reach, safe-area aware when installed, no double-tap zoom or pull-to-refresh while playing
- **In-app confirmation sheet** before discarding a game, and an **update notice** when a new version is deployed
  mid-game (on the menu the app switches to the new version straight away)
- **Phone Back button** returns from the game (or closes the confirmation sheet) instead of leaving the app; a reload
  mid-game stays in the game
- **Several tabs or windows** (e.g. the installed app and a browser tab) stay in sync instead of overwriting each
  other's saved game

## Project structure

| Path                      | Purpose                                                                   |
| ------------------------- | ------------------------------------------------------------------------- |
| `index.html`, `style.css` | Page markup and styles                                                    |
| `js/main.js`              | Entry point – holds the single game state and wires everything together   |
| `js/game.js`              | Pure game state and Sudoku rules (no DOM): moves, notes, undo, validation |
| `js/generator.js`         | Solver and unique-solution puzzle generator (no DOM)                      |
| `js/api.js`               | Loads a puzzle from the service, falls back to the generator              |
| `js/ui.js`                | DOM layer – builds the board once and renders it from state               |
| `js/storage.js`           | Saves the game in progress, settings and best times in `localStorage`     |
| `js/haptics.js`           | Short and long vibrations, and the on/off switch for them                 |
| `js/clock.js`             | Pausable game clock and time formatting (no DOM)                          |
| `test/`                   | Unit tests for the game logic, generator, storage and API function        |
| `api/puzzle.js`           | Vercel serverless function that calls the puzzle API with the secret key  |
| `service-worker.js`       | Caches the app shell; bump `CACHE_VERSION` when shell files change        |
| `manifest.json`, `icons/` | PWA metadata and icons                                                    |

## Setup

### Deploy (Vercel)

1. Import the repo into Vercel (no build step needed).
2. Add an environment variable `SUDOKU_API_KEY` with your puzzle API key.
3. Deploy. The game calls `api/puzzle?difficulty=easy|medium|hard`.

### Local development

Requires **Node 22.13+** (see `engines` in `package.json`). Run `npm ci` once to install the dev tools.

- **Full stack:** copy `.env.example` to `.env`, fill in `SUDOKU_API_KEY`, then run `npx vercel dev`.
- **Frontend only:** `python -m http.server 8123` and open http://localhost:8123. Without the API function the game generates puzzles locally. (ES modules need a server – opening `index.html` as a file won't work.)

`test.http` (VS Code REST Client) reads the key from `.env`, which is git-ignored. Never commit API keys.

### Checks

| Command                | What it does                             |
| ---------------------- | ---------------------------------------- |
| `npm test`             | Unit tests (Node's built-in test runner) |
| `npm run lint`         | ESLint                                   |
| `npm run format`       | Format everything with Prettier          |
| `npm run format:check` | Fail if anything isn't formatted         |
| `npm run check`        | All of the above checks – the same as CI |

GitHub Actions (`.github/workflows/ci.yml`) runs lint, the format check and the tests on every pull request and on
pushes to `main`.

### Protecting the puzzle API

`api/puzzle.js` only accepts `GET` and rejects browser requests coming from other websites, but scripts can still
call it directly and use up the upstream API quota. Add a rate limit in Vercel (available on the Hobby plan):

1. Vercel dashboard → the project → **Firewall** → **Configure** → **New Rule**.
2. **If** _Request Path_ _starts with_ `/api/puzzle`.
3. **Then** _Rate Limit_: fixed window, **20 requests per 60 seconds**, keyed by **IP address**, action **Deny**
   (responds with 429).
4. **Review Changes** → **Publish**.

Menu names can change – see Vercel's [WAF rate limiting docs](https://vercel.com/docs/vercel-waf/rate-limiting) if
they don't match. A player starts at most a few games a minute, so the limit never affects normal play; when it does trigger, the game
falls back to a locally generated puzzle.

## Keyboard controls

| Key                    | Action                                   |
| ---------------------- | ---------------------------------------- |
| Arrow keys             | Move the selection                       |
| 1–9                    | Enter a number (or a note in notes mode) |
| Backspace / Delete / 0 | Clear the cell                           |
| N                      | Toggle notes mode                        |
| Ctrl/⌘ + Z             | Undo                                     |
| Esc                    | Deselect                                 |

## Ideas for later

- Mistake counter, hints, long-press to enter a note, light theme
- Screen-reader labels for the board (VoiceOver / TalkBack)
- Keyboard and desktop polish: roving focus in the grid, focus handling in dialogs, wider layout
