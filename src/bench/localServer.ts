// Finds a model server already running on this machine, so nobody has to type a URL.
import type { Provider } from "../lib/openAICompatible";
const PORTS: [number, string][] = [[9931, "llama.cpp"], [8080, "llama.cpp"], [1234, "LM Studio"], [11434, "Ollama"]];
export type Found = Provider & { app: string };

export async function findLocalModels(): Promise<Found[]> {
  const lists = await Promise.all(PORTS.map(async ([port, app]): Promise<Found[]> => {
    const baseUrl = `http://127.0.0.1:${port}/v1`;
    try {
      const res = await fetch(baseUrl + "/models", { signal: AbortSignal.timeout(1500), credentials: "omit", cache: "no-store" });
      const { data } = await res.json();
      return (Array.isArray(data) ? data : []).filter((m) => typeof m?.id === "string" && !/embed|rerank/i.test(m.id)).slice(0, 12).map((m) => ({ baseUrl, model: m.id, app, disableThinking: true }));
    } catch { return []; }
  }));
  // Prefer the ones that scored well on Bench requests.
  const rank = (m: string) => (/nanbeige/i.test(m) ? 0 : /qwen|gemma/i.test(m) ? 1 : 2);
  return lists.flat().sort((a, b) => rank(a.model) - rank(b.model));
}
export const shortName = (id: string) => id.split("/").pop()!.replace(/\.gguf$/i, "").replace(/-GGUF/i, "");
