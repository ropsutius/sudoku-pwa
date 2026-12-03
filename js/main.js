// Entry point: owns the single game state and connects the UI, the game rules and puzzle loading.
import * as game from "./game.js";
import * as ui from "./ui.js";
import { loadPuzzle } from "./api.js";
import * as haptics from "./haptics.js";
import { createClock } from "./clock.js";
import {
    saveGame,
    loadGame,
    clearSavedGame,
    STORAGE_KEY,
    loadSettings,
    saveSettings,
    SETTINGS_KEY,
    loadBestTimes,
    recordBestTime,
    BEST_TIMES_KEY
} from "./storage.js";

let state = null;
let loading = false;
let settings = loadSettings();
haptics.setEnabled(settings.haptics);

// The clock holds the current game's time; state.elapsed is a snapshot of it, refreshed whenever the game is saved.
const clock = createClock();
let tick = null;

const gameInProgress = () => state !== null && !state.won;

const withTime = s => ({ ...s, elapsed: Math.round(clock.elapsed) });

function update(next) {
    if (next === state) return;
    const justWon = next.won && !state?.won;
    state = withTime(next);
    ui.render(state);
    if (justWon) finishGame();
    // A finished game has nothing left to continue.
    if (state.won) clearSavedGame();
    else saveGame(state);
}

/** Save the time played so far (leaving the game, hiding the app). */
function saveTime() {
    if (!gameInProgress() || loading) return;
    state = withTime(state);
    saveGame(state);
}

/** Run the clock only while a game is actually on screen: not on the menu, while loading or with the app hidden. */
function syncClock() {
    const run = gameInProgress() && !loading && ui.isGameScreenVisible() && document.visibilityState === "visible";
    if (run && !clock.running) {
        clock.start();
        tick = setInterval(showTime, 250);
    } else if (!run && clock.running) {
        clock.stop();
        clearInterval(tick);
        saveTime();
    }
    showTime();
}

function showTime() {
    ui.setTimer(settings.zen ? null : clock.elapsed);
}

function finishGame() {
    syncClock(); // stops the clock
    const timed = !settings.zen;
    const isBest = timed && recordBestTime(state.difficulty, state.elapsed);
    ui.setWinTime(timed ? state.elapsed : null, isBest);
}

// Phone Back button (and the iOS back swipe). The menu is the bottom of the app's history; the game screen and
// the confirm dialog add one entry on top of it, so Back removes that entry and lands on the menu instead of
// closing the app. The in-app Menu button goes through history too, so the two never get out of step.
const hasBackEntry = () => history.state?.sudoku === "back";

function addBackEntry() {
    if (!hasBackEntry()) history.pushState({ sudoku: "back" }, "");
}

function showMenu() {
    ui.showMenu({ canContinue: gameInProgress(), bestTimes: loadBestTimes() });
    syncClock();
}

/** The in-app Menu buttons: step back through history like the phone's Back button does. */
function goToMenu() {
    if (hasBackEntry()) history.back();
    else showMenu();
}

function showGame() {
    ui.showGameScreen();
    addBackEntry();
    syncClock();
}

// The settings sheet sits on top of either screen with its own history entry, so Back closes just the sheet.
function openSettings() {
    history.pushState({ sudoku: "settings" }, "");
    ui.showSettings(settings, { hapticsSupported: haptics.isSupported() });
}

function closeSettings() {
    if (history.state?.sudoku === "settings") history.back();
    else ui.hideSettings();
}

function setHaptics(on) {
    settings = { ...settings, haptics: on };
    saveSettings(settings);
    haptics.setEnabled(on);
    if (on) haptics.tap(); // let you feel that it's back on
}

function setZen(on) {
    settings = { ...settings, zen: on };
    saveSettings(settings);
    showTime();
}

window.addEventListener("popstate", () => {
    if (ui.isSettingsOpen()) return ui.hideSettings();
    if (ui.dismissConfirm()) return;
    if (ui.isGameScreenVisible()) showMenu();
});

function dispatch(action) {
    if (!state || loading) return;
    switch (action.type) {
        case "select":
            return update(game.selectCell(state, action.index));
        case "move":
            return update(game.moveSelection(state, action.dRow, action.dCol));
        case "digit": {
            const next = game.enterDigit(state, action.digit);
            if (game.isMistake(state, next)) haptics.mistake();
            return update(next);
        }
        case "clear":
            return update(game.clearSelected(state));
        case "undo":
            return update(game.undo(state));
        case "notes":
            return update(game.toggleNotesMode(state));
    }
}

async function startGame(difficulty) {
    if (loading) return;
    loading = true;
    ui.setMenuEnabled(false);
    showGame();
    ui.setBoardVisible(false);
    ui.setStatus("Loading puzzle…", "loading");

    const { puzzle, solution, source } = await loadPuzzle(difficulty);

    clock.reset(0);
    update(game.createGame({ puzzle, solution, difficulty }));
    ui.setBoardVisible(true);
    ui.setStatus(
        source === "local" ? "Couldn't reach the puzzle service – playing a locally generated puzzle." : "",
        source === "local" ? "notice" : ""
    );
    ui.setMenuEnabled(true);
    loading = false;
    // Back was pressed while loading: the new game is now the one to continue.
    if (!ui.isGameScreenVisible()) showMenu();
    syncClock();
}

async function confirmDiscard() {
    if (!gameInProgress() || state.history.length === 0) return true;
    addBackEntry();
    const ok = await ui.confirm("Start a new game? Your current progress will be lost.", { okLabel: "New game" });
    // Closed with Cancel: remove the dialog's history entry. (Back already removed it; OK hands it to the game.)
    if (!ok && hasBackEntry()) history.back();
    return ok;
}

ui.initUI({
    onNewGame: async () => {
        if (await confirmDiscard()) startGame(ui.getDifficulty());
    },
    onContinue: showGame,
    onMenu: goToMenu,
    onPlayAgain: () => startGame(state.difficulty),
    onAction: dispatch,
    onSettings: openSettings,
    onSettingsDone: closeSettings,
    onHapticsChange: setHaptics,
    onZenChange: setZen
});

// Leaving the app (switching apps, locking the phone, closing the tab) pauses the clock and saves the time.
document.addEventListener("visibilitychange", syncClock);
// (Only the tab that is counting saves, so a background tab never overwrites the playing one's time.)
window.addEventListener("pagehide", () => {
    if (clock.running) saveTime();
});

// Another tab or window (say the installed app and a browser tab) saved or finished the game: switch to its version,
// so this one can't overwrite newer moves with an older board. (Only other tabs get this event, never the writer.)
window.addEventListener("storage", event => {
    if (event.key === SETTINGS_KEY || event.key === null) {
        settings = loadSettings();
        haptics.setEnabled(settings.haptics);
        showTime();
    }
    if (event.key === BEST_TIMES_KEY && !ui.isGameScreenVisible()) showMenu();
    if ((event.key !== STORAGE_KEY && event.key !== null) || loading) return;
    const saved = loadGame();
    if (saved) {
        state = saved;
        clock.reset(saved.elapsed);
        ui.render(state);
        ui.setDifficulty(state.difficulty);
    } else if (gameInProgress()) {
        // Won or replaced elsewhere – there's no game left to continue here.
        state = null;
        ui.dismissConfirm(); // cancelling removes the dialog's own history entry
        if (ui.isGameScreenVisible()) goToMenu();
    }
    if (!ui.isGameScreenVisible()) showMenu();
});

// Pick up a game left unfinished in an earlier visit; the menu then offers Continue.
const saved = loadGame();
if (saved) {
    state = saved;
    clock.reset(saved.elapsed);
    ui.render(state);
    ui.setDifficulty(state.difficulty);
}
if (hasBackEntry() && gameInProgress()) {
    // Reloaded in the middle of a game: stay in it.
    ui.showGameScreen();
    syncClock();
} else {
    if (hasBackEntry()) history.replaceState(null, "");
    showMenu();
}

if ("serviceWorker" in navigator) {
    // A page already controlled by a worker that gets a new one means a new version was deployed.
    // (The worker skips waiting, so this fires as soon as the update is installed – usually a moment after launch,
    // since the cached old version opens first.) On the menu nothing is lost, so switch straight to the new version;
    // mid-game, offer it instead of interrupting. A reload keeps the game screen either way.
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController) return;
        if (!ui.isGameScreenVisible() && !ui.isConfirmOpen() && !loading) window.location.reload();
        else ui.showUpdateToast(() => window.location.reload());
    });

    navigator.serviceWorker
        .register("service-worker.js")
        .then(registration => {
            // Installed apps can stay open for days – check for updates whenever they come back to the foreground.
            document.addEventListener("visibilitychange", () => {
                if (document.visibilityState === "visible") registration.update().catch(() => {});
            });
        })
        .catch(err => console.warn("Service worker registration failed:", err));
}
