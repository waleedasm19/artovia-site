#!/usr/bin/env python3
"""يبني data/ai-index.json: فهرس نصي صغير لمحتوى الموقع يبحث فيه «يوريا» (المساعد الذكي) ليجيب منه ويذكر الروابط.
المصادر: مقالات الأخبار المشروحة (data/articles/*.json مع data/news.json)، ومنشورات «معلومة وصورة» (data/maalouma.json).
يُستدعى تلقائيًّا من tools/build.py، ويمكن تشغيله وحده: python3 tools/build_ai_index.py"""
import json, os, glob, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_TEXT = 1200

def _txt(v):
    if isinstance(v, list): return " ".join(_txt(x) for x in v)
    if isinstance(v, dict): return " ".join(_txt(x) for x in v.values())
    return re.sub(r"<[^>]+>", " ", str(v or ""))

def _clip(s, n=MAX_TEXT):
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0] + "…"

def make():
    docs = []
    news = json.load(open(os.path.join(ROOT, "data", "news.json"), encoding="utf-8")).get("items", [])
    by_slug = {it["slug"]: it for it in news if it.get("slug")}
    for path in sorted(glob.glob(os.path.join(ROOT, "data", "articles", "*.json"))):
        slug = os.path.basename(path)[:-5]
        try: a = json.load(open(path, encoding="utf-8"))
        except Exception: continue
        n = by_slug.get(slug, {})
        title = a.get("title") or n.get("title") or ""
        if not title: continue
        text = " ".join([a.get("deck") or n.get("summary") or "", _txt(a.get("body")), "حقائق: " + _txt(a.get("facts")) if a.get("facts") else ""])
        docs.append({"id": "a:" + slug, "k": "خبر علمي", "t": title, "u": "article.html?id=" + slug,
                     "f": a.get("field") or n.get("field") or "", "d": a.get("date") or n.get("date") or "",
                     "s": a.get("source") or n.get("source") or "", "x": _clip(text)})
    m = json.load(open(os.path.join(ROOT, "data", "maalouma.json"), encoding="utf-8")).get("items", [])
    for it in m:
        if not it.get("title"): continue
        src = "، ".join(s.get("name", "") for s in it.get("sources", []) if s.get("name"))
        docs.append({"id": "m:" + it["id"], "k": "معلومة وصورة", "t": it["title"], "u": f'maalouma.html?date={it.get("date","")}',
                     "f": it.get("field", ""), "d": it.get("date", ""), "s": src, "x": _clip(it.get("caption", ""))})
    docs.sort(key=lambda d: d["d"], reverse=True)
    out = {"v": 1, "count": len(docs), "docs": docs}
    open(os.path.join(ROOT, "data", "ai-index.json"), "w", encoding="utf-8", newline="\n").write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    return len(docs)

if __name__ == "__main__":
    print("ai-index docs:", make())
