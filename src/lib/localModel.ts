import { connectProvider, normalizeProvider, streamProvider, type Provider } from "./openAICompatible";

export type ModelKey = "0" | "2" | "api";
export const MODELS: Record<ModelKey, { label: string; short: string; note: string }> = {
  api: { label: "OpenAI-compatible API · text", short: "API", note: "llama.cpp, OpenRouter or a custom Chat Completions endpoint." },
  "0": { label: "LFM2.5 350M · text · 485 MB", short: "LFM2.5 350M", note: "Small and quick. Good for simple chats; tool use is unreliable." },
  "2": { label: "LFM3 Omni 2B · text, photos, sound · WebGPU · 2.1 GB", short: "LFM3 Omni 2B", note: "Best for design work. Needs a browser with WebGPU." },
};

export type ChatTurn = { role: "system" | "user" | "assistant"; content: string };
type RequestHandlers = { onChunk?: (delta: string) => void; onStatus?: (status: string) => void; signal?: AbortSignal };

export class LocalModelClient {
  private worker: Worker | null = null;
  private provider?: Provider;
  get detailedBrief() { return this.model === "2"; }
  get nativeBrief() { return !!this.provider?.nativeBrief; }
  get modelName() { return this.provider?.model ?? (this.model ? MODELS[this.model].short : ""); }
  private connection?: AbortController;
  private seq = 0;
  ready = false;
  loading = false;
  device = "";
  media = false;
  model: ModelKey | null = null;

  private spawn() {
    // Resolve against the page so a worker in the same folder as the page is found on sub-path hosting too.
    const url = new URL("pal-worker.js", document.baseURI).href;
    this.worker = new Worker(url, { type: "module" });
  }

  private call<T>(payload: Record<string, unknown>, handlers: RequestHandlers, resolveWith?: (data: any) => T): Promise<T> {
    const w = this.worker;
    if (!w) return Promise.reject(new Error("No local model is running."));
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const cleanup = () => {
        w.removeEventListener("message", onMessage);
        w.removeEventListener("error", onError);
        handlers.signal?.removeEventListener("abort", onAbort);
      };
      const onAbort = () => { cleanup(); this.stop(); reject(Object.assign(new Error("Stopped."), { name: "AbortError" })); };
      const onError = () => { cleanup(); this.stop(); reject(new Error("The model worker crashed. Try another browser or reload.")); };
      const onMessage = ({ data }: MessageEvent) => {
        if (data.id !== id) return;
        if (data.type === "status") { handlers.onStatus?.(data.status); return; }
        if (data.type === "chunk") { handlers.onChunk?.(data.delta); return; }
        if (data.type === "done") { cleanup(); resolve((data.reply ?? "") as T); return; }
        if (data.type === "ready") { cleanup(); resolve((resolveWith ? resolveWith(data) : data) as T); return; }
        if (data.type === "error") { cleanup(); reject(new Error(data.error || "The local model failed.")); return; }
      };
      w.addEventListener("message", onMessage);
      w.addEventListener("error", onError);
      handlers.signal?.addEventListener("abort", onAbort, { once: true });
      w.postMessage({ id, ...payload });
    });
  }

  async load(model: ModelKey, download: boolean, handlers: Omit<RequestHandlers, "signal"> = {}, config?: Provider): Promise<{ device: string; media: boolean }> {
    this.stop();
    const connection = this.connection = new AbortController();
    if (model !== "api") this.spawn();
    this.loading = true;
    try {
      if (model === "api") {
        if (!config) throw new Error("Configure the API connection first.");
        this.provider = normalizeProvider(config);
      }
      const info = this.provider ? await connectProvider(this.provider, connection.signal) : await this.call<{ device: string; media: boolean }>({ type: "load", model: Number(model), download }, handlers);
      connection.signal.throwIfAborted();
      this.ready = true;
      this.loading = false;
      this.model = model;
      this.device = info.device;
      this.media = info.media;
      return info;
    } catch (error) {
      if (connection === this.connection) this.stop();
      throw error;
    }
  }

  /** Stream a reply from the loaded model. Resolves with the full text. */
  async routeIdea(request: string, signal?: AbortSignal) {
    if (!this.worker || this.provider || !this.ready) return false;
    const messages: ChatTurn[] = [
      { role: 'system', content: 'Classify the message. A = the maker describes a physical product they want to make or need help designing. B = anything else, including asking a factual question, chatting, editing files, writing documents or software. Answer A or B only.' },
      { role: 'user', content: 'Thinking of building a garden cart for my tools' }, { role: 'assistant', content: 'A' },
      { role: 'user', content: 'How does a motor work?' }, { role: 'assistant', content: 'B' },
      { role: 'user', content: 'Write a report about drones' }, { role: 'assistant', content: 'B' },
      { role: 'user', content: 'Can you help me design a folding seat?' }, { role: 'assistant', content: 'A' },
      { role: 'user', content: '12 cm by 40 cm' }, { role: 'assistant', content: 'B' },
      { role: 'user', content: 'A wristband that shows the time' }, { role: 'assistant', content: 'A' },
      { role: 'user', content: 'I want to make a sign that displays bus arrivals' }, { role: 'assistant', content: 'A' },
      { role: 'user', content: request },
    ];
    return await this.call<string>({ type: 'route', messages }, { signal }) === 'A';
  }

  stream(type: "chat" | "generate", messages: ChatTurn[], handlers: RequestHandlers & { maxNewTokens?: number; nativeBrief?: boolean; binaryChoice?: boolean; pageContent?: boolean; image?: Blob | null; audio?: Float32Array | null; schema?: object; temperature?: number } = {}): Promise<string> {
    const { maxNewTokens, nativeBrief, pageContent, image, audio, schema, temperature, ...rest } = handlers;
    if (this.provider && this.connection && this.ready) {
      if (image || audio) return Promise.reject(new Error("The API is text-only in Studio."));
      const signal = this.connection.signal;
      return streamProvider(this.provider, messages, maxNewTokens ?? (type === "generate" ? 768 : 96),
        rest.signal ? AbortSignal.any([signal, rest.signal]) : signal, rest.onChunk, this.nativeBrief && nativeBrief, schema, temperature);
    }
    const payload: Record<string, unknown> = { type: handlers.binaryChoice ? "route" : type, messages, maxNewTokens, pageContent, temperature };
    if (image) payload.image = image;
    if (audio) payload.audio = audio;
    return this.call<string>(payload, rest);
  }

  stop() {
    this.connection?.abort();
    this.connection = undefined;
    this.provider = undefined;
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.loading = false;
    this.device = "";
    this.media = false;
    this.model = null;
  }
}
