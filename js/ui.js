// DOM layer: builds the board once and re-renders it from game state. Holds no game state itself.
import * as haptics from "./haptics.js";
import { formatTime } from "./clock.js";
import { CELL_COUNT, rowOf, colOf, hasNote, findConflicts, digitCounts } from "./game.js";

const $ = id => document.getElementById(id);

const elements = {
    mainMenu: $("mainMenu"),
    gameScreen: $("gameScreen"),
    startBtn: $("startBtn"),
    continueBtn: $("continueBtn"),
    difficulty: $("difficulty"),
    menuBtn: $("menuBtn"),
    difficultyLabel: $("difficultyLabel"),
    status: $("status"),
    grid: $("grid"),
    numberPad: $("numberPad"),
    undoBtn: $("undoBtn"),
    notesBtn: $("notesBtn"),
    winOverlay: $("winOverlay"),
    winDetail: $("winDetail"),
    winNewGameBtn: $("winNewGameBtn"),
    winMenuBtn: $("winMenuBtn"),
    confirmDialog: $("confirmDialog"),
    confirmMessage: $("confirmMessage"),
    confirmOkBtn: $("confirmOkBtn"),
    confirmCancelBtn: $("confirmCancelBtn"),
    updateToast: $("updateToast"),
    updateReloadBtn: $("updateReloadBtn"),
    updateDismissBtn: $("updateDismissBtn"),
    settingsBtn: $("settingsBtn"),
    gameSettingsBtn: $("gameSettingsBtn"),
    settingsDialog: $("settingsDialog"),
    settingsDoneBtn: $("settingsDoneBtn"),
    hapticsToggle: $("hapticsToggle"),
    hapticsNote: $("hapticsNote"),
    zenToggle: $("zenToggle"),
    timer: $("timer"),
    winTime: $("winTime"),
    bestTimes: { easy: $("bestEasy"), medium: $("bestMedium"), hard: $("bestHard") }
};

/** Elements whose tap gets a haptic tick. Disabled buttons don't fire clicks, so they stay silent. */
const TAPPABLE = "button, .cell, input[type=checkbox]";

const DIFFICULTY_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** Per-cell DOM references, indexed 0-80. */
const cells = [];

/** Digit pad buttons, indexed 1-9. */
const digitButtons = [];

function collectDigitButtons() {
    for (const btn of elements.numberPad.querySelectorAll(".pad-btn:not(.function)")) {
        digitButtons[Number(btn.dataset.value)] = btn;
    }
}

function buildGrid() {
    elements.grid.innerHTML = "";
    for (let i = 0; i < CELL_COUNT; i++) {
        const el = document.createElement("div");
        el.className = "cell";
        el.tabIndex = 0;
        el.dataset.index = String(i);

        const main = document.createElement("span");
        main.className = "main-value";

        const notesDiv = document.createElement("div");
        notesDiv.className = "notes";
        const noteSpans = [];
        for (let d = 1; d <= 9; d++) {
            const span = document.createElement("span");
            notesDiv.appendChild(span);
            noteSpans.push(span);
        }

        el.append(main, notesDiv);
        elements.grid.appendChild(el);
        cells.push({ el, main, noteSpans });
    }
}

const PAD_ACTIONS = {
    undo: { type: "undo" },
    notes: { type: "notes" },
    "": { type: "clear" }
};

const MOVES = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1]
};

/** Translate a keydown event into a game action, or null if the key isn't a game key. */
function keyToAction(event) {
    const { key } = event;
    const mod = event.ctrlKey || event.metaKey;

    if (mod && !event.altKey && key.toLowerCase() === "z") return { type: "undo" };
    if (mod || event.altKey) return null;

    if (/^[1-9]$/.test(key)) return { type: "digit", digit: Number(key) };
    if (key === "0" || key === "Backspace" || key === "Delete") return { type: "clear" };
    if (key === "n" || key === "N") return { type: "notes" };
    if (key === "Escape") return { type: "select", index: null };
    if (MOVES[key]) return { type: "move", dRow: MOVES[key][0], dCol: MOVES[key][1] };
    return null;
}

const isGameActive = () =>
    !elements.gameScreen.classList.contains("hidden") &&
    elements.winOverlay.classList.contains("hidden") &&
    elements.confirmDialog.classList.contains("hidden") &&
    elements.settingsDialog.classList.contains("hidden");

/**
 * Wire up DOM events. Handlers receive plain values, never DOM nodes:
 *   onNewGame()      – menu "New Game"
 *   onContinue()     – menu "Continue"
 *   onMenu()         – back to the menu (game bar or win overlay)
 *   onPlayAgain()    – win overlay "New Game"
 *   onAction(action) – a game action: { type: "select" | "move" | "digit" | "clear" | "undo" | "notes", ... }
 *   onSettings()     – a Settings button
 *   onSettingsDone() – Done, a tap on the backdrop or Esc in the settings sheet
 *   onHapticsChange(on) – the Vibration switch
 *   onZenChange(on)  – the Zen mode switch
 */
export function initUI({
    onNewGame,
    onContinue,
    onMenu,
    onPlayAgain,
    onAction,
    onSettings,
    onSettingsDone,
    onHapticsChange,
    onZenChange
}) {
    buildGrid();
    collectDigitButtons();

    // Every tap gets a short tick. Capture runs before the button's own handler, so a mistake buzz that handler
    // starts replaces the tick instead of being cut short by it.
    document.addEventListener(
        "click",
        event => {
            if (event.target instanceof Element && event.target.closest(TAPPABLE)) haptics.tap();
        },
        { capture: true }
    );

    elements.settingsBtn.addEventListener("click", onSettings);
    elements.gameSettingsBtn.addEventListener("click", onSettings);
    elements.settingsDoneBtn.addEventListener("click", onSettingsDone);
    elements.settingsDialog.addEventListener("click", event => {
        if (event.target === elements.settingsDialog) onSettingsDone();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && isSettingsOpen()) onSettingsDone();
    });
    elements.hapticsToggle.addEventListener("change", () => onHapticsChange(elements.hapticsToggle.checked));
    elements.zenToggle.addEventListener("change", () => onZenChange(elements.zenToggle.checked));

    elements.startBtn.addEventListener("click", onNewGame);
    elements.continueBtn.addEventListener("click", onContinue);
    elements.menuBtn.addEventListener("click", onMenu);
    elements.winMenuBtn.addEventListener("click", onMenu);
    elements.winNewGameBtn.addEventListener("click", onPlayAgain);

    elements.grid.addEventListener("click", event => {
        const cell = event.target.closest(".cell");
        if (cell) onAction({ type: "select", index: Number(cell.dataset.index) });
    });

    elements.numberPad.addEventListener("click", event => {
        const btn = event.target.closest(".pad-btn");
        if (!btn || btn.disabled) return;
        const value = btn.dataset.value;
        onAction(/^[1-9]$/.test(value) ? { type: "digit", digit: Number(value) } : PAD_ACTIONS[value]);
    });

    document.addEventListener("keydown", event => {
        if (!isGameActive()) return;
        if (event.target instanceof Element && event.target.closest("select, input, textarea")) return;
        const action = keyToAction(event);
        if (!action) return;
        event.preventDefault(); // stop arrows scrolling / Backspace navigating
        onAction(action);
    });
}

/** Closes the open confirm dialog as cancelled; null when no dialog is open. */
let cancelOpenDialog = null;

/** Cancel the open confirm dialog (e.g. on the phone's Back button). Returns false if none was open. */
export function dismissConfirm() {
    if (!cancelOpenDialog) return false;
    cancelOpenDialog();
    return true;
}

export function isConfirmOpen() {
    return cancelOpenDialog !== null;
}

/**
 * In-app replacement for window.confirm (a bottom sheet on phones).
 * Resolves true for OK, false for Cancel, a tap on the backdrop, Esc or dismissConfirm().
 */
export function confirm(message, { okLabel = "OK", cancelLabel = "Cancel" } = {}) {
    const { confirmDialog, confirmMessage, confirmOkBtn, confirmCancelBtn } = elements;
    confirmMessage.textContent = message;
    confirmOkBtn.textContent = okLabel;
    confirmCancelBtn.textContent = cancelLabel;
    confirmDialog.classList.remove("hidden");
    confirmCancelBtn.focus({ preventScroll: true });

    return new Promise(resolve => {
        const close = result => {
            cancelOpenDialog = null;
            confirmDialog.classList.add("hidden");
            confirmOkBtn.removeEventListener("click", onOk);
            confirmCancelBtn.removeEventListener("click", onCancel);
            confirmDialog.removeEventListener("click", onBackdrop);
            document.removeEventListener("keydown", onKey);
            resolve(result);
        };
        const onOk = () => close(true);
        const onCancel = () => close(false);
        const onBackdrop = event => {
            if (event.target === confirmDialog) close(false);
        };
        const onKey = event => {
            if (event.key === "Escape") close(false);
        };

        cancelOpenDialog = onCancel;
        confirmOkBtn.addEventListener("click", onOk);
        confirmCancelBtn.addEventListener("click", onCancel);
        confirmDialog.addEventListener("click", onBackdrop);
        document.addEventListener("keydown", onKey);
    });
}

/** Show the "new version available" toast; onReload runs when the user taps Reload. */
export function showUpdateToast(onReload) {
    elements.updateReloadBtn.onclick = onReload;
    elements.updateDismissBtn.onclick = () => elements.updateToast.classList.add("hidden");
    elements.updateToast.classList.remove("hidden");
}

export function isSettingsOpen() {
    return !elements.settingsDialog.classList.contains("hidden");
}

/** Open the settings sheet showing the current settings. */
export function showSettings({ haptics: hapticsOn, zen }, { hapticsSupported }) {
    elements.zenToggle.checked = zen;
    elements.hapticsToggle.checked = hapticsOn && hapticsSupported;
    elements.hapticsToggle.disabled = !hapticsSupported;
    elements.hapticsNote.textContent = hapticsSupported
        ? "A short buzz on every tap, a long one for a mistake"
        : "Not available on this device";
    elements.settingsDialog.classList.remove("hidden");
    elements.settingsDoneBtn.focus({ preventScroll: true });
}

export function hideSettings() {
    elements.settingsDialog.classList.add("hidden");
}

export function getDifficulty() {
    return elements.difficulty.value;
}

export function setDifficulty(difficulty) {
    elements.difficulty.value = difficulty;
}

export function showMenu({ canContinue, bestTimes }) {
    elements.continueBtn.classList.toggle("hidden", !canContinue);
    for (const [difficulty, el] of Object.entries(elements.bestTimes)) {
        const ms = bestTimes?.[difficulty] ?? null;
        el.textContent = ms === null ? "–" : formatTime(ms);
    }
    elements.gameScreen.classList.add("hidden");
    elements.mainMenu.classList.remove("hidden");
}

export function isGameScreenVisible() {
    return !elements.gameScreen.classList.contains("hidden");
}

export function showGameScreen() {
    elements.mainMenu.classList.add("hidden");
    elements.gameScreen.classList.remove("hidden");
}

export function setMenuEnabled(enabled) {
    elements.startBtn.disabled = !enabled;
    elements.continueBtn.disabled = !enabled;
    elements.winNewGameBtn.disabled = !enabled;
    // The game bar's Menu button stays usable, so a slow puzzle load never traps you on the loading screen.
}

export function setStatus(message, kind = "") {
    elements.status.textContent = message;
    elements.status.className = `status ${kind}`;
    elements.status.classList.toggle("hidden", !message);
}

/** Show the game timer at `ms`, or hide it with null (zen mode). */
export function setTimer(ms) {
    elements.timer.classList.toggle("hidden", ms === null);
    if (ms === null) return;
    const text = formatTime(ms);
    if (elements.timer.textContent !== text) elements.timer.textContent = text;
}

/** The finishing time on the win card (null hides it, e.g. in zen mode), flagged when it's a new best. */
export function setWinTime(ms, isBest = false) {
    elements.winTime.classList.toggle("hidden", ms === null);
    elements.winTime.classList.toggle("best", isBest);
    elements.winTime.textContent = ms === null ? "" : formatTime(ms);
}

/** Show or hide the board (hidden while a puzzle is loading). */
export function setBoardVisible(visible) {
    elements.grid.classList.toggle("hidden", !visible);
    if (!visible) elements.winOverlay.classList.add("hidden");
}

export function render(state) {
    const sel = state.selected;
    const selRow = sel === null ? -1 : rowOf(sel);
    const selCol = sel === null ? -1 : colOf(sel);
    // A digit picked on the pad (on a locked cell) wins over the selected cell's own number.
    const selValue = state.highlight ?? (sel === null ? 0 : state.values[sel]);
    const conflicts = findConflicts(state.values);

    cells.forEach(({ el, main, noteSpans }, i) => {
        const value = state.values[i];
        main.textContent = value ? String(value) : "";

        el.classList.toggle("fixed", state.givens[i]);
        el.classList.toggle("selected", i === sel);
        el.classList.toggle("row-highlight", i !== sel && rowOf(i) === selRow);
        el.classList.toggle("col-highlight", i !== sel && colOf(i) === selCol);
        el.classList.toggle("same-value", i !== sel && selValue !== 0 && value === selValue);
        el.classList.toggle("conflict", conflicts.has(i));

        const mask = value ? 0 : state.notes[i];
        noteSpans.forEach((span, k) => {
            span.textContent = hasNote(mask, k + 1) ? String(k + 1) : "";
        });
    });

    // Keep keyboard focus on the selected cell when the selection moves via arrow keys.
    if (
        sel !== null &&
        document.activeElement?.classList.contains("cell") &&
        document.activeElement !== cells[sel].el
    ) {
        cells[sel].el.focus();
    }

    const counts = digitCounts(state.values);
    for (let d = 1; d <= 9; d++) {
        digitButtons[d].disabled = state.won || counts[d] >= 9;
    }

    elements.difficultyLabel.textContent = DIFFICULTY_NAMES[state.difficulty] ?? "";
    elements.undoBtn.disabled = state.won || state.history.length === 0;
    elements.notesBtn.classList.toggle("active", state.notesMode);
    elements.notesBtn.setAttribute("aria-pressed", String(state.notesMode));

    elements.grid.classList.toggle("solved", state.won);
    elements.winDetail.textContent = `${DIFFICULTY_NAMES[state.difficulty] ?? ""} puzzle complete`;
    elements.winOverlay.classList.toggle("hidden", !state.won);
}
