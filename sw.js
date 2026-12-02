/* عامل الخدمة لتطبيق إرتوفيا: يجعل التطبيق يفتح فورًا ويعمل بلا إنترنت بعد أول زيارة.
   - الصفحات: الشبكة أولًا لتصل التعديلات فورًا، لكن إن تأخرت الشبكة أكثر من ثانية ونصف تُعرض النسخة المحفوظة فورًا وتُحدَّث في الخلفية.
   - البيانات (data/*.json): كذلك، بمهلة ثانيتين، فتبقى «معلومة وصورة» والأخبار طازجة.
   - JS/CSS ذات البصمة (?v=): من المحفوظ مباشرة (البصمة تتغير مع كل تعديل). الخطوط والصور: المحفوظة فورًا مع تحديثها في الخلفية.
   - المقاطع: تمر للمتصفح مباشرة (طلبات Range وجزئية 206 لا تُخزَّن، وكان تخزينها يُفشل التشغيل).
   غيّر VERSION عند تغيير قائمة SHELL أو منطق هذا الملف. */
const VERSION = "artovia-v23";
const SHELL = [
  "./", "index.html", "services.html", "library.html", "news.html", "maalouma.html", "magazine.html", "world.html", "account.html", "app.html", "offline.html", "yuria.html",
  "reader.html", "field.html", "book.html", "article.html", "assets/js/reader.mjs", "assets/js/field.js", "assets/js/book.js",
  "assets/vendor/pdfjs/pdf.min.mjs", "assets/vendor/pdfjs/pdf.worker.min.mjs",
  "assets/js/stories.js", "assets/js/maalouma.js", "assets/js/home.js", "assets/js/hero-slides.js", "assets/js/explorers.js", "assets/js/fields-icons.js",
  "assets/js/library.js", "assets/js/news.js", "assets/js/editorial-home.js", "assets/js/showcase.js",
  "assets/css/main.css", "assets/css/editorial.css", "assets/css/stories.css", "assets/css/yuria.css", "assets/js/yuria.js",
  "assets/js/yuria-intro.js", "assets/app/yuria-badge-64.webp", "assets/app/yuria-badge-96.webp", "assets/app/yuria-badge-128.webp", "assets/app/yuria-badge-192.webp",
  "assets/app/yuria-badge-256.webp", "assets/app/yuria-badge-512.webp", "assets/app/yuria-wordmark-light.webp", "assets/js/site.js", "assets/js/app-shell.js",
  "assets/js/editorial-interactions.js", "assets/js/quotes.js", "assets/js/config.js", "assets/js/auth.js", "assets/vendor/supabase.js",
  "assets/fonts/Amiri-Bold.woff2", "assets/fonts/IBMPlexSansArabic-Regular.woff2", "assets/fonts/IBMPlexSansArabic-SemiBold.woff2", "assets/fonts/IBMPlexSansArabic-Bold.woff2",
  "assets/img/emblem-sm.png?v=2", "assets/img/artovia-digital-badge.svg", "assets/app/icon-192.png", "assets/app/emblem-splash-sm.webp", "assets/img/solar/earth-orb.jpg",
  "data/services.json", "data/books.json", "data/news.json", "data/maalouma.json", "data/fields.json", "data/magazine.json", "data/world.json", "data/hero-slides.json", "data/knowledge.json", "data/showcase.json", "data/quotes.json", "data/references.json",
];
const PAGES = `${VERSION}-pages`, STATIC = `${VERSION}-static`, IMAGES = `${VERSION}-images`, DATA = `${VERSION}-data`;
const MAX_IMAGES = 220;
const NAV_TIMEOUT = 1500, DATA_TIMEOUT = 2000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" }))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(Promise.all([
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION) && !k.startsWith("acf-")).map((k) => caches.delete(k)))),
    self.registration.navigationPreload?.enable().catch(() => {}),
  ]).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fromCache(req, name, fallback) {
  const c = await caches.open(name);
  return (await c.match(req, { ignoreSearch: req.mode === "navigate" })) || (await caches.match(req, { ignoreSearch: true }))
    || (fallback && (await caches.match(fallback))) || null;
}
/* الشبكة أولًا مع مهلة: إن لم تصل خلال timeout وعندنا نسخة محفوظة نعرضها، والشبكة تكمل وتحدّث المحفوظ. */
function networkRace(e, name, fallback, timeout) {
  const req = e.request;
  const net = (async () => {
    const res = (req.mode === "navigate" && (await e.preloadResponse)) || (await fetch(req));
    if (res.ok && res.status === 200) { const c = await caches.open(name); await c.put(req, res.clone()); }
    return res;
  })();
  e.waitUntil(net.catch(() => {}));
  return (async () => {
    const quick = await Promise.race([net.catch(() => null), sleep(timeout).then(() => undefined)]);
    if (quick) return quick;
    const saved = await fromCache(req, name, quick === null ? fallback : null);
    if (saved) return saved;
    return (await net.catch(() => null)) || (await fromCache(req, name, fallback)) || Response.error();
  })();
}
async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.status === 200) c.put(req, res.clone());
    return res;
  } catch { return (await caches.match(req, { ignoreSearch: true })) || Response.error(); }
}
async function staleWhileRevalidate(e, name, max) {
  const req = e.request, c = await caches.open(name), hit = await c.match(req);
  const fresh = fetch(req).then(async (res) => {
    if (res.ok && res.status === 200) { await c.put(req, res.clone()); if (max) await trim(name, max); }
    return res;
  }).catch(() => null);
  e.waitUntil(fresh);
  return hit || (await fresh) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
}

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;   // Supabase وغيرها تمر مباشرة
  if (req.headers.has("range") || /\.(mp4|webm|m4a|mp3)$/i.test(url.pathname)) return;   // المقاطع: المتصفح يتولاها
  if (req.mode === "navigate") return e.respondWith(networkRace(e, PAGES, "offline.html", NAV_TIMEOUT));
  if (url.pathname.includes("/data/")) return e.respondWith(networkRace(e, DATA, null, DATA_TIMEOUT));
  if (/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(url.pathname)) return e.respondWith(staleWhileRevalidate(e, IMAGES, MAX_IMAGES));
  if (/\.(css|js|mjs)$/i.test(url.pathname) && url.searchParams.has("v")) return e.respondWith(cacheFirst(req, STATIC));
  if (/\.(css|js|mjs|woff2?|json|webmanifest)$/i.test(url.pathname)) return e.respondWith(staleWhileRevalidate(e, STATIC));
});
