// Saves the game in progress to localStorage so a refresh or closed app can continue where it left off.
// serialize/deserialize are pure; the storage-touching functions never throw (private mode, quota, etc.).
import { CELL_COUNT, MAX_HISTORY, isValidGrid } from "./game.js";

export const STORAGE_KEY = "sudoku.savedGame";
const FORMAT_VERSION = 1;
const DIFFICULTIES = ["easy", "medium", "hard"];

export function serialize(state) {
    return JSON.stringify({
        version: FORMAT_VERSION,
        difficulty: state.difficulty,
        solution: state.solution,
        givens: state.givens,
        values: state.values,
        notes: state.notes,
        history: state.history,
        notesMode: state.notesMode
    });
}

const isDigitGrid = a =>
    Array.isArray(a) && a.length === CELL_COUNT && a.every(v => Number.isInteger(v) && v >= 0 && v <= 9);
const isNotesGrid = a =>
    Array.isArray(a) && a.length === CELL_COUNT && a.every(v => Number.isInteger(v) && v >= 0 && v <= 0x3fe);
const isBoolGrid = a => Array.isArray(a) && a.length === CELL_COUNT && a.every(v => typeof v === "boolean");

/** Rebuild a game state from saved JSON. Returns null for anything missing, outdated or tampered with. */
export function deserialize(json) {
    let data;
    try {
        data = JSON.parse(json);
    } catch {
        return null;
    }
    if (!data || data.version !== FORMAT_VERSION) return null;

    const { difficulty, solution, givens, values, notes, history, notesMode } = data;
    if (!DIFFICULTIES.includes(difficulty)) return null;
    if (!isDigitGrid(solution) || !isBoolGrid(givens) || !isDigitGrid(values) || !isNotesGrid(notes)) return null;
    if (!Array.isArray(history) || !history.every(h => h && isDigitGrid(h.values) && isNotesGrid(h.notes))) return null;
    // Givens must still be on the board, unchanged from the solution.
    if (!givens.every((g, i) => !g || (values[i] !== 0 && values[i] === solution[i]))) return null;

    return {
        difficulty,
        solution,
        givens,
        values,
        notes,
        history: history.slice(-MAX_HISTORY),
        selected: null,
        notesMode: notesMode === true,
        won: isValidGrid(values, true)
    };
}

function getStorage() {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null; // accessing localStorage can throw when site data is blocked
    }
}

export function saveGame(state, storage = getStorage()) {
    try {
        storage?.setItem(STORAGE_KEY, serialize(state));
    } catch (err) {
        console.warn("Could not save game:", err);
    }
}

/** The saved game, or null if there is none worth continuing (missing, invalid or already won). */
export function loadGame(storage = getStorage()) {
    try {
        const json = storage?.getItem(STORAGE_KEY);
        if (!json) return null;
        const state = deserialize(json);
        return state && !state.won ? state : null;
    } catch {
        return null;
    }
}

export function clearSavedGame(storage = getStorage()) {
    try {
        storage?.removeItem(STORAGE_KEY);
    } catch {
        // nothing to do
    }
}

// ---------- Settings ----------

export const SETTINGS_KEY = "sudoku.settings";
export const DEFAULT_SETTINGS = Object.freeze({ haptics: true });

/** The saved settings, with defaults for anything missing or invalid. Never throws. */
export function loadSettings(storage = getStorage()) {
    let data = null;
    try {
        data = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? "null");
    } catch {
        // corrupt or unreadable – fall back to the defaults
    }
    return {
        haptics: typeof data?.haptics === "boolean" ? data.haptics : DEFAULT_SETTINGS.haptics
    };
}

export function saveSettings(settings, storage = getStorage()) {
    try {
        storage?.setItem(SETTINGS_KEY, JSON.stringify({ haptics: Boolean(settings.haptics) }));
    } catch (err) {
        console.warn("Could not save settings:", err);
    }
}
