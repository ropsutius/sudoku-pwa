// Vercel serverless function: proxies puzzle requests so the API key stays on the server.
// Set SUDOKU_API_KEY in the Vercel project's environment variables (or in .env for `vercel dev`).

const UPSTREAM_URL = "https://you-do-sudoku-api.vercel.app/api";
const DIFFICULTIES = ["easy", "medium", "hard"];
const GRID_PATTERN = /^[0-9]{81}$/;

export default async function handler(req, res) {
    const apiKey = process.env.SUDOKU_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: "Server is missing SUDOKU_API_KEY" });
    }

    const requested = String(req.query.difficulty || "medium").toLowerCase();
    const difficulty = DIFFICULTIES.includes(requested) ? requested : "medium";

    try {
        const upstream = await fetch(UPSTREAM_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-api-key": apiKey },
            body: JSON.stringify({ difficulty }),
            signal: AbortSignal.timeout(8000)
        });

        if (!upstream.ok) {
            return res.status(502).json({ error: `Upstream responded ${upstream.status}` });
        }

        const data = await upstream.json();
        if (!GRID_PATTERN.test(data.puzzle) || !GRID_PATTERN.test(data.solution)) {
            return res.status(502).json({ error: "Upstream returned an unexpected format" });
        }

        res.setHeader("Cache-Control", "no-store");
        return res.status(200).json({ difficulty, puzzle: data.puzzle, solution: data.solution });
    } catch (err) {
        return res.status(504).json({ error: "Puzzle service unavailable" });
    }
}
