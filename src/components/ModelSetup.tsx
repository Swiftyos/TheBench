import { useEffect, useState } from "react";
import { localQwen, type Provider } from "../lib/openAICompatible";
import { MODELS, type ModelKey } from "../lib/localModel";
import type { ModelPhase } from "../hooks/useLocalModel";

type Props = {
  model: ModelKey; phase: ModelPhase; status: string; error: string; device: string;
  onChoose: (m: ModelKey) => void; onDownload: (provider?: Provider) => void; onCancel: () => void;
};

type PresetId = "llama" | "lmstudio" | "ollama" | "tensorfold" | "openrouter" | "custom";
type Preset = { id: PresetId; name: string; where: string; baseUrl: string; model?: string; local: boolean };
const PRESETS: Preset[] = [
  { id: "llama", name: "llama.cpp", where: "This computer", baseUrl: localQwen.baseUrl, model: localQwen.model, local: true },
  { id: "lmstudio", name: "LM Studio", where: "This computer", baseUrl: "http://127.0.0.1:1234/v1", local: true },
  { id: "ollama", name: "Ollama", where: "This computer", baseUrl: "http://127.0.0.1:11434/v1", local: true },
  { id: "tensorfold", name: "TensorFold", where: "This computer", baseUrl: "http://127.0.0.1:8080/v1", local: true },
  { id: "openrouter", name: "OpenRouter", where: "Hosted · needs a key", baseUrl: "https://openrouter.ai/api/v1", local: false },
  { id: "custom", name: "Custom API", where: "Any compatible server", baseUrl: "", local: false },
];
const presetOf = (id: PresetId) => PRESETS.find((p) => p.id === id)!;
type Listing = { state: "idle" | "loading" | "done" | "failed"; models: string[] };

export function ModelSetup({ model, phase, status, error, device, onChoose, onDownload, onCancel }: Props) {
  const [preset, setPreset] = useState<PresetId>("llama");
  const [config, setConfig] = useState<Provider>({ ...localQwen, nativeBrief: true });
  const [apiKey, setApiKey] = useState("");
  const [listing, setListing] = useState<Listing>({ state: "idle", models: [] });
  const [again, setAgain] = useState(0);
  const now = presetOf(preset);

  function selectPreset(id: PresetId) {
    const p = presetOf(id);
    setPreset(id);
    setConfig((c) => ({ ...(p.id === "llama" ? localQwen : { baseUrl: p.baseUrl, model: p.model ?? "" }), nativeBrief: c.nativeBrief, ...(p.local ? { disableThinking: true } : {}) }));
    setApiKey("");
    setListing({ state: "idle", models: [] });
  }

  // Ask the server which models it has, so nobody has to remember exact model IDs.
  const base = config.baseUrl.trim();
  useEffect(() => {
    let parsed: URL | undefined;
    try { parsed = new URL(base); } catch { /* still being typed */ }
    if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
      setListing({ state: "idle", models: [] });
      return;
    }
    const stop = new AbortController();
    const timer = setTimeout(() => {
      setListing((l) => ({ state: "loading", models: l.models }));
      const headers: Record<string, string> = apiKey.trim() ? { authorization: `Bearer ${apiKey.trim()}` } : {};
      fetch(base.replace(/\/+$/, "") + "/models", { headers, signal: stop.signal, credentials: "omit", cache: "no-store", redirect: "error" })
        .then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<{ data?: { id?: unknown }[] }>; })
        .then((data) => {
          if (stop.signal.aborted) return;
          const ids = [...new Set((Array.isArray(data?.data) ? data.data : []).map((m) => m?.id).filter((id): id is string => typeof id === "string" && !/embed|rerank/i.test(id)))].sort((a, b) => a.localeCompare(b));
          setListing({ state: "done", models: ids });
          if (ids.length) setConfig((c) => (c.baseUrl.trim() !== base || (c.model && ids.includes(c.model)) ? c : { ...c, model: now.local || (!c.model && ids.length === 1) ? ids[0] : c.model }));
        })
        .catch(() => { if (!stop.signal.aborted) setListing({ state: "failed", models: [] }); });
    }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [base, apiKey, now.local, again]);

  if (phase === "ready") return null;
  if (phase === "checking" || phase === "downloading") {
    return (
      <section className="setup" aria-live="polite">
        <h2>{phase === "downloading" ? "Downloading Pal" : "Waking Pal up"}</h2>
        <p className="status">{status || "One moment…"}</p>
        <div className="setup-row" style={{ marginTop: 10 }}>
          <button className="go ghost" onClick={onCancel}>Cancel</button>
        </div>
        {model !== "api" && <p className="note">Keep this tab open while the model loads.</p>}
      </section>
    );
  }
  const options = config.model && !listing.models.includes(config.model) ? [config.model, ...listing.models] : listing.models;
  return (
    <section className="setup">
      <h2>Choose a model</h2>
      <p>
        Run in this browser or connect a local or hosted API.
      </p>
      <div className="models" role="group" aria-label="Choose an AI model">
        {(Object.keys(MODELS) as ModelKey[]).map((key) => (
          <button key={key} className="model-opt" aria-pressed={model === key} onClick={() => onChoose(key)}>
            <span>
              <b>{MODELS[key].label}</b>
              <span>{MODELS[key].note}</span>
            </span>
          </button>
        ))}
      </div>
      {model === "api" && <div className="provider-config">
        <div>
          <span className="provider-label">Provider</span>
          <div className="provider-presets" role="group" aria-label="Provider">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className="provider-opt" aria-pressed={preset === p.id} onClick={() => selectPreset(p.id)}>
                <strong>{p.name}</strong>
                <span>{p.where}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="field">API base URL
          <input type="url" placeholder="https://example.com/v1" value={config.baseUrl} onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })} />
        </label>
        <div>
          <label className="field">Model
            {listing.state === "done" && options.length ? (
              <select value={config.model} onChange={(e) => setConfig({ ...config, model: e.target.value })}>
                <option value="">Choose a model…</option>
                {options.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            ) : (
              <input value={config.model} placeholder="provider/model" onChange={(e) => setConfig({ ...config, model: e.target.value })} />
            )}
          </label>
          {listing.state === "loading" && <p className="hint">Looking for models…</p>}
          {listing.state === "failed" && <p className="hint">Couldn't list models from this address. Check the server is running, or type the model ID. <button type="button" onClick={() => setAgain((n) => n + 1)}>Try again</button></p>}
          {listing.state === "done" && options.length > 0 && <p className="hint">{options.length} {options.length === 1 ? "model" : "models"} found. <button type="button" onClick={() => setAgain((n) => n + 1)}>Refresh</button></p>}
          {listing.state === "done" && !options.length && <p className="hint">No models are loaded yet. Start one in {now.name}, then <button type="button" onClick={() => setAgain((n) => n + 1)}>look again</button>.</p>}
        </div>
        {!now.local && <label className="field">{preset === "openrouter" ? "API key" : "API key · optional"}
          <input type="password" autoComplete="off" value={apiKey} placeholder={preset === "openrouter" ? "OpenRouter key" : "Bearer token"} onChange={(e) => setApiKey(e.target.value)} />
        </label>}
        <label className="field">Brief strategy<select value={config.nativeBrief ? "native" : "guided"} onChange={e => setConfig({ ...config, nativeBrief: e.target.value === "native" })}>
          <option value="guided">Guided · ranked questions and short suggestions</option>
          <option value="native">Native · model-led interview and engineering review</option>
        </select></label>
        {config.nativeBrief && <p className="hint">Native briefs use longer requests. {preset === "llama" && "Qwen thinking is enabled for brief requests only."}</p>}
        {preset === "llama" && <label className="check"><input type="checkbox" checked={!!config.disableThinking} onChange={e => setConfig({ ...config, disableThinking: e.target.checked })} /> Disable thinking {config.nativeBrief ? "outside briefs " : ""}(llama.cpp only)</label>}
        <p className="hint">{now.local ? "Chat history, relevant project content and evaluation prompts go to the server at this address. Nothing is sent anywhere else. " : "Chat history, relevant project content and evaluation prompts are sent to this provider. Hosted APIs may charge per request. "}Your key stays in memory until disconnect or reload.</p>
      </div>}
      {error && <p className="bad">{error}{/WebGPU/i.test(error) ? " Choose LFM2.5 350M above to run on the CPU instead." : ""}</p>}
      <div className="setup-row">
        <button className="go" onClick={() => onDownload(model === "api" ? { ...config, apiKey: apiKey.trim() || undefined } : undefined)}>{model === "api" ? (preset === "custom" ? "Connect" : `Connect to ${now.name}`) : `Download & load ${MODELS[model].short}`} ↗</button>
        {device && <span className="note" style={{ margin: 0 }}>Last used on {device === "webgpu" ? "GPU (WebGPU)" : "CPU (WASM)"}</span>}
      </div>
      <p className="note">{model === "api" ? "Requires browser access (CORS). Use HTTPS except on localhost." : "Model weights come from Hugging Face and are cached in this browser for offline use."}</p>
    </section>
  );
}
