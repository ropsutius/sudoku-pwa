import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePuzzle, countSolutions, solve, CLUE_TARGETS } from "../js/generator.js";
import { parseGrid, isValidGrid } from "../js/game.js";

// Small deterministic PRNG (mulberry32) so failures are reproducible.
function seeded(seed) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

test("solve completes a known puzzle", () => {
    const puzzle = "090086375250400018087001000500020640069500207820009000038002094015094020000065031";
    const solution = "491286375256437918387951462573128649169543287824679153638712594715394826942865731";
    assert.equal(solve(parseGrid(puzzle)).join(""), solution);
});

test("solve returns null for an unsolvable grid", () => {
    const grid = new Array(81).fill(0);
    grid[0] = 1;
    grid[1] = 1; // two 1s in the same row
    assert.equal(solve(grid), null);
});

test("countSolutions finds multiple solutions for an empty grid", () => {
    assert.equal(countSolutions(new Array(81).fill(0), 2).count, 2);
});

for (const difficulty of Object.keys(CLUE_TARGETS)) {
    test(`generatePuzzle(${difficulty}) yields a unique, consistent puzzle`, () => {
        const rng = seeded(42);
        for (let n = 0; n < 3; n++) {
            const { puzzle, solution } = generatePuzzle(difficulty, rng);
            const p = parseGrid(puzzle);
            const s = parseGrid(solution);

            assert.ok(isValidGrid(s, true), "solution is a valid complete grid");
            p.forEach((v, i) => {
                if (v) assert.equal(v, s[i], "givens match the solution");
            });
            assert.equal(countSolutions(p, 2).count, 1, "exactly one solution");

            const clues = p.filter(v => v !== 0).length;
            assert.ok(clues >= CLUE_TARGETS[difficulty], `clue count ${clues}`);
        }
    });
}
