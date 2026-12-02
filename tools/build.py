#!/usr/bin/env python3
"""يبني صفحات الموقع الثابتة من tools/pages/*.html بإضافة الترويسة والشريط والتذييل الموحّدة.
كل قالب يبدأ بسطر تعليق JSON:  <!--{"title":"...","desc":"...","nav":"library","scripts":["library.js"]}-->
التشغيل: python3 tools/build.py   (يكتب الصفحات في جذر الموقع)
"""
import json, os, re, glob, hashlib, html
APP_STARTUP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "app", "startup-images.json"), encoding="utf-8"))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "مؤسسة إرتوفيا الخيرية"
NAV = [("index", "الرئيسية", "./"), ("library", "المكتبة", "library.html"), ("magazine", "مجلة المدار", "magazine.html"),
       ("rawaq", "الرواق", "rawaq.html"), ("news", "الأخبار العلمية", "news.html"), ("maalouma", "معلومة وصورة", "maalouma.html"), ("world", "مقالات عالمية", "world.html"), ("writers", "الكتّاب", "writers.html"), ("knowledge", "معلومات عامة", "knowledge.html"), ("about", "عن المؤسسة", "about.html"), ("services", "خدماتنا", "services.html"), ("yuria", "يوريا", "yuria.html")]

ICONS = {
 "moon": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
 "gear": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
 "user": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
 "mail": '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
 "menu": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
 "next": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
 "prev": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>',
 "pause": '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
}

SERVICES_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>'

def services_grid():
    """يبني شبكة البطاقات من data/services.json (انظر حقل _how في الملف)."""
    data = json.load(open(os.path.join(ROOT, "data", "services.json"), encoding="utf-8"))
    cards = []
    for it in data.get("items", []):
        name = html.escape(it.get("name") or "")
        desc = html.escape(it.get("desc") or "")
        kicker = html.escape(it.get("kicker") or "")
        logo = it.get("logo") or ""
        url = it.get("url") or ""
        cta = html.escape(it.get("cta") or "تعرّف عليها")
        img = f'<img src="{html.escape(logo)}" alt="" width="72" height="72">' if logo else ""
        kick = f'<span class="service-kicker">{kicker}</span>' if kicker else ""
        if it.get("coming") or not url:
            action = '<span class="chip">قريبًا</span>'
        else:
            ext = ' target="_blank" rel="noopener"' if it.get("external") else ""
            action = f'<a class="btn btn-ghost" href="{html.escape(url)}"{ext}>{cta}</a>'
        cards.append(f'<article class="service-card reveal">{img}<div class="service-copy">{kick}<h2>{name}</h2><p>{desc}</p></div>{action}</article>')
    if not cards:
        return '<p class="empty">لا توجد خدمات معروضة حاليًا.</p>'
    return '<div class="services-grid">' + "".join(cards) + "</div>"

# أين يعود زر الرجوع حين لا يوجد تاريخ تصفّح داخل الموقع (فتح مباشر من رابط خارجي أو إشعار)
BACK_PARENT = {"article.html": "news.html", "essay.html": "world.html", "book.html": "library.html", "field.html": "library.html",
               "reader.html": "library.html"}
BACK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'

def back_btn(page):
    """زر الرجوع في كل صفحة داخلية (ليس الرئيسية): يعمل في المتصفح وفي التطبيق المثبّت حيث لا زر رجوع للمتصفح."""
    if not page or page == "index.html":
        return ""
    return f'<a class="icon-btn back-btn" href="{BACK_PARENT.get(page, "./")}" data-back aria-label="رجوع" title="رجوع">{BACK_ICON}</a>\n '

def header(nav, page=""):
    parts = []
    for k, title, href in NAV:
        cur = ' aria-current="page"' if k == nav else ""
        if k == "services":
            parts.append(f'<li class="nav-services"><a href="{href}"{cur}>{SERVICES_ICON}<span>{title}</span></a></li>')
        else:
            parts.append(f'<li><a href="{href}"{cur}>{title}</a></li>')
    links = "".join(parts)
    return f'''<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<div class="nebula" aria-hidden="true"></div><canvas id="stars" aria-hidden="true"></canvas>
<header class="site-header"><div class="wrap nav">
 {back_btn(page)}<a class="brand" href="./" aria-label="{SITE}، الصفحة الرئيسية"><img src="assets/img/emblem-sm.png?v=2" alt="" width="46" height="46"><span><b>{SITE}</b><small>ACF</small></span></a>
 <ul class="nav-links" id="nav-links">{links}</ul>
 <div class="nav-tools">
  <button class="icon-btn theme-btn" type="button" aria-label="تبديل المظهر الليلي والنهاري">{ICONS["moon"]}</button>
  <a class="icon-btn" href="settings.html" aria-label="الإعدادات"{" aria-current=\"page\"" if nav == "settings" else ""}>{ICONS["gear"]}</a>
  <button class="story-today" id="header-story" type="button" hidden aria-label="معلومة اليوم" title="معلومة اليوم">
   <span class="story-ring"><svg class="story-ring-segs" viewBox="0 0 100 100" aria-hidden="true" focusable="false"></svg><span class="story-avatar"><img src="assets/img/emblem-sm.png?v=2" alt="" width="40" height="40"></span></span>
  </button>
  <a class="icon-btn account-btn" href="account.html" aria-label="تسجيل الدخول" data-icon='{ICONS["user"]}'>{ICONS["user"]}</a>
  <button class="icon-btn menu-btn" type="button" aria-label="القائمة" aria-controls="nav-links" aria-expanded="false">{ICONS["menu"]}</button>
 </div></div></header>
<div class="ticker" role="region" aria-label="آخر أخبار العلم والتقنية">
 <a class="ticker-label" href="news.html"><span class="dot"></span>العلم الآن</a>
 <div class="ticker-viewport"><div class="ticker-track"><span class="ticker-item">جارٍ تحميل آخر الأخبار…</span></div></div>
 <button class="ticker-pause" type="button" aria-label="إيقاف الشريط">{ICONS["pause"]}</button>
</div>
<section class="qbar" aria-roledescription="شريط اقتباسات" aria-label="اقتباس اليوم من مقالات المنصة">
 <div class="qbar-label"><span>اقتباس اليوم</span><small class="qbar-count" aria-hidden="true"></small></div>
 <div class="qbar-stage" aria-live="polite"></div>
</section>'''

FOOTER = f'''<footer class="site-footer"><div class="wrap">
 <div class="foot-grid">
  <div class="foot-brand"><a class="brand" href="./"><img src="assets/img/emblem-sm.png?v=2" alt="" width="46" height="46"><span><b>{SITE}</b><small>ACF · Artovia Charitable Foundation</small></span></a>
   <p>منصة عربية للعلم والمعرفة: نؤلّف الكتب العلمية ونترجمها ونراجعها، وننشرها مجانًا لكل قارئ.</p>
   <span class="free-seal">إصدار خيري مجاني، لا يُباع ولا يُشترى</span></div>
  <div><h4>المنصة</h4><ul><li><a href="library.html">المكتبة</a></li><li><a href="magazine.html">مجلة المدار</a></li><li><a href="rawaq.html">الرواق</a></li><li><a href="news.html">الأخبار العلمية</a></li><li><a href="maalouma.html">معلومة وصورة</a></li><li><a href="world.html">مقالات عالمية</a></li><li><a href="writers.html">الكتّاب</a></li><li><a href="knowledge.html">معلومات عامة</a></li><li><a href="services.html">خدماتنا</a></li><li><a href="app.html">تطبيق إرتوفيا</a></li><li><a href="sources.html">مصادرنا وشكرنا</a></li><li><a href="account.html">حسابي</a></li><li><a href="settings.html">الإعدادات</a></li></ul></div>
  <div><h4>الحقوق</h4><ul><li><a href="rights.html">حقوق النشر والترخيص</a></li><li><a href="terms.html">شروط الاستخدام</a></li><li><a href="privacy.html">سياسة الخصوصية</a></li></ul></div>
  <div><h4>تواصل معنا</h4><ul><li><a href="mailto:artoviacentr@gmail.com" class="mail-link">{ICONS["mail"]}<span class="en">artoviacentr@gmail.com</span></a></li><li><a href="contact.html">صفحة التواصل</a></li><li><a href="about.html">عن المؤسسة</a></li><li class="insta" hidden><a href="#" target="_blank" rel="noopener">إنستغرام</a></li></ul></div>
 </div>
 <div class="foot-bottom"><span>© <span class="yr">٢٠٢٦</span> {SITE} (ACF). جميع الحقوق محفوظة وفق <a href="rights.html" style="text-decoration:underline">شروط الترخيص</a>.</span><span>خامات الكواكب: <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener" class="en" style="text-decoration:underline">Solar System Scope</a> (CC BY 4.0)، وصور الكويكبات والنيازك: NASA وJAXA وNOIRLab · صُنع بعناية للقارئ العربي</span></div>
</div></footer>'''

STARTUP = "".join(f'<link rel="apple-touch-startup-image" media="{i["media"]}" href="{i["url"]}">' for i in APP_STARTUP)
# وضع التطبيق: حين يُفتح من الشاشة الرئيسية تظهر شاشة البداية مرة واحدة في كل جلسة، ويظهر الشريط السفلي.
APP_MODE = ('try{var d=document.documentElement,q=sessionStorage;if(matchMedia("(display-mode: standalone)").matches||navigator.standalone||/[?&]source=app/.test(location.search))q.setItem("acf-app","1");'
            'if(q.getItem("acf-app")){d.classList.add("app-mode");if(q.getItem("acf-splash"))d.classList.add("splash-seen");else q.setItem("acf-splash","1")}}catch(e){}')
SPLASH = '''<div id="app-splash" aria-hidden="true"><div class="app-splash-ring"></div><img src="assets/app/emblem-splash-sm.webp" alt="" width="180" height="180" loading="lazy">
<b>إرتوفيا الخيرية</b><i></i><small>المعرفة حقٌّ للجميع</small></div>'''

DOMAIN = "https://artovia.center/"
PARAM_PAGES = {"article.html", "book.html", "essay.html", "field.html", "reader.html"}

def ver(rel):
    """بصمة قصيرة لمحتوى الملف تُلحق بالرابط (?v=) فيُخزَّن طويلًا ويتجدد فور تغيّره."""
    return hashlib.md5(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:8]

def js(name, kind="defer"):
    rel = name if name.startswith("assets/") else f"assets/js/{name}"
    return f'<script {kind} src="{rel}?v={ver(rel)}"></script>'

def hero_picture(body):
    """الرئيسية: الشريحة الأولى من data/hero-slides.json تُكتب في الصفحة نفسها فيبدأ تنزيلها فورًا (أسرع LCP)،
    ثم يستلم hero-slides.js العرض بالصورة نفسها من الذاكرة."""
    try: first = json.load(open(os.path.join(ROOT, "data", "hero-slides.json"), encoding="utf-8"))["slides"][0]
    except Exception: return body
    big, small, pos = first.get("img"), first.get("small") or first.get("img"), first.get("pos") or "50% 50%"
    if not big: return body
    pic = (f'<picture><source media="(max-width: 760px)" srcset="{small}">'
           f'<img class="front-hero-image" src="{big}" alt="" fetchpriority="high" decoding="async" style="object-position:{pos}"></picture>')
    return re.sub(r'<img class="front-hero-image"[^>]*>', lambda m: pic, body, count=1)

def css_link(name):
    if not re.fullmatch(r"[\w.-]+\.css", name or ""):
        raise SystemExit(f"invalid stylesheet: {name}")
    path = os.path.join(ROOT, "assets", "css", name)
    digest = hashlib.md5(open(path, "rb").read()).hexdigest()[:8]
    return f'<link rel="stylesheet" href="assets/css/{name}?v={digest}">'

def build():
    out = []
    CSSV = hashlib.md5(open(os.path.join(ROOT, "assets", "css", "main.css"), "rb").read()).hexdigest()[:8]
    EDITORIALV = hashlib.md5(open(os.path.join(ROOT, "assets", "css", "editorial.css"), "rb").read()).hexdigest()[:8]
    for path in sorted(glob.glob(os.path.join(ROOT, "tools", "pages", "*.html"))):
        src = open(path, encoding="utf-8").read()
        m = re.match(r"<!--(\{.*?\})-->\s*", src, re.S)
        meta = json.loads(m.group(1)); body = src[m.end():]
        name = os.path.basename(path)
        title = meta["title"] if name == "index.html" else f'{meta["title"]} | {SITE}'
        styles = [s for s in meta.get("styles", []) if s != "stories.css"]
        extra_css = "".join(css_link(s) + "\n" for s in styles)
        if not meta.get("bare"):
            extra_css += css_link("stories.css") + "\n"
        scripts = "".join(js(s) for s in ("assets/vendor/supabase.js", "config.js", "auth.js", "site.js",
                                           "editorial-interactions.js", "app-shell.js", "yuria-intro.js", "quotes.js"))
        if not meta.get("bare"):
            scripts += js("stories.js")
        scripts += "".join(
            f'<script type="module" src="assets/js/{s}"></script>' if s.endswith(".mjs") or s == "hero.js" else js(s)
            for s in meta.get("scripts", []) if s != "stories.js")
        if name == "index.html": body = hero_picture(body)
        body = body.replace("<!--SERVICES_GRID-->", services_grid() if name == "services.html" else "")
        html = f'''<!doctype html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover{meta.get("viewportExtra", "")}">
<title>{title}</title>
<meta name="description" content="{meta["desc"]}">
<meta name="theme-color" content="{meta.get("themeColor", "#0c0e11")}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{meta["desc"]}">
{"" if name in PARAM_PAGES else f'<link rel="canonical" href="{DOMAIN}{"" if name == "index.html" else name}"><meta property="og:url" content="{DOMAIN}{"" if name == "index.html" else name}">'}
<meta property="og:type" content="website"><meta property="og:locale" content="ar_AR"><meta property="og:image" content="{DOMAIN}assets/img/og.jpg?v=2">
<link rel="icon" type="image/png" sizes="48x48" href="assets/img/favicon-48.png?v=2"><link rel="icon" type="image/png" sizes="192x192" href="assets/img/favicon.png?v=2"><link rel="shortcut icon" href="assets/img/favicon.ico?v=2"><link rel="apple-touch-icon" href="assets/app/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="إرتوفيا"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
{STARTUP}
{"" if name == "index.html" or 'class="page-hero' not in body else '<link rel="preload" href="assets/img/artovia-orbit.webp" as="image" fetchpriority="high">'}
<link rel="preload" href="assets/fonts/Amiri-Bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/IBMPlexSansArabic-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/main.css?v={CSSV}">
<link rel="stylesheet" href="assets/css/editorial.css?v={EDITORIALV}">
{extra_css}<script>try{{var s=JSON.parse(localStorage.getItem("acf-settings")||"{{}}");if(s.theme)document.documentElement.dataset.theme=s.theme;if(s.fontsize)document.documentElement.dataset.fontsize=s.fontsize;if(s.quotes===false)document.documentElement.classList.add("no-quotes");if(s.ticker===false)document.documentElement.classList.add("no-ticker")}}catch(e){{}}{APP_MODE}</script>
{'<script>try{if(sessionStorage.getItem("yuria-arrive"))document.documentElement.classList.add("yuria-arrive")}catch(e){}</script>' if name == "yuria.html" else ""}
{scripts}
</head>
<body class="page-{name[:-5]}">
{SPLASH}
{"" if meta.get("bare") else header(meta.get("nav", ""), name)}
<main id="main">
{body.strip()}
</main>
{"" if meta.get("bare") else FOOTER}
</body>
</html>
'''
        open(os.path.join(ROOT, name), "w", encoding="utf-8", newline="\n").write(html); out.append(name)
    skip = {"404.html", "offline.html", "admin.html", "account.html", "settings.html", "reader.html", "review.html"}
    urls = [DOMAIN + ("" if n == "index.html" else n) for n in out if n not in skip | PARAM_PAGES]
    try:
        for it in json.load(open(os.path.join(ROOT, "data", "news.json"), encoding="utf-8")).get("items", []):
            if it.get("slug"): urls.append(DOMAIN + "article.html?id=" + it["slug"])
    except Exception: pass
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{u.replace('&', '&amp;')}</loc></url>\n" for u in urls) + "</urlset>\n")
    open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8", newline="\n").write(
        f"User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: {DOMAIN}sitemap.xml\n")
    open(os.path.join(ROOT, "CNAME"), "w", encoding="utf-8", newline="\n").write("artovia.center\n")
    print("built:", " ".join(out))

if __name__ == "__main__":
    try:
        import make_thumbs
        print("thumbs made:", make_thumbs.make())
    except ImportError as e:
        print("thumbs skipped (Pillow غير متاح):", e)
    import build_ai_index
    print("ai-index docs:", build_ai_index.make())
    build()
