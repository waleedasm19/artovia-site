/* يوريا: الدخول بالضغط المطوّل على زر الشريط السفلي، ومقدّمة سينمائية قصيرة (~٢٫٦ث) قبل صفحة المحادثة.
   - ضغطة قصيرة: تلميح «اضغط مطوّلًا لدخول يوريا» واهتزازة صغيرة للزر.
   - ضغط مطوّل (٨٠٠م.ث): حلقة حمراء تمتلئ مع نبضات اهتزاز خفيفة، ثم اهتزاز قوي وتبدأ المقدّمة. الإفلات المبكر يلغي بسلاسة.
   - لوحة المفاتيح: الضغط المطوّل على Enter/Space، أو نقرة عادية من لوحة المفاتيح، تدخل مباشرة (إتاحة).
   - روابط القائمة إلى yuria.html تدخل مباشرة مع المقدّمة. المقدّمة تُتخطّى بلمسة، وتُختصر إلى تلاشٍ قصير مع تقليل الحركة. */
(() => {
  "use strict";
  const HOLD = 800, PAGE = "yuria.html";
  const here = (location.pathname.split("/").pop() || "index.html");
  const onYuria = here === PAGE;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
  const prefs = () => { try { return JSON.parse(localStorage.getItem("yuria-settings") || "{}"); } catch { return {}; } };
  const buzz = (p) => { if (prefs().vibrate === false) return; try { navigator.vibrate && navigator.vibrate(p); } catch { /* */ } };
  // الدخول: بمقدّمة سينمائية، أو مباشرة إن أطفأها المستخدم من إعدادات يوريا
  const enter = () => {
    if (prefs().intro === false) { try { sessionStorage.setItem("yuria-arrive", "1"); } catch { /* */ } location.href = PAGE; return; }
    play();
  };

  /* ===== المقدّمة ===== */
  const CSS = `
.yi{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#020307;contain:strict;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.yi *{pointer-events:none}
.yi canvas{position:absolute;inset:0;width:100%;height:100%}
.yi-neb{position:absolute;inset:-20%;background:
 radial-gradient(40% 32% at 28% 30%,rgba(190,30,60,.30),transparent 70%),
 radial-gradient(36% 30% at 76% 22%,rgba(90,120,220,.22),transparent 70%),
 radial-gradient(50% 40% at 60% 62%,rgba(120,20,50,.20),transparent 72%);
 filter:blur(8px);opacity:0;animation:yi-neb 2.7s ease-out forwards}
@keyframes yi-neb{0%{opacity:0;transform:scale(1.15)}30%{opacity:1}100%{opacity:1;transform:scale(1)}}
.yi-earth{position:absolute;left:50%;width:240vmax;height:240vmax;bottom:calc(-240vmax + 20vh);border-radius:50%;transform:translate(-50%,30vh);
 background:radial-gradient(circle at 50% 0%,#13284a 0,#0a1830 5%,#050c1a 14%,#02050c 34%,#010205 60%);
 box-shadow:0 0 0 1px rgba(175,212,255,.6),0 -3px 22px 3px rgba(125,180,255,.6),0 -16px 70px 16px rgba(70,120,235,.3),inset 0 10px 34px -12px rgba(170,215,255,.75);
 animation:yi-earth 2.7s cubic-bezier(.16,.84,.3,1) forwards}
.yi-earth::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(ellipse 9% 1.6% at 42% 0.4%,rgba(220,235,255,.55),transparent 100%);mix-blend-mode:screen}
@keyframes yi-earth{0%{transform:translate(-50%,30vh)}45%{transform:translate(-50%,0)}78%{transform:translate(-50%,-2vh);opacity:1}100%{transform:translate(-50%,8vh) scale(1.08);opacity:0}}
.yi-stage{position:absolute;left:50%;top:44%;width:min(46vmin,230px);aspect-ratio:1;transform:translate(-50%,-50%)}
.yi-glow{position:absolute;inset:-70%;border-radius:50%;background:radial-gradient(circle,rgba(255,60,85,.45),rgba(229,37,63,.14) 35%,transparent 62%);opacity:0;animation:yi-glow 2.7s ease-out forwards}
@keyframes yi-glow{0%,18%{opacity:0;transform:scale(.4)}40%{opacity:1;transform:scale(1)}74%{opacity:.75}100%{opacity:0;transform:scale(2.2)}}
.yi-badge{position:absolute;inset:0;width:100%;height:100%;opacity:0;animation:yi-badge 2.7s cubic-bezier(.2,.9,.25,1) forwards}
@keyframes yi-badge{0%,16%{opacity:0;transform:scale(.3) rotate(-25deg);filter:blur(16px) brightness(2)}40%{opacity:1;transform:scale(1.04) rotate(0);filter:blur(0) brightness(1.25)}50%{transform:scale(1);filter:blur(0) brightness(1)}76%{opacity:1;transform:scale(1);filter:blur(0) brightness(1)}100%{opacity:0;transform:scale(7);filter:blur(10px)}}
.yi-ring{position:absolute;inset:-14%;width:128%;height:128%;transform:rotate(-90deg);opacity:0;animation:yi-ringo 2.7s ease-out forwards}
.yi-ring circle{fill:none;stroke:url(#yi-rg);stroke-width:2.2;stroke-linecap:round;stroke-dasharray:302;stroke-dashoffset:302;filter:drop-shadow(0 0 6px rgba(255,70,95,.9));animation:yi-sweep 2.7s cubic-bezier(.55,.05,.25,1) forwards}
@keyframes yi-ringo{0%,26%{opacity:0}32%{opacity:1}62%{opacity:1}74%,100%{opacity:0;transform:rotate(-90deg) scale(1.25)}}
@keyframes yi-sweep{0%,28%{stroke-dashoffset:302}56%{stroke-dashoffset:0}100%{stroke-dashoffset:0}}
.yi-flare{position:absolute;left:50%;top:50%;width:170vw;height:2px;transform:translate(-50%,-50%) scaleX(0);opacity:0;
 background:linear-gradient(90deg,transparent,rgba(255,120,140,.0) 20%,rgba(255,200,210,.9) 47%,#fff 50%,rgba(200,220,255,.9) 53%,rgba(140,170,255,0) 80%,transparent);
 box-shadow:0 0 18px 3px rgba(255,90,110,.55);animation:yi-flare 2.7s ease-out forwards}
.yi-flare.b{width:1.5px;height:34vh;transform:translate(-50%,-50%) scaleY(0);background:linear-gradient(transparent,rgba(255,255,255,.7) 50%,transparent);box-shadow:none;animation-name:yi-flare2}
@keyframes yi-flare{0%,30%{opacity:0;transform:translate(-50%,-50%) scaleX(0)}37%{opacity:1;transform:translate(-50%,-50%) scaleX(1)}52%{opacity:0;transform:translate(-50%,-50%) scaleX(1.25)}100%{opacity:0}}
@keyframes yi-flare2{0%,31%{opacity:0;transform:translate(-50%,-50%) scaleY(0)}37%{opacity:.55;transform:translate(-50%,-50%) scaleY(1)}48%,100%{opacity:0}}
.yi-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,rgba(255,235,240,.55),transparent 45%);opacity:0;animation:yi-flash 2.7s ease-out forwards}
@keyframes yi-flash{0%,33%{opacity:0}37%{opacity:1}50%,100%{opacity:0}}
.yi-text{position:absolute;left:0;right:0;top:calc(44% + min(23vmin,115px) + 26px);display:grid;justify-items:center;gap:10px}
.yi-word{height:clamp(46px,11vmin,64px);width:auto;opacity:0;animation:yi-word 2.7s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes yi-word{0%,46%{opacity:0;transform:translateY(14px);filter:blur(8px)}62%{opacity:1;transform:none;filter:blur(0)}78%{opacity:1;transform:none;filter:blur(0)}92%,100%{opacity:0;transform:scale(1.15);filter:blur(4px)}}
.yi-tag{font:500 clamp(15px,3.6vmin,19px)/1.4 "Plex Arabic",system-ui,sans-serif;color:#aebcd6;letter-spacing:.02em;opacity:0;animation:yi-tag 2.7s ease-out forwards}
.yi-tag i{font-style:normal;background:linear-gradient(90deg,#ff6b7a,#e5253f);-webkit-background-clip:text;background-clip:text;color:transparent}
@keyframes yi-tag{0%,54%{opacity:0;letter-spacing:.35em}70%{opacity:1;letter-spacing:.02em}80%{opacity:1}94%,100%{opacity:0}}
.yi-veil{position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,#14161c,#0b0c10 70%);opacity:0;animation:yi-veil 2.7s ease-in forwards}
@keyframes yi-veil{0%,80%{opacity:0}100%{opacity:1}}
.yi-skip{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font:500 12px "Plex Arabic",system-ui,sans-serif;color:rgba(255,255,255,.38);opacity:0;animation:yi-tag 2.7s ease-out forwards;animation-delay:-.9s}
.yi.out{transition:opacity .22s ease;opacity:0}
.yi.reduced *{animation:none!important}
.yi.reduced .yi-badge{opacity:1;transform:none}.yi.reduced .yi-stage{animation:yi-rf .5s ease-out both}
.yi.reduced .yi-word,.yi.reduced .yi-tag{opacity:1}
@keyframes yi-rf{from{opacity:0}to{opacity:1}}
`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = CSS; document.head.append(s); };

  function stars(cv, startAt) {
    const ctx = cv.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
    let w = 0, h = 0;
    const size = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    // ثلاث طبقات بعمق مختلف: تتحرك نحو المشاهد بسرعات متفاوتة (اختلاف منظر)
    const N = Math.round(Math.min(360, (w * h) / 2600));
    const S = Array.from({ length: N }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * .9 + .1, r: Math.random() * 1.1 + .3, t: Math.random() * 6.28, c: Math.random() < .12 ? 1 : Math.random() < .2 ? 2 : 0 }));
    let raf = 0;
    const COL = ["255,255,255", "255,150,165", "170,195,255"];
    const draw = (now) => {
      const t = cv.parentNode?.dataset.t ? +cv.parentNode.dataset.t : (now - startAt) / 1000;
      ctx.clearRect(0, 0, w, h);
      const warp = t < 1.9 ? .05 + t * .08 : .2 + Math.pow(t - 1.9, 2) * 5.5; // يتسارع في الاندفاع الأخير
      const cx = w / 2, cy = h * .44, R = Math.max(w, h) * .62;
      for (const s of S) {
        const z = s.z - ((t * warp * .35) % 1) * (1 - s.z * .3);
        let zz = ((z % 1) + 1) % 1 || 1;
        const k = 1 / (zz * 1.6 + .25);
        const x = cx + s.x * R * k * .6, y = cy + s.y * R * k * .6;
        if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
        const a = Math.min(1, t * 1.4) * (.45 + .55 * Math.sin(s.t + t * 3) ** 2) * Math.min(1, (1 - zz) * 2.2 + .3);
        const r = s.r * k * .55;
        ctx.fillStyle = `rgba(${COL[s.c]},${a.toFixed(3)})`;
        if (warp > .5) { // خطوط الاندفاع
          const len = Math.min(60, (warp - .5) * 26 * k);
          const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
          ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(.6, r); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx / d * len, y + dy / d * len); ctx.stroke();
        } else { ctx.beginPath(); ctx.arc(x, y, Math.max(.35, r), 0, 6.283); ctx.fill(); }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }

  let playing = false;
  function play(opts = {}) {
    if (playing) return; playing = true; style();
    const go = () => {
      if (opts.navigate === false) return;
      try { sessionStorage.setItem("yuria-arrive", "1"); } catch { /* */ }
      location.href = opts.href || PAGE;
    };
    const el = document.createElement("div");
    el.className = "yi" + (reduced() ? " reduced" : ""); el.setAttribute("role", "presentation"); el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<canvas></canvas><div class="yi-neb"></div><div class="yi-earth"></div><div class="yi-flash"></div>
      <div class="yi-stage"><div class="yi-glow"></div>
        <svg class="yi-ring" viewBox="0 0 100 100"><defs><linearGradient id="yi-rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7183"/><stop offset=".5" stop-color="#e5253f"/><stop offset="1" stop-color="#8f1029"/></linearGradient></defs><circle cx="50" cy="50" r="48"/></svg>
        <img class="yi-badge" src="assets/app/yuria-badge-512.webp" alt="" decoding="sync"><i class="yi-flare"></i><i class="yi-flare b"></i></div>
      <div class="yi-text"><img class="yi-word" src="assets/app/yuria-wordmark-light.webp" alt=""><div class="yi-tag">حيث <i>يفهمك</i></div></div>
      <div class="yi-veil"></div><div class="yi-skip">المس للتخطي</div>`;
    document.body.append(el);
    document.documentElement.style.overflow = "hidden";
    const stop = reduced() ? () => {} : stars(el.querySelector("canvas"), performance.now());
    let done = false;
    const finish = (fast) => {
      if (done) return; done = true;
      if (fast) { el.classList.add("out"); setTimeout(() => { stop(); go(); }, 200); } else { stop(); go(); }
      if (opts.navigate === false) setTimeout(() => { el.remove(); document.documentElement.style.overflow = ""; playing = false; }, 260);
    };
    el.addEventListener("pointerdown", () => finish(true), { once: true });
    if (opts.hold == null) setTimeout(() => finish(false), reduced() ? 650 : 2650);
    window.__yuriaIntro = { el, finish };
    return el;
  }

  /* ===== الوصول إلى صفحة يوريا بعد المقدّمة ===== */
  if (onYuria) {
    try { sessionStorage.removeItem("yuria-arrive"); } catch { /* */ } // الصنف yuria-arrive يُضاف في <head> قبل أول رسم
  }

  /* ===== زر الشريط السفلي: ضغط مطوّل ===== */
  function hint(btn) {
    let t = document.querySelector(".yuria-hint");
    if (!t) { t = document.createElement("div"); t.className = "yuria-hint"; t.setAttribute("role", "status"); t.textContent = "اضغط مطوّلًا لدخول يوريا"; document.body.append(t); }
    clearTimeout(t._h); requestAnimationFrame(() => t.classList.add("on")); t._h = setTimeout(() => t.classList.remove("on"), 1900);
    btn.classList.remove("wobble"); void btn.offsetWidth; btn.classList.add("wobble"); buzz(12);
  }
  function wire(btn) {
    const bar = btn.querySelector(".tab-yuria-ring .bar"), C = 219.9;
    let t0 = 0, raf = 0, ticks = 0, active = false, fired = false, viaKey = false;
    const set = (p) => { bar.style.strokeDashoffset = String(C * (1 - p)); };
    const loop = (now) => {
      const p = Math.min(1, (now - t0) / (window.YURIA_HOLD_MS || HOLD)); set(p);
      const tk = Math.floor(p * 6); if (tk > ticks) { ticks = tk; buzz(7); }
      if (p >= 1) return complete();
      raf = requestAnimationFrame(loop);
    };
    const begin = (key) => {
      if (active || playing) return; active = true; fired = false; viaKey = key; ticks = 0; t0 = performance.now();
      btn.classList.add("holding"); raf = requestAnimationFrame(loop);
    };
    const cancel = () => {
      if (!active) return; active = false; cancelAnimationFrame(raf); btn.classList.remove("holding");
      bar.style.strokeDashoffset = ""; // ترجع الحلقة بانتقال ناعم
    };
    const complete = () => {
      active = false; fired = true; btn.classList.remove("holding"); btn.classList.add("entered");
      buzz([80, 40, 160]);
      setTimeout(enter, 90);
      setTimeout(() => { btn.classList.remove("entered"); bar.style.strokeDashoffset = ""; }, 3200);
    };
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("dragstart", (e) => e.preventDefault());
    btn.addEventListener("selectstart", (e) => e.preventDefault());
    btn.addEventListener("pointerdown", (e) => { if (e.button > 0) return; try { btn.setPointerCapture(e.pointerId); } catch { /* */ } begin(false); });
    btn.addEventListener("pointerup", () => { const was = active && !fired; const held = performance.now() - t0; cancel(); if (was && held < 350) btn._tap = true; });
    btn.addEventListener("pointercancel", cancel);
    btn.addEventListener("lostpointercapture", () => { if (active) cancel(); });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (e.detail === 0 && !fired) { enter(); return; }      // نقرة من لوحة المفاتيح: دخول مباشر
      if (btn._tap) { btn._tap = false; if (!onYuria) hint(btn); }
    });
    btn.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); begin(true); }
    });
    btn.addEventListener("keyup", (e) => {
      if ((e.key === "Enter" || e.key === " ") && viaKey) { const was = active; cancel(); if (was && !fired) enter(); } // الإفلات المبكر من لوحة المفاتيح يدخل أيضًا
    });
  }

  const start = () => {
    const btn = document.querySelector(".app-tabbar .tab-yuria");
    if (btn) wire(btn);
    // روابط القائمة والترويسة إلى يوريا: دخول مباشر مع المقدّمة
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.(`a[href="${PAGE}"]`);
      if (!a || a.classList.contains("tab-yuria") || onYuria || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
      e.preventDefault(); enter();
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.YuriaIntro = { play, enter };
})();
