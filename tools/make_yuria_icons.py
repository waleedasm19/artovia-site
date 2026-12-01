#!/usr/bin/env python3
"""أيقونات «يوريا» من الشعار (الإصدار الثاني: شارة دائرية يمينًا وكلمة «يوريا» يسارًا على خلفية سوداء).
التشغيل: python3 tools/make_yuria_icons.py /path/yuria-logo.jpg
يكتب في assets/app/:
- yuria-badge-{48,64,96,128,192,256,512}.{png,webp}: الشارة وحدها مقصوصة بخلفية شفافة (زر الشريط السفلي والمحادثة والمقدّمة).
- yuria-wordmark-light.webp: كلمة «يوريا» بلون فاتح للخلفيات الداكنة (المقدّمة)، وyuria-wordmark.webp بلونها الأصلي."""
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "app")
SIZES = (48, 64, 96, 128, 192, 256, 512)

def alpha_from_black(rgb, lo=6, hi=26):
    mx = ImageChops.lighter(ImageChops.lighter(rgb.getchannel(0), rgb.getchannel(1)), rgb.getchannel(2))
    a = mx.point(lambda v: 0 if v <= lo else 255 if v >= hi else int((v - lo) * 255 / (hi - lo)))
    # سد الثقوب: كل ما لا يتصل بالحافة الخارجية عبر السواد يبقى معتمًا
    hard = a.point(lambda v: 255 if v > 0 else 0)
    flood = hard.copy(); ImageDraw.floodfill(flood, (0, 0), 128)
    holes = flood.point(lambda v: 255 if v == 0 else 0)
    return ImageChops.lighter(a, holes)

def groups(alpha, min_gap=25):
    w, h = alpha.size; px = alpha.load()
    on = [any(px[x, y] > 60 for y in range(0, h, 2)) for x in range(w)]
    gs, s = [], None
    for x, o in enumerate(on + [False]):
        if o and s is None: s = x
        if not o and s is not None: gs.append([s, x]); s = None
    m = []
    for g in gs:
        if m and g[0] - m[-1][1] < min_gap: m[-1][1] = g[1]
        else: m.append(g)
    return m

def main(path):
    src = Image.open(path).convert("RGB")
    a = alpha_from_black(src)
    full = src.convert("RGBA"); full.putalpha(a)
    gs = groups(a)
    bx0, bx1 = gs[-1]                       # الشارة: المجموعة اليمنى
    badge = full.crop((bx0, 0, bx1, full.height)); badge = badge.crop(badge.getchannel("A").getbbox())
    side = max(badge.size) + 4
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sq.paste(badge, ((side - badge.width) // 2, (side - badge.height) // 2), badge)
    for s in SIZES:
        r = sq.resize((s, s), Image.LANCZOS)
        r.save(os.path.join(OUT, f"yuria-badge-{s}.png"), optimize=True)
        r.save(os.path.join(OUT, f"yuria-badge-{s}.webp"), quality=92, method=6)
    wx0, wx1 = gs[0][0], gs[-2][1]          # الكلمة: كل ما يسار الشارة
    word = full.crop((wx0, 0, wx1, full.height)); word = word.crop(word.getchannel("A").getbbox())
    h = 200; word = word.resize((round(word.width * h / word.height), h), Image.LANCZOS)
    word.save(os.path.join(OUT, "yuria-wordmark.webp"), quality=92, method=6)
    light = Image.new("RGBA", word.size, (244, 246, 250, 255)); light.putalpha(word.getchannel("A"))
    light.save(os.path.join(OUT, "yuria-wordmark-light.webp"), quality=92, method=6)
    print("groups", gs, "badge", sq.size, "wordmark", word.size)

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit("usage: make_yuria_icons.py /path/logo.jpg")
    main(sys.argv[1])
