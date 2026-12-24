/* PFT offline cache.
   · PFT and PFM share one address and therefore one cache storage: only caches that start with "pft-" are ever deleted.
   · The app always starts from its own cache, right away – the network is only asked when nothing is stored.
   · A new version is fetched in the background and waits. It takes over when you tap "New version – reload" or restart PFT,
     so a page that is still open never gets files of another version. */
const PREFIX = "pft-", CACHE = "pft-2.3.0-6cd5828d", BUILD = "6cd5828d";
const FILES = ["index.html", "style.css?v=4ce2324e", "data.js?v=89a49fbc", "foods.js?v=048eb695", "views.js?v=09ee4402", "app.js?v=e4ab5e55", "pdf.js?v=cbf6e112", "import.js?v=3b81c7bc", "splash.jpg?v=be78e36b", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/barlow-latin-400-normal.woff2", "fonts/barlow-latin-500-normal.woff2", "fonts/barlow-latin-600-normal.woff2", "fonts/barlow-latin-700-normal.woff2", "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/barlow-condensed-latin-800-normal.woff2"];
const LAZY = ["zxing.min.js?v=a5740af3"]; /* loaded on first use (barcode scanner) and then kept offline */
const own = () => caches.open(CACHE);
const abs = (f) => new URL(f, self.location.href).href;
const APP = new URL("./", self.location.href).pathname;
/* a file with ?v=<hash of its content> that an older PFT cache already has doesn't need to be downloaded again */
async function known(f) {
  if (!f.includes("?v=")) return null;
  for (const k of await caches.keys()) if (k.startsWith(PREFIX)) { const r = await (await caches.open(k)).match(abs(f)); if (r) return r; }
  return null;
}
async function fill() {
  const c = await own();
  await Promise.all(FILES.map(async (f) => {
    const old = await known(f); if (old) return c.put(abs(f), old);
    const r = await fetch(new Request(abs(f), { cache: "reload" })); if (!r.ok) throw new Error(f + " " + r.status);
    return c.put(abs(f), r);
  }));
  for (const f of LAZY) { const old = await known(f); if (old) await c.put(abs(f), old); }
}
/* another app on this address may have deleted our cache: fetch it again – only if the server still has exactly this version */
let healing = null;
function heal() {
  if (!healing) healing = (async () => {
    const c = await own(); let miss = false;
    for (const f of FILES) if (!(await c.match(abs(f)))) { miss = true; break; }
    if (!miss) return;
    const r = await fetch(new Request(abs("index.html"), { cache: "reload" })), t = await r.text();
    if (r.ok && t.includes('"' + BUILD + '"')) await fill();
  })().catch(() => {}).finally(() => { healing = null; });
  return healing;
}
self.addEventListener("install", (e) => { e.waitUntil(fill()); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("message", (e) => {
  const t = e.data && e.data.t;
  if (t === "activate") self.skipWaiting();
  else if (t === "build" && e.ports[0]) e.ports[0].postMessage(BUILD);
  else if (t === "heal") e.waitUntil(heal());
});
self.addEventListener("fetch", (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== self.location.origin || !u.pathname.startsWith(APP)) return;
  if (req.mode === "navigate") {
    if (u.pathname !== APP && u.pathname !== APP + "index.html") return;
    e.respondWith(own().then((c) => c.match(abs("index.html"))).then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(own().then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && LAZY.some((f) => abs(f) === req.url)) c.put(req, res.clone());
    return res;
  }))));
});
