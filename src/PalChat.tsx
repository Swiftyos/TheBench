import { useEffect, useRef, useState } from "react";
import { MODELS, type ChatTurn, type ModelKey } from "./lib/localModel";
import { machine, type MachineType } from "./lib/machine";
import { Markdown } from "./lib/markdown";
import { client, markDownloaded, saveModel } from "./lib/modelClient";

type Message = { role: "user" | "assistant"; content: string; media?: string[]; links?: string[] };
type Attachments = { image?: Blob; audio?: Float32Array; label?: string };
const key = "palware.chat.1";
const welcome: Message = { role: "assistant", content: "Hey, I’m Pal! Ask me about PALWARE or our stickers. For open-ended chat, choose Local AI." };
const facts = 'PALWARE is a DIY tech club. We build hardware with friends and share printable robot stickers. Our motto is “The future is a group project.” Model downloads need internet initially.';

function readHistory() {
  try {
    const chats: Message[][] = JSON.parse(localStorage.getItem(key) || "[]");
    return { chats: chats.filter(chat => Array.isArray(chat) && chat.length && chat.every(m =>
      typeof m?.content === "string" && [m.links, m.media].every(values => values == null ||
        (Array.isArray(values) && values.every(value => typeof value === "string"))))), error: false };
  } catch { return { chats: [], error: true }; }
}

function savedChoice() {
  try {
    const value = localStorage.getItem(key + ".model");
    if (value === "0" || value === "2") return value;
  } catch { /* Browser storage disabled. */ }
}

function Bubble({ message }: { message: Message }) {
  const mine = message.role === "user";
  return <div className={mine ? "msg mine" : "msg"}>
    {message.media?.map(label => <span key={label} className="tag">[{label.toUpperCase()}]</span>)}
    {mine ? message.content : <Markdown source={message.content} />}
  </div>;
}

function guide(text: string, ready: boolean): Message | undefined {
  const role = "assistant";
  if (/my machine|my specs/i.test(text)) return { role, content: "**Your machine:** " + machine.describe() };
  if (/what (is|’s|'s) ?palware|what[’']s palware|about palware|who are you/i.test(text)) return { role, content: "I’m Pal. " + facts };
  if (ready) return;
  const content = /sticker/i.test(text) ? 'Open the Sticker Wall from the homepage for nine designs, PNG and SVG downloads, website embeds and a mixed A4 sheet.'
    : /telegram/i.test(text) ? 'Our Telegram group isn’t linked yet. This is your private chat with Pal.'
    : /offline|privacy|install/i.test(text) ? 'Use your browser menu to install the app for offline use. Use Local AI to download a model for private chat.'
    : /palware|projects|club/i.test(text) ? facts:'I’m in guide mode. Try “What is PALWARE?” or “Where are the stickers?”. For open-ended chat, download a model under Local AI.';
  return { role, content };
}

function history(chat: Message[], text: string): ChatTurn[] {
  const context = /palware|our club|project|local ai|hardware|robot|sticker|offline|model/i.test(text)
    ? facts : "";
  return [
    { role: "system", content: "You are Pal, a friendly assistant from PALWARE. Answer the user directly and briefly. The user’s computer: " + machine.describe() + ". " + context },
    ...chat.slice(-7).map(({ role, content }) => ({ role, content: content.slice(0, 1400) })),
  ];
}

function seconds(n: number) {
  return Math.floor(n / 60) + ":" + String(Math.round(n) % 60).padStart(2, "0");
}

async function decode(blob: Blob, kind: string) {
  const decoded = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
  const n = Math.min(decoded.length, 30 * 16000);
  const audio = new Float32Array(n);
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const channel = decoded.getChannelData(c);
    for (let i = 0; i < n; i++) audio[i] += channel[i] / decoded.numberOfChannels;
  }
  return { audio, label: kind + " " + seconds(n / 16000) + (decoded.length > n ? " (first 30 s)" : "") };
}

export function PalChat() {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [{ chats, error }, setHistory] = useState(readHistory);
  const [active, setActive] = useState<Message[]>(chats[0] || []);
  const [panel, setPanel] = useState<"history" | "model" | null>(null);
  const [model, setModel] = useState<ModelKey>(() => savedChoice() ?? "0");
  const [kind, setKind] = useState(machine.type);
  const [size, setSize] = useState(String(machine.amount() || ""));
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<Attachments>({});
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const opened = useRef(false);
  const run = useRef(0);
  const locked = busy || processing || elapsed !== null;
  const mode = client.ready ? MODELS[model].short + " · On device · " + (client.device === "webgpu" ? "GPU" : "CPU")
    + (client.media ? " · Photos + sound" : "") : "Offline guide · No model required";

  useEffect(() => {
    void machine.ready.then(() => setKind(machine.type()));
    return () => {
      run.current++;
      client.stop();
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  function scroll() {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }
  useEffect(scroll, [active, partial, panel]);

  function save(next: Message[][]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setHistory({ chats: next, error: false });
    } catch { setHistory({ chats: next, error: true }); }
  }

  function selectChat(chat: Message[]) {
    setActive(chat);
    setPending({});
    setPanel(null);
  }

  function stop() {
    run.current++;
    client.stop();
    setPartial("");
    setBusy(false);
    setStatus("");
    try { localStorage.removeItem(key + ".model"); } catch { /* private mode */ }
  }

  function failure(e: unknown) {
    client.stop();
    setStatus("Local AI unavailable. " + String(e).slice(0, 120) + " The built-in guide still works.");
  }

  async function load(download: boolean) {
    const id = ++run.current;
    setBusy(true);
    setStatus("Opening local model…");
    try {
      await client.load(model, download, { onStatus: setStatus });
      if (run.current !== id) return;
      markDownloaded(model);
      saveModel(model);
      try { localStorage.setItem(key + ".model", model); } catch { /* private mode */ }
      setPanel(null);
      setStatus("");
    } catch (e) {
      if (run.current === id) failure(e);
    } finally {
      if (run.current === id) setBusy(false);
    }
  }

  async function ask(input: string) {
    const text = input.trim();
    const { image, audio, label } = pending;
    const attached = !!(image || audio);
    if (locked || (!text && !attached)) return;
    if (field.current) field.current.value = "";
    const id = ++run.current;
    const media = [...(image ? ["photo"] : []), ...(label ? [label] : [])];
    const user: Message = { role: "user", content: text || (image && client.media ? "What’s in this photo?" : ""), media };
    const chat = [...active, user];
    const others = chats.filter(c => c !== active);
    function commit(messages: Message[]) {
      setActive(messages);
      save([messages, ...others]);
    }
    commit(chat);
    setPending({});
    setBusy(true);
    setStatus("");
    if (panel === "history") setPanel(null);
    try {
      if (attached && !client.media) {
        commit([...chat, { role: "assistant", content: "Photos and sound need **LFM3 Omni**. Open **Local AI**, pick it and download it (2.1 GB, needs a browser with WebGPU). Nothing you attach leaves this device." }]);
        return;
      }
      await machine.ready;
      if (run.current !== id) return;
      const answer = !attached && guide(text, client.ready);
      if (answer) { commit([...chat, answer]); return; }
      setStatus(attached ? "Pal is looking and listening…" : "Pal is thinking on your device…");
      const reply = await client.stream("chat", history(chat, attached ? "" : text), {
        image, audio, onStatus: setStatus, onChunk: delta => setPartial(previous => previous + delta),
      });
      if (run.current !== id) return;
      commit([...chat, { role: "assistant", content: reply || "Please try a shorter question." }]);
      setStatus("");
    } catch (e) {
      if (run.current !== id) return;
      if (!client.ready) failure(e);
      else {
        commit([...chat, { role: "assistant", content: "I couldn’t process that on this device: " + String(e).slice(0, 160) }]);
        setStatus("");
      }
    } finally {
      if (run.current === id) { setBusy(false); setPartial(""); }
    }
  }

  async function attachAudio(blob: Blob, source: string) {
    setProcessing(true);
    try {
      const sound = await decode(blob, source);
      setPending(current => ({ ...current, ...sound }));
      setStatus("");
    } catch { setStatus("Couldn’t read that sound file. Try WAV, MP3 or M4A."); }
    finally { setProcessing(false); }
  }

  async function record() {
    if (recorder.current) {
      if (recorder.current.state === "recording") recorder.current.stop();
      return;
    }
    setProcessing(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!dialog.current?.open) { stream.getTracks().forEach(track => track.stop()); return; }
      const rec = new MediaRecorder(stream);
      const parts: Blob[] = [];
      rec.ondataavailable = e => parts.push(e.data);
      rec.start();
      recorder.current = rec;
      setElapsed(0);
      const start = Date.now();
      const timer = window.setInterval(() => {
        const duration = (Date.now() - start) / 1000;
        setElapsed(duration);
        if (duration >= 30 && rec.state === "recording") rec.stop();
      }, 250);
      rec.onstop = () => {
        window.clearInterval(timer);
        rec.stream.getTracks().forEach(track => track.stop());
        recorder.current = null;
        setElapsed(null);
        if (dialog.current) void attachAudio(new Blob(parts, { type: parts[0]?.type }), "voice");
      };
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      setStatus("Microphone blocked. Allow it in the browser to record.");
    } finally { setProcessing(false); }
  }

  return <dialog ref={dialog} id="pal-chat" aria-labelledby="pal-title" onToggle={e => {
    if (!e.currentTarget.open) return;
    scroll();
    field.current?.focus();
    if (!opened.current && savedChoice() && !busy) void load(false);
    opened.current = true;
  }} onClose={() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }}>
    <div className="pal-head">
      <img src="assets/buddy.svg" alt="" /><b id="pal-title">CHAT WITH PAL</b>
      <button id="exit-pal" aria-label="Close chat" onClick={() => dialog.current?.close()}>×</button>
    </div>
    <div className="pal-tools" style={{ flexWrap: "wrap" }}>
      <button id="new-chat" disabled={locked} onClick={() => selectChat([])}>+ New chat</button>
      <button id="past" disabled={locked} onClick={() => setPanel(panel === "history" ? null : "history")}>History</button>
      <button id="models" onClick={() => setPanel(panel === "model" ? null : "model")}>Local AI ↓</button>
      <a href="studio.html">Pi design agent ↗</a>
    </div>
    <div id="threads" hidden={panel !== "history"}>
      {!chats.length && "No saved chats yet."}
      {chats.map((chat, i) => <div key={i}>
        <button disabled={locked} onClick={() => selectChat(chat)}>{chat[0].content.slice(0, 42) || chat[0].media?.join(", ") || "Chat"}</button>
        <button disabled={locked} onClick={() => {
          if (!confirm("Delete this conversation from this browser?")) return;
          if (active === chat) setActive([]);
          save(chats.filter(c => c !== chat));
        }}>Delete</button>
      </div>)}
    </div>
    <section id="model-panel" hidden={panel !== "model"}>
      <label>Liquid AI <select id="model" value={model} disabled={locked} onChange={e => {
        stop(); setModel(e.target.value as ModelKey);
      }}>
        {Object.entries(MODELS).filter(([key]) => key !== "api").map(([value, option]) => <option value={value} key={value}>{option.label}</option>)}
      </select></label>
      <p>Optional download from Hugging Face. Chats, photos and sound stay on this device. Small models can make mistakes. <a href="runtime/LFM-LICENSE.txt" target="_blank" rel="noreferrer">Licence ↗</a></p>
      <button id="download" hidden={client.ready} disabled={locked} onClick={() => void load(true)}>Download Pal</button>{" "}
      <button id="stop-model" hidden={!client.ready && !client.loading} onClick={stop}>Stop</button>
      <fieldset><legend>Your machine</legend>
        <label>Type <select id="machine-type" value={kind} onChange={e => {
          const type = e.target.value as MachineType;
          setKind(type); machine.set({ type, amount: size });
        }}>
          <option value="apple">Apple Silicon Mac</option><option value="nvidia">NVIDIA GPU</option><option value="other">Other</option>
        </select></label>
        <label>Memory or VRAM in GB <input id="machine-size" type="number" min="1" max="1024" inputMode="numeric" value={size} onChange={e => {
          setSize(e.target.value); machine.set({ type: kind, amount: e.target.value });
        }} /></label>
      </fieldset>
    </section>
    <div id="pal-state" role="status">{status || mode}</div>
    <div ref={log} id="log" role="log" aria-label="Messages">
      {(active.length ? active : [welcome]).map((message, i) => <Bubble key={i} message={message} />)}
      {partial && <div className="msg partial"><Markdown source={partial} /></div>}
    </div>
    <div id="suggest" hidden={!!active.length}>
      {["What is PALWARE?", "Where are the stickers?", "Show my machine specs"].map(text =>
        <button key={text} disabled={locked} onClick={() => void ask(text)}>{text}</button>)}
    </div>
    <div id="attachments" hidden={!pending.image && !pending.audio}>
      {pending.image && <button onClick={() => setPending({ ...pending, image: undefined })}>[PHOTO] ×</button>}
      {pending.label && <button onClick={() => setPending({ image: pending.image })}>[{pending.label.toUpperCase()}] ×</button>}
    </div>
    <form id="ask" onSubmit={e => { e.preventDefault(); void ask(field.current?.value || ""); }}>
      <button type="button" id="attach" disabled={locked} aria-label="Attach a photo or sound file" onClick={() => file.current?.click()}>+ ADD</button>
      <input ref={file} type="file" id="attach-file" accept="image/*,audio/*" hidden onChange={e => {
        const upload = e.target.files?.[0];
        e.target.value = "";
        if (upload?.type.startsWith("image/")) setPending({ ...pending, image: upload });
        else if (upload?.type.startsWith("audio/")) void attachAudio(upload, "sound");
      }} />
      <button type="button" id="record" disabled={processing || busy} className={elapsed !== null ? "live" : ""}
        aria-pressed={elapsed !== null} aria-label={elapsed !== null ? "Stop recording" : "Record a voice note"} onClick={() => void record()}>
        {elapsed !== null ? "■ STOP " + seconds(elapsed) : "● REC"}
      </button>
      <input ref={field} id="message" aria-label="Message Pal" placeholder="Ask Pal…" maxLength={1400} autoComplete="off" />
      <button disabled={locked}>Send ↗</button>
    </form>
    <small id="storage-note">{error ? "History unavailable. This chat is in memory only." : "History saved only in this browser. Photos and sound are never saved."}</small>
  </dialog>;
}
