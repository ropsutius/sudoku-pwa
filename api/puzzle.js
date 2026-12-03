// Vercel serverless function: proxies puzzle requests so the API key stays on the server.
// Set SUDOKU_API_KEY in the Vercel project's environment variables (or in .env for `vercel dev`).
//
// Abuse protection: this function only turns away requests a browser marks as coming from another
// website. Scripts can still call it directly, so rate limiting is done by a Vercel Firewall rule
// (see README → "Protecting the puzzle API").

const UPSTREAM_URL = "https://you-do-sudoku-api.vercel.app/api";
const DIFFICULTIES = ["easy", "medium", "hard"];
const GRID_PATTERN = /^[0-9]{81}$/;
const UPSTREAM_TIMEOUT_MS = 8000;

// Browsers send Sec-Fetch-Site on every fetch. Anything other than our own origin (or a direct
// visit, "none") means another website is calling the API from its visitors' browsers.
const ALLOWED_FETCH_SITES = new Set(["same-origin", "none"]);

function isCrossSiteBrowserRequest(req) {
    const site = req.headers?.["sec-fetch-site"];
    return typeof site === "string" && !ALLOWED_FETCH_SITES.has(site);
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "Method not allowed" });
    }

    if (isCrossSiteBrowserRequest(req)) {
        return res.status(403).json({ error: "Forbidden" });
    }

    const apiKey = process.env.SUDOKU_API_KEY;
    if (!apiKey) {
        console.error("SUDOKU_API_KEY is not set");
        return res.status(500).json({ error: "Puzzle service is not configured" });
    }

    const requested = String(req.query?.difficulty || "medium").toLowerCase();
    const difficulty = DIFFICULTIES.includes(requested) ? requested : "medium";

    try {
        const upstream = await fetch(UPSTREAM_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-api-key": apiKey },
            body: JSON.stringify({ difficulty }),
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
        });

        if (!upstream.ok) {
            return res.status(502).json({ error: `Upstream responded ${upstream.status}` });
        }

        const data = await upstream.json();
        if (!GRID_PATTERN.test(data.puzzle) || !GRID_PATTERN.test(data.solution)) {
            return res.status(502).json({ error: "Upstream returned an unexpected format" });
        }

        return res.status(200).json({ difficulty, puzzle: data.puzzle, solution: data.solution });
    } catch {
        return res.status(504).json({ error: "Puzzle service unavailable" });
    }
}
