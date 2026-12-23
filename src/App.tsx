import { Wordmark } from "./Wordmark";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArtifactsPanel } from "./components/ArtifactsPanel";
import { ChatPanel } from "./components/ChatPanel";

import { ModelSetup } from "./components/ModelSetup";
import { useWorkbench, WorkbenchDialog } from "./components/WorkbenchDialog";
import { useAgent } from "./hooks/useAgent";
import { useLocalModel } from "./hooks/useLocalModel";
import { useWorkspace } from "./hooks/useWorkspace";
import { createWorkspace } from "./agent/workspace";
import { client } from "./lib/modelClient";
import { useOffline } from "./lib/offline";

const EvalPanel = lazy(() => import("./components/EvalPanel").then(m => ({ default: m.EvalPanel })));

type Chat = { id: string; title: string };
type Project = { id: string; name: string; field: string; goal: string; chats: Chat[] };
type Library = { projects: Project[]; active: string; thread: string };
const newChat = (): Chat => ({ id: crypto.randomUUID(), title: "New chat" });
const key = "palware.projects.1";
function load(): Library {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved?.projects?.length) return saved;
  } catch { /* private browser */ }
  const chat = newChat();
  return { projects: [{ id: "default", name: "My workspace", field: "", goal: "", chats: [chat] }], active: "default", thread: chat.id };
}

export default function App() {
  const model = useLocalModel();
  const offline = useOffline();
  const [library, setLibrary] = useState(load);
  const [error, setError] = useState(false);
  // Keep setup failures attributable to the same chat even before its first message.
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(library));
    } catch { setError(true); }
  }, [library]);
  const project = library.projects.find(p => p.id === library.active) ?? library.projects[0];
  const thread = project.chats.find(c => c.id === library.thread) ?? project.chats[0];
  const workspace = useMemo(() => createWorkspace(project.id), [project.id]);
  function update(next: Library) {
    try { localStorage.setItem(key, JSON.stringify(next)); setError(false); } catch { setError(true); }
    setLibrary(next);
  }
  return <Studio key={thread.id} {...{ model, offline, library, project, thread, workspace, update, error }} />;
}

type Props = { model: ReturnType<typeof useLocalModel>; offline: ReturnType<typeof useOffline>; library: Library; project: Project; thread: Chat; workspace: ReturnType<typeof createWorkspace>; update: (next: Library) => void; error: boolean };
const readTab = () => location.hash === "#evals" ? "Evals" : location.hash === "#artifacts" ? "Artifacts" : "Chat";
function Studio({ model, offline, project, thread, workspace, library, update, error }: Props) {
  const ws = useWorkspace(workspace);
  const agent = useAgent(workspace, [project.name, project.field, project.goal].join(" · "), thread.id);
  const [tab, setTab] = useState(readTab);
  const [evaluating, setEvaluating] = useState(false);
  const [draftMention, setDraftMention] = useState<{ path: string; seq: number } | null>(null);
  const locked = agent.busy || evaluating;
  const [menu, setMenu] = useState(false);
  const workbench = useWorkbench();
  const dialog = useRef<HTMLDialogElement>(null);
  const setup = useRef<HTMLDialogElement>(null);
  const wbDialog = useRef<HTMLDialogElement>(null);
  const ready = model.phase === "ready" && client.ready;
  useEffect(() => {
    if (ready) setup.current?.close();
    if (!locked && model.phase === "ready" && !client.ready) void model.reload();
  }, [ready, locked, model.phase, model.reload]);
  useEffect(() => {
    const change = () => setTab(readTab());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  function go(name: string) {
    history.replaceState(null, "", location.pathname + (name === "Chat" ? "" : "#" + name.toLowerCase()));
    setTab(name); setMenu(false);
  }
  function select(p: Project, c = p.chats[0]) {
    go("Chat");
    update({ projects: [p, ...library.projects.filter(item => item.id !== p.id)], active: p.id, thread: c.id });
  }
  function changeThread(patch: Partial<Chat>) {
    select({ ...project, chats: [{ ...thread, ...patch }, ...project.chats.filter(c => c.id !== thread.id)] });
  }
  function start() {
    select({ ...project, chats: [newChat(), ...project.chats] });
  }
  return <div className="desk">
    {menu && <button className="shade" aria-label="Close navigation" onClick={() => setMenu(false)} />}
    <aside className={"rail" + (menu ? " expanded" : "")}>
      <a className="wordmark" href="./"><Wordmark /></a>
      <button className="solid" disabled={locked} onClick={start}>＋ New chat</button>
      <a className="bench-link" href="bench.html">⚒ Open the Bench ↗</a>
      <section><h3>Projects</h3>
        <button disabled={locked} onClick={() => {setMenu(false); dialog.current?.showModal();}}>＋ New project</button>
        {library.projects.map(p => <button key={p.id} aria-current={p.id === project.id} disabled={locked} onClick={() => select(p)}>▱　{p.name}</button>)}
      </section>
      <section><h3>Project chats</h3>{project.chats.map(c => <button key={c.id} disabled={locked} aria-current={thread.id === c.id} onClick={() => select(project,c)}>{c.title}</button>)}</section>
      <div className="rail-end">{offline.updateReady && <button disabled={evaluating} onClick={offline.reload}>Update ready · Reload</button>}{offline.label}</div>
    </aside>
    <main>
      <header className="toolbar"><button className="hamburger" aria-label="Open projects" onClick={() => setMenu(true)}>☰</button>
        <strong>{project.name}{workspace.folderName && ` · Folder: ${workspace.folderName}`}</strong>
        <nav>{["Chat", "Artifacts", "Evals"].map(name => <button key={name} disabled={evaluating && name === "Chat"} aria-current={tab === name} onClick={() => go(name)}>{name}{name === "Chat" && agent.permissions.request && <small>1</small>}{name === "Artifacts" && <small>{ws.files.length}</small>}</button>)}</nav>
        <button className="wb-pill" onClick={() => { void workbench.refresh(); wbDialog.current?.showModal(); }}><span className={"wb-dot " + (workbench.paired ? "on" : workbench.running ? "warn" : "off")} aria-hidden="true" />{workbench.paired ? `Workbench ${workbench.tools.filter(t => t.installed).length}/${workbench.tools.length}` : workbench.running ? "Pair workbench" : "Workbench"}</button>
        <button className="model-pill" disabled={locked} onClick={() => setup.current?.showModal()}>{ready ? client.modelName : model.phase === "downloading" ? "Loading…" : "AI model"}</button>
      </header>
      {ws.storageError && <div role="alert">{workspace.folderName ? "Folder unavailable. Refresh or disconnect in Artifacts." : "Artifact storage unavailable. Allow site data or free up space, then reload."}</div>}
      {(error || agent.saveError) && <div role="alert">Browser storage full or unavailable. Chat changes may not persist.</div>}
      {evaluating && tab !== "Evals" && <button className="solid" onClick={() => go("Evals")}>Evaluation running · View or stop →</button>}
      <div className="pane" hidden={tab !== "Chat"} inert={evaluating}>
        <ChatPanel events={agent.events} provider={ready && model.model === "api" ? model.device : ""} files={ws.files.map(f => f.path)} draftMention={draftMention} permissions={agent.permissions} messages={agent.messages} ready={ready} busy={locked} onStop={agent.stop} goal={project.goal} field={project.field}
          onSetup={() => setup.current?.showModal()}
          onArtifact={path => { ws.setSelected(path); go("Artifacts"); }}
          onSend={(text) => {
            if (!agent.messages.length) changeThread({ title: text.slice(0, 50) });
            agent.send(text);
          }} />
      </div>
      <div className="pane" hidden={tab !== "Artifacts"}>
        <ArtifactsPanel workspace={workspace} busy={locked} files={ws.files} selected={ws.selected} current={ws.current} onSelect={ws.setSelected} onRemove={ws.remove}
          onReviseInChat={path => { setDraftMention(prev => ({ path, seq: (prev?.seq ?? 0) + 1 })); go("Chat"); }} />
      </div>
      <div className="pane" hidden={tab !== "Evals"}>
        {(tab === "Evals" || evaluating) && <Suspense fallback={<p>Loading evaluations…</p>}><EvalPanel visible={tab === "Evals"} ready={ready} chatBusy={agent.busy} running={evaluating} setRunning={setEvaluating}
          model={client.modelName} provider={ready && model.model === "api" ? model.device : ""} onSetup={() => setup.current?.showModal()} /></Suspense>}
      </div>
    </main>
    <dialog ref={dialog} aria-label="New project"><form onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const name = String(data.get("name")).trim();
      if (!name) return;
      const field = String(data.get("field"));
      select({ id: crypto.randomUUID(), name, field, goal: String(data.get("goal")).trim(), chats: [newChat()] });
    }}>
      <h2>New project</h2>
      <label>Project name<input required name="name" placeholder="Desktop arm" maxLength={70} /></label>
      <label>Discipline<select name="field"><option>Hardware engineering</option><option>Mechatronics</option><option>Robotics</option></select></label>
      <label>What should it do?<textarea name="goal" rows={4} maxLength={1200} placeholder="Who is it for? Include loads, size or cost limits if known." /></label>
      <div><button type="button" onClick={() => dialog.current?.close()}>Cancel</button><button className="solid">Create project</button></div>
    </form></dialog>
    <dialog ref={wbDialog} aria-label="Engineering Workbench">
      <WorkbenchDialog state={workbench} onClose={() => wbDialog.current?.close()} />
    </dialog>
    <dialog ref={setup} aria-label="AI model"><button onClick={() => setup.current?.close()}>Close ×</button>
      {ready ? <p>{client.modelName} · {model.device} <button onClick={model.cancel}>{model.model === "api" ? "Disconnect" : "Unload model"}</button></p> : <ModelSetup model={model.model} phase={model.phase} status={model.status} error={model.error} device={model.device} onChoose={model.choose} onDownload={model.download} onCancel={model.cancel} />}
    </dialog>
  </div>;
}
