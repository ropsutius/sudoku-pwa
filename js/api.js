// Puzzle loading: the serverless puzzle service first, a locally generated puzzle as fallback.
import { generatePuzzle } from "./generator.js";
import { isValidGrid } from "./game.js";

const PUZZLE_ENDPOINT = "api/puzzle";
const FETCH_TIMEOUT_MS = 6000;
const GRID_PATTERN = /^[0-9]{81}$/;

/**
 * True when the puzzle can be won: the solution is a complete, rule-abiding grid and every given matches it.
 * Guards against a puzzle service sending givens that clash, which would make the game unwinnable.
 */
export function isPlayablePuzzle(puzzle, solution) {
    if (!GRID_PATTERN.test(puzzle) || !GRID_PATTERN.test(solution)) return false;
    const givens = Array.from(puzzle, Number);
    const answer = Array.from(solution, Number);
    return isValidGrid(answer, true) && givens.every((v, i) => v === 0 || v === answer[i]);
}

export async function fetchPuzzle(difficulty) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
        const response = await fetch(`${PUZZLE_ENDPOINT}?difficulty=${encodeURIComponent(difficulty)}`, {
            signal: controller.signal,
            cache: "no-store"
        });
        if (!response.ok) {
            throw new Error(`Puzzle service responded ${response.status}`);
        }
        const data = await response.json();
        if (!isPlayablePuzzle(data?.puzzle, data?.solution)) {
            throw new Error("Puzzle service returned an invalid puzzle");
        }
        return { puzzle: data.puzzle, solution: data.solution };
    } finally {
        clearTimeout(timer);
    }
}

/** Resolves to { puzzle, solution, source: "api" | "local" }. Never rejects. */
export async function loadPuzzle(difficulty) {
    try {
        return { ...(await fetchPuzzle(difficulty)), source: "api" };
    } catch (err) {
        console.warn("Puzzle service failed, generating a puzzle locally:", err);
        // Yield once so the loading state can paint before the (short) synchronous generation.
        await new Promise(resolve => setTimeout(resolve, 0));
        return { ...generatePuzzle(difficulty), source: "local" };
    }
}
