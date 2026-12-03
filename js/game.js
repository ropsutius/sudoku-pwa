// Pure game state and Sudoku rules. No DOM access, so everything here is unit-testable.
//
// State shape (treated as immutable – every action returns a new object, or the same object if nothing changed):
// {
//   difficulty: "easy" | "medium" | "hard",
//   solution:   number[81]          – 1-9
//   givens:     boolean[81]         – true for pre-filled cells
//   values:     number[81]          – 0 = empty
//   notes:      number[81]          – bitmask, bit d set = pencil mark d
//   history:    {values, notes}[]   – undo stack
//   selected:   number | null       – selected cell index (givens can be selected, not edited)
//   notesMode:  boolean
//   won:        boolean             – board is complete and valid; further edits are ignored
//   elapsed:    number              – milliseconds played so far (kept up to date by main.js's clock)
// }

export const CELL_COUNT = 81;

/** Undo steps kept; older ones are dropped so memory and saved games stay small. */
export const MAX_HISTORY = 200;

export const rowOf = i => Math.floor(i / 9);
export const colOf = i => i % 9;
export const boxOf = i => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

const PEERS = Array.from({ length: CELL_COUNT }, (_, i) => {
    const peers = [];
    for (let j = 0; j < CELL_COUNT; j++) {
        if (j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || boxOf(j) === boxOf(i))) {
            peers.push(j);
        }
    }
    return peers;
});

/** Indices of the 20 cells sharing a row, column or box with cell i. */
export const peersOf = i => PEERS[i];

const GRID_PATTERN = /^[0-9]{81}$/;

export function parseGrid(str) {
    if (typeof str !== "string" || !GRID_PATTERN.test(str)) {
        throw new Error("A grid must be a string of 81 digits");
    }
    return Array.from(str, Number);
}

export const hasNote = (mask, digit) => (mask & (1 << digit)) !== 0;

export function createGame({ puzzle, solution, difficulty = "medium" }) {
    const values = parseGrid(puzzle);
    return {
        difficulty,
        solution: parseGrid(solution),
        givens: values.map(v => v !== 0),
        values,
        notes: new Array(CELL_COUNT).fill(0),
        history: [],
        selected: null,
        notesMode: false,
        won: false,
        elapsed: 0
    };
}

const sameArray = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// Apply a board change, pushing the previous board onto the undo stack only if something changed.
function commit(state, values, notes) {
    if (sameArray(values, state.values) && sameArray(notes, state.notes)) return state;
    return {
        ...state,
        values,
        notes,
        history: [...state.history, { values: state.values, notes: state.notes }].slice(-MAX_HISTORY),
        won: isValidGrid(values, true)
    };
}

// Given cells and finished games are read-only.
const canEdit = (state, index) => !state.won && !state.givens[index];

export function selectCell(state, index) {
    if (state.selected === index) return state;
    return { ...state, selected: index };
}

/** Move the selection by a row/column offset, clamped to the board. Selects the top-left cell if nothing is selected. */
export function moveSelection(state, dRow, dCol) {
    if (state.selected === null) return selectCell(state, 0);
    const row = Math.min(8, Math.max(0, rowOf(state.selected) + dRow));
    const col = Math.min(8, Math.max(0, colOf(state.selected) + dCol));
    return selectCell(state, row * 9 + col);
}

export function toggleNotesMode(state) {
    return { ...state, notesMode: !state.notesMode };
}

export function setValue(state, index, digit) {
    if (!canEdit(state, index)) return state;
    const values = [...state.values];
    const notes = [...state.notes];
    values[index] = digit;
    notes[index] = 0;
    // The digit can no longer go anywhere else in this row, column or box – drop those pencil marks.
    if (digit !== 0) {
        const bit = ~(1 << digit);
        for (const p of PEERS[index]) notes[p] &= bit;
    }
    return commit(state, values, notes);
}

export function toggleNote(state, index, digit) {
    // Pencil marks only make sense on empty cells.
    if (!canEdit(state, index) || state.values[index] !== 0) return state;
    const notes = [...state.notes];
    notes[index] ^= 1 << digit;
    return commit(state, state.values, notes);
}

export function clearCell(state, index) {
    if (!canEdit(state, index)) return state;
    const values = [...state.values];
    const notes = [...state.notes];
    values[index] = 0;
    notes[index] = 0;
    return commit(state, values, notes);
}

/** How many times each digit appears on the board, indexed 1-9 (index 0 counts empty cells). */
export function digitCounts(values) {
    const counts = new Array(10).fill(0);
    for (const v of values) counts[v]++;
    return counts;
}

/** How many more of this digit can be placed (0 once all nine are on the board). */
export function remainingCount(state, digit) {
    return Math.max(0, 9 - digitCounts(state.values)[digit]);
}

/** Number-pad digit on the selected cell, honouring notes mode. Digits with all nine placed are disabled. */
export function enterDigit(state, digit) {
    if (state.selected === null || remainingCount(state, digit) === 0) return state;
    return state.notesMode ? toggleNote(state, state.selected, digit) : setValue(state, state.selected, digit);
}

export function clearSelected(state) {
    return state.selected === null ? state : clearCell(state, state.selected);
}

export function undo(state) {
    if (state.won || state.history.length === 0) return state;
    const previous = state.history[state.history.length - 1];
    return {
        ...state,
        values: previous.values,
        notes: previous.notes,
        history: state.history.slice(0, -1)
    };
}

/** True if no row, column or box contains a duplicate. With requireComplete, empty cells also fail. */
export function isValidGrid(values, requireComplete = false) {
    for (let i = 0; i < CELL_COUNT; i++) {
        const v = values[i];
        if (v === 0) {
            if (requireComplete) return false;
            continue;
        }
        for (const p of PEERS[i]) {
            if (p > i && values[p] === v) return false;
        }
    }
    return true;
}

export function isSolved(state) {
    return isValidGrid(state.values, true);
}

/** Indices of filled cells whose value also appears in their row, column or box. */
export function findConflicts(values) {
    const conflicts = new Set();
    for (let i = 0; i < CELL_COUNT; i++) {
        const v = values[i];
        if (v === 0) continue;
        for (const p of PEERS[i]) {
            if (values[p] === v) {
                conflicts.add(i);
                break;
            }
        }
    }
    return conflicts;
}

/**
 * True when going from prev to next placed a number that breaks a rule – it clashes with its row, column or box,
 * the same mistake the board shows in red. Notes and clearing a cell are never mistakes.
 */
export function isMistake(prev, next) {
    const i = next.selected;
    if (prev === next || i === null || prev.notesMode) return false;
    const value = next.values[i];
    return value !== 0 && value !== prev.values[i] && findConflicts(next.values).has(i);
}
