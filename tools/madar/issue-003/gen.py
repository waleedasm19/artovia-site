# مولّد صفحات «المدار» العدد ٣: يصفّ مقالات الأسبوع المنشورة في الموقع في قوالب الصفحات.
# الصفحات اليدوية (الغلاف، المحتويات، كلمة العدد، ملف العدد، الملف الخاص، البورتريه...) في hand/*.html وتُنسخ كما هي.
import json, os, re, sys, glob, shutil
D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(D, '../../..'))
ISS = 'العدد ٣'
AR = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')
def ar(n): return str(n).translate(AR)

def art(slug):
    return json.load(open(f'{ROOT}/data/articles/{slug}.json', encoding='utf8'))

def esc(s):
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    # كلمات لاتينية بخط لاتيني
    return re.sub(r'([A-Za-z][A-Za-z0-9\-\.\+/ ]*[A-Za-z0-9])', r'<span class="en">\1</span>', s)

def body(slug, budget, heads=True, h='h4', skip=0):
    a = art(slug); out = []; n = 0; first = True
    items = a['body'][skip:]
    for b in items:
        if isinstance(b, dict):
            if 'h' in b and heads:
                out.append(f'<{h}>{esc(b["h"])}</{h}>'); n += 40
            continue
        if n + len(b) > budget:
            if n < budget * 0.55:  # قص الفقرة عند نهاية جملة
                cut = b[:budget - n]
                k = max(cut.rfind('.'), cut.rfind('،'))
                k2 = cut.rfind('. ')
                if k2 > 80: out.append(f'<p>{esc(b[:k2+1])}</p>')
            break
        out.append(f'<p{" class=\"drop\"" if first else ""}>{esc(b)}</p>'); n += len(b); first = False
    while out and out[-1].startswith('<h'): out.pop()
    return '\n'.join(out)

def srcline(slug, size=12):
    a = art(slug)
    s = a.get('source', '')
    st = a.get('study', '')
    m = re.search(r'—\s*(.*)$', st)
    jour = m.group(1) if m else ''
    txt = f'المصدر: {esc(s)}' + (f'؛ الدراسة: {esc(jour)}' if jour else '') + '.'
    return f'<div class="src"><div style="width:{size}mm;height:{size}mm;flex:none">{{{{qr:{a["url"]}}}}}</div><span>{txt}</span></div>'

def img(slug): return f'n-{slug}.jpg'

def extras(lst, budget=1300):
    out=[]
    for slug,title in lst:
        out.append(f'''<h3 style="display:flex;gap:2.5mm;align-items:center"><span class="ph round" style="position:relative;width:11mm;height:11mm;flex:none;display:inline-block"><img src="img/{img(slug)}"></span><span>{title}</span></h3>
{body(slug, budget, heads=False).replace('<p class="drop">','<p>')}
{srcline(slug, 11)}<div class="cr" style="margin:-1mm 0 2mm">صورة: {{{{cr:{img(slug)}}}}}</div>''')
    return '\n'.join(out)

def run(tag, sec):
    return f'<div class="run"><span><b>المدار</b> · {ISS}</span><span class="tag">{tag}</span></div>'

def foot(label, pn):
    return f'<div class="foot"><span>{label}</span><span class="pn">{ar(pn)}</span></div>'

# ---------- القوالب ----------
def feat(pn, sec, tag, num, slug, title, deck, cap, budget=2600, box=None, pq=None, pos='50% 50%', ex=()):
    """صورة طولية يسارًا ونص في عمودين يمينًا."""
    pqh = f'<div class="pq"><span>{pq[0]}</span><small>{pq[1]}</small></div>' if pq else ''
    boxh = ''
    if box:
        bs, bt, bb = box
        boxh = f'''<div class="box" style="display:flex;gap:3.5mm;align-items:flex-start">
        <div class="ph round" style="position:relative;width:24mm;height:24mm;flex:none"><img src="img/{img(bs)}"></div>
        <div><h4>{bt}</h4><div style="font-size:7.8pt;line-height:1.6;text-align:justify">{body(bs, bb, heads=False).replace('<p class="drop">','<p>')}</div>
        {srcline(bs, 10)}<div class="cr" style="margin-top:.5mm">{{{{cr:{img(bs)}}}}}</div></div></div>'''
    return f'''<!-- ============ /{num} {tag} ============ -->
<section class="page {sec}">
  {run(tag, sec)}
  <div class="ph" style="top:19mm;left:0;width:82mm;bottom:0;background:#000"><img src="img/{img(slug)}" style="object-position:{pos}"><div class="crd">{{{{cr:{img(slug)}}}}}</div>
    <div style="position:absolute;bottom:8mm;left:5mm;right:5mm;background:rgba(27,36,51,.82);color:#fff;border-radius:2mm;padding:3mm 4mm;font-size:7.6pt;line-height:1.55">{cap}</div>
  </div>
  <div class="body" style="left:90mm;display:flex;flex-direction:column">
    <div class="num">{num}<i>/</i></div>
    <h1 class="t">{title}</h1>
    <div class="deck">{deck}</div>
    <div class="txt c2">
{body(slug, budget)}
{pqh}
{srcline(slug)}
{extras(ex)}
    </div>
    <div style="margin-top:auto">{boxh}</div>
  </div>
  {foot(tag, pn)}
</section>
'''

def duo(pn, sec, tag, num, slug, title, deck, cap, budget=1900, box=None, briefs=None, pos='50% 50%', kicker=None, ph=78, ex=()):
    """صورة عريضة في الأعلى، نص في عمودين، وصندوق قصة ثانية، وموجز جانبي اختياري."""
    numh = f'<div class="num">{num}<i>/</i></div>' if num else ''
    kh = f'<span class="kicker">{kicker}</span>' if kicker else ''
    boxh = ''
    if box:
        bs, bt, bb = box
        boxh = f'''<div class="box" style="display:flex;gap:4mm;align-items:flex-start;margin-top:auto">
        <div class="ph round" style="position:relative;width:30mm;height:30mm;flex:none"><img src="img/{img(bs)}"></div>
        <div><h4 style="font-size:10pt">{bt}</h4><div style="font-size:7.9pt;line-height:1.62;text-align:justify">{body(bs, bb, heads=False).replace('<p class="drop">','<p>')}</div>
        {srcline(bs, 10)}<div class="cr" style="margin-top:.5mm">{{{{cr:{img(bs)}}}}}</div></div></div>'''
    side = ''
    cols = '1fr'
    if briefs:
        cols = '1fr 58mm'
        lis = '\n'.join(f'<li><b>{t}:</b> {x}</li>' for t, x in briefs[1])
        side = f'''<aside style="display:flex;flex-direction:column;gap:3mm"><div class="dbox" style="flex:1"><h4>{briefs[0]}</h4><ul>{lis}</ul></div></aside>'''
    return f'''<!-- ============ /{num} {tag} ============ -->
<section class="page {sec}">
  {run(tag, sec)}
  <div class="body" style="display:grid;grid-template-columns:{cols};gap:6mm">
    <div style="display:flex;flex-direction:column">
      <div class="ph" style="position:relative;height:{ph}mm;border-radius:2mm;background:#000;flex:none"><img src="img/{img(slug)}" style="object-position:{pos}"><div class="crd">{{{{cr:{img(slug)}}}}}</div></div>
      <div class="cap">{cap}</div>
      <div style="display:flex;gap:4mm;align-items:baseline;margin-top:2mm">{numh}<div>{kh}</div></div>
      <h1 class="t" style="font-size:24pt;margin-top:0">{title}</h1>
      <div class="deck" style="font-size:9.6pt">{deck}</div>
      <div class="txt c2">
{body(slug, budget)}
{srcline(slug)}
{extras(ex)}
      </div>
      {boxh}
    </div>
    {side}
  </div>
  {foot(tag, pn)}
</section>
'''

def grid4(pn, sec, tag, num, head, deck, items, budget=740):
    """أربع قصص قصيرة، لكل منها صورة وعنوان ونص ورمز QR."""
    cards = []
    for slug, title, pos in items:
        cards.append(f'''<div class="g4">
      <div class="ph" style="position:relative;height:42mm;border-radius:2mm;flex:none"><img src="img/{img(slug)}" style="object-position:{pos}"><div class="crd">{{{{cr:{img(slug)}}}}}</div></div>
      <h5>{title}</h5>
      <div class="txt" style="font-size:8pt;line-height:1.62">{body(slug, budget, heads=False)}</div>
      {srcline(slug, 11)}
    </div>''')
    numh = f'<div class="num">{num}<i>/</i></div>' if num else ''
    return f'''<!-- ============ /{num} {tag} ============ -->
<section class="page {sec}">
  {run(tag, sec)}
  <div class="body" style="display:flex;flex-direction:column">
    <div style="display:flex;gap:5mm;align-items:flex-end;margin-bottom:2mm">{numh}<div><h1 class="t" style="margin:0">{head}</h1></div></div>
    <div class="deck" style="margin-bottom:2mm">{deck}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2.5mm 6mm;flex:1">
{''.join(cards)}
    </div>
  </div>
  {foot(tag, pn)}
</section>
'''

G4CSS = '''<style>
.g4{display:flex;flex-direction:column;border-top:1.2pt solid var(--ink);padding-top:2mm}
.g4 h5{font-family:Amiri;font-size:13pt;line-height:1.28;margin:1.8mm 0 1mm}
.g4 .txt p{margin-bottom:1.2mm}
.g4 .txt .drop:before{display:none}
.g4 .src{margin-top:auto}
</style>'''

if __name__ == '__main__':
    import pages
    P, css = pages.build(sys.modules[__name__])
    P = [p if 'class="g4"' not in p else p + css for p in P]
    out = f'{D}/pages'
    for f in glob.glob(f'{out}/p*.html'): os.remove(f)
    for i, html in enumerate(P, 1):
        open(f'{out}/p{i:02d}.html', 'w', encoding='utf8').write(html)
    print(len(P), 'pages')
