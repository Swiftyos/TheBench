// The model on this Mac: start one without a terminal, watch it load, and stop it again. The page's model window and the panel in the top bar both show this. It only makes sense inside the Mac app, so ask `desk()` first.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Found } from "../localServer";
import { desk } from "./desk";
import type { Mind } from "./news";
import "./model.css";

const LLAMA = "https://github.com/ggml-org/llama.cpp/blob/master/docs/install.md", plain = (url: string) => url.replace(/^https:\/\//, ""), short = (path: string) => path.replace(/^\/Users\/[^/]+/, "~");
const Out = ({ to, children }: { to: string; children?: string }) => <a href={to} target="_blank" rel="noreferrer" className="m-link">{children ?? plain(to)}</a>;

/** Everything there is to say and do about it, from what the app last told. `then` gets what the app says after something was pressed. `use` connects to the one that's running, where there's something to connect. */
export function Own({ m, then, use }: { m: Mind | null; then(m: Mind): void; use?(): void }) {
  const d = desk()?.model, [wrong, setWrong] = useState(""), run = (p?: Promise<Mind>) => { setWrong(""); void p?.then(then, (e: Error) => setWrong(e.message)); }; if (!d) return null;
  if (!m || m.state === "looking") return <p className="u-run"><i />Looking for a model on this Mac…</p>;
  const says = wrong || m.trouble, others = m.files.slice(1);
  if (m.state === "starting") return <><p className="u-run"><i />Starting {m.name}… {m.seconds > 1 && `${m.seconds} s`}</p><p>{m.says}</p><button className="u-quiet" onClick={() => run(d.stop())}>Stop</button></>;
  const go = use && m.at && <button className="u-go" onClick={use}>Use it</button>;
  if (m.state === "ready") return <><p className="m-on"><strong>{m.name}</strong> {m.says}</p>{go}<button className="u-quiet" onClick={() => run(d.stop())}>Stop it</button></>;
  if (m.state === "here" || m.state === "loading") return <><p className={m.state === "here" ? "m-on" : "u-run"}>{m.state === "loading" && <i />}<strong>{m.name}</strong> {m.says}</p>{go}</>;
  return <>{says && <p className="u-note">{says}</p>}{m.shut && <p>{m.shut}</p>}
    {m.state === "able" ? <><button className="u-go" onClick={() => run(d.start())}>Start {m.name}</button><p>{m.says}</p>{others.length > 0 && <details className="u-fold"><summary>Another model on this Mac</summary><div className="m-rows">{others.map((f) => <button key={f.id} className="u-opt" onClick={() => run(d.start(f.id))}><strong>{f.name}</strong><span>{f.says}</span></button>)}</div></details>}</>
      : <><p>{m.says}</p><ol className={m.lacks.length > 1 ? "m-steps" : "m-steps one"}>
        {m.lacks.includes("program") && <li>{m.brew ? <>Get llama.cpp. Paste this into Terminal and press Return.</> : <>Get llama.cpp from <Out to={LLAMA}>its install page</Out>. With Homebrew it's one line in Terminal.</>}<code>brew install llama.cpp</code></li>}
        {m.lacks.includes("file") && <li>Get the model. Open <Out to={m.page} />, follow it to the GGUF files, and take {m.file} (2.8 GB).<span>Put it in {short(m.folder)}. <button className="m-link" onClick={() => void d.folder()}>Show that folder</button></span></li>}
      </ol><button className="u-go" onClick={() => run(d.look())}>Look again</button></>}</>;
}

/** The one the page was last given. The page takes this part away while it connects, so it's kept out here: a model that won't let it in is tried once, and after that it's up to the person. */
let given = "";
const found = (at: NonNullable<Mind["at"]>): Found => ({ baseUrl: at.url, model: at.id, app: at.app, disableThinking: true });
/** The same with its own eyes and ears, for the page's model window. `on` is given a model as soon as there's one to connect to, in the shape that `findLocalModels` gives. */
export function MacModel({ on }: { on(found: Found): void }) {
  const [m, setM] = useState<Mind | null>(null), latest = useRef(on); latest.current = on; const hear = useCallback((x: Mind) => { setM(x); const it = x.at ? `${x.at.url} ${x.at.id}` : "", first = it && it !== given; given = it; if (first) latest.current(found(x.at!)); }, []);
  useEffect(() => { const d = desk()?.model; if (!d) return; void d.look().then(hear, () => {}); return d.changed(() => void d.now().then(hear, () => {})); }, [hear]);
  const live = m?.state === "starting" || m?.state === "loading"; useEffect(() => { if (!live) return; const t = setInterval(() => void (m.state === "loading" ? desk()?.model.look() : desk()?.model.now())?.then(hear, () => {}), 1000); return () => clearInterval(t); }, [live, m?.state, hear]);
  return <Own m={m} then={hear} use={() => m?.at && on(found(m.at))} />;
}
