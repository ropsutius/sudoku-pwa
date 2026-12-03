// Bump CACHE_VERSION whenever any file in APP_SHELL changes so clients pick up the new version.
const CACHE_VERSION = "v19";
const CACHE_NAME = `sudoku-${CACHE_VERSION}`;

// Paths are relative to the service worker, so the app works from a sub-path (e.g. GitHub Pages).
const APP_SHELL = [
    "./",
    "./index.html",
    "./style.css",
    "./js/main.js",
    "./js/game.js",
    "./js/haptics.js",
    "./js/clock.js",
    "./js/generator.js",
    "./js/api.js",
    "./js/storage.js",
    "./js/ui.js",
    "./manifest.json",
    "./fonts/Quicksand-Variable.ttf",
    "./fonts/VarelaRound-Regular.ttf",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/apple-touch-icon.png",
    "./icons/undo.png",
    "./icons/eraser.png",
    "./icons/edit.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            // "reload" skips the browser's HTTP cache, so a new version never gets stored with stale copies of
            // some files (which would mix old and new modules and break the app).
            .then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: "reload" }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches
            .keys()
            .then(names => Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const { request } = event;
    const url = new URL(request.url);

    // Only handle same-origin GETs; never cache the puzzle API.
    if (request.method !== "GET" || url.origin !== self.location.origin) return;
    if (url.pathname.includes("/api/")) return;

    // Stale-while-revalidate: answer from cache immediately, refresh the cache in the background.
    event.respondWith(
        caches.open(CACHE_NAME).then(async cache => {
            const cached = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
            const network = fetch(request)
                .then(response => {
                    if (response.ok) cache.put(request, response.clone());
                    return response;
                })
                .catch(() => cached || Response.error());
            if (cached) {
                event.waitUntil(network);
                return cached;
            }
            return network;
        })
    );
});
