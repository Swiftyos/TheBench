// The rooms you can open from the build. Each one makes a single point, in its heading, and offers one next step.
// Anything else is a fold you choose to open.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ACTION, ACTIONS, PART, PARTS, PICO_PINS, SIGNAL, type PartId } from "./catalogue";
import { bom, steps, total, wiring, type Check, type Outputs, type Readings } from "./engine";
import { firmware, signalsOf } from "./firmware";
import { LOAD_STEPS, save } from "./kit";
import { canSend, pickPico, sendToPico } from "./pico";
import { COLORS, describeRule, MAX_RULES, sanitize, togglePart, type Rule, type Spec, type Story } from "./spec";
import { Said, taking, type Handed } from "./ui/hand";

export type Edit = (s: Spec, why?: string) => void;
const Head = ({ point, line }: { point: string; line?: ReactNode }) => <header className="r-head"><h1>{point}</h1>{line && <p>{line}</p>}</header>;
const low = (s: string) => s[0].toLowerCase() + s.slice(1);
const unit = (v: number, u: string) => `${v}${/[%°]/.test(u) ? "" : " "}${u}`;

// ---- try it ----
export function doing(spec: Spec, outputs: Outputs): string {
  const now = spec.parts.flatMap((id) => { const o = outputs[id], a = o && ACTION[`${id}.${o.verb}`]; if (!o || !a || (id !== "servo" && !a.toggle && !o.value)) return []; return [id === "lights" ? `${o.verb} light` : id === "lamp" ? "light on" : id === "screen" ? "screen flashing" : id === "servo" ? `arm at ${Math.round(o.value)}°` : id === "pump" ? "watering" : id === "buzzer" ? "beeping" : ({ forward: "driving", back: "backing up", turn: "turning" } as Record<string, string>)[o.verb]]; });
  return now.length ? now.join(", ") : "nothing yet";
}
export function TryIt({ spec, readings, outputs, set }: { spec: Spec; readings: Readings; outputs: Outputs; set: (id: string, v: number) => void }) {
  // It starts with whatever its first rule goes by, so the first thing anybody touches does something.
  const signals = signalsOf(spec), [pick, setPick] = useState(() => { const first = JSON.stringify(spec.rules[0] ?? ""); return Math.max(0, signals.findIndex((x) => first.includes(`"${x.id}"`))); }), s = signals[Math.min(pick, signals.length - 1)], now = doing(spec, outputs);
  if (!s) return <Head point="It just runs" line="No sensors in this one, so there's nothing to pretend." />;
  return <>
    <Head point={now === "nothing yet" ? (s.toggle ? "Give it a go" : "Move the slider") : now[0].toUpperCase() + now.slice(1)} line="You're the world. It reacts the way the real one is programmed to." />
    <label className="r-dial"><span>{s.label}</span><output>{s.toggle ? (readings[s.id] ? "yes" : "no") : unit(readings[s.id] ?? s.rest, s.unit)}</output>
      {s.toggle ? <button type="button" className="b-press" aria-pressed={!!readings[s.id]} onClick={() => set(s.id, readings[s.id] ? 0 : 1)}>{s.id === "button.pressed" ? (readings[s.id] ? "Let go" : "Press it") : readings[s.id] ? "Stand still" : "Move about"}</button>
        : <input type="range" min={s.min} max={s.max} step={s.step} value={readings[s.id] ?? s.rest} onChange={(e) => set(s.id, Number(e.target.value))} />}</label>
    {signals.length > 1 && <div className="r-picks" role="group" aria-label="Sensor">{signals.map((x, i) => <button key={x.id} aria-pressed={x === s} onClick={() => setPick(i)}>{x.label}</button>)}</div>}
  </>;
}

// ---- things to know ----
export function Checks({ checks }: { checks: Check[] }) {
  const stop = checks.filter((c) => c.level === "stop"), warn = checks.filter((c) => c.level === "warn"), ok = checks.filter((c) => c.level === "ok");
  const first = stop[0] ?? warn[0], rest = [...stop, ...warn].filter((c) => c !== first);
  return <>
    <Head point={first ? first.title : "Nothing to worry about"} line={first ? first.detail : "Every check passed."} />
    {rest.length > 0 && <Fold title={`${rest.length} more ${rest.length === 1 ? "thing" : "things"} to know`}><ul className="r-list">{rest.map((c) => <li key={c.title}><strong>{c.title}</strong><p>{c.detail}</p></li>)}</ul></Fold>}
    {ok.length > 0 && <Fold title={`${ok.length} checks passed`}><ul className="r-list">{ok.map((c) => <li key={c.title}><strong>{c.title}</strong><p>{c.detail}</p></li>)}</ul></Fold>}
  </>;
}
export const Fold = ({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) => <details className="r-fold" open={open}><summary>{title}</summary>{children}</details>;

// ---- change it by hand ----
export function ByHand({ spec, change }: { spec: Spec; change: Edit }) {
  const [open, setOpen] = useState<"" | "rules" | "parts" | "look">("");
  const tab = (id: typeof open, label: string, body: ReactNode) => <section className="r-tab"><button aria-expanded={open === id} onClick={() => setOpen(open === id ? "" : id)}>{label}</button>{open === id && <div>{body}</div>}</section>;
  const set = (look: Partial<Spec["look"]>) => change({ ...spec, look: { ...spec.look, ...look } });
  return <>
    {tab("rules", "What it does", <Rules spec={spec} change={change} />)}
    {tab("parts", "What's in it", (["sense", "act"] as const).map((kind) => <div key={kind} className="b-shelf" role="group" aria-label={kind === "sense" ? "Senses" : "Does"}><h3>{kind === "sense" ? "It senses" : "It does"}</h3>
      {PARTS.filter((p) => p.kind === kind).map((p) => <button key={p.id} title={p.blurb} aria-pressed={spec.parts.includes(p.id)} onClick={() => change(togglePart(spec, p.id))}>{p.name}</button>)}</div>))}
    {tab("look", "How it looks", <>
      <label className="b-field">Name<input value={spec.name} maxLength={40} onChange={(e) => change({ ...spec, name: e.target.value })} onBlur={() => change(sanitize(spec))} /></label>
      <label className="b-field">Words on the front<input value={spec.look.label} maxLength={18} onChange={(e) => set({ label: e.target.value })} /></label>
      {(["color", "accent"] as const).map((k) => <div key={k} className="b-colors" role="group" aria-label={k === "color" ? "Case colour" : "Accent colour"}><span>{k === "color" ? "Case" : "Accent"}</span>{Object.entries(COLORS).map(([n, hex]) => <button key={n} aria-label={n} title={n} aria-pressed={spec.look[k] === hex} style={{ background: hex }} onClick={() => set({ [k]: hex })} />)}</div>)}
      {spec.form !== "rover" && <><div className="b-seg" role="group" aria-label="Shape">{(["box", "desk"] as const).map((f) => <button key={f} aria-pressed={spec.form === f} onClick={() => change({ ...spec, form: f })}>{f === "box" ? "Upright" : "Leans back"}</button>)}</div>
        <div className="b-seg" role="group" aria-label="Power">{(["usb", "battery"] as const).map((p) => <button key={p} aria-pressed={spec.power === p} onClick={() => change({ ...spec, power: p })}>{p === "usb" ? "USB power" : "3 × AA"}</button>)}</div></>}
      {([["corner", "Roundness", 2, 12, 1], ["room", "Extra room", 0, 30, 2], ["wall", "Wall thickness", 1.6, 4, 0.4]] as const).map(([k, label, min, max, step]) => <label key={k} className="b-field">{label}<output>{spec.look[k]} mm</output><input type="range" min={min} max={max} step={step} value={spec.look[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /></label>)}
    </>)}
  </>;
}
function Rules({ spec, change }: { spec: Spec; change: Edit }) {
  const [open, setOpen] = useState(-1);
  useEffect(() => setOpen(-1), [spec.name]);
  const signals = signalsOf(spec), actions = ACTIONS.filter((a) => spec.parts.includes(a.id.split(".")[0] as PartId));
  const put = (i: number, r: Partial<Rule>) => change(sanitize({ ...spec, rules: spec.rules.map((x, j) => (j === i ? { ...x, ...r } : x)) }));
  return <><ol className="b-rules">{spec.rules.map((r, i) => {
    const s = SIGNAL[r.if], a = ACTION[r.do];
    return <li key={i}><button className="b-rule" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{describeRule(r)}</button>
      {open === i && <div className="b-edit">
        <label>When<select value={r.if} onChange={(e) => put(i, { if: e.target.value, at: undefined, and: undefined })}><option value="always">all the time</option>{signals.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        {s && <label>is<select value={r.op} onChange={(e) => put(i, { op: e.target.value as Rule["op"] })}>{s.toggle ? <><option value="above">yes</option><option value="below">no</option></> : <><option value="above">above</option><option value="below">below</option></>}</select></label>}
        {s && !s.toggle && <Num label={s.unit} value={r.at} min={s.min} max={s.max} onCommit={(at) => put(i, { at })} />}
        <label>then<select value={r.do} onChange={(e) => put(i, { do: e.target.value, to: ACTION[e.target.value].usual })}>{actions.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        {!a.toggle && <Num label={a.unit} value={r.to} min={a.min} max={a.max} onCommit={(to) => put(i, { to })} />}
        {s && r.do !== "pump.dose" && <Num label="s longer" value={r.hold ?? 0} min={0} max={3600} onCommit={(hold) => put(i, { hold })} />}
        {r.and && <button onClick={() => put(i, { and: undefined })}>Drop the "and"</button>}
        <button onClick={() => { setOpen(-1); change({ ...spec, rules: spec.rules.filter((_, j) => j !== i) }); }}>Delete rule</button>
      </div>}</li>;
  })}</ol>
    <button className="b-alt" disabled={!actions.length || spec.rules.length >= MAX_RULES} onClick={() => { const s = signals[0], a = actions[0]; setOpen(spec.rules.length); change(sanitize({ ...spec, rules: [...spec.rules, { if: s?.id ?? "always", op: "above", at: s?.rest, do: a.id, to: a.usual }] })); }}>Add a rule</button>
    {spec.screen && signals.length > 1 && <label className="b-field">Screen shows<select value={spec.screen} onChange={(e) => change({ ...spec, screen: e.target.value })}>{signals.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>}</>;
}
/** Commits on blur or Enter, so typing "25" doesn't pass through a clamped "2". */
function Num({ label, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const done = () => { const n = Number(text); if (text.trim() && Number.isFinite(n) && n !== value) onCommit(n); else setText(String(value)); };
  return <label className="b-num"><input aria-label={label} inputMode="decimal" title={`${min} to ${max}`} value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && done()} /> {label}</label>;
}

// ---- sheets and sketches, one at a time ----
/** A sheet without its picture yet is being drawn. */
export type Page = { id: string; title: string; about: string; svg?: string; failed?: string; file: string; extra?: ReactNode };
export function Pages({ pages, at, go, wrapFile, top }: { pages: Page[]; at: number; go: (n: number) => void; wrapFile: (svg: string) => string | Promise<string>; /** Goes over the sheet, for picking one by name. */ top?: ReactNode }) {
  const p = pages[at], [near, setNear] = useState(false), box = useRef<HTMLDivElement>(null), aim = useRef<[number, number]>([0.5, 0.5]), held = useRef<{ x: number; y: number; far: boolean } | null>(null);
  useEffect(() => setNear(false), [p.id]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.("input,select,textarea") || document.querySelector("dialog[open]")) return; if (e.key === "ArrowRight" && at < pages.length - 1) go(at + 1); if (e.key === "ArrowLeft" && at) go(at - 1); if (e.key === "Escape") setNear(false); }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, [at, pages.length, go]);
  // Goes in where you clicked. Once in, dragging moves the paper.
  useLayoutEffect(() => { const b = box.current; if (near && b) { b.scrollLeft = aim.current[0] * b.scrollWidth - b.clientWidth / 2; b.scrollTop = aim.current[1] * b.scrollHeight - b.clientHeight / 2; } }, [near]);
  const zoom = (e: { clientX: number; clientY: number; detail: number }) => { if (held.current?.far) return; const r = box.current!.getBoundingClientRect(); aim.current = e.detail ? [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] : [0.5, 0.5]; setNear(!near); };
  return <>
    <Head point={p.title} line={p.about} />{top}
    {p.svg ? <div ref={box} className={near ? "r-sheet near" : "r-sheet"} role="group" aria-label={p.title} onPointerDown={(e) => { held.current = { x: e.clientX, y: e.clientY, far: false }; }} onPointerMove={(e) => { const h = held.current; if (!h || !near || !e.buttons || e.pointerType === "touch") return; const dx = e.clientX - h.x, dy = e.clientY - h.y; if (!h.far && Math.hypot(dx, dy) < 4) return; box.current!.scrollBy(-dx, -dy); held.current = { x: e.clientX, y: e.clientY, far: true }; }}>
      <button aria-label={near ? "Zoom out" : "Zoom in"} onClick={zoom} dangerouslySetInnerHTML={{ __html: p.svg }} /></div>
      : <div className="r-sheet r-blank" role="status">{p.failed ? <p>This sheet couldn't be drawn. {p.failed}</p> : <p className="u-run"><i />Drawing it…</p>}</div>}
    <div className="r-turn"><button disabled={!at} onClick={() => go(at - 1)} aria-label="Previous">←</button><span>{at + 1} of {pages.length}</span><button disabled={at === pages.length - 1} onClick={() => go(at + 1)} aria-label="Next">→</button>
      {p.svg && <button className="r-quiet" onClick={async () => save(new Blob([await wrapFile(p.svg!)], { type: "image/svg+xml" }), p.file)}>Save this one</button>}</div>
    {p.extra}
  </>;
}

// ---- the plan ----
const QUESTIONS: [keyof Story, string, string][] = [["who", "Who is it for?", "My mum, who forgets her plants"], ["problem", "What goes wrong today?", "They dry out when she's away"], ["success", "How will you know it worked?", "The basil is alive after two weeks"], ["not", "What should it never do?", "Flood the windowsill"]];
export function Plan({ spec, change, decision, children }: { spec: Spec; change: Edit; decision: string; children: ReactNode }) {
  const [skipped, setSkipped] = useState<string[]>([]), [text, setText] = useState(""), next = QUESTIONS.find(([k]) => !spec.story?.[k] && !skipped.includes(k));
  useEffect(() => setText(""), [next?.[0]]);
  if (next) return <form className="r-ask" onSubmit={(e) => { e.preventDefault(); if (text.trim()) change(sanitize({ ...spec, story: { ...spec.story, [next[0]]: text } })); }}>
    <Head point={next[1]} line="Only you know this. The rest of the plan is worked out for you." />
    <input autoFocus aria-label={next[1]} value={text} maxLength={240} placeholder={next[2]} onChange={(e) => setText(e.target.value)} />
    <div className="b-row"><button className="b-go" disabled={!text.trim()}>That's it</button><button type="button" className="r-quiet" onClick={() => setSkipped(QUESTIONS.map(([k]) => k))}>Skip to the plan</button></div></form>;
  const [first, ...more] = decision.split(/(?<=\.) /);
  return <><Head point={first} line={more.join(" ")} />
    <Fold title="Why you're making it">{QUESTIONS.map(([k, q, hint]) => <label key={k} className="b-field">{q}<input defaultValue={spec.story?.[k] ?? ""} placeholder={hint} maxLength={240} onBlur={(e) => { if (e.target.value !== (spec.story?.[k] ?? "")) change(sanitize({ ...spec, story: { ...spec.story, [k]: e.target.value } })); }} /></label>)}</Fold>{children}</>;
}

// ---- building it ----
export function BuildIt({ spec, grams, blocked, getKit }: { spec: Spec; grams: number; blocked?: string; getKit: () => Promise<Handed | null> }) {
  const [at, setAt] = useState(0), [busy, setBusy] = useState(false), [said, setSaid] = useState<Handed | null>(null), rows = useMemo(() => bom(spec, grams), [spec, grams]);
  const list = useMemo((): { title: string; body: string; more?: ReactNode }[] => {
    const all = steps(spec), print = all.findIndex((s) => s.title === "Print the case") + 1;
    return [
      { title: "Get the files", body: blocked ? `Not yet. ${blocked}` : "One folder with everything: print files, drawings, circuit, code, plan and this guide.", more: <><button className="b-go big" disabled={!!blocked || busy} onClick={async () => { setBusy(true); setSaid(null); try { setSaid(await getKit()); } finally { setBusy(false); } }}>{busy ? "Packing…" : taking()}</button><Said it={said} /></> },
      { title: "Buy the parts", body: `About $${total(rows).toFixed(0)}. Rough hobby-shop prices, not quotes.`, more: <table className="b-table"><tbody>{rows.map((r) => <tr key={r.item}><td>{r.qty > 1 && `${r.qty} × `}{r.item}<small>{r.why}</small></td><td>${(r.qty * r.price).toFixed(2)}</td></tr>)}</tbody></table> },
      ...all.slice(0, print),
      { title: "Wire it loose on the table", body: "Power off. Follow the colours, one wire at a time.", more: <Wiring spec={spec} /> },
      { title: "Load the code", body: "Fix problems now, while you can still reach the wires.", more: <Code spec={spec} blocked={!!blocked} /> },
      ...all.slice(print).filter((s) => s.title !== "Test on the table first"),
      { title: "Good to know", body: "One tip for each part.", more: <ul className="r-list">{spec.parts.map((id) => <li key={id}><strong>{PART[id].name}</strong><p>{PART[id].tip}</p></li>)}</ul> },
    ];
  }, [spec, rows, busy, blocked, getKit, said]);
  const s = list[Math.min(at, list.length - 1)];
  return <><p className="r-count">Step {at + 1} of {list.length}</p><Head point={s.title} line={s.body} />{s.more}
    <div className="r-turn"><button disabled={!at} onClick={() => setAt(at - 1)}>← Back</button>{at < list.length - 1 && <button className={at ? "b-go" : "b-alt"} onClick={() => setAt(at + 1)}>{at ? "Done. Next" : "Next"}</button>}</div></>;
}

export function Wiring({ spec }: { spec: Spec }) {
  const links = wiring(spec), [hot, setHot] = useState("");
  const pinY = (n: number) => 24 + (n <= 20 ? n - 1 : 40 - n) * 15, live = links.filter((l) => /^\d+$/.test(l.physical));
  return <div className="r-wires">
    <svg className="b-pico" viewBox="0 0 320 340" role="img" aria-label="Raspberry Pi Pico pin map. The table lists every connection.">
      <rect x="112" y="8" width="96" height="324" rx="6" fill="#1f7a4d" /><rect x="142" y="0" width="36" height="20" fill="#c9c9c9" /><rect x="140" y="130" width="40" height="40" fill="#161616" />
      {PICO_PINS.map((name, i) => { const n = i + 1, left = n <= 20, y = pinY(n), mine = live.filter((l) => l.physical === String(n)), on = mine.some((l) => l.part === hot); return <g key={n}>
        {mine.length > 0 && <path d={left ? `M118 ${y}H60` : `M202 ${y}H260`} stroke={mine[0].color} strokeWidth={on ? 6 : 3} />}
        <circle cx={left ? 118 : 202} cy={y} r="4" fill={mine.length ? mine[0].color : "#d8c27a"} stroke="#fff" strokeWidth={mine.length ? 1.5 : 0} />
        <text x={left ? 126 : 194} y={y + 3} textAnchor={left ? "start" : "end"} fontSize="7.5" fill="#fff">{n}</text>
        {mine.length > 0 && <text x={left ? 56 : 264} y={y + 3.5} textAnchor={left ? "end" : "start"} fontSize="10" fontWeight={on ? 700 : 400}>{name}</text>}</g>; })}
    </svg>
    <div><table className="b-table b-wires"><thead><tr><th>Part</th><th>Pin</th><th>To Pico</th></tr></thead><tbody>{links.map((l, i) => <tr key={i} onMouseEnter={() => setHot(l.part)} onMouseLeave={() => setHot("")}><td><i style={{ background: l.color }} />{l.partName}</td><td>{l.pin}</td><td>{l.to}{l.physical !== "pack" && <small>pin {l.physical}</small>}{l.note && <small>{l.note}</small>}</td></tr>)}</tbody></table>
      <p className="b-hint">Any GND pin will do. Join wires that share a pin on a small breadboard.</p></div>
  </div>;
}
function Code({ spec, blocked }: { spec: Spec; blocked: boolean }) {
  const code = useMemo(() => firmware(spec), [spec]), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  async function send() {
    let port;
    try { port = await pickPico(); } catch { return; } // closed the picker
    setBusy(true);
    try { await sendToPico(port, code, setStatus); } catch (e) { setStatus(e instanceof Error ? e.message : "Couldn't send it."); } finally { setBusy(false); }
  }
  return <>
    {canSend() ? <button className="b-go big" disabled={busy || blocked} onClick={send}>Send to Pico</button> : <button className="b-go big" onClick={() => save(new Blob([code], { type: "text/x-python" }), "main.py")}>Download main.py</button>}
    {status && <p role="status" className="b-note">{status}</p>}
    <Fold title="First time? Get the Pico ready"><ol>{LOAD_STEPS.map((s) => <li key={s}>{s}</li>)}</ol></Fold>
    <Fold title="Read the code"><pre tabIndex={0}>{code}</pre></Fold>
  </>;
}
export { Head, low };
