import type { ChatTurn } from "./localModel";

export type Provider = { baseUrl: string; model: string; apiKey?: string; disableThinking?: boolean; nativeBrief?: boolean };
export const localQwen: Provider = {
  baseUrl: "http://127.0.0.1:9931/v1", model: "unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_XL", disableThinking: true,
};

function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

export function normalizeProvider(input: Provider): Provider {
  let url: URL;
  try { url = new URL(input.baseUrl); } catch { throw new Error("Enter a valid API base URL."); }
  if (url.protocol !== "https:" && !(isLoopback(url) && url.protocol === "http:")) {
    throw new Error("Use HTTPS for remote providers. HTTP is only allowed on localhost.");
  }
  if (url.username || url.password || url.search || url.hash || /[?#]/.test(url.href)) {
    throw new Error("Remove credentials, query parameters and fragments from the API URL.");
  }
  if (!input.model.trim()) throw new Error("Enter a model ID.");
  return { ...input, baseUrl: url.href.replace(/\/+$/, ""), model: input.model.trim(), apiKey: input.apiKey?.trim() };
}

async function request(provider: Provider, path: string, signal: AbortSignal, body?: object) {
  const headers = new Headers();
  if (provider.apiKey) headers.set("Authorization", "Bearer " + provider.apiKey);
  if (body) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(provider.baseUrl + path, {
      method: body ? "POST" : "GET", headers, signal, redirect: "error", credentials: "omit", cache: "no-store",
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    signal.throwIfAborted();
    throw new Error("Cannot reach the API. Check the base URL, server and browser CORS permissions.");
  }
  if (!response.ok && !(path === "/models" && [404, 405].includes(response.status))) {
    throw new Error("Provider HTTP " + response.status + ". Check the URL, model ID, API key and quota.");
  }
  return response;
}

export async function connectProvider(provider: Provider, signal: AbortSignal) {
  const response = await request(provider, "/models", AbortSignal.any([signal, AbortSignal.timeout(15000)]));
  // Some compatible APIs only implement chat completions. Don't bill for a probe.
  if (response.ok) {
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error("Expected a model list. Check the API base path.");
    if (isLoopback(new URL(provider.baseUrl)) && !data.some(m => m.id === provider.model || (Array.isArray(m.aliases) && m.aliases.includes(provider.model)))) {
      throw new Error("Model ID not found on the local server. Check the loaded model.");
    }
  }
  return { device: new URL(provider.baseUrl).host, media: false };
}

export async function streamProvider(provider: Provider, messages: ChatTurn[], maxTokens: number, signal: AbortSignal, onChunk?: (text: string) => void, nativeBrief = false, schema?: object, temperature = 0) {
  const response = await request(provider, "/chat/completions", signal, {
    model: provider.model, messages, stream: true, max_tokens: maxTokens, temperature,
    // Local servers can hold a small model to a JSON shape. Hosted APIs vary, so they rely on the prompt.
    ...(schema && isLoopback(new URL(provider.baseUrl)) ? { response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } } } : {}),
    ...(nativeBrief && provider.disableThinking !== undefined
      ? { chat_template_kwargs: { enable_thinking: true }, reasoning_budget_tokens: 128 }
      : provider.disableThinking ? { chat_template_kwargs: { enable_thinking: false } } : {}),
  });
  if (response.headers.get("content-type")?.includes("application/json")) {
    const reply = (await response.json()).choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) throw new Error("Provider returned no text.");
    onChunk?.(reply);
    return reply;
  }
  if (!response.body) throw new Error("Missing provider response stream.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "", reply = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const lines = (buffer + (done ? "\n" : value)).split("\n");
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") {
          if (!reply.trim()) throw new Error("Provider returned no text.");
          return reply;
        }
        const event = JSON.parse(payload);
        if (event.error) throw new Error("Provider generation failed.");
        const delta = event.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta) { reply += delta; onChunk?.(delta); }
      }
      if (done) throw new Error("Provider stream interrupted.");
    }
  } finally { await reader.cancel(); }
}
