/* يوريا: واجهة المحادثة. للمسجّلين فقط؛ المحادثات في Supabase (ai_conversations / ai_messages) ومحمية بـ RLS،
   والأسئلة تمر عبر الدالة yuria التي تحفظ المفتاح وتبث الرد (SSE). */
(() => {
  "use strict";
  const C = window.ACF_CONFIG || {};
  const FN = (C.yuriaUrl || (C.supabaseUrl ? C.supabaseUrl + "/functions/v1/yuria" : ""));
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SUGGEST = ["ليش زحل يطفو لو وُجد حوض ماء كبير بما يكفي؟", "اشرح لي الصفر المطلق ببساطة", "وش آخر الأخبار العلمية في موقع إرتوفيا؟", "كيف اكتُشف البنسلين؟"];
  let A, sb, user, convs = [], current = null, busy = false, ctrl = null;
  /* إعدادات يوريا (محفوظة في هذا الجهاز): طول الإجابة، حجم الخط، المقدّمة، الاهتزاز، المصادر */
  const DEF = { len: "medium", font: "md", intro: true, vibrate: true, sources: true };
  const load = () => { try { return { ...DEF, ...JSON.parse(localStorage.getItem("yuria-settings") || "{}") }; } catch { return { ...DEF }; } };
  let S = load();
  const save = () => { try { localStorage.setItem("yuria-settings", JSON.stringify(S)); } catch { /* */ } };
  const applyPrefs = () => {
    const r = $("yuria");
    r.classList.toggle("f-sm", S.font === "sm"); r.classList.toggle("f-lg", S.font === "lg"); r.classList.toggle("nosrc", !S.sources);
    document.querySelectorAll("#yuria-sheet .ys-seg").forEach((g) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(S[g.dataset.key] === b.dataset.v))));
    document.querySelectorAll("#yuria-sheet .ys-switch").forEach((b) => b.setAttribute("aria-checked", String(!!S[b.dataset.key])));
  };
  try { localStorage.removeItem("yuria-current-" + (user?.id || "")); } catch { /* */ }

  document.addEventListener("DOMContentLoaded", init);
  // الشاشة الفعلية فوق لوحة المفاتيح (iOS لا يصغّر نافذة الصفحة)
  const vv = window.visualViewport;
  const fit = () => { if (vv) { document.getElementById("yuria")?.style.setProperty("--yvh", vv.height + "px"); if (vv.offsetTop) scrollTo(0, 0); } };
  vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
  // كل دخول إلى يوريا يبدأ بمحادثة جديدة (حتى عند الرجوع من الذاكرة المؤقتة للمتصفح)؛ المحادثات السابقة تبقى في القائمة
  addEventListener("pageshow", (e) => { if (e.persisted && !busy && user) { setCurrent(null); showEmpty(); loadConvs(); } });

  async function init() {
    if (MAINT) { try { applyPrefs(); fit(); wireSheet(); } catch { /* */ } suspended(); }
    A = window.ACFAuth; if (!A) return;
    await A.ready;
    let started = false;
    A.onChange((u) => { if (!started || (u?.id || null) !== (user?.id || null)) { started = true; user = u; start(); } });
  }

  /* إيقاف مؤقت (2026-12-11) ضمن أعمال صيانة الموقع، إلى إشعار آخر. لإعادة التشغيل اجعلها false. */
  const MAINT = true;
  function suspended() {
    document.body.classList.add("yuria-suspended");
    for (const id of ["yuria-form", "yuria-list-btn", "yuria-new", "yuria-note"]) $(id).hidden = true;
    const input = $("yuria-input"); if (input) { input.disabled = true; input.value = ""; }
    const send = $("yuria-send"); if (send) send.disabled = true;
    $("yuria-body").innerHTML = `<div class="yuria-suspended-card" role="status">
      <span class="ysc-badge">إشعار رسمي</span>
      <h2>تم إيقاف «يوريا» مؤقتًا إلى إشعار آخر</h2>
      <p>تُحيطكم مؤسسة إرتوفيا الخيرية علمًا بأنه قد تم إيقاف المساعد الذكي «يوريا» مؤقتًا، وذلك ضمن أعمال الصيانة والتطوير التي تُجرى حاليًّا على الموقع، وسيُعلَن عن عودته فور اكتمالها.</p>
      <p>ونودّ التأكيد أن بإمكانكم الاستمرار في الاستفادة من خدمات الموقع الأخرى، كتصفّح المنصة وقراءة الكتب وتحميلها، كالمعتاد.</p>
      <p class="ysc-thanks">نعتذر عن أي إزعاج، ونشكر لكم تفهّمكم.<br><b>إدارة مؤسسة إرتوفيا الخيرية</b></p>
      <div class="ysc-actions"><a class="ysc-btn primary" href="library.html">تصفّح المكتبة وتحميل الكتب</a><a class="ysc-btn" href="./">العودة إلى الرئيسية</a></div>
    </div>`;
  }

  function start() {
    if (MAINT) { applyPrefs(); fit(); wireSheet(); renderAccount(); suspended(); closeDrawer(); return; }
    const body = $("yuria-body");
    const signed = !!user && A.live;
    document.body.classList.toggle("yuria-signed", signed);
    applyPrefs(); fit(); wireSheet(); renderAccount();
    for (const id of ["yuria-form", "yuria-list-btn", "yuria-new", "yuria-note"]) $(id).hidden = !signed;
    if (!signed) {
      body.innerHTML = A.gate("تحدّث مع يوريا", "سجّل دخولك عشان تستخدم يوريا") +
        `<p class="yuria-guest-hint">يوريا مساعد علمي يجيب بالعربية من مقالات إرتوفيا وأخبارها، ويحفظ محادثاتك في حسابك على كل أجهزتك.</p>`;
      closeDrawer(); return;
    }
    sb = A.client();
    wire();
    setCurrent(null); showEmpty(); loadConvs();   // دائمًا محادثة جديدة فارغة، ولا يُنشأ شيء في الخادم قبل أول رسالة
  }

  let wired = false;
  function wire() {
    if (wired) return; wired = true;
    const input = $("yuria-input");
    const grow = () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 160) + "px"; };
    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); $("yuria-form").requestSubmit(); } });
    $("yuria-form").addEventListener("submit", (e) => { e.preventDefault(); const q = input.value.trim(); if (q && !busy) { input.value = ""; grow(); ask(q); } });
    $("yuria-new").addEventListener("click", () => { if (busy) ctrl?.abort(); setCurrent(null); showEmpty(); closeDrawer(); input.focus(); });
    $("yuria-list-btn").addEventListener("click", () => ($("yuria-drawer").hidden ? openDrawer() : closeDrawer()));
    $("yuria-drawer-close").addEventListener("click", closeDrawer);
    $("yuria-scrim").addEventListener("click", closeDrawer);
    addEventListener("keydown", (e) => { if (e.key === "Escape") { closeDrawer(); closeSheet(); } });
    const clearAll = async () => {
      if (!convs.length || !confirm("حذف كل محادثاتك مع يوريا نهائيًّا؟")) return;
      const { error } = await sb.from("ai_conversations").delete().eq("user_id", user.id);
      if (error) return toast("تعذّر الحذف، حاول مجددًا.");
      convs = []; setCurrent(null); renderConvs(); showEmpty(); closeDrawer(); closeSheet(); toast("حُذفت كل المحادثات.");
    };
    $("yuria-clear-all").addEventListener("click", clearAll); $("ys-clear").addEventListener("click", clearAll);
    $("yuria-convs").addEventListener("click", async (e) => {
      const del = e.target.closest("[data-del]"), open = e.target.closest("[data-open]");
      if (del) {
        const id = del.dataset.del;
        if (!confirm("حذف هذه المحادثة نهائيًّا؟")) return;
        const { error } = await sb.from("ai_conversations").delete().eq("id", id);
        if (error) return toast("تعذّر الحذف، حاول مجددًا.");
        convs = convs.filter((c) => c.id !== id); renderConvs();
        if (current === id) { setCurrent(null); showEmpty(); }
      } else if (open) { openConv(open.dataset.open); closeDrawer(); }
    });
  }

  /* ورقة الإعدادات */
  let sheetWired = false;
  function wireSheet() {
    if (sheetWired) return; sheetWired = true;
    $("yuria-settings-btn").addEventListener("click", () => { closeDrawer(); renderAccount(); applyPrefs(); $("yuria-sheet-wrap").hidden = false; $("ys-close").focus(); });
    $("ys-close").addEventListener("click", closeSheet); $("yuria-sheet-scrim").addEventListener("click", closeSheet);
    $("yuria-sheet").addEventListener("click", (e) => {
      const seg = e.target.closest(".ys-seg button"), sw = e.target.closest(".ys-switch");
      if (seg) { S[seg.parentNode.dataset.key] = seg.dataset.v; }
      else if (sw) { S[sw.dataset.key] = !S[sw.dataset.key]; if (sw.dataset.key === "vibrate" && S.vibrate) { try { navigator.vibrate?.(20); } catch { /* */ } } }
      else return;
      save(); applyPrefs();
    });
  }
  function closeSheet() { const w = $("yuria-sheet-wrap"); if (w) w.hidden = true; }
  function renderAccount() {
    const box = $("ys-account"); if (!box) return;
    const signed = !!user && A?.live;
    $("ys-clear").hidden = !signed;
    box.innerHTML = signed
      ? `<div><b>${esc(user.name || "حسابي")}</b><small>${esc(user.email || "")}</small></div><button type="button" id="ys-out">تسجيل الخروج</button>`
      : `<div><b>لم تسجّل دخولك</b><small>سجّل دخولك لتستخدم يوريا وتحفظ محادثاتك</small></div><a href="account.html?next=yuria.html">دخول</a>`;
    $("ys-out")?.addEventListener("click", async () => { await A.signOut(); closeSheet(); });
  }

  function openDrawer() { $("yuria-drawer").hidden = false; $("yuria-scrim").hidden = false; $("yuria-list-btn").setAttribute("aria-expanded", "true"); loadConvs(); }
  function closeDrawer() { $("yuria-drawer").hidden = true; $("yuria-scrim").hidden = true; $("yuria-list-btn")?.setAttribute("aria-expanded", "false"); }
  function setCurrent(id) { current = id; renderConvs(); }
  const toast = (m) => window.ACF?.toast ? window.ACF.toast(m) : alert(m);

  async function loadConvs() {
    const { data, error } = await sb.from("ai_conversations").select("id,title,updated_at").order("updated_at", { ascending: false }).limit(60);
    if (!error) { convs = data || []; renderConvs(); }
  }
  function renderConvs() {
    const ul = $("yuria-convs"); if (!ul) return;
    ul.innerHTML = convs.length ? convs.map((c) => `<li${c.id === current ? ' class="on"' : ""}>
      <button type="button" class="yuria-conv" data-open="${c.id}"><b>${esc(c.title)}</b><small>${fmtDate(c.updated_at)}</small></button>
      <button type="button" class="yuria-del" data-del="${c.id}" aria-label="حذف المحادثة" title="حذف"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></li>`).join("")
      : `<li class="yuria-convs-empty">لا توجد محادثات بعد.</li>`;
    $("yuria-clear-all").hidden = !convs.length;
  }
  const fmtDate = (d) => { try { return new Intl.DateTimeFormat("ar", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }).format(new Date(d)); } catch { return ""; } };

  function showEmpty() {
    const name = esc((user?.name || "").split(" ")[0]);
    $("yuria-body").innerHTML = `<div class="yuria-empty">
      <div class="yuria-hero"><img src="assets/app/yuria-badge-192.webp" srcset="assets/app/yuria-badge-192.webp 192w, assets/app/yuria-badge-256.webp 256w" sizes="96px" alt="" width="96" height="96"></div>
      <h2>أهلًا${name ? " " + name : ""}</h2><p class="yuria-tagline">أنا يوريا… <span>حيث يفهمك</span></p>
      <p>اسألني عن العلم والكون والصحة والتقنية، وأجيبك من مقالات إرتوفيا ومصادر موثوقة، وأذكر لك الروابط.</p>
      <div class="yuria-suggest">${SUGGEST.map((s) => `<button type="button">${esc(s)}</button>`).join("")}</div></div>`;
    $("yuria-body").querySelectorAll(".yuria-suggest button").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));
  }

  async function openConv(id) {
    setCurrent(id);
    const body = $("yuria-body"); body.innerHTML = `<div class="yuria-loading">جارٍ فتح المحادثة…</div>`;
    const { data, error } = await sb.from("ai_messages").select("id,role,content,sources").eq("conversation_id", id).order("id").limit(400);
    if (error) { body.innerHTML = `<div class="yuria-loading">تعذّر فتح المحادثة.</div>`; return; }
    body.innerHTML = `<div class="yuria-thread" id="yuria-thread"></div>`;
    for (const m of data || []) bubble(m.role, m.content, m.sources);
    scrollEnd(true);
  }

  function thread() {
    let t = $("yuria-thread");
    if (!t) { $("yuria-body").innerHTML = `<div class="yuria-thread" id="yuria-thread"></div>`; t = $("yuria-thread"); }
    return t;
  }
  function bubble(role, text, sources, pending) {
    const el = document.createElement("div");
    el.className = `yuria-msg ${role === "user" ? "me" : "ai"}${pending ? " pending" : ""}`;
    el.innerHTML = role === "user" ? `<div class="yuria-bubble" dir="auto">${esc(text)}</div>`
      : `<img class="yuria-av" src="assets/app/yuria-badge-64.webp" alt="" width="28" height="28"><div class="yuria-bubble" dir="auto">${pending ? '<span class="yuria-dots"><i></i><i></i><i></i></span>' : md(text, sources)}</div>`;
    if (role !== "user" && !pending) addSources(el, sources);
    thread().append(el); return el;
  }
  function addSources(el, sources) {
    if (!sources?.length) return;
    const box = document.createElement("div"); box.className = "yuria-sources";
    box.innerHTML = `<b>المصادر من موقع إرتوفيا</b>` + sources.map((s) =>
      `<a href="${esc(s.url)}"><span class="n">${s.n}</span><span class="t">${esc(s.title)}</span>${s.kind ? `<small>${esc(s.kind)}${s.source ? " · " + esc(s.source) : ""}</small>` : ""}</a>`).join("");
    el.querySelector(".yuria-bubble").append(box);
  }
  /* تنسيق آمن بسيط: نهرب HTML أولًا، ثم عريض ومائل وقوائم وعناوين وروابط وأرقام المصادر */
  function md(text, sources) {
    const by = Object.fromEntries((sources || []).map((s) => [String(s.n), s]));
    const inline = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*(?!\s)([^*\n]+?)\*(?=[\s).,،؛!?؟]|$)/g, "$1<em>$2</em>")
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/(https?:\/\/[^\s<"]+[^\s<".,،؛)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
      .replace(/\[(\d{1,2})\]/g, (m, n) => by[n] ? `<a class="yuria-cite" href="${esc(by[n].url)}" title="${esc(by[n].title)}">${n}</a>` : `<sup>${n}</sup>`);
    const out = []; let list = null;
    for (const raw of String(text || "").split("\n")) {
      const line = raw.trimEnd();
      const ul = line.match(/^\s*[-*•]\s+(.*)/), ol = line.match(/^\s*(\d+)[.)]\s+(.*)/), h = line.match(/^#{1,4}\s+(.*)/);
      if (ul || ol) {
        const tag = ul ? "ul" : "ol";
        if (list !== tag) { if (list) out.push(`</${list}>`); out.push(`<${tag}>`); list = tag; }
        out.push(`<li>${inline(ul ? ul[1] : ol[2])}</li>`); continue;
      }
      if (list) { out.push(`</${list}>`); list = null; }
      if (h) out.push(`<h3>${inline(h[1])}</h3>`); else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
    if (list) out.push(`</${list}>`);
    return out.join("");
  }
  function scrollEnd(force) {
    const se = $("yuria-body"); if (!se) return;
    const near = se.scrollHeight - se.scrollTop - se.clientHeight < 220;
    if (force || near) se.scrollTo({ top: se.scrollHeight, behavior: force ? "auto" : "smooth" });
  }

  async function ask(q) {
    if (busy) return; busy = true; $("yuria-send").disabled = true;
    if (!current) thread().innerHTML = "";
    bubble("user", q); const ai = bubble("model", "", null, true); scrollEnd(true);
    const bub = ai.querySelector(".yuria-bubble");
    let text = "", raf = 0, failed = false;
    const paint = () => { raf = 0; bub.innerHTML = md(text) + '<span class="yuria-caret"></span>'; scrollEnd(); };
    try {
      const token = await A.token();
      if (!token) { start(); return; }
      ctrl = new AbortController();
      const res = await fetch(FN, { method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, apikey: C.supabaseKey },
        body: JSON.stringify({ conversation_id: current, message: q, length: S.len }) });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        if (res.status === 401) { toast(j.message || "سجّل دخولك عشان تستخدم يوريا"); user = null; start(); return; }
        throw Object.assign(new Error(j.message || "تعذّر على يوريا الرد الآن، حاول بعد قليل."), { cap: res.status === 429 });
      }
      ai.classList.remove("pending");
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (chunk.match(/^event: (.*)$/m) || [])[1], dl = (chunk.match(/^data: (.*)$/m) || [])[1];
          if (!ev || !dl) continue;
          const d = JSON.parse(dl);
          if (ev === "meta") { if (d.conversation_id && d.conversation_id !== current) { setCurrent(d.conversation_id); loadConvs(); } }
          else if (ev === "delta") { text += d.t; if (!raf) raf = requestAnimationFrame(paint); }
          else if (ev === "done") { cancelAnimationFrame(raf); raf = 0; bub.innerHTML = md(text, d.sources); addSources(ai, d.sources); loadConvs(); }
          else if (ev === "error") { failed = true; throw new Error(d.message); }
        }
      }
    } catch (e) {
      if (e.name === "AbortError") return;
      cancelAnimationFrame(raf); ai.classList.remove("pending"); ai.classList.add(e.cap ? "cap" : "err");
      bub.innerHTML = (text ? md(text) : "") + `<p class="yuria-errline">${esc(e.message)}</p>`;
      if (!failed && !e.cap) { /* شبكة */ }
    } finally { busy = false; $("yuria-send").disabled = false; ctrl = null; scrollEnd(); }
  }
})();
