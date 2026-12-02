/* وضع التطبيق: تسجيل عامل الخدمة، وشريط التنقل السفلي وشاشة البداية حين يُفتح الموقع من الشاشة الرئيسية. */
(() => {
  "use strict";
  const root = document.documentElement;
  // زر الرجوع: إن جئنا من صفحة أخرى في الموقع نرجع في التاريخ (يحفظ موضع التمرير)، وإلا نذهب إلى الصفحة الأم
  window.ACFBack = (fallback) => {
    let same = false;
    try { const r = document.referrer; same = !!r && new URL(r).origin === location.origin; } catch { /* */ }
    if (same && history.length > 1) history.back(); else location.href = fallback || "./";
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-back]");
    if (!b || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault(); window.ACFBack(b.getAttribute("href") || b.dataset.fallback);
  });
  let inApp = false; try { inApp = !!sessionStorage.getItem("acf-app"); } catch { /* */ }
  const appMode = inApp || root.classList.contains("app-mode") || matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
  // بعد التثبيت لا نعرض أي دعوة للتثبيت: داخل التطبيق ولا في المتصفح نفسه
  const markInstalled = () => { try { localStorage.setItem("acf-installed", "1"); } catch { /* */ } };
  const isInstalled = () => { try { return localStorage.getItem("acf-installed") === "1"; } catch { return false; } };
  if (appMode) {
    markInstalled();
    if (location.pathname.endsWith("/app.html")) { location.replace("./"); return; }
  }
  addEventListener("appinstalled", () => { markInstalled(); document.querySelector(".install-nudge")?.remove(); });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  // شاشة البداية تختفي من الصفحة بعد انتهاء حركتها
  const splash = document.getElementById("app-splash");
  if (splash) splash.addEventListener("animationend", (e) => { if (e.animationName === "app-splash-out") splash.remove(); });

  // شريط صغير حين ينقطع الاتصال: الصفحات المحفوظة تبقى تعمل
  const net = document.createElement("div");
  net.className = "net-note"; net.setAttribute("role", "status");
  net.textContent = "أنت غير متصل الآن، وتتصفّح النسخة المحفوظة في جهازك.";
  const syncNet = () => net.classList.toggle("on", !navigator.onLine);
  document.body.append(net); syncNet();
  addEventListener("online", syncNet); addEventListener("offline", syncNet);

  // دعوة لطيفة لتثبيت التطبيق في الجوال (تظهر مرة، وتختفي 30 يومًا إن أُغلقت)
  let installEvent = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; });
  const page = location.pathname.split("/").pop();
  const dismissed = () => { try { return Date.now() - (+localStorage.getItem("acf-install-dismissed") || 0) < 30 * 864e5; } catch { return false; } };
  if (!appMode && !isInstalled() && page !== "app.html" && matchMedia("(max-width: 900px)").matches && !dismissed()) {
    setTimeout(() => {
      if (isInstalled() || dismissed()) return;
      const card = document.createElement("aside");
      card.className = "install-nudge"; card.setAttribute("aria-label", "تثبيت التطبيق");
      card.innerHTML = `<img src="assets/app/icon-192.png" alt="" width="44" height="44"><div><b>ثبّت تطبيق إرتوفيا</b><span>أسرع، ويعمل بلا إنترنت</span></div>
        <a class="btn btn-primary" href="app.html">ثبّت</a><button type="button" class="install-close" aria-label="إغلاق">×</button>`;
      card.querySelector("a").addEventListener("click", async (e) => {
        if (!installEvent) return;
        e.preventDefault(); installEvent.prompt(); await installEvent.userChoice.catch(() => null); installEvent = null; card.remove();
      });
      card.querySelector("button").addEventListener("click", () => {
        try { localStorage.setItem("acf-install-dismissed", String(Date.now())); } catch { /* */ }
        card.remove();
      });
      document.body.append(card);
      requestAnimationFrame(() => card.classList.add("on"));
    }, 9000);
  }

  if (!appMode) return;

  const here = (location.pathname.split("/").pop() || "index.html").replace(/\?.*$/, "");
  if (here === "yuria.html") return; // يوريا بملء الشاشة: بلا شريط سفلي
  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const items = [
    ["index.html", "./", "الرئيسية", icon('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>')],
    ["maalouma.html", "maalouma.html", "معلومة", icon('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5.5-5.5L8 18"/>')],
    // يوريا في المنتصف: الشارة نفسها هي الزر، والدخول بضغط مطوّل (انظر yuria-intro.js)
    ["yuria.html", "yuria.html", "يوريا", '<i class="tab-yuria-orb" aria-hidden="true"><svg class="tab-yuria-ring" viewBox="0 0 76 76"><defs><linearGradient id="yr-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a6a"/><stop offset=".55" stop-color="#e5253f"/><stop offset="1" stop-color="#a3132e"/></linearGradient></defs><circle class="trk" cx="38" cy="38" r="35"/><circle class="bar" cx="38" cy="38" r="35"/></svg><b class="tab-yuria-face"><img src="assets/app/yuria-badge-128.webp" srcset="assets/app/yuria-badge-96.webp 96w, assets/app/yuria-badge-128.webp 128w, assets/app/yuria-badge-192.webp 192w" sizes="60px" alt="" width="60" height="60" decoding="async" draggable="false"></b></i>', "tab-yuria"],
    ["library.html", "library.html", "المكتبة", icon('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>')],
    ["news.html", "news.html", "الأخبار", icon('<path d="M3 12h4l3-8 4 16 3-8h4"/>')],
  ];
  const related = { "book.html": "library.html", "article.html": "news.html", "essay.html": "world.html" };
  const active = related[here] || here;
  const nav = document.createElement("nav");
  nav.className = "app-tabbar";
  nav.setAttribute("aria-label", "التنقل في التطبيق");
  nav.innerHTML = items.map(([page, href, label, svg, cls]) =>
    `<a href="${href}"${cls ? ` class="${cls}"` : ""}${page === active ? ' aria-current="page"' : ""}>${svg}<span>${label}</span></a>`).join("");
  document.body.append(nav);
})();
