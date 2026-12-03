import { test } from "node:test";
import assert from "node:assert/strict";
import { createClock, formatTime } from "../js/clock.js";

function manualClock() {
    let t = 1000;
    const clock = createClock(() => t);
    return { clock, advance: ms => (t += ms) };
}

test("the clock counts only while running", () => {
    const { clock, advance } = manualClock();
    assert.equal(clock.elapsed, 0);
    assert.equal(clock.running, false);
    advance(5000);
    assert.equal(clock.elapsed, 0, "stopped time is not counted");

    clock.start();
    advance(3000);
    assert.equal(clock.running, true);
    assert.equal(clock.elapsed, 3000);

    clock.stop();
    advance(60000);
    assert.equal(clock.elapsed, 3000, "paused time is not counted");

    clock.start();
    clock.start(); // starting twice changes nothing
    advance(2000);
    assert.equal(clock.elapsed, 5000);
});

test("reset sets the counted time and keeps the clock's running state", () => {
    const { clock, advance } = manualClock();
    clock.reset(120000);
    assert.equal(clock.elapsed, 120000);
    assert.equal(clock.running, false);

    clock.start();
    advance(1000);
    clock.reset(0);
    assert.equal(clock.running, true);
    advance(500);
    assert.equal(clock.elapsed, 500);
});

test("formatTime shows minutes and seconds, and hours when needed", () => {
    assert.equal(formatTime(0), "0:00");
    assert.equal(formatTime(999), "0:00");
    assert.equal(formatTime(61000), "1:01");
    assert.equal(formatTime(754000), "12:34");
    assert.equal(formatTime(3600000), "1:00:00");
    assert.equal(formatTime(3723000), "1:02:03");
    assert.equal(formatTime(-50), "0:00");
});
