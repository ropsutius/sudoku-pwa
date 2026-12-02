// DOM layer: builds the board once and re-renders it from game state. Holds no game state itself.
import { CELL_COUNT, rowOf, colOf, hasNote } from "./game.js";

const $ = id => document.getElementById(id);

const elements = {
    mainMenu: $("mainMenu"),
    gameScreen: $("gameScreen"),
    startBtn: $("startBtn"),
    difficulty: $("difficulty"),
    status: $("status"),
    grid: $("grid"),
    numberPad: $("numberPad"),
    undoBtn: $("undoBtn"),
    notesBtn: $("notesBtn")
};

/** Per-cell DOM references, indexed 0-80. */
const cells = [];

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

/**
 * Wire up DOM events. Handlers receive plain values, never DOM nodes:
 *   onStart()             – Start Game pressed
 *   onSelectCell(index)   – a cell was clicked
 *   onPad(action)         – "undo" | "notes" | "clear" | digit 1-9
 */
export function initUI({ onStart, onSelectCell, onPad }) {
    buildGrid();

    elements.startBtn.addEventListener("click", onStart);

    elements.grid.addEventListener("click", event => {
        const cell = event.target.closest(".cell");
        if (cell) onSelectCell(Number(cell.dataset.index));
    });

    elements.numberPad.addEventListener("click", event => {
        const btn = event.target.closest(".pad-btn");
        if (!btn || btn.disabled) return;
        const value = btn.dataset.value;
        onPad(/^[1-9]$/.test(value) ? Number(value) : value);
    });
}

export function getDifficulty() {
    return elements.difficulty.value;
}

export function showGameScreen() {
    elements.mainMenu.classList.add("hidden");
    elements.gameScreen.classList.remove("hidden");
}

export function setStartEnabled(enabled) {
    elements.startBtn.disabled = !enabled;
}

export function setStatus(message, kind = "") {
    elements.status.textContent = message;
    elements.status.className = `status ${kind}`;
    elements.status.classList.toggle("hidden", !message);
}

/** Show or hide the board (hidden while a puzzle is loading). */
export function setBoardVisible(visible) {
    elements.grid.classList.toggle("hidden", !visible);
}

export function render(state) {
    const sel = state.selected;
    const selRow = sel === null ? -1 : rowOf(sel);
    const selCol = sel === null ? -1 : colOf(sel);

    cells.forEach(({ el, main, noteSpans }, i) => {
        const value = state.values[i];
        main.textContent = value ? String(value) : "";

        el.classList.toggle("fixed", state.givens[i]);
        el.classList.toggle("selected", i === sel);
        el.classList.toggle("row-highlight", i !== sel && rowOf(i) === selRow);
        el.classList.toggle("col-highlight", i !== sel && colOf(i) === selCol);

        const mask = value ? 0 : state.notes[i];
        noteSpans.forEach((span, k) => {
            span.textContent = hasNote(mask, k + 1) ? String(k + 1) : "";
        });
    });

    elements.undoBtn.disabled = state.history.length === 0;
    elements.notesBtn.classList.toggle("active", state.notesMode);
    elements.notesBtn.setAttribute("aria-pressed", String(state.notesMode));
}
