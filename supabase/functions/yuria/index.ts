// يوريا: المساعد الذكي لإرتوفيا الخيرية.
// POST /functions/v1/yuria  (Authorization: Bearer <جلسة العضو>)  {conversation_id?, message}
// يردّ بتدفق SSE: meta ثم delta… ثم done (أو error). للمسجّلين فقط، وبحدّ يومي عام للأسئلة.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { getProvider, type Turn, type Usage } from "./providers/index.ts";
import { search } from "./rag.ts";
import { SYSTEM, contextBlock } from "./prompt.ts";

const SITE = Deno.env.get("SITE_URL") || "https://artovia.center/";
const INDEX_URL = Deno.env.get("AI_INDEX_URL") || SITE + "data/ai-index.json";
const CAP = Number(Deno.env.get("AI_DAILY_CAP") || "1000");
const MAX_MSG = 2000;
const HISTORY = 20; // آخر ١٠ أدوار (سؤال وجواب)
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "https://artovia.center,https://www.artovia.center,http://localhost:8000,http://127.0.0.1:8000").split(",");
const CAP_MSG = "وصلنا حدّ اليوم من الأسئلة، يوريا يرجع لكم بكرة بإذن الله 🌙";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method" });

  // ١) العضو
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json(req, 401, { error: "auth", message: "سجّل دخولك عشان تستخدم يوريا" });
  const { data: ud, error: ue } = await admin.auth.getUser(jwt);
  const user = ud?.user;
  if (ue || !user) return json(req, 401, { error: "auth", message: "سجّل دخولك عشان تستخدم يوريا" });

  // ٢) الطلب
  let body: { conversation_id?: string; message?: string; length?: string };
  try { body = await req.json(); } catch { return json(req, 400, { error: "bad_json" }); }
  const message = String(body.message || "").trim();
  if (!message) return json(req, 400, { error: "empty", message: "اكتب سؤالك أولًا." });
  if (message.length > MAX_MSG) return json(req, 400, { error: "too_long", message: `السؤال طويل؛ الحد ${MAX_MSG} حرف.` });

  // ٣) المحادثة (يملكها العضو نفسه)
  let convId = body.conversation_id || null;
  if (convId) {
    const { data: c } = await admin.from("ai_conversations").select("id,user_id").eq("id", convId).maybeSingle();
    if (!c || c.user_id !== user.id) return json(req, 404, { error: "conversation", message: "المحادثة غير موجودة." });
  }

  // ٤) الحد اليومي العام (ذرّي)
  const { data: left, error: qe } = await admin.rpc("ai_take_quota", { cap: CAP });
  if (qe) { console.error("quota", qe); return json(req, 500, { error: "quota_error", message: "تعذّر الوصول إلى يوريا الآن، حاول بعد قليل." }); }
  if (left === -1) return json(req, 429, { error: "cap", message: CAP_MSG });

  // ٥) إنشاء المحادثة إن كانت جديدة، والسجل السابق
  if (!convId) {
    const title = message.replace(/\s+/g, " ").slice(0, 60);
    const { data: c, error } = await admin.from("ai_conversations").insert({ user_id: user.id, title }).select("id").single();
    if (error) { await admin.rpc("ai_refund_quota"); return json(req, 500, { error: "db", message: "تعذّر حفظ المحادثة." }); }
    convId = c.id;
  }
  const { data: hist } = await admin.from("ai_messages").select("role,content").eq("conversation_id", convId)
    .order("id", { ascending: false }).limit(HISTORY);
  // دمج الأدوار المتتالية من النوع نفسه (إن فشل رد سابق) فيبقى السجل متناوبًا
  const turns: Turn[] = [];
  for (const m of (hist || []).reverse()) {
    const last = turns[turns.length - 1];
    if (last && last.role === m.role) last.text += "\n\n" + m.content; else turns.push({ role: m.role as Turn["role"], text: m.content });
  }
  if (turns[0]?.role === "model") turns.shift();

  // ٦) المقتطفات من الموقع: نبحث بالسؤال مع آخر سؤال سابق ليفهم المتابعات القصيرة
  const lastUser = [...turns].reverse().find((t) => t.role === "user")?.text.slice(-300) || "";
  let docs = await search(INDEX_URL, message, 5);
  if (docs.length < 2 && lastUser && message.length < 60) docs = await search(INDEX_URL, lastUser + " " + message, 5);
  const sources = docs.map((d, i) => ({ n: i + 1, title: d.t, url: SITE + d.u, kind: d.k, source: d.s }));
  turns.push({ role: "user", text: contextBlock(docs, SITE) + "سؤال القارئ:\n" + message });

  const { data: um } = await admin.from("ai_messages").insert({ conversation_id: convId, user_id: user.id, role: "user", content: message }).select("id").single();

  // طول الإجابة المطلوب من إعدادات يوريا في التطبيق (تلميح فقط؛ الدقة تبقى الأولوية)
  const len = ["short", "medium", "long"].includes(String(body.length)) ? String(body.length) : "medium";
  const LEN = {
    short: { max: 500, hint: "\n\nتعليمة الطول: أجب بإيجاز شديد: فقرة أو فقرتان قصيرتان على الأكثر، بلا مقدمات ولا تكرار." },
    medium: { max: 1200, hint: "" },
    long: { max: 2400, hint: "\n\nتعليمة الطول: فصّل الإجابة بعمق ومنهجية: أقسام قصيرة بعناوين أو نقاط، مع الأسباب والأمثلة والفروق الدقيقة، دون حشو." },
  }[len]!;

  // ٧) البث
  const provider = getProvider();
  const enc = new TextEncoder();
  const ctrl = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (event: string, data: unknown) => c.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      send("meta", { conversation_id: convId, remaining: CAP - (left as number) });
      const usage: Usage = {};
      let text = "";
      try {
        for await (const t of provider.stream({ system: SYSTEM + LEN.hint, turns, maxTokens: LEN.max }, usage, ctrl.signal)) { text += t; send("delta", { t }); }
        if (!text.trim()) throw new Error("empty answer");
        const used = sources.filter((s) => text.includes(`[${s.n}]`));
        const { data: m } = await admin.from("ai_messages").insert({
          conversation_id: convId, user_id: user.id, role: "model", content: text, sources: used,
          tokens: (usage.input || 0) + (usage.output || 0) || null,
        }).select("id").single();
        await admin.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId);
        send("done", { message_id: m?.id ?? null, sources: used });
      } catch (e) {
        console.error("provider", provider.name, String(e).slice(0, 400));
        if (!text) { await admin.rpc("ai_refund_quota"); if (um?.id) await admin.from("ai_messages").delete().eq("id", um.id); }
        send("error", { message: text ? "انقطع الرد قبل اكتماله، حاول مجددًا." : "تعذّر على يوريا الرد الآن، حاول بعد قليل." });
      } finally { c.close(); }
    },
    cancel() { ctrl.abort(); },
  });
  return new Response(stream, { headers: { ...cors(req), "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" } });
});
