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
//   selected:   number | null       – selected cell index
//   notesMode:  boolean
// }

export const CELL_COUNT = 81;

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
        notesMode: false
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
        history: [...state.history, { values: state.values, notes: state.notes }]
    };
}

export function selectCell(state, index) {
    if (index === null) return state.selected === null ? state : { ...state, selected: null };
    if (state.givens[index] || state.selected === index) return state;
    return { ...state, selected: index };
}

export function toggleNotesMode(state) {
    return { ...state, notesMode: !state.notesMode };
}

export function setValue(state, index, digit) {
    if (state.givens[index]) return state;
    const values = [...state.values];
    const notes = [...state.notes];
    values[index] = digit;
    notes[index] = 0;
    return commit(state, values, notes);
}

export function toggleNote(state, index, digit) {
    // Pencil marks only make sense on empty cells.
    if (state.givens[index] || state.values[index] !== 0) return state;
    const notes = [...state.notes];
    notes[index] ^= 1 << digit;
    return commit(state, state.values, notes);
}

export function clearCell(state, index) {
    if (state.givens[index]) return state;
    const values = [...state.values];
    const notes = [...state.notes];
    values[index] = 0;
    notes[index] = 0;
    return commit(state, values, notes);
}

/** Number-pad digit on the selected cell, honouring notes mode. */
export function enterDigit(state, digit) {
    if (state.selected === null) return state;
    return state.notesMode
        ? toggleNote(state, state.selected, digit)
        : setValue(state, state.selected, digit);
}

export function clearSelected(state) {
    return state.selected === null ? state : clearCell(state, state.selected);
}

export function undo(state) {
    if (state.history.length === 0) return state;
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
