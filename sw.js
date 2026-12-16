/* All application assets, including both OCR engines and the English model,
   are stored before the offline version becomes active. */
const CACHE = "my-parcels-pwa-v6";
const ASSETS = [
    "index.html", "style.css", "app.js", "pwa.js", "manifest.webmanifest",
    "icon-180.png", "icon-192.png", "icon-512.png",
    "vendor/html5-qrcode.min.js", "vendor/tesseract.min.js",
    "vendor/worker.min.js",
    "vendor/core/tesseract-core-lstm.wasm.js",
    "vendor/core/tesseract-core-lstm.wasm",
    "vendor/core/tesseract-core-simd-lstm.wasm.js",
    "vendor/core/tesseract-core-simd-lstm.wasm",
    "vendor/lang/eng.traineddata.gz"
];
const assetURLs = ASSETS.map(path => new URL(path, self.registration.scope).href);
const indexURL = new URL("index.html", self.registration.scope).href;
self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll(assetURLs.map(url => new Request(url, {cache:"reload"})));
        await self.skipWaiting();
    })());
});
self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        await Promise.all((await caches.keys()).filter(name =>
            name.startsWith("my-parcels-pwa-") && name !== CACHE
        ).map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});
self.addEventListener("fetch", event => {
    const req = event.request;
    if (req.method !== "GET") return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (req.mode === "navigate" && url.href.startsWith(self.registration.scope)) {
        event.respondWith((async () => {
            const cached = await (await caches.open(CACHE)).match(indexURL);
            // The installed app stays usable without the hosting service.
            return cached || fetch(req);
        })());
        return;
    }
    const canonical = url.origin + url.pathname;
    if (!assetURLs.includes(canonical)) return;
    event.respondWith((async () => {
        const cached = await (await caches.open(CACHE)).match(canonical);
        return cached || fetch(req);
    })());
});
