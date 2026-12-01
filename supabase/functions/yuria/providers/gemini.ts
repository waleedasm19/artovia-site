import { type Provider, type ChatRequest, type Usage, sseData } from "./types.ts";

export function gemini(model: string, apiKey: string): Provider {
  return {
    name: "gemini",
    model,
    async *stream(req: ChatRequest, usage: Usage, signal?: AbortSignal) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
      const res = await fetch(url, {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: req.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
          generationConfig: { maxOutputTokens: req.maxTokens ?? 1200, temperature: req.temperature ?? 0.6 },
          safetySettings: [
            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_LOW_AND_ABOVE" },
            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_LOW_AND_ABOVE" },
          ],
        }),
      });
      if (!res.ok || !res.body) {
        const t = await res.text().catch(() => "");
        throw new Error(`gemini ${res.status}: ${t.slice(0, 300)}`);
      }
      for await (const data of sseData(res.body)) {
        if (!data) continue;
        let j: any;
        try { j = JSON.parse(data); } catch { continue; }
        if (j.usageMetadata) { usage.input = j.usageMetadata.promptTokenCount; usage.output = j.usageMetadata.candidatesTokenCount; }
        const parts = j.candidates?.[0]?.content?.parts || [];
        for (const p of parts) if (p.text && !p.thought) yield p.text as string;
      }
    },
  };
}
