import { test } from "node:test";
import assert from "node:assert/strict";
import * as game from "../js/game.js";

const PUZZLE = "090086375250400018087001000500020640069500207820009000038002094015094020000065031";
const SOLUTION = "491286375256437918387951462573128649169543287824679153638712594715394826942865731";
const EMPTY_CELL = 0; // index 0 is empty in PUZZLE
const GIVEN_CELL = 1; // index 1 is a given (9)
const RIGHT = 4; // the solution digit for EMPTY_CELL – placing it locks the cell
const WRONG = 1; // a wrong digit for EMPTY_CELL that clashes with nothing, so it stays editable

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
    assert.equal(game.enterDigit(s, 1).values, s.values);
    assert.equal(game.clearSelected(s), s);
    assert.equal(game.toggleNote(s, GIVEN_CELL, 1), s);
});

test("a correct digit locks its cell; a wrong one stays editable", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, WRONG);
    assert.equal(game.isLocked(s, EMPTY_CELL), false);
    s = game.enterDigit(s, RIGHT);
    assert.equal(game.isLocked(s, EMPTY_CELL), true);

    assert.equal(game.clearSelected(s), s, "can't be cleared");
    assert.equal(game.enterDigit(s, 7).values, s.values, "can't be overwritten");
    assert.equal(game.enterDigit(game.toggleNotesMode(s), 7).notes, s.notes, "can't take notes");
    assert.equal(game.isLocked(s, GIVEN_CELL), true, "givens are locked too");
});

test("undo keeps correct digits and undoes everything else", () => {
    // Cell 3 is an empty peer of cell 0 (same row); 78 shares no unit with 0.
    let s = newGame();
    s = game.toggleNotesMode(s);
    s = game.toggleNote(s, 3, RIGHT);
    s = game.toggleNotesMode(s);
    s = game.selectCell(s, 78);
    s = game.enterDigit(s, 9); // wrong digit for cell 78
    s = game.selectCell(s, EMPTY_CELL);
    s = game.enterDigit(s, RIGHT); // correct: locks cell 0 and drops note 4 from cell 3
    s = game.selectCell(s, 78);
    s = game.enterDigit(s, 5); // another wrong digit

    s = game.undo(s);
    assert.equal(s.values[78], 9, "the last step is undone");
    s = game.undo(s);
    assert.equal(s.values[EMPTY_CELL], RIGHT, "the step that placed the correct digit is skipped...");
    assert.equal(s.values[78], 0, "...and the one before it undone");
    assert.equal(s.notes[3], 0, "the correct digit's peer doesn't get its note back");

    s = game.undo(s); // only the note step is left, and its note is still ruled out
    assert.equal(s.values[EMPTY_CELL], RIGHT);
    assert.equal(s.history.length, 0);
    assert.equal(game.undo(s), s, "nothing left to undo");
});

test("undo with only correct digits left to undo empties the history", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, RIGHT);
    const undone = game.undo(s);
    assert.equal(undone.values, s.values);
    assert.equal(undone.history.length, 0);
});

test("a pad digit on a locked cell highlights that digit until the selection moves", () => {
    let s = game.selectCell(newGame(), GIVEN_CELL);
    assert.equal(s.highlight, null);
    s = game.enterDigit(s, 5);
    assert.equal(s.highlight, 5);
    assert.equal(s.history.length, 0, "highlighting is not an undo step");
    assert.equal(game.enterDigit(s, 5), s, "same digit again changes nothing");
    s = game.enterDigit(s, 9); // the cell's own digit works too
    assert.equal(s.highlight, 9);
    s = game.selectCell(s, EMPTY_CELL);
    assert.equal(s.highlight, null, "moving the selection clears it");
    assert.equal(game.enterDigit(s, WRONG).highlight, null, "an editable cell gets the digit instead");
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
    assert.deepEqual(
        [...game.findConflicts(values)].sort((a, b) => a - b),
        [0, 1]
    );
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
    s = game.enterDigit(s, WRONG);
    assert.equal(game.enterDigit(s, WRONG), s, "re-entering the same digit is a no-op");
});

test("placing a digit removes that note from peers only, and undo restores it", () => {
    // Empty cells in PUZZLE that are peers of cell 0: 3 (row), 11 (box), 72 (column). 78 shares no unit with 0.
    let s = newGame();
    s = game.toggleNotesMode(s);
    for (const i of [3, 11, 72, 78]) {
        s = game.toggleNote(s, i, WRONG);
        s = game.toggleNote(s, i, 2);
    }
    s = game.toggleNotesMode(s);
    s = game.selectCell(s, EMPTY_CELL);
    s = game.enterDigit(s, WRONG);

    for (const peer of [3, 11, 72]) {
        assert.ok(!game.hasNote(s.notes[peer], WRONG), `note removed from peer ${peer}`);
        assert.ok(game.hasNote(s.notes[peer], 2), `other notes kept on peer ${peer}`);
    }
    assert.ok(game.hasNote(s.notes[78], WRONG), "non-peer keeps its note");

    s = game.undo(s);
    assert.ok(game.hasNote(s.notes[3], WRONG), "undo brings the removed note back");
});

test("a digit with all nine placed can't be entered", () => {
    let s = newGame();
    const counts = game.digitCounts(s.values);
    const digit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(d => counts[d] === Math.max(...counts.slice(1)));
    // Fill the remaining spots of that digit from the solution.
    const solution = game.parseGrid(SOLUTION);
    solution.forEach((v, i) => {
        if (v === digit && s.values[i] === 0) s = game.setValue(s, i, v);
    });
    assert.equal(game.remainingCount(s, digit), 0);

    s = game.selectCell(s, s.values.indexOf(0));
    assert.equal(game.enterDigit(s, digit), s, "value entry blocked");
    assert.equal(game.enterDigit(game.toggleNotesMode(s), digit).notes, s.notes, "note entry blocked");
});

test("undo history is capped at MAX_HISTORY", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    for (let n = 0; n < game.MAX_HISTORY + 20; n++) s = game.enterDigit(s, (n % 2) + 1);
    assert.equal(s.history.length, game.MAX_HISTORY);
});

test("notes cannot be added to a filled cell", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, WRONG);
    s = game.toggleNotesMode(s);
    assert.equal(game.enterDigit(s, 5), s);
});

test("undo restores the previous board", () => {
    let s = game.selectCell(newGame(), EMPTY_CELL);
    s = game.enterDigit(s, WRONG);
    s = game.enterDigit(s, 7);
    s = game.undo(s);
    assert.equal(s.values[EMPTY_CELL], WRONG);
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

test("isMistake flags a placed number that breaks a rule", () => {
    let s = game.createGame({ puzzle: PUZZLE, solution: SOLUTION });
    const empty = s.givens.indexOf(false);
    s = game.selectCell(s, empty);

    // A digit already given in the same row clashes.
    const rowStart = empty - (empty % 9);
    const clash = s.values.slice(rowStart, rowStart + 9).find(v => v !== 0);
    assert.equal(game.isMistake(s, game.enterDigit(s, clash)), true);

    // The correct digit doesn't.
    const right = Number(SOLUTION[empty]);
    assert.equal(game.isMistake(s, game.enterDigit(s, right)), false);
});

test("notes, clearing and no-op moves are never mistakes", () => {
    let s = game.createGame({ puzzle: PUZZLE, solution: SOLUTION });
    const empty = s.givens.indexOf(false);
    s = game.selectCell(s, empty);
    const rowStart = empty - (empty % 9);
    const clash = s.values.slice(rowStart, rowStart + 9).find(v => v !== 0);

    const notes = game.toggleNotesMode(s);
    assert.equal(game.isMistake(notes, game.enterDigit(notes, clash)), false);

    const placed = game.enterDigit(s, clash);
    assert.equal(game.isMistake(placed, game.clearSelected(placed)), false);
    assert.equal(game.isMistake(placed, placed), false);
});
