// واجهة موحّدة لمزوّد النموذج: تبديل النموذج لاحقًا (Gemini أو نموذج مفتوح على خادم خاص) دون تغيير التطبيق.
export type Turn = { role: "user" | "model"; text: string };
export type ChatRequest = { system: string; turns: Turn[]; maxTokens?: number; temperature?: number };
export type Usage = { input?: number; output?: number };
export interface Provider {
  name: string;
  model: string;
  // يعيد النص قطعة قطعة، ثم يملأ usage عند الانتهاء
  stream(req: ChatRequest, usage: Usage, signal?: AbortSignal): AsyncGenerator<string>;
}

// قارئ SSE بسيط: يعيد قيمة كل سطر data:
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, "");
      buf = buf.slice(i + 1);
      if (line.startsWith("data:")) yield line.slice(5).trim();
    }
  }
  if (buf.startsWith("data:")) yield buf.slice(5).trim();
}
