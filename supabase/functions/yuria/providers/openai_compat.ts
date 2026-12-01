// أي خادم متوافق مع OpenAI Chat Completions: vLLM أو Ollama أو llama.cpp (لنموذج مفتوح مثل Qwen على خادم خاص).
import { type Provider, type ChatRequest, type Usage, sseData } from "./types.ts";

export function openaiCompat(model: string, baseUrl: string, apiKey?: string): Provider {
  return {
    name: "openai_compat",
    model,
    async *stream(req: ChatRequest, usage: Usage, signal?: AbortSignal) {
      const res = await fetch(baseUrl.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model,
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: req.maxTokens ?? 1200,
          temperature: req.temperature ?? 0.6,
          messages: [
            { role: "system", content: req.system },
            ...req.turns.map((t) => ({ role: t.role === "model" ? "assistant" : "user", content: t.text })),
          ],
        }),
      });
      if (!res.ok || !res.body) throw new Error(`openai_compat ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      for await (const data of sseData(res.body)) {
        if (!data || data === "[DONE]") continue;
        let j: any;
        try { j = JSON.parse(data); } catch { continue; }
        if (j.usage) { usage.input = j.usage.prompt_tokens; usage.output = j.usage.completion_tokens; }
        const t = j.choices?.[0]?.delta?.content;
        if (t) yield t as string;
      }
    },
  };
}
