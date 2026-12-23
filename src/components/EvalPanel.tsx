import { useRef, useState } from "react";
import { cases, evaluateBriefs, type BriefResult } from "../agent/briefEvals";
import { Markdown } from "../lib/markdown";
import nativeResults from "../generated/brief-qwen-native.json";
import qwenResults from "../generated/brief-qwen.json";
import comparison from "../generated/brief-gguf.json";
import detailedResults from "../generated/brief-omni-detailed.json";
import baseline from "../generated/brief-baseline.json";
import { client } from "../lib/modelClient";
import "../styles/evals.css";

type Run = { id: string; label: string; suffix: string; results: BriefResult[] };
type Props = {
  visible: boolean; ready: boolean; chatBusy: boolean; running: boolean; model: string; provider: string;
  setRunning: (value: boolean) => void; onSetup: () => void;
};
const key = "palware.brief-evals.1";
const limit = 6;
const builtIn: Run = { id: "baseline", label: "Omni 2B · Guided", suffix: "", results: baseline };

const gguf: Run = { id: "gguf", label: "1.7B · llama.cpp", suffix: "", results: comparison };

const qwen: Run = { id: "qwen", label: "Qwen4 35B · Guided", suffix: "", results: qwenResults };
const native: Run = { id: "qwen-native", label: "Qwen4 35B · Native", suffix: "", results: nativeResults };
const detailed: Run = { id: "omni-detailed", label: "Omni 2B · Detailed", suffix: "", results: detailedResults };
const baselines = [detailed, builtIn, gguf, qwen, native];

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}
function validResults(value: unknown): value is BriefResult[] {
  if (!Array.isArray(value) || !value.length || value.length > 100) return false;
  const names = new Set<string>();
  for (const r of value) {
    if (!r || typeof r.name !== "string" || !r.name.trim() || names.has(r.name) ||
      typeof r.model !== "string" || !r.model.trim() || typeof r.text !== "string" ||
      (r.error != null && typeof r.error !== "string") ||
      ![r.seconds, r.inferenceMs].every(n => Number.isFinite(n) && n >= 0) ||
      !strings(r.prompts) || !strings(r.transcript) || !strings(r.failures) ||
      !r.scores || typeof r.scores !== "object" || Array.isArray(r.scores) ||
      Object.keys(r.scores).length > 50 || !Object.entries(r.scores).every(([name, n]) =>
        name.trim() && (n === null || (typeof n === "number" && n >= 0 && n <= 100)))) return false;
    names.add(r.name);
  }
  return true;
}
function load(): Run[] {
  try {
    const runs = JSON.parse(localStorage.getItem(key) || "[]");
    return runs.slice(0, limit).filter((r: Run) => r && typeof r.id === "string" && typeof r.label === "string" &&
      typeof r.suffix === "string" && validResults(r.results));
  } catch { return []; }
}
function download(run: Run) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(run, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "brief-" + run.id + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function mean(rows: BriefResult[], metric: string) {
  const values = rows.map(r => r.scores[metric]).filter((n): n is number => typeof n === "number");
  return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : "N/A";
}
function Scores({ groups, title }: { groups: BriefResult[][]; title: string }) {
  const metrics = new Set(groups.flat().flatMap(r => Object.keys(r.scores)));
  return <table><caption>{title}</caption>
    <thead><tr><th>Metric</th><th>A</th><th>B</th></tr></thead>
    <tbody>{[...metrics].map(metric => <tr key={metric}><th scope="row">{metric}</th>
      {groups.map((rows, i) => {
        const value = rows.length ? mean(rows, metric) : "—";
        return <td key={i}>{value}{Number.isFinite(Number(value)) && <span className="eval-meter" style={{width: value + "%"}} />}</td>;
      })}
    </tr>)}
    <tr><th scope="row">Inference</th>{groups.map((rows, i) => <td key={i}>{rows.length ? rows.reduce((sum,r) => sum + r.inferenceMs, 0).toLocaleString() + " ms" : "—"}</td>)}</tr>
    <tr><th scope="row">Elapsed</th>{groups.map((rows, i) => <td key={i}>{rows.length ? rows.reduce((sum,r) => sum + r.seconds, 0).toFixed(2) + " s" : "—"}</td>)}</tr>
    <tr><th scope="row">Failed checks</th>{groups.map((rows, i) => <td key={i}>{rows.length ? rows.reduce((sum,r) => sum + r.failures.length, 0) : "—"}</td>)}</tr>
    </tbody>
  </table>;
}

export function EvalPanel({ visible, ready, chatBusy, running, model, provider, setRunning, onSetup }: Props) {
  const [history, setHistory] = useState(load);
  const [a, setA] = useState(history[1]?.id ?? detailed.id);
  const [b, setB] = useState(history[0]?.id ?? native.id);
  const [selected, setSelected] = useState("");
  const [suffix, setSuffix] = useState("");
  const [status, setStatus] = useState("");
  const [warning, setWarning] = useState("");
  const [importing, setImporting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  if (!visible) return null;
  const runs = [...baselines, ...history];
  const pair = [a, b].map(id => runs.find(r => r.id === id));
  const groups = pair.map(run => run?.results ?? []);
  const names = [...new Set(groups.flat().map(r => r.name))];
  const name = names.includes(selected) ? selected : names[0];
  const detail = groups.map(rows => rows.filter(r => r.name === name));

  function save(label: string, suffix: string, results: BriefResult[]) {
    const run = { id: crypto.randomUUID(), label, suffix, results };
    const next = [run, ...history].slice(0, limit);
    setHistory(next);
    setA(id => [...baselines, ...next].some(r => r.id === id) ? id : builtIn.id);
    setB(run.id);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setWarning("");
    } catch { setWarning("Browser storage unavailable or full. Export this run before leaving."); }
  }
  async function read(file: File) {
    setImporting(true);
    try {
      if (file.size > 5_000_000) throw Error();
      const data = JSON.parse(await file.text());
      const results = Array.isArray(data) ? data : data.results;
      if (!validResults(results) || (data.suffix !== undefined && typeof data.suffix !== "string")) throw Error();
      save(file.name + " · " + new Date().toLocaleString(), data.suffix ?? "", results);
      setStatus("Imported " + file.name + " into B.");
    } catch { setStatus("Invalid run. Choose a JSON export or an array of unique brief results (up to 5 MB)."); }
    finally { setImporting(false); }
  }
  const strategy = client.nativeBrief ? "Native" : client.detailedBrief ? "Detailed" : "Guided";
  const runLabel = model + " · " + strategy + " · ";
  async function start() {
    if (!ready || chatBusy || importing || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setRunning(true);
    setStopping(false);
    const completed: BriefResult[] = [];
    const progress = () => setStatus(completed.length + " / " + cases.length + " complete · " + (cases[completed.length]?.name ?? "Finishing"));
    progress();
    try {
      const results = await evaluateBriefs(client, { model: provider ? model + " · " + provider : model, suffix, signal: abort.signal, onResult: r => { completed.push(r); progress(); } });
      const partial = results.length < cases.length;
      if (results.length) save(runLabel + new Date().toLocaleString() + (partial ? " · partial" : ""), suffix, results);
      setStatus((partial ? "Stopped" : "Completed") + " · " + results.length + " / " + cases.length + " cases");
    } catch (error) {
      if (completed.length) save(runLabel + new Date().toLocaleString() + " · partial", suffix, completed);
      setStatus(abort.signal.aborted ? "Stopped after " + completed.length + " cases." : "Run failed: " + String(error));
    } finally {
      controller.current = null;
      setRunning(false);
    }
  }
  return <section className="evals" aria-label="Brief evaluations">
    <div className="eval-sheet">
      <h1>Design brief evals</h1>
      <p>Compare runs. Scores are automated checks (0–100), not human ratings. Means exclude N/A. Times and failures are totals.</p>
      <div className="eval-box">
        <label>Prompt suffix · optional<textarea rows={2} maxLength={4000} value={suffix} disabled={running}
          onChange={e => setSuffix(e.target.value)} placeholder="Add an instruction to test a prompt change…" /></label>
        {provider && <p>Running the suite sends all cases and your suffix to {provider}. API charges may apply.</p>}
        <div className="eval-tools">
          {running ? <button className="solid" disabled={stopping} onClick={() => { setStopping(true); controller.current?.abort(); }}>{stopping ? "Stopping…" : "Stop after case"}</button> :
            ready ? <button className="solid" disabled={chatBusy || importing} onClick={start}>Run {cases.length} cases · {model} · {strategy}</button> :
            <button className="solid" disabled={chatBusy} onClick={onSetup}>Set up AI</button>}
          <button disabled={running || importing} onClick={() => input.current?.click()}>Import JSON ↑</button>
          <input hidden ref={input} type="file" accept=".json,application/json" onChange={e => {
            const file = e.target.files?.[0]; e.target.value = ""; if (file) void read(file);
          }} />
          <span>Last {limit} runs on this device</span>
        </div>
        <div role="status">{chatBusy ? "Wait for chat to finish before running." : status}</div>
        {warning && <p role="alert">{warning}</p>}
      </div>
      <div className="eval-pair">{pair.map((run, i) => <div key={i} className="eval-run">
        <label>Run {i ? "B" : "A"}<select value={run?.id ?? ""} onChange={e => (i ? setB : setA)(e.target.value)}>
          <option disabled value="">Choose a run</option>
          {runs.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select></label>
        {run ? <><strong>{[...new Set(run.results.map(r => r.model))].join(", ")}</strong>
          <span>{run.results.length} {run.results.length === 1 ? "case" : "cases"} · <button onClick={() => download(run)}>Export JSON ↓</button></span>
          {run.suffix && <details><summary>Prompt suffix</summary><pre>{run.suffix}</pre></details>}
        </> : <span>Run the cases or import results to compare with A.</span>}
      </div>)}</div>
      <label className="eval-case">Inspect case<select value={name} onChange={e => setSelected(e.target.value)}>
        {names.map(n => <option key={n}>{n}</option>)}
      </select></label>
      <div className="eval-pair"><Scores groups={groups} title="All cases · mean scores" /><Scores groups={detail} title={name + " · scores"} /></div>
      <div className="eval-pair">{detail.map(([r], i) => <div key={i} className="eval-checks">
        <strong>{i ? "B" : "A"} · {r?.model ?? "Case not available"}</strong>
        {r?.error && <p>{r.error}</p>}
        {r && (r.failures.length ? <ul>{r.failures.map((f,j) => <li key={j}>{f}</li>)}</ul> : <p>No failed checks reported.</p>)}
      </div>)}</div>
      <details open className="eval-detail"><summary>Brief previews</summary>
        <div className="eval-pair">{detail.map(([r], i) => <article key={i} className="eval-preview">
          {r?.text ? <Markdown source={r.text} /> : "No document"}
        </article>)}</div>
      </details>
      {(["transcript", "prompts", "text"] as const).map((field, index) => <details key={field}  className="eval-detail">
        <summary>{["Input transcript", "Actual prompts", "Generated Markdown"][index]}</summary>
        <div className="eval-pair">{detail.map(([r], i) => <div key={i}>
          <strong>{i ? "B" : "A"} · {name}</strong>
          {r && r[field].length ? (field === "text" ? [r.text] : r[field]).map((text,j) => <pre key={j}>{text}</pre>) : <p>Not recorded</p>}
        </div>)}</div>
      </details>)}
    </div>
  </section>;
}
