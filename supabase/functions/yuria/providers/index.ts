import type { Provider } from "./types.ts";
import { gemini } from "./gemini.ts";
import { openaiCompat } from "./openai_compat.ts";

// يُختار المزوّد من الأسرار: AI_PROVIDER=gemini|openai_compat و AI_MODEL، ومعها مفتاح المزوّد.
export function getProvider(): Provider {
  const name = (Deno.env.get("AI_PROVIDER") || "gemini").toLowerCase();
  const model = Deno.env.get("AI_MODEL") || "gemini-3.5-flash-lite";
  if (name === "openai_compat") {
    const base = Deno.env.get("AI_BASE_URL");
    if (!base) throw new Error("AI_BASE_URL missing");
    return openaiCompat(model, base, Deno.env.get("AI_API_KEY") || undefined);
  }
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY missing");
  return gemini(model, key);
}
export type { Provider, Turn, Usage } from "./types.ts";
