// بحث بالكلمات (BM25) في فهرس الموقع data/ai-index.json مع تطبيع عربي خفيف.
export type Doc = { id: string; k: string; t: string; u: string; f: string; d: string; s: string; x: string };
type Indexed = { doc: Doc; tf: Map<string, number>; len: number };

const DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const STOP = new Set(("في من على الى عن مع هل ما ماذا لماذا كيف كم متى اين اي او ام ثم قد لقد كان كانت يكون تكون هذا هذه ذلك تلك هو هي هم هن انا نحن انت انتم " +
  "الذي التي الذين لا لم لن ان انه انها بين عند كل بعض غير حتى اذا لو يا و ب ل ك ف شي شيء ابي ابغى ابغا ممكن قل لي عندي عندك يعني ليش وش ايش شو شنو وين ليه " +
  "the a an of to in on for and or is are was what why how which who when where does do with about").split(/\s+/));

export function normalize(s: string): string {
  return (s || "").toLowerCase().replace(DIAC, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0));
}
function stem(w: string): string {
  if (/^[a-z0-9]+$/.test(w)) return w.length > 4 ? w.replace(/(ing|es|s)$/, "") : w;
  for (const p of ["وبال", "وال", "بال", "كال", "فال", "لل", "ال"]) if (w.startsWith(p) && w.length - p.length >= 2) { w = w.slice(p.length); break; }
  if (w.length > 4 && /^[وف]/.test(w)) w = w.slice(1);
  for (const s of ["ات", "ون", "ين", "ان", "يه", "ها", "هم", "ه", "ي"]) if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; }
  return w;
}
export function tokens(s: string): string[] {
  return normalize(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w)).map(stem).filter((w) => w.length > 1);
}

let cache: { at: number; docs: Indexed[]; df: Map<string, number>; avg: number } | null = null;
const TTL = 10 * 60 * 1000;

async function load(url: string) {
  if (cache && Date.now() - cache.at < TTL) return cache;
  try {
    const r = await fetch(url, { headers: { "User-Agent": "artovia-yuria" } });
    if (!r.ok) throw new Error("index " + r.status);
    const j = await r.json();
    const docs: Indexed[] = [];
    const df = new Map<string, number>();
    let total = 0;
    for (const d of (j.docs || []) as Doc[]) {
      const tf = new Map<string, number>();
      const add = (txt: string, w: number) => { for (const t of tokens(txt)) tf.set(t, (tf.get(t) || 0) + w); };
      add(d.t, 3); add(d.x, 1); add(d.s, 1);
      let len = 0; for (const v of tf.values()) len += v;
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      docs.push({ doc: d, tf, len }); total += len;
    }
    cache = { at: Date.now(), docs, df, avg: total / Math.max(1, docs.length) };
  } catch (e) {
    console.error("rag load failed", e);
    if (!cache) cache = { at: Date.now() - TTL + 60_000, docs: [], df: new Map(), avg: 1 };
  }
  return cache;
}

export async function search(url: string, query: string, k = 5): Promise<Doc[]> {
  const c = await load(url);
  // «آخر الأخبار» و«أحدث الاكتشافات»: نعيد أحدث الأخبار (الفهرس مرتب بالتاريخ تنازليًّا)
  const nq = normalize(query);
  if (/(اخر|احدث|جديد|اليوم)/.test(nq) && /(اخبار|خبر|اكتشاف|ابحاث|دراس|منشور)/.test(nq) && tokens(query).length <= 6)
    return c.docs.filter((x) => x.doc.k === "خبر علمي").slice(0, k).map((x) => x.doc);
  const q = [...new Set(tokens(query))];
  if (!q.length || !c.docs.length) return [];
  const N = c.docs.length, k1 = 1.4, b = 0.75;
  const scored: { d: Doc; s: number; hits: number }[] = [];
  for (const it of c.docs) {
    let s = 0, hits = 0;
    for (const t of q) {
      const f = it.tf.get(t); if (!f) continue;
      const n = c.df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * it.len / c.avg)); hits++;
    }
    if (s > 0) scored.push({ d: it.doc, s, hits });
  }
  scored.sort((a, b) => b.s - a.s);
  if (!scored.length) return [];
  // نستبعد النتائج الضعيفة حتى لا تُرفق مصادر لا علاقة لها بالسؤال (مثل التحية)
  const top = scored[0].s, minHits = q.length >= 3 ? 2 : 1;
  return scored.filter((x) => x.s >= Math.max(2.2, top * 0.5) && x.hits >= minHits).slice(0, k).map((x) => x.d);
}
