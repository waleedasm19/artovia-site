/* أرشيف «معلومة وصورة»: ما قبل اليوم بتوقيت الرياض، مجمّعًا تنازليًا.
   ?date=YYYY-MM-DD يفتح ذلك اليوم. انقلاب اليوم يتم في المتصفح بلا إعادة بناء. */
(() => {
  "use strict";
  const ACF = window.ACF;
  const Stories = window.ACFStories;
  if (!ACF || !Stories) return;
  const { $, esc, arDate, arNum, getJSON, fieldsP } = ACF;
  const list = $("#maalouma-list");
  const note = $("#maalouma-note");
  const updated = $("#maalouma-updated");
  if (!list) return;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.5 6.8v10.4L18 12 8.5 6.8z"/></svg>';
  let groups = new Map();

  function wantedDate() {
    const value = new URLSearchParams(location.search).get("date") || "";
    return DATE_RE.test(value) ? value : "";
  }
  function postCount(n) {
    const word = n === 1 ? "منشور" : n === 2 ? "منشوران" : n >= 3 && n <= 10 ? "منشورات" : "منشورًا";
    return `${arNum(n)} ${word}`;
  }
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
  function empty(title, text, href, label) {
    return `<div class="empty maalouma-empty"><b>${esc(title)}</b><p>${esc(text)}</p>${href ? `<a class="btn btn-ghost" href="${esc(href)}">${esc(label)}</a>` : ""}</div>`;
  }
  function card(item, fields, index) {
    const field = fields[item.field] || {};
    const image = safeAsset(item.image);
    const video = safeAsset(item.video);
    const sources = (Array.isArray(item.sources) ? item.sources : []).map((src) => {
      const href = safeHttp(src && src.url);
      const name = esc(src && src.name || href);
      if (!name) return "";
      return href ? `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${name}</a></li>` : `<li>${name}</li>`;
    }).join("");
    return `<article class="maalouma-card" style="--c:${esc(field.color || "#FFC530")}">
      <button type="button" class="maalouma-open" data-date="${esc(item.date)}" data-index="${index}" aria-label="${esc(item.title || "منشور")}${video ? "، مقطع" : ""}">
        <span class="maalouma-cover">${image ? `<img src="${esc(image)}" alt="" loading="lazy" decoding="async">` : ""}${video ? `<span class="maalouma-play">${PLAY}</span>` : ""}</span>
        <span class="maalouma-body">
          ${field.name ? `<span class="chip">${esc(field.name)}</span>` : ""}
          <h3>${esc(item.title || "")}</h3>
          ${item.caption ? `<p>${esc(item.caption)}</p>` : ""}
        </span>
      </button>
      ${sources ? `<ul class="maalouma-sources">${sources}</ul>` : ""}
    </article>`;
  }
  function daysHtml(dates, fields, target) {
    return `<div class="maalouma-days">${dates.map((date) => {
      const items = groups.get(date) || [];
      return `<section class="maalouma-group${date === target ? " is-target" : ""}" id="day-${esc(date)}">
        <header class="maalouma-day"><h2>${arDate(date)}</h2><span>${postCount(items.length)}</span></header>
        <div class="maalouma-grid">${items.map((item, i) => card(item, fields, i)).join("")}</div>
      </section>`;
    }).join("")}</div>`;
  }

  async function render() {
    const todayValue = Stories.riyadhToday();
    let data, fields;
    try { [data, fields] = await Promise.all([getJSON("data/maalouma.json"), fieldsP]); }
    catch {
      note.replaceChildren();
      list.innerHTML = empty("تعذّر التحميل", "لم نصل إلى قائمة المعلومة والصورة. حدّث الصفحة بعد قليل.", "", "");
      return;
    }
    if (updated) {
      if (data.updated) { updated.hidden = false; updated.textContent = "آخر تحديث: " + arDate(String(data.updated).slice(0, 10)); }
      else updated.hidden = true;
    }
    const items = (data.items || []).filter((item) => item && DATE_RE.test(item.date || "") && item.date < todayValue);
    groups = new Map();
    items.forEach((item) => {
      if (!groups.has(item.date)) groups.set(item.date, []);
      groups.get(item.date).push(item);
    });
    const dates = [...groups.keys()].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    const want = wantedDate();
    note.innerHTML = "";
    if (want && want > todayValue) {
      list.innerHTML = empty("هذا اليوم لم يأتِ بعد", `بتوقيت الرياض، ${arDate(want)} لا يزال في المستقبل.`, "maalouma.html", "عرض الأرشيف");
      return;
    }
    if (want === todayValue) {
      note.innerHTML = `<div class="maalouma-banner"><p>منشورات اليوم ما زالت في قصص الصفحة الرئيسية، وتصل إلى الأرشيف بعد منتصف الليل بتوقيت الرياض.</p><a class="btn btn-ghost" href="./">قصص اليوم</a></div>`;
    }
    if (want && want < todayValue) {
      const day = groups.get(want) || [];
      if (!day.length) {
        list.innerHTML = empty("لا شيء في هذا اليوم", `لا توجد منشورات مؤرشفة بتاريخ ${arDate(want)}.`, "maalouma.html", "عرض كل الأيام");
        return;
      }
      note.innerHTML = `<div class="maalouma-filter"><p>منشورات ${arDate(want)} فقط.</p><a class="link-arrow" href="maalouma.html">كل الأيام</a></div>`;
      list.innerHTML = daysHtml([want], fields, want);
      return;
    }
    if (!dates.length) {
      list.innerHTML = empty("الأرشيف بانتظار أول يوم", "تُنشر «معلومة وصورة» كل يوم على الصفحة الرئيسية. بعد منتصف الليل بتوقيت الرياض تنتقل إلى هنا، صورةً أو مقطعًا وشرحًا ومصادره.", "./", "إلى قصص اليوم");
      return;
    }
    list.innerHTML = daysHtml(dates, fields, want === todayValue ? "" : want);
  }

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".maalouma-open");
    if (!btn || !list.contains(btn)) return;
    e.preventDefault();
    const bucket = groups.get(btn.dataset.date) || [];
    Stories.open(bucket, Number(btn.dataset.index) || 0, btn);
  });
  render();
  document.addEventListener("acf:riyadh-day", render);
})();
