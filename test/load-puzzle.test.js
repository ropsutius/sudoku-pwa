// Tests for js/api.js – the browser side of puzzle loading (the serverless function is tested in api.test.js).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { isPlayablePuzzle, loadPuzzle } from "../js/api.js";
import { generatePuzzle } from "../js/generator.js";

const realFetch = globalThis.fetch;
const realWarn = console.warn;
afterEach(() => {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
});

const { puzzle: P, solution: S } = generatePuzzle("easy");

function mockFetch(body, ok = true) {
    globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

test("a puzzle whose givens match a valid solution is playable", () => {
    assert.equal(isPlayablePuzzle(P, S), true);
});

test("clashing givens, a broken solution or bad formats are rejected", () => {
    const firstGiven = P.search(/[1-9]/);
    const wrongDigit = (Number(P[firstGiven]) % 9) + 1;
    const clashing = P.slice(0, firstGiven) + wrongDigit + P.slice(firstGiven + 1);
    assert.equal(isPlayablePuzzle(clashing, S), false);

    // Swapping the first two cells of a solved grid keeps the row valid but breaks both columns.
    const brokenSolution = S[1] + S[0] + S.slice(2);
    assert.equal(isPlayablePuzzle("0".repeat(81), brokenSolution), false);

    assert.equal(isPlayablePuzzle(P.slice(1), S), false);
    assert.equal(isPlayablePuzzle(P, undefined), false);
    assert.equal(isPlayablePuzzle(null, S), false);
});

test("loadPuzzle uses a valid puzzle from the service", async () => {
    mockFetch({ difficulty: "easy", puzzle: P, solution: S });
    const result = await loadPuzzle("easy");
    assert.equal(result.source, "api");
    assert.equal(result.puzzle, P);
});

test("loadPuzzle falls back to a local puzzle when the service sends an unplayable one", async () => {
    console.warn = () => {};
    const clashing = "1".repeat(81);
    mockFetch({ difficulty: "easy", puzzle: clashing, solution: S });
    const result = await loadPuzzle("easy");
    assert.equal(result.source, "local");
    assert.equal(isPlayablePuzzle(result.puzzle, result.solution), true);
});

test("loadPuzzle falls back when the service fails", async () => {
    console.warn = () => {};
    mockFetch({ error: "boom" }, false);
    assert.equal((await loadPuzzle("easy")).source, "local");
});
