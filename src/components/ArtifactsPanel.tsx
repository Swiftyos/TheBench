import { downloadBlob } from "../lib/download";
import { useMemo, useState } from "react";
import { pickerAvailable, pickFolder } from "../agent/folder";
import { Markdown, parseCsv } from "../lib/markdown";
import { normalizePath, type Workspace, type WorkspaceFile } from "../agent/workspace";
import "../styles/artifacts.css";

type Props = {
  workspace: Workspace; busy: boolean;
  files: WorkspaceFile[]; selected: string | null; current: WorkspaceFile | null;
  onSelect: (path: string) => void; onRemove: (path: string) => Promise<void>;
  onReviseInChat?: (path: string) => void;
};

function ext(path: string): string {
  const i = path.lastIndexOf(".");
  return i < 0 ? "file" : path.slice(i + 1).toLowerCase();
}
const MIME: Record<string, string> = { html: "text/html", htm: "text/html", md: "text/markdown", markdown: "text/markdown", csv: "text/csv", svg: "image/svg+xml", json: "application/json", txt: "text/plain", scad: "text/plain" };

function ago(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return Math.round(s / 60) + "m ago";
  if (s < 86400) return Math.round(s / 3600) + "h ago";
  return new Date(ts).toLocaleDateString();
}

const formats = { md: "Markdown", html: "HTML" };
type Format = keyof typeof formats;
function format(path: string): Format | null {
  const e = ext(path);
  if (e === "md" || e === "markdown") return "md";
  if (e === "html" || e === "htm") return "html";
  return null;
}

// Parse inside an inert template (even images must not fetch before the CSP is installed).
// Keep presentation only: no navigation, refresh, embedded documents or active controls.
const staticTags = new Set((
  "style main section article header footer nav aside div span address h1 h2 h3 h4 h5 h6 p hr br wbr " +
  "a b strong i em small mark s del ins u sub sup abbr time cite q blockquote pre code kbd samp var " +
  "ul ol li dl dt dd figure figcaption img table caption colgroup col thead tbody tfoot tr th td details summary"
).split(" "));
const staticAttributes = new Set("id class style title lang dir hidden open start colspan rowspan width height alt".split(" "));

function staticDocument(source: string) {
  const template = document.createElement("template");
  template.innerHTML = source;
  for (const node of template.content.querySelectorAll("*")) {
    if (node.namespaceURI !== "http://www.w3.org/1999/xhtml" || !staticTags.has(node.localName)) {
      node.remove();
      continue;
    }
    for (const attr of Array.from(node.attributes)) {
      if (node.localName === "img" && attr.name === "src" && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(attr.value)) continue;
      if (!staticAttributes.has(attr.name)) node.removeAttributeNode(attr);
    }
  }
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px/1.5 system-ui;margin:20px;overflow-wrap:anywhere}img{max-width:100%}</style>${template.innerHTML}`;
}

function HtmlPreview({ source }: { source: string }) {
  const srcDoc = useMemo(() => staticDocument(source), [source]);
  return <iframe title="HTML preview" sandbox="" referrerPolicy="no-referrer" srcDoc={srcDoc} />;
}

function Preview({ file }: { file: WorkspaceFile }) {
  const e = ext(file.path);
  if (e === "md" || e === "markdown") return <div className={file.content.includes("**DESIGN BRIEF · DRAFT**") ? "doc design-brief" : "doc"}><Markdown source={file.content} /></div>;
  if (format(file.path) === "html") return <HtmlPreview source={file.content} />;
  if (e === "csv" || e === "tsv") {
    const rows = parseCsv(e === "tsv" ? file.content.replace(/\t/g, ",") : file.content).filter((r) => r.some((c) => c.trim() !== ""));
    if (!rows.length) return <p className="art-empty">This table is empty.</p>;
    const [head, ...body] = rows;
    return (
      <div className="csv-wrap">
        <table>
          <thead><tr>{head.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
          <tbody>
            {body.map((r, i) => (
              <tr key={i}>{head.map((_, j) => <td key={j}>{r[j] ?? ""}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (e === "svg") {
    // Rendered through <img> so scripts inside the SVG cannot run in the app origin.
    return <div className="svg-wrap"><img alt={file.path} src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(file.content)} /></div>;
  }
  return <div className="doc"><pre><code>{file.content}</code></pre></div>;
}

type Draft = { original?: WorkspaceFile; path: string; kind: Format; content: string };

export function ArtifactsPanel({ workspace, busy, files, selected, current, onSelect, onRemove, onReviseInChat }: Props) {
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [confirmClear, setConfirmClear] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [connecting, setConnecting] = useState(false);
  const folder = workspace.folderName;
  const changing = busy || saving || connecting || !!draft || zipping;
  async function connect() {
    setError("");
    setConnecting(true);
    try {
      const handle = await pickFolder();
      workspace.connect(handle);
      setConfirmClear(null);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) setError("Folder access was not granted. Browser storage is still active.");
    } finally { setConnecting(false); }
  }

  function edit(kind: Format, original?: WorkspaceFile) {
    let path = original?.path ?? "untitled." + kind;
    for (let n = 2; !original && files.some(f => f.path === path); n++) path = "untitled-" + n + "." + kind;
    setDraft({ original, kind, path, content: original?.content ?? "" });
    setPreview(false);
    setConfirmClear(null);
    setError("");
  }

  async function save() {
    if (!draft || busy || saving) return;
    let path = draft.path.trim();
    if (!path || path.endsWith("/") || path !== normalizePath(path)) return setError("Enter a valid file name.");
    if (format(path) !== draft.kind) {
      if (format(path)) return setError("Use the ." + draft.kind + " extension.");
      path += "." + draft.kind;
    }
    if (path !== normalizePath(path)) return setError("Choose a shorter file name.");
    setSaving(true);
    setError("");
    try {
      const existing = await workspace.read(path);
      if (!draft.original && existing) return setError("That file already exists. Choose another name.");
      if (draft.original && existing?.content !== draft.original.content) {
        return setError("This file changed. Copy your edits before cancelling and reopening it.");
      }
      const saved = await workspace.write(path, draft.content, draft.original);
      onSelect(saved.path);
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the file.");
    } finally { setSaving(false); }
  }

  const exportZip = async () => {
    setError("");
    setZipping(true);
    try {
      // Snapshot every workspace file, not just the visible ones.
      const blob = await workspace.exportZip();
      downloadBlob(blob, "palware-artifacts.zip");
    } catch { setError("Could not export the workspace. Check browser storage."); }
    finally { setZipping(false); }
  };

  const copy = async () => {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.content); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* clipboard blocked */ }
  };

  const remove = () => {
    if (!current || busy) return;
    if (confirmClear !== current.path) {
      setConfirmClear(current.path);
      setTimeout(() => setConfirmClear(null), 3500);
      return;
    }
    setConfirmClear(null);
    setError("");
    onRemove(current.path).catch(() => setError("Could not delete the file. Check browser storage."));
  };

  const kind = current && format(current.path);
  return (
    <aside className="artifacts artifact-panel" aria-label="Artifacts">
      <div className="artifact-head">
        <h2>Artifacts <small>{files.length}</small></h2>
        <button disabled={busy || !!draft} onClick={() => edit("md")}>New Markdown</button>
        <button disabled={busy || !!draft} onClick={() => edit("html")}>New HTML</button>
        <button className="zip" onClick={exportZip} disabled={!files.length || zipping}>{zipping ? "Zipping…" : "Export ZIP"}</button>
        <div className="folder-controls">
          {folder ? <>
            <span>Local folder: <strong>{folder}</strong> · This session only</span>
            <button disabled={changing} onClick={workspace.refresh}>Refresh</button>
            <button disabled={changing} onClick={() => { setError(""); workspace.disconnect(); }}>Disconnect</button>
          </> : pickerAvailable() ? <>
            <button disabled={changing} onClick={connect}>Connect local folder</button>
            <span>Choose a dedicated project folder. Pal can read its top-level text artifacts and save new files there. Browser files stay separate.</span>
          </> : <span>Browser storage · Use desktop Chrome or Edge over HTTPS to connect a local folder.</span>}
          {!draft && error && <p role="alert">{error}</p>}
        </div>
      </div>
      {files.length > 0 && (
        <div className="artifact-list" role="listbox" aria-label="Artifact files">
          {files.map((f) => (
            <button key={f.path} role="option" title={f.path} disabled={!!draft} aria-selected={f.path === selected}
              onClick={() => { setConfirmClear(null); setCopied(false); onSelect(f.path); }}>
              <small>{ext(f.path)}</small><span>{f.path}</span>
              <time>{ago(f.updatedAt)}</time>
            </button>
          ))}
        </div>
      )}
      <div className="artifact-view">
        {draft ? (
          <>
            <div className="artifact-actions">
              {draft.original ? <h3>{draft.path}</h3> : (
                <input aria-label="File name" autoFocus onFocus={e => e.target.select()} disabled={busy || saving}
                  value={draft.path} onChange={e => { setError(""); setDraft({ ...draft, path: e.target.value }); }} />
              )}
              <button onClick={() => setPreview(!preview)}>{preview ? "Edit" : "Preview"}</button>
              <button disabled={saving} onClick={() => setDraft(null)}>Cancel</button>
              <button className="primary" disabled={busy || saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>
            </div>
            {error && <p role="alert">{error}</p>}
            {preview ? <Preview file={{ ...draft, path: "preview." + draft.kind, updatedAt: 0 }} /> : (
              <textarea aria-label={formats[draft.kind] + " source"} placeholder={draft.kind === "md" ? "# Title" : "<h1>Title</h1>"}
                autoFocus={!!draft.original} readOnly={busy || saving} spellCheck={draft.kind === "md"} value={draft.content}
                onChange={e => { setError(""); setDraft({ ...draft, content: e.target.value }); }}
                onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); void save(); } }} />
            )}
          </>
        ) : !current ? (
          <div className="artifact-empty">
            <h3>{files.length ? "Select an artifact" : "No artifacts yet"}</h3>
            <p>Create a Markdown or HTML file, or ask Pal to draft one.</p>
            <p>{folder ? "Showing top-level Markdown, HTML, CSV, JSON, SVG, TXT and SCAD files up to 200,000 characters. Disconnect to return to browser files." : "Files stay in this browser. Export a ZIP to keep a copy."}</p>
          </div>
        ) : (
          <>
            <div className="artifact-actions">
              <h3 title={current.path}>{current.path}</h3>
              {kind === "md" && onReviseInChat && <button disabled={busy} onClick={() => onReviseInChat(current.path)}>Revise in chat</button>}
              {kind && <button className="primary" disabled={busy} onClick={() => edit(kind, current)}>Edit</button>}
              <button onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
              <button onClick={() => downloadBlob(new Blob([current.content], { type: (MIME[ext(current.path)] || "text/plain") + ";charset=utf-8" }), current.path)}>Download</button>
              {!folder && <button className="danger" disabled={busy} onClick={remove}>{confirmClear === current.path ? "Really delete?" : "Delete"}</button>}
            </div>
            <Preview key={current.path} file={current} />
          </>
        )}
      </div>
    </aside>
  );
}
