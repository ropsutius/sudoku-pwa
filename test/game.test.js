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

test("given cells cannot be selected or changed", () => {
    const s = newGame();
    assert.equal(game.selectCell(s, GIVEN_CELL), s);
    assert.equal(game.setValue(s, GIVEN_CELL, 1), s);
    assert.equal(game.clearCell(s, GIVEN_CELL), s);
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
