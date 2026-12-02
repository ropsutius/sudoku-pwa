// Puzzle loading: the serverless puzzle service first, a locally generated puzzle as fallback.
import { generatePuzzle } from "./generator.js";

const PUZZLE_ENDPOINT = "api/puzzle";
const FETCH_TIMEOUT_MS = 6000;
const GRID_PATTERN = /^[0-9]{81}$/;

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
        if (!GRID_PATTERN.test(data.puzzle) || !GRID_PATTERN.test(data.solution)) {
            throw new Error("Puzzle service returned an unexpected format");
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
