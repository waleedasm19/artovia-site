/* قصص «معلومة وصورة»: شريط اليوم على الرئيسية، والعارض المشترك مع الأرشيف.
   اليوم بتوقيت آسيا/الرياض. المقطع يبدأ صامتًا، واختيار الصوت يُحفظ في المتصفح. */
(() => {
  "use strict";
  const ACF = window.ACF;
  if (!ACF) return;
  const { esc, arDate, arNum, getJSON, fieldsP } = ACF;
  const IMAGE_MS = 7000;
  const SEEN_KEY = "acf-maalouma-seen";
  const SOUND_KEY = "acf-maalouma-sound";
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const ICON_MUTED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m16 9 6 6M22 9l-6 6"/></svg>';
  const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M18.5 7a8 8 0 0 1 0 10"/></svg>';

  function riyadhToday(now = new Date()) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
  }
  function msUntilNextRiyadhMidnight(now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Riyadh", hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(now).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
    let h = Number(parts.hour);
    if (h === 24) h = 0;
    const remain = ((23 - h) * 3600 + (59 - Number(parts.minute)) * 60 + (60 - Number(parts.second))) * 1000;
    return Math.max(1000, remain + 40);
  }
  function reduceMotion() { return document.documentElement.dataset.motion === "reduce"; }
  function safeHttp(url) {
    const s = String(url || "").trim();
    return /^https?:\/\//i.test(s) ? s : "";
  }
  function safeAsset(url) {
    const s = String(url || "").trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^assets\/[\p{L}\p{N}_./-]+$/u.test(s) && !s.includes("..")) return `${ACF.BASE || ""}${s}`;
    return "";
  }
  function readSeen() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {}; } catch { return {}; }
  }
  function markSeen(id) {
    if (!id) return;
    const all = readSeen();
    all[id] = riyadhToday();
    const keys = Object.keys(all);
    if (keys.length > 300) keys.slice(0, keys.length - 300).forEach((k) => delete all[k]);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch { /* وضع خاص */ }
    syncTodayRing();
  }
  function firstUnseenIndex(items, seen = readSeen()) {
    const i = (items || []).findIndex((item) => item && item.id && !seen[item.id]);
    return i < 0 ? 0 : i;
  }
  function todayAllSeen(items, seen = readSeen()) {
    return !!(items && items.length && items.every((item) => item && item.id && seen[item.id]));
  }
  function ringSegments(items, seen) {
    const n = (items || []).length;
    if (!n) return "";
    const r = 45;
    const circ = 2 * Math.PI * r;
    const gap = n <= 1 ? 0 : Math.min(5.2, circ * 0.028);
    const dash = Math.max(1, (circ - n * gap) / n);
    return items.map((item, i) => {
      const color = item && item.id && seen[item.id] ? "#7a7f87" : "#FFC530";
      const offset = circ * 0.25 - i * (dash + gap);
      return `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="5.2" stroke-linecap="butt" stroke-dasharray="${dash} ${Math.max(0, circ - dash)}" stroke-dashoffset="${offset}"/>`;
    }).join("");
  }
  function syncTodayRing() {
    const btn = document.querySelector(".story-today");
    const svg = btn?.querySelector(".story-ring-segs");
    if (!btn || !svg || !todayItems.length) return;
    const seen = readSeen();
    const done = todayAllSeen(todayItems, seen);
    const unseen = firstUnseenIndex(todayItems, seen);
    btn.classList.toggle("is-seen", done);
    btn.dataset.count = String(todayItems.length);
    const count = `${arNum(todayItems.length)} ${todayItems.length === 1 ? "منشور" : todayItems.length === 2 ? "منشوران" : todayItems.length >= 3 && todayItems.length <= 10 ? "منشورات" : "منشورًا"}`;
    btn.setAttribute("aria-label", done ? `معلومة اليوم، ${count}، شُوهدت كلّها` : `معلومة اليوم، ${count}، ابدأ من المنشور ${arNum(unseen + 1)}`);
    svg.innerHTML = ringSegments(todayItems, seen);
  }
  function wantSound() {
    try { return localStorage.getItem(SOUND_KEY) === "on"; } catch { return false; }
  }
  function setWantSound(on) {
    try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* وضع خاص */ }
  }

  const viewer = document.createElement("div");
  viewer.className = "story-viewer";
  viewer.hidden = true;
  viewer.innerHTML = `<div class="story-frame" role="dialog" aria-modal="true" aria-labelledby="story-title" aria-describedby="story-caption">
    <div class="story-progress" aria-hidden="true"></div>
    <div class="story-top">
      <span class="chip" id="story-field" hidden></span>
      <time id="story-date"></time>
      <button type="button" class="story-icon story-sound" hidden></button>
      <button type="button" class="story-icon story-close" aria-label="إغلاق">${ICON_CLOSE}</button>
    </div>
    <div class="story-media">
      <img alt="" id="story-img" decoding="async">
      <video playsinline webkit-playsinline preload="metadata" muted disablepictureinpicture tabindex="-1"></video>
      <button type="button" class="story-hit story-hit-prev" aria-label="القصة السابقة"></button>
      <button type="button" class="story-hit story-hit-next" aria-label="القصة التالية"></button>
    </div>
    <div class="story-copy" id="story-copy">
      <h2 id="story-title"></h2>
      <p class="story-caption" id="story-caption"></p>
      <ul class="story-sources" id="story-sources"></ul>
      <p class="story-credit" id="story-credit" hidden></p>
    </div>
    <p class="sr-only" aria-live="polite" id="story-live"></p>
  </div>`;
  document.body.append(viewer);

  const frame = viewer.querySelector(".story-frame");
  const els = {
    progress: viewer.querySelector(".story-progress"),
    field: viewer.querySelector("#story-field"),
    date: viewer.querySelector("#story-date"),
    sound: viewer.querySelector(".story-sound"),
    close: viewer.querySelector(".story-close"),
    media: viewer.querySelector(".story-media"),
    img: viewer.querySelector("#story-img"),
    video: viewer.querySelector("video"),
    prev: viewer.querySelector(".story-hit-prev"),
    next: viewer.querySelector(".story-hit-next"),
    copy: viewer.querySelector("#story-copy"),
    title: viewer.querySelector("#story-title"),
    caption: viewer.querySelector("#story-caption"),
    sources: viewer.querySelector("#story-sources"),
    credit: viewer.querySelector("#story-credit"),
    live: viewer.querySelector("#story-live"),
  };

  let state = null;
  let gen = 0;
  let keysOn = false;
  const pauses = new Set();
  let todayItems = [];

  function activeFill() { return viewer.querySelector(".story-seg.is-on i"); }
  function setRatio(ratio) {
    const bar = activeFill();
    if (!bar) return;
    bar.style.animation = "none";
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio || 0))})`;
  }
  function updateSoundButton() {
    const muted = state?.useVideo ? els.video.muted : !wantSound();
    els.sound.dataset.sound = muted ? "off" : "on";
    els.sound.setAttribute("aria-pressed", muted ? "false" : "true");
    els.sound.setAttribute("aria-label", muted ? "تشغيل الصوت" : "كتم الصوت");
    els.sound.innerHTML = muted ? ICON_MUTED : ICON_ON;
  }
  function resetVideo() {
    if (state) cancelAnimationFrame(state.raf);
    const old = els.video;
    old.onended = null;
    old.onerror = null;
    old.onplaying = null;
    old.pause();
    old.removeAttribute("src");
    const fresh = document.createElement("video");
    fresh.playsInline = true;
    fresh.setAttribute("playsinline", "");
    fresh.setAttribute("webkit-playsinline", "");
    fresh.preload = "metadata";
    fresh.muted = true;
    fresh.tabIndex = -1;
    fresh.setAttribute("disablepictureinpicture", "");
    fresh.hidden = true;
    old.replaceWith(fresh);
    els.video = fresh;
    try { old.load(); } catch { /* أوقف المقطع السابق بعد فصله عن الصفحة */ }
  }
  function syncPause() {
    const on = pauses.size > 0;
    viewer.classList.toggle("is-paused", on);
    if (!state?.useVideo) return;
    const v = els.video;
    if (on) {
      v.pause();
      cancelAnimationFrame(state.raf);
      return;
    }
    if (!v.ended && v.getAttribute("src")) {
      v.play().then(() => { if (state?.useVideo) trackVideo(gen); }).catch(() => {});
    }
  }
  function pauseFor(reason) { pauses.add(reason); syncPause(); }
  function resumeFor(reason) { pauses.delete(reason); syncPause(); }

  function trackVideo(token) {
    if (!state) return;
    cancelAnimationFrame(state.raf);
    const step = () => {
      if (!state?.useVideo || token !== gen) return;
      const v = els.video;
      const d = v.duration;
      if (Number.isFinite(d) && d > 0) setRatio(v.currentTime / d);
      if (!v.paused && !v.ended && pauses.size === 0) state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
  }
  function startImageClock(token) {
    const seg = viewer.querySelector(".story-seg.is-on");
    if (!seg) return;
    const bar = seg.querySelector("i");
    if (reduceMotion()) { setRatio(1); return; }
    seg.classList.add("is-timed");
    bar.style.animation = "";
    bar.style.transform = "";
    void bar.offsetWidth;
    bar.style.animationName = "story-fill";
    bar.style.animationDuration = `${IMAGE_MS}ms`;
    bar.style.animationTimingFunction = "linear";
    bar.style.animationFillMode = "forwards";
    bar.addEventListener("animationend", (ev) => {
      if (ev.animationName !== "story-fill" || token !== gen) return;
      go(1);
    }, { once: true });
  }
  function fallbackStill(token) {
    if (token !== gen || !state) return;
    state.useVideo = false;
    els.video.onended = null;
    els.video.onerror = null;
    els.video.pause();
    els.video.hidden = true;
    els.img.hidden = false;
    els.sound.hidden = true;
    startImageClock(token);
  }
  async function startVideo(token, image, videoUrl) {
    const v = els.video;
    v.hidden = false;
    v.playsInline = true;
    v.preload = "metadata";
    v.poster = image || "";
    v.muted = !wantSound();
    updateSoundButton();
    v.onplaying = () => { if (token === gen) els.img.hidden = true; };
    v.onended = () => { if (token === gen) go(1); };
    v.onerror = () => fallbackStill(token);
    v.src = videoUrl;
    try {
      await v.play();
    } catch {
      if (token !== gen) return;
      if (!v.muted) {
        v.muted = true;
        updateSoundButton();
        try { await v.play(); } catch { fallbackStill(token); return; }
      } else { fallbackStill(token); return; }
    }
    if (token !== gen) { v.pause(); return; }
    if (pauses.size) { v.pause(); return; }
    trackVideo(token);
  }

  function show(index) {
    if (!state) return;
    const token = ++gen;
    const item = state.items[index];
    state.index = index;
    state.useVideo = false;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    resetVideo();
    markSeen(item.id);
    const fields = state.fields || {};
    const field = fields[item.field] || {};
    const color = field.color || "#FFC530";
    const image = safeAsset(item.image);
    const videoUrl = safeAsset(item.video);
    els.field.hidden = !field.name;
    els.field.textContent = field.name || "";
    els.field.style.setProperty("--c", color);
    els.date.dateTime = item.date || "";
    els.date.textContent = item.date ? arDate(item.date) : "";
    els.title.textContent = item.title || "";
    els.caption.textContent = item.caption || "";
    const sources = Array.isArray(item.sources) ? item.sources : [];
    els.sources.innerHTML = sources.map((src) => {
      const href = safeHttp(src && src.url);
      const name = esc(src && src.name || href);
      return href ? `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${name}</a></li>` : (name ? `<li>${name}</li>` : "");
    }).join("");
    els.sources.hidden = !els.sources.innerHTML;
    const creditUrl = safeHttp(item.creditUrl);
    if (item.credit) {
      els.credit.hidden = false;
      els.credit.innerHTML = creditUrl
        ? `<a href="${esc(creditUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.credit)}</a>`
        : esc(item.credit);
    } else els.credit.hidden = true;
    els.img.hidden = false;
    els.img.alt = item.title || "";
    if (image) els.img.src = image;
    else els.img.removeAttribute("src");
    els.progress.innerHTML = state.items.map((_, i) => `<span class="story-seg${i < index ? " is-done" : ""}${i === index ? " is-on" : ""}"><i></i></span>`).join("");
    els.live.textContent = `القصة ${arNum(index + 1)} من ${arNum(state.items.length)}: ${item.title || ""}`;
    els.sound.hidden = !videoUrl;
    if (videoUrl) {
      state.useVideo = true;
      startVideo(token, image, videoUrl);
    } else startImageClock(token);
  }

  function go(dir) {
    if (!state) return false;
    const next = state.index + dir;
    if (next >= state.items.length) { close(); return true; }
    if (next < 0) return false;
    pauses.clear();
    viewer.classList.remove("is-paused");
    show(next);
    return true;
  }
  function setInert(on) {
    for (const el of document.body.children) {
      if (el === viewer) continue;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    }
  }
  function onKey(e) {
    if (viewer.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    const rtl = document.documentElement.dir !== "ltr";
    if (e.key === "ArrowLeft") { e.preventDefault(); go(rtl ? 1 : -1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(rtl ? -1 : 1); }
    else if (e.key === "Tab") {
      const nodes = [...viewer.querySelectorAll("button, a[href]")].filter((el) => !el.hidden && !el.closest("[hidden]") && el.tabIndex >= 0);
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  function close() {
    gen += 1;
    pauses.clear();
    viewer.classList.remove("is-paused");
    if (frame) frame.style.transform = "";
    resetVideo();
    viewer.hidden = true;
    document.body.classList.remove("story-open");
    setInert(false);
    if (keysOn) { document.removeEventListener("keydown", onKey); keysOn = false; }
    const back = state && state.opener;
    state = null;
    if (back && typeof back.focus === "function") back.focus();
  }
  function open(items, index, opener) {
    const list = (Array.isArray(items) ? items : []).filter(Boolean);
    if (!list.length) return;
    state = {
      items: list,
      index: 0,
      opener: opener || document.activeElement,
      fields: open.fields || {},
      useVideo: false,
      raf: 0,
    };
    pauses.clear();
    viewer.classList.remove("is-paused");
    viewer.hidden = false;
    document.body.classList.add("story-open");
    setInert(true);
    if (!keysOn) { document.addEventListener("keydown", onKey); keysOn = true; }
    show(Math.min(Math.max(Number(index) || 0, 0), list.length - 1));
    const focusClose = () => { if (!viewer.hidden) els.close.focus(); };
    focusClose();
    setTimeout(focusClose, 0);
  }

  els.close.addEventListener("click", () => close());
  els.sound.addEventListener("click", async () => {
    if (!state?.useVideo) return;
    const nextMuted = !els.video.muted;
    if (nextMuted) {
      els.video.muted = true;
      setWantSound(false);
    } else {
      els.video.muted = false;
      setWantSound(true);
      try { await els.video.play(); if (state?.useVideo) trackVideo(gen); }
      catch {
        els.video.muted = true;
        setWantSound(false);
      }
    }
    updateSoundButton();
  });
  function onHitClick(dir, e) {
    if (e.detail !== 0) return;
    e.preventDefault();
    go(dir);
  }
  els.next.addEventListener("click", (e) => onHitClick(1, e));
  els.prev.addEventListener("click", (e) => onHitClick(-1, e));
  viewer.addEventListener("click", (e) => { if (e.target === viewer) close(); });

  let gesture = null;
  els.media.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("a, .story-close, .story-sound")) return;
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), target: e.target };
    pauseFor("hold");
    if (e.cancelable) e.preventDefault();
    try { els.media.setPointerCapture(e.pointerId); } catch { /* بعض المتصفحات */ }
  });
  els.media.addEventListener("pointermove", (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const dy = e.clientY - gesture.y;
    const dx = e.clientX - gesture.x;
    frame.style.transform = dy > 0 && dy > Math.abs(dx) ? `translateY(${Math.min(dy, 220)}px)` : "";
  });
  function endGesture(e, cancel) {
    if (!gesture || (e && e.pointerId !== gesture.id)) return;
    const g = gesture;
    gesture = null;
    frame.style.transform = "";
    if (cancel || !e) { resumeFor("hold"); return; }
    const dy = e.clientY - g.y;
    const dx = e.clientX - g.x;
    if (dy > 90 && dy > Math.abs(dx) * 1.15) { pauses.clear(); close(); return; }
    const held = performance.now() - g.t > 220;
    const moved = Math.hypot(dx, dy) > 16;
    const hit = g.target.closest?.(".story-hit-next, .story-hit-prev");
    if (!held && !moved && hit) {
      if (!go(hit.classList.contains("story-hit-next") ? 1 : -1)) resumeFor("hold");
      return;
    }
    resumeFor("hold");
  }
  els.media.addEventListener("pointerup", (e) => endGesture(e, false));
  els.media.addEventListener("pointercancel", (e) => endGesture(e, true));
  els.copy.addEventListener("pointerdown", () => pauseFor("read"));
  els.copy.addEventListener("pointerup", () => { if (!els.copy.contains(document.activeElement)) resumeFor("read"); });
  els.copy.addEventListener("pointercancel", () => resumeFor("read"));
  els.copy.addEventListener("focusin", () => pauseFor("read"));
  els.copy.addEventListener("focusout", (e) => { if (!els.copy.contains(e.relatedTarget)) resumeFor("read"); });
  document.addEventListener("visibilitychange", () => {
    if (!state) return;
    if (document.hidden) pauseFor("hidden");
    else resumeFor("hidden");
  });

  function todayButton() {
    const first = todayItems[0] || {};
    const cover = safeAsset(first.image) || `${ACF.BASE || ""}assets/img/emblem-sm.png`;
    const emblem = `${ACF.BASE || ""}assets/img/emblem-sm.png`;
    const photo = cover !== emblem;
    return `<div role="listitem"><button type="button" class="story-bubble story-today" aria-label="معلومة اليوم">
      <span class="story-ring">
        <svg class="story-ring-segs" viewBox="0 0 100 100" aria-hidden="true" focusable="false"></svg>
        <span class="story-avatar${photo ? " has-photo" : ""}"><img src="${esc(cover)}" alt="" loading="lazy" decoding="async" width="74" height="74"></span>
      </span>
      <span class="story-label">معلومة اليوم</span>
    </button></div>`;
  }
  async function renderHome() {
    const bar = document.getElementById("stories-bar");
    const tray = document.getElementById("stories-tray");
    if (!bar || !tray) return;
    const today = riyadhToday();
    let data, fields;
    try { [data, fields] = await Promise.all([getJSON("data/maalouma.json"), fieldsP]); }
    catch { bar.hidden = true; return; }
    open.fields = fields;
    todayItems = (data.items || []).filter((item) => item && item.date === today);
    if (!todayItems.length) { bar.hidden = true; tray.replaceChildren(); return; }
    tray.innerHTML = todayButton();
    syncTodayRing();
    bar.hidden = false;
  }
  const tray = document.getElementById("stories-tray");
  if (tray) {
    tray.addEventListener("click", (e) => {
      const btn = e.target.closest(".story-today, .story-bubble");
      if (!btn) return;
      e.preventDefault();
      open(todayItems, firstUnseenIndex(todayItems), btn);
    });
    renderHome();
    document.addEventListener("acf:riyadh-day", renderHome);
  } else {
    fieldsP.then((fields) => { open.fields = fields; }).catch(() => {});
  }

  function armDayClock() {
    clearTimeout(armDayClock.t);
    armDayClock.t = setTimeout(() => {
      document.dispatchEvent(new CustomEvent("acf:riyadh-day", { detail: { today: riyadhToday() } }));
      armDayClock();
    }, msUntilNextRiyadhMidnight());
  }
  armDayClock();
  window.ACFStories = { open, close, riyadhToday };
})();
