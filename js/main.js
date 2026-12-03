// Entry point: owns the single game state and connects the UI, the game rules and puzzle loading.
import * as game from "./game.js";
import * as ui from "./ui.js";
import { loadPuzzle } from "./api.js";
import { saveGame, loadGame, clearSavedGame } from "./storage.js";

let state = null;
let loading = false;

function update(next) {
    if (next === state) return;
    state = next;
    ui.render(state);
    // A finished game has nothing left to continue.
    if (state.won) clearSavedGame();
    else saveGame(state);
}

const gameInProgress = () => state !== null && !state.won;

function dispatch(action) {
    if (!state || loading) return;
    switch (action.type) {
        case "select": return update(game.selectCell(state, action.index));
        case "move": return update(game.moveSelection(state, action.dRow, action.dCol));
        case "digit": return update(game.enterDigit(state, action.digit));
        case "clear": return update(game.clearSelected(state));
        case "undo": return update(game.undo(state));
        case "notes": return update(game.toggleNotesMode(state));
    }
}

async function startGame(difficulty) {
    if (loading) return;
    loading = true;
    ui.setMenuEnabled(false);
    ui.showGameScreen();
    ui.setBoardVisible(false);
    ui.setStatus("Loading puzzle…", "loading");

    const { puzzle, solution, source } = await loadPuzzle(difficulty);

    update(game.createGame({ puzzle, solution, difficulty }));
    ui.setBoardVisible(true);
    ui.setStatus(source === "local"
        ? "Couldn't reach the puzzle service – playing a locally generated puzzle."
        : "", source === "local" ? "notice" : "");
    ui.setMenuEnabled(true);
    loading = false;
}

function confirmDiscard() {
    return !gameInProgress() || state.history.length === 0
        || window.confirm("Start a new game? Your current progress will be lost.");
}

ui.initUI({
    onNewGame: () => {
        if (confirmDiscard()) startGame(ui.getDifficulty());
    },
    onContinue: () => ui.showGameScreen(),
    onMenu: () => ui.showMenu({ canContinue: gameInProgress() }),
    onPlayAgain: () => startGame(state.difficulty),
    onAction: dispatch
});

// Pick up a game left unfinished in an earlier visit; the menu then offers Continue.
const saved = loadGame();
if (saved) {
    state = saved;
    ui.render(state);
    ui.setDifficulty(state.difficulty);
    ui.showMenu({ canContinue: true });
}

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js")
        .catch(err => console.warn("Service worker registration failed:", err));
}
