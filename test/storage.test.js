import { test } from "node:test";
import assert from "node:assert/strict";
import * as game from "../js/game.js";
import {
    serialize,
    deserialize,
    saveGame,
    loadGame,
    clearSavedGame,
    STORAGE_KEY,
    loadSettings,
    saveSettings,
    SETTINGS_KEY
} from "../js/storage.js";

const PUZZLE = "090086375250400018087001000500020640069500207820009000038002094015094020000065031";
const SOLUTION = "491286375256437918387951462573128649169543287824679153638712594715394826942865731";

function memoryStorage() {
    const data = new Map();
    return {
        getItem: k => (data.has(k) ? data.get(k) : null),
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: k => data.delete(k)
    };
}

function playedGame() {
    let s = game.createGame({ puzzle: PUZZLE, solution: SOLUTION, difficulty: "hard" });
    s = game.selectCell(s, 0);
    s = game.enterDigit(s, 4);
    s = game.toggleNotesMode(s);
    s = game.selectCell(s, 3);
    s = game.enterDigit(s, 2);
    return s;
}

test("serialize/deserialize round-trips a game in progress", () => {
    const s = playedGame();
    const restored = deserialize(serialize(s));
    assert.deepEqual(restored.values, s.values);
    assert.deepEqual(restored.notes, s.notes);
    assert.deepEqual(restored.givens, s.givens);
    assert.deepEqual(restored.history, s.history);
    assert.equal(restored.difficulty, "hard");
    assert.equal(restored.notesMode, true);
    assert.equal(restored.selected, null, "selection is not restored");
    assert.equal(restored.won, false);

    // The restored game keeps working, including undo.
    assert.equal(game.undo(game.undo(restored)).values[0], 0);
});

test("deserialize rejects corrupt or tampered data", () => {
    const good = JSON.parse(serialize(playedGame()));
    const variants = [
        "not json",
        "null",
        JSON.stringify({ ...good, version: 99 }),
        JSON.stringify({ ...good, difficulty: "insane" }),
        JSON.stringify({ ...good, values: good.values.slice(1) }),
        JSON.stringify({ ...good, values: good.values.map(v => (v === 0 ? 12 : v)) }),
        JSON.stringify({ ...good, history: [{ values: [], notes: [] }] }),
        JSON.stringify({ ...good, values: good.values.map((v, i) => (good.givens[i] ? 0 : v)) }) // givens removed
    ];
    for (const json of variants) assert.equal(deserialize(json), null, json.slice(0, 40));
});

test("saveGame/loadGame/clearSavedGame use the given storage", () => {
    const storage = memoryStorage();
    assert.equal(loadGame(storage), null);

    saveGame(playedGame(), storage);
    assert.ok(storage.getItem(STORAGE_KEY));
    assert.equal(loadGame(storage).values[0], 4);

    clearSavedGame(storage);
    assert.equal(loadGame(storage), null);
});

test("a won game is not offered for loading", () => {
    const storage = memoryStorage();
    const s = { ...playedGame(), values: game.parseGrid(SOLUTION) };
    saveGame(s, storage);
    assert.equal(loadGame(storage), null);
});

test("storage failures never throw", () => {
    const broken = {
        getItem() {
            throw new Error("blocked");
        },
        setItem() {
            throw new Error("quota");
        },
        removeItem() {
            throw new Error("blocked");
        }
    };
    assert.doesNotThrow(() => saveGame(playedGame(), broken));
    assert.equal(loadGame(broken), null);
    assert.doesNotThrow(() => clearSavedGame(broken));
    assert.equal(loadGame(null), null, "no storage available");
});

test("settings default to vibration on and round-trip through storage", () => {
    const storage = memoryStorage();
    assert.deepEqual(loadSettings(storage), { haptics: true });
    saveSettings({ haptics: false }, storage);
    assert.deepEqual(loadSettings(storage), { haptics: false });
});

test("corrupt or blocked settings fall back to the defaults", () => {
    const storage = memoryStorage();
    storage.setItem(SETTINGS_KEY, "{not json");
    assert.deepEqual(loadSettings(storage), { haptics: true });
    storage.setItem(SETTINGS_KEY, JSON.stringify({ haptics: "yes" }));
    assert.deepEqual(loadSettings(storage), { haptics: true });

    const blocked = {
        getItem: () => {
            throw new Error("blocked");
        },
        setItem: () => {
            throw new Error("blocked");
        }
    };
    const warn = console.warn;
    console.warn = () => {};
    try {
        assert.deepEqual(loadSettings(blocked), { haptics: true });
        assert.doesNotThrow(() => saveSettings({ haptics: false }, blocked));
    } finally {
        console.warn = warn;
    }
});
