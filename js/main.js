// Entry point: owns the single game state and connects the UI, the game rules and puzzle loading.
import * as game from "./game.js";
import * as ui from "./ui.js";
import { loadPuzzle } from "./api.js";

let state = null;

function update(next) {
    if (next === state) return;
    state = next;
    ui.render(state);
}

async function startGame() {
    ui.setStartEnabled(false);
    ui.showGameScreen();
    ui.setBoardVisible(false);
    ui.setStatus("Loading puzzle…", "loading");

    const difficulty = ui.getDifficulty();
    const { puzzle, solution, source } = await loadPuzzle(difficulty);

    update(game.createGame({ puzzle, solution, difficulty }));
    ui.setBoardVisible(true);
    ui.setStatus(source === "local"
        ? "Couldn't reach the puzzle service – playing a locally generated puzzle."
        : "", source === "local" ? "notice" : "");
    ui.setStartEnabled(true);
}

function handlePad(action) {
    if (!state) return;
    if (action === "undo") return update(game.undo(state));
    if (action === "notes") return update(game.toggleNotesMode(state));
    if (action === "") return update(game.clearSelected(state));
    if (typeof action === "number") return update(game.enterDigit(state, action));
}

ui.initUI({
    onStart: startGame,
    onSelectCell: index => state && update(game.selectCell(state, index)),
    onPad: handlePad
});

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js")
        .catch(err => console.warn("Service worker registration failed:", err));
}
