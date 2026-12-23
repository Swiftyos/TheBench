import { useRef, useState } from "react";
import { localQwen, type Provider } from "../lib/openAICompatible";
import { MODELS, type ModelKey } from "../lib/localModel";
import type { ModelPhase } from "../hooks/useLocalModel";

type Props = {
  model: ModelKey; phase: ModelPhase; status: string; error: string; device: string;
  onChoose: (m: ModelKey) => void; onDownload: (provider?: Provider) => void; onCancel: () => void;
};

export function ModelSetup({ model, phase, status, error, device, onChoose, onDownload, onCancel }: Props) {
  const [preset, setPreset] = useState("local");
  const [config, setConfig] = useState<Provider>({ ...localQwen, nativeBrief: true });
  const secret = useRef<HTMLInputElement>(null);
  function selectPreset(name: string) {
    setPreset(name);
    setConfig(name === "local" ? { ...localQwen, nativeBrief: true } : { baseUrl: name === "router" ? "https://openrouter.ai/api/v1" : "", model: "" });
    if (secret.current) secret.current.value = "";
  }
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
        <label>Provider<select value={preset} onChange={e => selectPreset(e.target.value)}>
          <option value="local">llama.cpp · Qwen4 35B</option>
          <option value="router">OpenRouter</option>
          <option value="custom">Custom OpenAI-compatible API</option>
        </select></label>
        <label>API base URL<input type="url" placeholder="https://example.com/v1" value={config.baseUrl} onChange={e => {
          if (secret.current) secret.current.value = "";
          setConfig({ ...config, baseUrl: e.target.value });
        }} /></label>
        <label>Model ID<input value={config.model} placeholder="provider/model" onChange={e => setConfig({ ...config, model: e.target.value })} /></label>
        <label>API key · optional<input ref={secret} type="password" autoComplete="off" /></label>
        <label>Brief strategy<select value={config.nativeBrief ? "native" : "guided"} onChange={e => setConfig({ ...config, nativeBrief: e.target.value === "native" })}>
          <option value="guided">Guided · ranked questions and short suggestions</option>
          <option value="native">Native · model-led interview and engineering review</option>
        </select></label>
        {config.nativeBrief && <p>Native briefs use longer requests. {preset === "local" && "Qwen thinking is enabled for brief requests only."}</p>}
        <label><input type="checkbox" checked={!!config.disableThinking} onChange={e => setConfig({ ...config, disableThinking: e.target.checked })} /> Disable thinking {config.nativeBrief ? "outside briefs " : ""}(llama.cpp only)</label>
        <p>Chat history, relevant project content and evaluation prompts go to the configured server. Hosted APIs may charge per request. Your key stays in memory until disconnect or reload.</p>
      </div>}
      {error && <p className="bad">{error}{/WebGPU/i.test(error) ? " Choose LFM2.5 350M above to run on the CPU instead." : ""}</p>}
      <div className="setup-row">
        <button className="go" onClick={() => onDownload(model === "api" ? { ...config, apiKey: secret.current?.value } : undefined)}>{model === "api" ? "Connect to" : "Download & load"} {MODELS[model].short} ↗</button>
        {device && <span className="note" style={{ margin: 0 }}>Last used on {device === "webgpu" ? "GPU (WebGPU)" : "CPU (WASM)"}</span>}
      </div>
      <p className="note">{model === "api" ? "Requires browser access (CORS). Use HTTPS except on localhost." : "Model weights come from Hugging Face and are cached in this browser for offline use."}</p>
    </section>
  );
}
