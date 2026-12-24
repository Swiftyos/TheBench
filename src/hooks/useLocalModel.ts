import { diagnostic } from "../agent/diagnostics";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Provider } from "../lib/openAICompatible";
import type { ModelKey } from "../lib/localModel";
import { client, markDownloaded, savedModel, saveModel, wasDownloaded } from "../lib/modelClient";

export type ModelPhase = "idle" | "checking" | "downloading" | "ready" | "error";

export function useLocalModel() {
  const [model, setModel] = useState<ModelKey>(savedModel);
  const [phase, setPhase] = useState<ModelPhase>(() => (wasDownloaded(savedModel()) ? "checking" : "idle"));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [device, setDevice] = useState("");
  const [media, setMedia] = useState(false);
  const runRef = useRef(0);
  const modelRef = useRef(model);
  modelRef.current = model;

  const load = useCallback(async (key: ModelKey, download: boolean, provider?: Provider): Promise<boolean> => {
    const run = ++runRef.current;
    setError("");
    setPhase(download ? "downloading" : "checking");
    setStatus(key === "api" ? "Checking API connection…" : download ? "Contacting Hugging Face…" : "Looking for a saved copy on this device…");
    try {
      const info = await client.load(key, download, {
        onStatus: (s) => { if (runRef.current === run) setStatus(s); },
      }, provider);
      if (runRef.current !== run) return false;
      if (key !== "api") markDownloaded(key);
      setDevice(info.device);
      setMedia(info.media);
      setStatus("");
      setPhase("ready");
      return true;
    } catch (e) {
      if (runRef.current !== run) return false;
      const message = e instanceof Error ? e.message : String(e);
      if (!download && /Missing local files/i.test(message)) {
        setPhase("idle");
        setStatus("");
        return false;
      }
      diagnostic("error", "Model setup failed", { model: key }, e);
      setError(message);
      setPhase("error");
      return false;
    }
  }, []);

  // Resume quietly at start-up when this model was set up before.
  useEffect(() => {
    const key = savedModel();
    if (wasDownloaded(key)) void load(key, false);
  }, [load]);

  const choose = useCallback((key: ModelKey) => {
    setModel(key);
    saveModel(key);
    setError("");
    if (wasDownloaded(key)) void load(key, false);
    else { setPhase("idle"); setStatus(""); }
  }, [load]);

  const download = useCallback((provider?: Provider) => load(modelRef.current, modelRef.current !== "api", provider), [load]);
  const reload = useCallback(() => load(modelRef.current, false), [load]);
  const cancel = useCallback(() => {
    runRef.current++;
    client.stop();
    setPhase("idle");
    setDevice("");
    setStatus("");
    setError("");
  }, []);

  return { model, phase, status, error, device, media, choose, download, reload, cancel };
}
