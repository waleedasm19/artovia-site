#!/usr/bin/env python3
"""مصغّرات WebP خفيفة لبطاقات «معلومة وصورة» والأخبار وأيقونة القصة، بدل تنزيل الصورة الأصلية الكاملة.
المصغّر لـ assets/img/<dir>/<name>.<ext> يُحفظ في assets/img/thumb/<dir>/<name>.webp (والمتصفح يرجع للأصل إن لم يجده).
التشغيل: python3 tools/make_thumbs.py   (يتخطى الموجود؛ يحتاج Pillow). يشغّله build.py أيضًا إن توفّر Pillow.
"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# العرض الأقصى لكل مجلد: بطاقات المعلومة عمودية صغيرة، وبطاقات الأخبار أعرض
WIDTH = {"maalouma": 720, "news": 800}

def thumb_path(rel):
    m = re.fullmatch(r"assets/img/(maalouma|news)/([\w.-]+)\.(?:jpe?g|png|webp)", rel or "")
    return m and (f"assets/img/thumb/{m.group(1)}/{m.group(2)}.webp", WIDTH[m.group(1)])

def wanted():
    out = set()
    for name, key, field in (("maalouma.json", "items", "image"), ("news.json", "items", "cover")):
        try: items = json.load(open(os.path.join(ROOT, "data", name), encoding="utf-8")).get(key, [])
        except Exception: continue
        out.update(i.get(field) for i in items if isinstance(i, dict) and i.get(field))
    return sorted(out)

def make(force=False):
    from PIL import Image
    made = 0
    for rel in wanted():
        tp = thumb_path(rel); src = os.path.join(ROOT, rel)
        if not tp or not os.path.exists(src): continue
        dst = os.path.join(ROOT, tp[0])
        if not force and os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src): continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with Image.open(src) as im:
            im = im.convert("RGB")
            if im.width > tp[1]: im = im.resize((tp[1], round(im.height * tp[1] / im.width)), Image.LANCZOS)
            im.save(dst, "WEBP", quality=74, method=6)
        made += 1
    return made

if __name__ == "__main__":
    print("thumbs made:", make())
