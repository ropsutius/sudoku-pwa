import { test } from "node:test";
import assert from "node:assert/strict";
import * as game from "../js/game.js";

const PUZZLE = "090086375250400018087001000500020640069500207820009000038002094015094020000065031";
const SOLUTION = "491286375256437918387951462573128649169543287824679153638712594715394826942865731";
const EMPTY_CELL = 0;  // index 0 is empty in PUZZLE
const GIVEN_CELL = 1;  // index 1 is a given (9)

const newGame = () => game.createGame({ puzzle: PUZZLE, solution: SOLUTION, difficulty: "easy" });

test("peersOf returns the 20 row/column/box neighbours", () => {
    const peers = game.peersOf(40); // centre cell
    assert.equal(peers.length, 20);
    assert.ok(!peers.includes(40));
    assert.ok(peers.includes(36) && peers.includes(4) && peers.includes(30));
});

test("parseGrid rejects malformed input", () => {
    assert.throws(() => game.parseGrid("123"));
    assert.throws(() => game.parseGrid("x".repeat(81)));
    assert.equal(game.parseGrid(PUZZLE).length, 81);
});

test("createGame marks givens", () => {
    const s = newGame();
    assert.equal(s.givens[GIVEN_CELL], true);
    assert.equal(s.givens[EMPTY_CELL], false);
    assert.equal(s.history.length, 0);
});

test("given cells can be selected but not changed", () => {
    const s = game.selectCell(newGame(), GIVEN_CELL);
    assert.equal(s.selected, GIVEN_CELL);
    assert.equal(game.enterDigit(s, 1), s);
    assert.equal(game.clearSelected(s), s);
    assert.equal(game.toggleNote(s, GIVEN_CELL, 1), s);
});

test("moveSelection moves within the board and clamps at the edges", () => {
    let s = newGame();
    s = game.moveSelection(s, 1, 0);
    assert.equal(s.selected, 0, "first move with no selection picks the top-left cell");
    s = game.moveSelection(s, -1, -1);
    assert.equal(s.selected, 0, "clamped at the top-left corner");
    s = game.moveSelection(s, 1, 1);
    assert.equal(s.selected, 10);
    s = game.selectCell(s, 80);
    assert.equal(game.moveSelection(s, 1, 1), s, "clamped at the bottom-right corner");
});

test("findConflicts marks every cell in a clash", () => {
    const values = game.parseGrid(PUZZLE);
    assert.equal(game.findConflicts(values).size, 0);
    values[0] = 9; // index 1 already holds 9 in the same row
    assert.deepEqual([...game.findConflicts(values)].sort((a, b) => a - b), [0, 1]);
});

test("completing the board wins the game and locks it", () => {
    const solution = game.parseGrid(SOLUTION);
    let s = newGame();
    const empties = s.values.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0);
    for (const i of empties) {
        assert.equal(s.won, false);
        s = game.setValue(s, i, solution[i]);
    }
    assert.equal(s.won, true);
    assert.equal(game.clearCell(s, empties[0]), s, "no edits after winning");
    assert.equal(game.undo(s), s, "no undo after winning");
});

test("a full board with a mistake is not a win", () => {
    const solution = game.parseGrid(SOLUTION);
    let s = newGame();
    const empties = s.values.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0);
    for (const i of empties.slice(0, -1)) s = game.setValue(s, i, solution[i]);
    // Fill the last empty cell with a wrong digit.
    const last = empties[empties.length - 1];
    s = game.setValue(s, last, (solution[last] % 9) + 1);
    assert.equal(s.won, false);
    assert.ok(game.findConflicts(s.values).has(last));
});

test("entering a digit sets the value, clears notes and records history", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.toggleNotesMode(s);
    s = game.enterDigit(s, 3);
    assert.ok(game.hasNote(s.notes[EMPTY_CELL], 3));
    s = game.toggleNotesMode(s);
    s = game.enterDigit(s, 4);
    assert.equal(s.values[EMPTY_CELL], 4);
    assert.equal(s.notes[EMPTY_CELL], 0);
    assert.equal(s.history.length, 2);
});

test("no-op actions do not add undo history", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    assert.equal(game.clearSelected(s), s, "clearing an empty cell is a no-op");
    s = game.enterDigit(s, 4);
    assert.equal(game.enterDigit(s, 4), s, "re-entering the same digit is a no-op");
});

test("notes cannot be added to a filled cell", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, 4);
    s = game.toggleNotesMode(s);
    assert.equal(game.enterDigit(s, 5), s);
});

test("undo restores the previous board", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, 4);
    s = game.enterDigit(s, 7);
    s = game.undo(s);
    assert.equal(s.values[EMPTY_CELL], 4);
    s = game.undo(s);
    assert.equal(s.values[EMPTY_CELL], 0);
    assert.equal(game.undo(s), s, "undo with empty history is a no-op");
});

test("actions without a selected cell are no-ops", () => {
    const s = newGame();
    assert.equal(game.enterDigit(s, 1), s);
    assert.equal(game.clearSelected(s), s);
});

test("isValidGrid detects duplicates and incompleteness", () => {
    assert.ok(game.isValidGrid(game.parseGrid(PUZZLE)));
    assert.ok(!game.isValidGrid(game.parseGrid(PUZZLE), true));
    assert.ok(game.isValidGrid(game.parseGrid(SOLUTION), true));

    const dup = game.parseGrid(PUZZLE);
    dup[0] = 9; // row 0 already has a 9 at index 1
    assert.ok(!game.isValidGrid(dup));
});

test("isSolved is true once the board matches a valid complete grid", () => {
    const s = { ...newGame(), values: game.parseGrid(SOLUTION) };
    assert.ok(game.isSolved(s));
    assert.ok(!game.isSolved(newGame()));
});
