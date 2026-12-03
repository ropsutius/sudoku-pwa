import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import handler from "../api/puzzle.js";

const PUZZLE = "090086375250400018087001000500020640069500207820009000038002094015094020000065031";
const SOLUTION = "491286375256437918387951462573128649169543287824679153638712594715394826942865731";

const realFetch = globalThis.fetch;
let upstreamCalls;

function mockUpstream(response) {
    globalThis.fetch = async (url, options) => {
        upstreamCalls.push({ url, options });
        if (response instanceof Error) throw response;
        return response;
    };
}

const jsonResponse = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function call({ method = "GET", query = {}, headers = {} } = {}) {
    const res = {
        statusCode: 0,
        headers: {},
        body: undefined,
        status(code) {
            this.statusCode = code;
            return this;
        },
        setHeader(name, value) {
            this.headers[name.toLowerCase()] = value;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
    return handler({ method, query, headers }, res).then(() => res);
}

beforeEach(() => {
    upstreamCalls = [];
    process.env.SUDOKU_API_KEY = "test-key";
    mockUpstream(jsonResponse({ difficulty: "medium", puzzle: PUZZLE, solution: SOLUTION }));
});

afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.SUDOKU_API_KEY;
});

test("returns a puzzle and sends the key only upstream", async () => {
    const res = await call({ query: { difficulty: "hard" }, headers: { "sec-fetch-site": "same-origin" } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { difficulty: "hard", puzzle: PUZZLE, solution: SOLUTION });
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(upstreamCalls[0].options.headers["x-api-key"], "test-key");
    assert.equal(JSON.parse(upstreamCalls[0].options.body).difficulty, "hard");
    assert.ok(!JSON.stringify(res.body).includes("test-key"));
});

test("unknown difficulty falls back to medium", async () => {
    const res = await call({ query: { difficulty: "<script>" } });
    assert.equal(res.body.difficulty, "medium");
});

test("only GET is allowed", async () => {
    const res = await call({ method: "POST" });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.allow, "GET");
    assert.equal(upstreamCalls.length, 0);
});

test("browser requests from other websites are rejected", async () => {
    for (const site of ["cross-site", "same-site"]) {
        const res = await call({ headers: { "sec-fetch-site": site } });
        assert.equal(res.statusCode, 403, site);
    }
    assert.equal(upstreamCalls.length, 0);
});

test("missing key is a 500 without revealing the variable name", async () => {
    delete process.env.SUDOKU_API_KEY;
    const original = console.error;
    console.error = () => {};
    try {
        const res = await call();
        assert.equal(res.statusCode, 500);
        assert.ok(!JSON.stringify(res.body).includes("SUDOKU_API_KEY"));
    } finally {
        console.error = original;
    }
});

test("upstream errors, bad data and timeouts map to 502/504", async () => {
    mockUpstream(jsonResponse({ error: "nope" }, 401));
    assert.equal((await call()).statusCode, 502);

    mockUpstream(jsonResponse({ puzzle: "123", solution: SOLUTION }));
    assert.equal((await call()).statusCode, 502);

    mockUpstream(new Error("timeout"));
    assert.equal((await call()).statusCode, 504);
});
