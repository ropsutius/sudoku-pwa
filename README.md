# Sudoku PWA

A responsive, installable Sudoku game built with vanilla HTML, CSS and JavaScript.

## Features
- **Three difficulty levels**: Easy, Medium and Hard
- **Fresh puzzles** from an external puzzle API, fetched through a small serverless proxy so the API key never reaches the browser
- **Built-in fallback puzzles** when the puzzle service is unreachable (offline, server down)
- **Notes (pencil marks)**, **Clear** and **Undo**
- **Row/column highlighting** for the selected cell
- **Installable PWA** with an offline-capable app shell (service worker)
- **Mobile-friendly** layout

## Project structure
| Path | Purpose |
| --- | --- |
| `index.html`, `style.css`, `app.js` | The game UI and logic |
| `fallback-puzzles.js` | Built-in puzzles (each verified to have a unique solution) |
| `api/puzzle.js` | Vercel serverless function that calls the puzzle API with the secret key |
| `service-worker.js` | Caches the app shell; bump `CACHE_VERSION` when shell files change |
| `manifest.json`, `icons/` | PWA metadata and icons |

## Setup

### Deploy (Vercel)
1. Import the repo into Vercel (no build step needed).
2. Add an environment variable `SUDOKU_API_KEY` with your puzzle API key.
3. Deploy. The game calls `api/puzzle?difficulty=easy|medium|hard`.

### Local development
- **Full stack:** copy `.env.example` to `.env`, fill in `SUDOKU_API_KEY`, then run `npx vercel dev`.
- **Frontend only:** `python -m http.server 8123` and open http://localhost:8123. Without the API function the game uses the built-in puzzles.

`test.http` (VS Code REST Client) reads the key from `.env`, which is git-ignored. Never commit API keys.

## TODO
See the roadmap: win condition, conflict highlighting, keyboard controls, saving progress, auto-removing notes, disabling completed numbers.
