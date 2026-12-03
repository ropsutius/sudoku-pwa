// Game timer. Counts only while running, so time on the menu, in another app or with the screen off is never
// counted. `now` is injectable so tests can drive the clock by hand.

export function createClock(now = () => performance.now()) {
    let banked = 0; // milliseconds counted before the current run
    let since = null; // when the current run started, or null while stopped

    return {
        /** Milliseconds counted so far, including the current run. */
        get elapsed() {
            return banked + (since === null ? 0 : now() - since);
        },
        get running() {
            return since !== null;
        },
        start() {
            if (since === null) since = now();
        },
        stop() {
            if (since === null) return;
            banked += now() - since;
            since = null;
        },
        /** Set the counted time (a new game, or a saved one being restored). Keeps running if it was. */
        reset(ms = 0) {
            banked = ms;
            if (since !== null) since = now();
        }
    };
}

/** 754000 → "12:34"; an hour or more → "1:02:03". */
export function formatTime(ms) {
    const total = Math.floor(Math.max(0, ms) / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
