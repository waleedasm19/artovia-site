# موقع مؤسسة إرتوفيا الخيرية (ACF)

موقع ثابت (HTML وCSS وJavaScript بلا إطار عمل) يعمل على أي استضافة مجانية مثل GitHub Pages أو Cloudflare Pages.

## البنية
- `tools/pages/*.html`: محتوى كل صفحة. **عدّل هنا**، ثم شغّل `python3 tools/build.py` لتوليد الصفحات في الجذر مع الترويسة والشريط والتذييل الموحّدة.
- `data/books.json`: الكتب. لإضافة كتاب: أضف عنصرًا جديدًا وصورة غلافه في `assets/img/covers/`.
  - `status`: `done` أو `wip`، و`progress` نسبة الإنجاز، و`pdf` رابط التنزيل (اتركه فارغًا حتى يجهز).
- `data/fields.json`: المجالات العلمية التسعة وألوانها.
- `data/feeds.json`: مصادر الأخبار (RSS). أضف أو احذف مصدرًا من هنا فقط.
- `data/news.json`: الأخبار المعروضة، يحدّثها `tools/fetch_news.py` آليًّا.
- `data/maalouma.json`: منشورات «معلومة وصورة». تُضاف يوميًّا إلى المصفوفة `items`، والصورة في `assets/img/maalouma/`، والمقطع — إن وُجد — في `assets/video/maalouma/`.
- `assets/`: الأنماط والسكربتات والخطوط (مستضافة محليًّا) والصور.
- `assets/img/solar/`: خامات الكواكب من Solar System Scope (CC BY 4.0)، وصور الكويكبات والنيازك المرخّصة في `sprites/CREDITS.txt`.
- `tools/commons_get.sh`: تنزيل صورة مرخّصة من ويكيميديا كومنز مع بيانات الترخيص.

## معلومة وصورة

قصص اليوم على الصفحة الرئيسية، وأرشيفها في `maalouma.html`. اليوم يُحسب في المتصفح بتوقيت آسيا/الرياض (`Asia/Riyadh`) بلا إعادة بناء: ما تاريخه يساوي اليوم يظهر في شريط القصص، وما هو أقدم ينتقل إلى الأرشيف بعد منتصف الليل، وما هو أحدث من اليوم لا يُعرض.

لإضافة منشور: ضع الصورة في `assets/img/maalouma/<id>.jpg`، وإن كان مقطعًا قصيرًا فضع الملف في `assets/video/maalouma/<id>.mp4`، ثم ألحِق عنصرًا في نهاية `items`.

```json
{
  "updated": "2026-11-30T00:00:00+03:00",
  "items": [
    {
      "id": "example-id",
      "date": "2026-11-30",
      "field": "space",
      "title": "العنوان",
      "caption": "الشرح القصير",
      "sources": [{ "name": "اسم المصدر", "url": "https://example.com" }],
      "image": "assets/img/maalouma/example-id.jpg",
      "video": "assets/video/maalouma/example-id.mp4",
      "credit": "نسب الصورة أو المقطع",
      "creditUrl": "https://example.com/credit"
    }
  ]
}
```

- `date`: يوم النشر `YYYY-MM-DD` بتوقيت الرياض.
- `field`: معرّف مجال من `data/fields.json`، ولونه يلوّن حلقة القصة.
- `image`: الغلاف والمصغّرة، وملصق الفيديو إن وُجد مقطع.
- `video`: اختياري. ملف MP4، عادةً ١٠٨٠×١٩٢٠ ومدة نحو ١٢–١٥ ثانية، وقد يحوي موسيقى خافتة. المشغّل يبدأ صامتًا (قيود التشغيل التلقائي)، وزر الصوت يحفظ اختيار الزائر في متصفحه فتكمل المقاطع التالية بالصوت بعد ضغطة واحدة.
- `sources`: روابط تُفتح من العارض ومن بطاقة الأرشيف.

## الأخبار التلقائية
ملف `.github/workflows/update-news.yml` يشغّل جلب الأخبار كل ساعتين، ثم ينشر الموقع.
لترجمة عناوين المصادر الإنجليزية إلى العربية: أنشئ مفتاح DeepL API (الخطة المجانية تكفي) وضعه في
إعدادات المستودع ← Secrets ← `DEEPL_API_KEY`. بدونه تظهر الأخبار الإنجليزية بلغتها الأصلية.

## ملفات PDF الكبيرة
GitHub يرفض الملفات فوق ١٠٠ ميغابايت داخل المستودع. ارفع الكتب في «Releases» بالمستودع (حتى ٢ غيغابايت للملف)
وضع الرابط في الحقل `pdf` للكتاب.

## العضوية الشهرية (مستقبلًا)
البنية جاهزة لإضافتها دون إعادة بناء: صفحة الإعدادات فيها خانة «الحساب والعضوية» معطّلة،
وصفحات الشروط والخصوصية تذكرها. عند التفعيل يُقترح: Supabase للحسابات، ومزوّد دفع يدعم الجهات غير الربحية.

## التشغيل محليًّا
```
python3 tools/build.py
python3 -m http.server 8000
```
ثم افتح http://localhost:8000

## يوريا: المساعد الذكي (للمسجّلين فقط)
- الواجهة: `tools/pages/yuria.html` و`assets/js/yuria.js` و`assets/css/yuria.css`، وزر بارز في منتصف شريط التطبيق السفلي (`assets/js/app-shell.js`).
- الخادم: دالة Supabase `supabase/functions/yuria` (تتحقق من جلسة العضو، وتأخذ من الحد اليومي العام ١٠٠٠ سؤال بتوقيت الرياض، وتبحث في `data/ai-index.json`، وتبث الرد SSE، وتحفظ المحادثة).
- الجداول والصلاحيات: `supabase/yuria.sql` (ai_conversations وai_messages بـ RLS، وai_usage_daily مع ai_take_quota).
- النموذج قابل للتبديل من الأسرار: `AI_PROVIDER=gemini|openai_compat` و`AI_MODEL` (ومع openai_compat: `AI_BASE_URL` و`AI_API_KEY` لنموذج مفتوح على خادم خاص).
- الفهرس `data/ai-index.json` يُبنى تلقائيًّا مع `python3 tools/build.py` من المقالات ومعلومة وصورة.
- النشر: `python3 tools/deploy_yuria.py all` ثم `python3 tools/test_yuria.py` (يحتاجان SUPABASE_ACCESS_TOKEN بصلاحيات كتابة وGEMINI_API_KEY في البيئة).
- الأيقونة: `python3 tools/make_yuria_icons.py /path/logo.jpg` يقصّ الرمز ويزيل الخلفية ويحدّث ترويسة الصفحة.
