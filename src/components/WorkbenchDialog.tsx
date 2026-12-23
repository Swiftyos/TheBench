import { useEffect, useState } from "react";
import {
  fetchWorkbenchHealth,
  fetchWorkbenchTools,
  loadWorkbenchToken,
  rescanWorkbenchTools,
  saveWorkbenchToken,
  type WorkbenchHealth,
  type WorkbenchTool,
} from "../lib/workbench";

export type WorkbenchState = {
  running: boolean;
  paired: boolean;
  health: WorkbenchHealth | null;
  tools: WorkbenchTool[];
  token: string;
  error: string;
  checking: boolean;
  refresh: (overrideToken?: string) => Promise<void>;
  rescan: () => Promise<void>;
  setToken: (next: string) => void;
};

export function useWorkbench(): WorkbenchState {
  const [token, setTokenState] = useState(loadWorkbenchToken);
  const [health, setHealth] = useState<WorkbenchHealth | null>(null);
  const [tools, setTools] = useState<WorkbenchTool[]>([]);
  const [paired, setPaired] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function refresh(overrideToken?: string) {
    const activeToken = overrideToken !== undefined ? overrideToken : token;
    setChecking(true);
    setError("");
    const h = await fetchWorkbenchHealth();
    setHealth(h);
    if (!h) {
      setPaired(false);
      setTools([]);
      setChecking(false);
      return;
    }
    if (!activeToken.trim()) {
      setPaired(false);
      setTools([]);
      setChecking(false);
      return;
    }
    const res = await fetchWorkbenchTools(activeToken);
    if (res.ok) {
      setPaired(true);
      setTools(res.tools);
      setError("");
    } else {
      setPaired(false);
      setTools([]);
      setError(res.error);
    }
    setChecking(false);
  }

  async function rescan() {
    setChecking(true);
    setError("");
    const res = await rescanWorkbenchTools(token);
    if (res.ok) {
      setPaired(true);
      setTools(res.tools);
      const h = await fetchWorkbenchHealth();
      if (h) setHealth(h);
    } else {
      setError(res.error);
    }
    setChecking(false);
  }

  function setToken(next: string) {
    const clean = next.trim();
    setTokenState(clean);
    saveWorkbenchToken(clean);
    void refresh(clean);
  }

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  return {
    running: !!health,
    paired,
    health,
    tools,
    token,
    error,
    checking,
    refresh,
    rescan,
    setToken,
  };
}

function ToolBadge({ id }: { id: string }) {
  const labels: Record<string, string> = {
    openscad: "SCAD",
    freecad: "FC",
    kicad: "Ki",
    blender: "BL",
    python3: "Py",
    ffmpeg: "FF",
    slicer: "3D",
  };
  return <span className="wb-badge" aria-hidden="true">{labels[id] ?? "⚙"}</span>;
}

export function WorkbenchDialog({ state, onClose }: { state: WorkbenchState; onClose: () => void }) {
  const [draft, setDraft] = useState(state.token);
  useEffect(() => { setDraft(state.token); }, [state.token]);

  return (
    <div className="wb-dialog">
      <div className="wb-head">
        <h2>Engineering Workbench</h2>
        <button type="button" onClick={onClose}>Close ×</button>
      </div>
      <p className="wb-status">
        <span className={"wb-dot " + (state.running ? "on" : "off")} aria-hidden="true" />
        {state.running
          ? "Running on 127.0.0.1:" + (state.health?.port ?? 9932) + " · " + (state.health?.installedCount ?? 0) + "/" + (state.health?.totalCount ?? 0) + " apps installed"
          : "Not detected on 127.0.0.1:9932"}
      </p>

      {!state.running && (
        <div className="wb-help">
          <p>Double-click <code>Engineering Workbench.app</code> to start the local daemon. It adds a wrench icon to your macOS menu bar with your installed engineering apps and pairing token.</p>
          <p>To build it from this repo: <code>./workbench/build.sh</code></p>
        </div>
      )}

      <form
        className="wb-pair"
        onSubmit={e => {
          e.preventDefault();
          state.setToken(draft);
        }}
      >
        <label>
          Pairing token (click the menu bar wrench icon to copy)
          <input
            value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder="PAL-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="wb-actions">
          <button type="submit" className="solid" disabled={state.checking}>
            {state.paired ? "Update token" : "Pair"}
          </button>
          <button type="button" disabled={state.checking} onClick={() => void (state.paired ? state.rescan() : state.refresh())}>
            {state.checking ? "Checking…" : state.paired ? "Rescan tools" : "Check again"}
          </button>
        </div>
      </form>

      {state.error && <p className="wb-error" role="alert">{state.error}</p>}

      {state.paired && state.tools.length > 0 && (
        <ul className="wb-list">
          {state.tools.map(t => (
            <li key={t.id}>
              <ToolBadge id={t.id} />
              <div className="wb-tool-info">
                <strong>{t.name}</strong>
                <span>{t.installed ? (t.version || t.path || "Installed") : "Missing · " + t.installHint}</span>
              </div>
              <span
                className={"wb-dot " + (t.installed ? "on" : "off")}
                title={t.installed ? "Installed" : "Not installed"}
                aria-label={t.installed ? "Installed" : "Not installed"}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
