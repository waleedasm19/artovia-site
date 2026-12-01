#!/usr/bin/env python3
"""أيقونات «يوريا».
- بلا وسيط: يرسم أيقونة مؤقتة (شريحة ونجمة بلون الهوية) في assets/app/yuria-icon-{64,128,192}.{png,webp}.
- مع مسار شعار المستخدم:  python3 tools/make_yuria_icons.py /path/logo.jpg
  يزيل الخلفية السوداء، ويقصّ الرمز (الجزء الأيمن من الشعار) لأيقونة الزر، ويحفظ الشعار كاملًا
  (الكلمة والرمز) في assets/app/yuria-logo.webp وyuria-logo-light.webp للخلفية الفاتحة،
  ثم يبدّل ترويسة tools/pages/yuria.html إلى الشعار الكامل. بعده شغّل python3 tools/build.py وارفع sw.js بنسخة جديدة."""
import os, re, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "app")
SIZES = (64, 128, 192)

def save_icon(im):
    im = im.convert("RGBA")
    bb = im.getchannel("A").getbbox()
    if bb: im = im.crop(bb)
    side = max(im.size); pad = int(side * 0.06)
    sq = Image.new("RGBA", (side + 2 * pad, side + 2 * pad), (0, 0, 0, 0))
    sq.paste(im, ((sq.width - im.width) // 2, (sq.height - im.height) // 2), im)
    for s in SIZES:
        r = sq.resize((s, s), Image.LANCZOS)
        r.save(os.path.join(OUT, f"yuria-icon-{s}.png"), optimize=True)
        r.save(os.path.join(OUT, f"yuria-icon-{s}.webp"), quality=92, method=6)

def placeholder():
    S = 1024
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):  # تركوازي ← ذهبي
        t = y / S
        gd.line([(0, y), (S, y)], fill=(int(25 + (242 - 25) * t), int(201 + (168 - 201) * t), int(168 + (29 - 168) * t), 255))
    mask = Image.new("L", (S, S), 0); md = ImageDraw.Draw(mask)
    # شريحة بأطراف (دبابيس) ونجمة رباعية في وسطها
    md.rounded_rectangle([212, 212, 812, 812], radius=130, outline=255, width=64)
    for i in range(3):
        o = 352 + i * 160
        for a, b in (((o - 26, 92), (o + 26, 212)), ((o - 26, 812), (o + 26, 932)), ((92, o - 26), (212, o + 26)), ((812, o - 26), (932, o + 26))):
            md.rounded_rectangle([a, b], radius=22, fill=255)
    c = S // 2; R, r = 230, 62
    md.polygon([(c, c - R), (c + r, c - r), (c + R, c), (c + r, c + r), (c, c + R), (c - r, c + r), (c - R, c), (c - r, c - r)], fill=255)
    im.paste(grad, (0, 0), mask)
    save_icon(im)

def remove_black(im, lo=28, hi=70):
    """الخلفية السوداء ← شفافة، بتدرّج ناعم عند الحواف."""
    rgb = im.convert("RGB"); lum = rgb.convert("L")
    mx = ImageChops.lighter(ImageChops.lighter(rgb.getchannel(0), rgb.getchannel(1)), rgb.getchannel(2))
    a = mx.point(lambda v: 0 if v <= lo else 255 if v >= hi else int((v - lo) * 255 / (hi - lo)))
    out = rgb.convert("RGBA"); out.putalpha(a)
    return out

def column_groups(alpha, gap_ratio=0.03):
    w, h = alpha.size; px = alpha.load()
    cols = [any(px[x, y] > 40 for y in range(0, h, 2)) for x in range(w)]
    groups, start, gap = [], None, int(w * gap_ratio)
    blank = 0
    for x, on in enumerate(cols + [False] * (gap + 1)):
        if on:
            if start is None: start = x
            blank = 0
        elif start is not None:
            blank += 1
            if blank > gap: groups.append((start, x - blank + 1)); start = None; blank = 0
    return groups

def from_logo(path):
    src = Image.open(path)
    full = remove_black(src)
    bb = full.getchannel("A").getbbox(); full = full.crop(bb)
    groups = column_groups(full.getchannel("A"))
    # الرمز: المجموعة الأقرب إلى الشكل المربع في أقصى اليمين
    x0, x1 = groups[-1] if groups else (int(full.width * 0.62), full.width)
    icon = full.crop((x0, 0, x1, full.height))
    save_icon(icon)
    h = 160
    logo = full.resize((int(full.width * h / full.height), h), Image.LANCZOS)
    logo.save(os.path.join(OUT, "yuria-logo.webp"), quality=92, method=6)
    # للخلفية الفاتحة: الأجزاء البيضاء/الرمادية الفاتحة تُغمَّق، والألوان تبقى
    r, g, b, a = logo.split()
    rgb = Image.merge("RGB", (r, g, b)); sat = rgb.convert("HSV").getchannel(1)
    dark = Image.eval(rgb.convert("L"), lambda v: 40)
    light = Image.composite(rgb, Image.merge("RGB", (dark, dark, dark)), sat.point(lambda v: 255 if v > 60 else 0))
    light.putalpha(a); light.save(os.path.join(OUT, "yuria-logo-light.webp"), quality=92, method=6)
    page = os.path.join(ROOT, "tools", "pages", "yuria.html"); s = open(page, encoding="utf-8").read()
    brand = ('<!--BRAND--><h1 class="yuria-brand"><span class="sr-only">يوريا</span>'
             f'<img class="yuria-logo dark-only" src="assets/app/yuria-logo.webp" alt="" height="40" width="{int(logo.width / 4)}">'
             f'<img class="yuria-logo light-only" src="assets/app/yuria-logo-light.webp" alt="" height="40" width="{int(logo.width / 4)}"></h1><!--/BRAND-->')
    s = re.sub(r"<!--BRAND-->.*?<!--/BRAND-->", brand, s, flags=re.S); open(page, "w", encoding="utf-8").write(s)
    print("groups", groups, "icon cols", (x0, x1), "logo", logo.size)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    from_logo(sys.argv[1]) if len(sys.argv) > 1 else placeholder()
    print("yuria icons written")
