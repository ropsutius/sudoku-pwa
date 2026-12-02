// Sudoku solver and unique-solution puzzle generator. Pure functions, no DOM.
import { CELL_COUNT, peersOf, isValidGrid } from "./game.js";

// Target number of given cells per difficulty. Generation removes clues while the
// solution stays unique, so a puzzle may end up with slightly more than the target.
export const CLUE_TARGETS = { easy: 40, medium: 32, hard: 26 };

function shuffle(items, rng) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

function candidates(grid, index) {
    let used = 0;
    for (const p of peersOf(index)) used |= 1 << grid[p];
    const result = [];
    for (let d = 1; d <= 9; d++) {
        if ((used & (1 << d)) === 0) result.push(d);
    }
    return result;
}

/**
 * Backtracking search (most-constrained cell first). Stops after `limit` solutions.
 * Returns the number of solutions found (capped at limit) and the first one.
 */
export function countSolutions(values, limit = 2, rng = null) {
    // Givens that already conflict can never be solved, but the search would only notice
    // after exploring a huge tree – reject them up front.
    if (!isValidGrid(values)) return { count: 0, solution: null };

    const grid = [...values];
    let count = 0;
    let first = null;

    const search = () => {
        let best = -1;
        let bestCandidates = null;
        for (let i = 0; i < CELL_COUNT; i++) {
            if (grid[i] !== 0) continue;
            const c = candidates(grid, i);
            if (c.length === 0) return; // dead end
            if (bestCandidates === null || c.length < bestCandidates.length) {
                best = i;
                bestCandidates = c;
                if (c.length === 1) break;
            }
        }
        if (best === -1) {
            count++;
            if (!first) first = [...grid];
            return;
        }
        if (rng) shuffle(bestCandidates, rng);
        for (const d of bestCandidates) {
            grid[best] = d;
            search();
            grid[best] = 0;
            if (count >= limit) return;
        }
    };

    search();
    return { count, solution: first };
}

/** Returns a solved grid (number[81]) or null if the puzzle has no solution. */
export function solve(values) {
    return countSolutions(values, 1).solution;
}

/** Generate a puzzle with exactly one solution. Returns 81-digit strings like the puzzle API. */
export function generatePuzzle(difficulty = "medium", rng = Math.random) {
    const target = CLUE_TARGETS[difficulty] ?? CLUE_TARGETS.medium;
    const { solution } = countSolutions(new Array(CELL_COUNT).fill(0), 1, rng);
    const puzzle = [...solution];
    let clues = CELL_COUNT;

    for (const i of shuffle([...Array(CELL_COUNT).keys()], rng)) {
        if (clues <= target) break;
        const removed = puzzle[i];
        puzzle[i] = 0;
        if (countSolutions(puzzle, 2).count === 1) {
            clues--;
        } else {
            puzzle[i] = removed;
        }
    }

    return { puzzle: puzzle.join(""), solution: solution.join("") };
}
