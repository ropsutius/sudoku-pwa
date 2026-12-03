import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as haptics from "../js/haptics.js";

let calls;
beforeEach(() => {
    calls = [];
    Object.defineProperty(globalThis.navigator, "vibrate", {
        value: pattern => calls.push(pattern),
        configurable: true,
        writable: true
    });
    haptics.setEnabled(true);
    calls = [];
});

test("a tap is a short vibration and a mistake a long one", () => {
    haptics.tap();
    haptics.mistake();
    assert.equal(calls.length, 2);
    assert.ok(calls[0] > 0 && calls[0] < 50, `tap was ${calls[0]} ms`);
    assert.ok(calls[1] >= 200, `mistake was ${calls[1]} ms`);
    assert.equal(haptics.isSupported(), true);
});

test("turning vibration off silences everything", () => {
    haptics.setEnabled(false);
    assert.deepEqual(calls, [0]); // cancels anything still running
    calls = [];
    haptics.tap();
    haptics.mistake();
    assert.deepEqual(calls, []);
});
