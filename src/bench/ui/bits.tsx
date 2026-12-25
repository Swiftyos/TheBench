// Small pieces every workspace uses.
import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import type { Finding } from "../lab/finding";
import type { Sheet } from "../studio/study";
import { say, type Entry, type Knob, type Measure } from "../studio/plan";
import type { Value } from "../machine/family";
import type { Studio } from "../studio/client";
import type { Mind, Offer } from "../studio/studio";
import { desk } from "../desk/desk";
import { RELEASES, VERSION } from "../version";

export type Mode = "design" | "test" | "analyse" | "make" | "docs";
export const MODES: [Mode, string][] = [["design", "Design"], ["test", "Test"], ["analyse", "Analyse"], ["make", "Make"], ["docs", "Docs"]];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), /** The start of a sentence, put in the middle of one. PETG, M3 and LED stay as they are. */
  low = (s: string) => (/^.[A-Z0-9]/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
export const WHO: Record<Entry["who"], string> = { you: "You", model: "The model", bench: "The bench" };

export function Card({ title, line, tone, children, label, close }: { title: ReactNode; line?: ReactNode; tone?: "bad" | "good"; children?: ReactNode; label?: string; close?: () => void }) {
  // A new card starts at its top, even when it's the same box on the screen.
  const box = useRef<HTMLElement>(null), what = typeof title === "string" ? title : ""; useEffect(() => { box.current?.scrollTo(0, 0); }, [what]);
  return <section ref={box} className={`u-card${tone ? ` ${tone}` : ""}`} aria-label={label}>{close && <button className="u-x" onClick={close} aria-label="Close">×</button>}<header><h2>{title}</h2>{line && <p>{line}</p>}</header>{children}</section>;
}
export const Fold = ({ title, children, open }: { title: ReactNode; children: ReactNode; open?: boolean }) => <details className="u-fold" open={open}><summary>{title}</summary>{children}</details>;

const DICE = <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="3.4" /><path d="M7 7h.01M13 13h.01M10 10h.01M13 7h.01M7 13h.01" strokeWidth="2.2" /></svg>;
/** Gives names for what somebody asked for, one each time it's called. There's none without a model. */
export const Namer = createContext<((words: string, had: string) => () => Promise<string | null>) | null>(null);
/** Where the name goes in the bar at the top. */
export const NameSpot = createContext<HTMLElement | null>(null);
/** What it's called, top left. Click it to call it something else, or have the model think of another. */
export function Title({ name, rename, words, children }: { name: string; rename?: (to: string) => void; /** What they asked for. */ words?: string; children?: ReactNode }) {
  const namer = useContext(Namer), next = useRef<{ words: string; go: () => Promise<string | null> } | null>(null), [busy, setBusy] = useState(false), now = useRef(rename); now.current = rename;
  const another = async () => { if (!namer || !words) return; if (next.current?.words !== words) next.current = { words, go: namer(words, name) }; setBusy(true); const to = await next.current.go(); setBusy(false); if (to) now.current?.(to); else next.current = null; };
  const [on, setOn] = useState(false), done = (to: string) => { setOn(false); if (to.trim() && to.trim() !== name) rename?.(to); };
  /* On a wide screen the name is in the bar at the top, out of the way of the design. A phone's bar has no room for it. */ const spot = useContext(NameSpot), wide = useWide(), head = <h1>{on ? <Naming name={name} done={done} /> : rename ? <button onClick={() => setOn(true)} title="Rename">{name}</button> : name}{!on && rename && words && namer && <button className={busy ? "u-dub busy" : "u-dub"} disabled={busy} onClick={() => void another()} aria-label="Another name" title="Another name">{DICE}</button>}</h1>; return wide && spot ? <>{createPortal(head, spot)}{children && <header className="u-title">{children}</header>}</> : <header className="u-title">{head}{children}</header>;
}
/** A name being typed. Enter or clicking away keeps it, Escape doesn't. */
/** Which version this is, and what's new in it for whoever asks. */
export function Version() {
  const [open, set] = useState(false); useEffect(() => { if (!open) return; const shut = (x: Event) => { if (x instanceof KeyboardEvent ? x.key === "Escape" : !(x.target as HTMLElement).closest?.(".u-ver")) set(false); }; addEventListener("pointerdown", shut); addEventListener("keydown", shut); return () => { removeEventListener("pointerdown", shut); removeEventListener("keydown", shut); }; }, [open]);
  // Only the Mac app can update itself. In a browser there's nothing to say.
  const [next, setNext] = useState(""); useEffect(() => { const d = desk(); if (!d) return; const read = () => void d.update.now().then(setNext, () => {}); read(); return d.update.changed(read); }, []);
  return <span className="u-ver"><button aria-expanded={open} aria-label={`Version ${VERSION}. What's new`} title="What's new" onClick={() => set(!open)}>{VERSION}</button>{next && <button className="u-new" title={`Update to ${next}`} onClick={() => void desk()?.update.offer()}>Update available</button>}{open && <div>{RELEASES.slice(0, 4).map((r) => <section key={r.v}><strong>New in {r.v}</strong><ul>{r.news.map((n) => <li key={n}>{n}</li>)}</ul></section>)}</div>}</span>;
}
export function Naming({ name, done }: { name: string; done: (to: string) => void }) { const left = useRef(false); return <input className="u-naming" aria-label="Name" autoFocus defaultValue={name} maxLength={40} onFocus={(e) => e.target.select()} onBlur={(e) => { if (!left.current) done(e.target.value); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" || e.key === "Escape") { left.current = true; done(e.key === "Enter" ? e.currentTarget.value : ""); } }} />; }

/** A phone's prompt line holds about 37 letters, so it's given as many of the suggestions as fit. */
export const brief = (hint: string, most = 37) => { if (hint.length <= most) return hint; const l = hint.split(/, or |, (?!then\b)/); let out = l[0]; for (let n = 2; n < l.length; n++) { const s = `${l.slice(0, n - 1).join(", ")} or ${l[n - 1]}`; if (s.length > most) break; out = s; } return out; };
/** One line to type in. While something runs it says what, and offers to stop. */
/** What the bar says while a question is open. It isn't working on anything then, so it doesn't count. */
export const WAITING = "Waiting for your answer";
export function Prompt({ label, hint, about, busy, share, stop, send, paste, chips, disabled, start = "" }: { label: string; /** The one part it's about, and a way to let go of it. */ about?: { name: string; drop: () => void }; hint: string; /** Words to begin with, when some were typed before and came to nothing. */ start?: string; busy?: string; share?: number; stop?: () => void; /** `false` means they came to nothing, so they stay to be put right. */ send: (words: string) => void | false | Promise<void | false>; /** Gets what's pasted before it's squeezed into one line. True when it was something else than words, and has been dealt with. */ paste?: (text: string) => boolean; chips?: [string, () => void][]; disabled?: boolean }) {
  const [words, setWords] = useState(start), [held, setHeld] = useState(false), waited = useWaited(busy), go = async (e: FormEvent) => { e.preventDefault(); const w = words.trim(); if (!w || busy || held) return; const r = send(w); if (r instanceof Promise) { setHeld(true); try { if ((await r) !== false) setWords(""); } finally { setHeld(false); } } else if (r !== false) setWords(""); };
  return <form className={busy ? "u-prompt busy" : "u-prompt"} onSubmit={go}>
    {!busy && chips && chips.length > 0 && <div className="u-chips">{chips.map(([name, act]) => <button type="button" key={name} onClick={act}>{name}</button>)}</div>}
    <div>{busy ? <p role="status" className="u-run"><i style={share !== undefined ? { width: `${Math.round(share * 100)}%`, animation: "none" } : undefined} />{busy}…{waited >= 10 && busy !== WAITING && <small>{waited} s</small>}</p> : <>{about && <button type="button" className="s-about" onClick={about.drop} aria-label={`Only the ${about.name}. Press to talk about all of it`}>{about.name}<span aria-hidden="true">×</span></button>}<input aria-label={label} value={words} placeholder={matchMedia("(max-width:480px)").matches ? brief(hint) : hint} maxLength={1000} autoComplete="off" disabled={disabled} readOnly={held} onPaste={(e) => { if (paste?.(e.clipboardData.getData("text"))) e.preventDefault(); }} onChange={(e) => setWords(e.target.value)} /></>}
      {busy ? stop && <button type="button" className="u-quiet" onClick={stop}>Stop</button> : <button className="u-send" disabled={!words.trim() || held} aria-label="Send">↵</button>}</div>
  </form>;
}

/** How many seconds it's been saying the same thing. */
export function useWaited(what?: string) { const [n, set] = useState(0); useEffect(() => { set(0); if (!what) return; const from = Date.now(), t = setInterval(() => set(Math.round((Date.now() - from) / 1000)), 1000); return () => clearInterval(t); }, [what]); return n; }

/** A number nobody needs three figures of. */
/** A number as somebody would say it. Nobody thinks in hundreds of minutes. */
export const about = (v: number, unit: string): string => { const a = Math.abs(v); if (unit === "min" && a >= 120) return about(v / 60, "h"); if (unit === "kg" && a > 0 && a < 0.1) return about(v * 1000, "g"); if (unit === "$") return a >= 10 ? say(Math.round(v), unit) : `$${v.toFixed(2)}`; const p = a >= 20 ? 1 : a >= 1 ? 10 : 100; return say(Math.round(v * p) / p, unit); };
/** A few numbers side by side. Shows what moved when there's something to compare with. */
export function Numbers({ ms, was }: { ms: Measure[]; was?: Measure[] }) {
  return <dl className="u-nums">{ms.map((m) => { const w = was?.find((x) => x.id === m.id), d = w ? m.value - w.value : 0, moved = w && Math.abs(d) > Math.abs(w.value) * 0.01; return <div key={m.id}><dt>{m.label}</dt><dd>{Number.isNaN(m.value) ? "…" : about(m.value, m.unit)}{moved && <small className={!m.better ? "" : (d > 0) === (m.better === "more") ? "up" : "down"}>{d > 0 ? "+" : "−"}{about(Math.abs(d), m.unit)}</small>}</dd></div>; })}</dl>;
}
/** The three or four that say most about this machine. */
export function headline(ms: Measure[], musts: string[] = []): Measure[] {
  const want = [...musts, "minutes", "speed", "cruise", "top", "carries", "load", "reach", "kg", "price"], out: Measure[] = []; for (const id of want) { const m = ms.find((x) => x.id === id || x.id.endsWith("." + id)); if (m && !out.includes(m)) out.push(m); } const keep = ["kg", "price"].map((id) => ms.find((m) => m.id === id)).filter((m) => m !== undefined), own = ms.filter((m) => !out.includes(m) && !["long", "wide", "tall", "parts"].includes(m.id)); /* A bottle has none of those, so it's told by the numbers of its own. */ return [...[...out.filter((m) => !keep.includes(m)), ...own].slice(0, 2), ...keep];
}

/** The decisions so far, newest last, each with who made it. */
export function Feed({ log, live }: { log: Entry[]; live?: string }) {
  const end = useRef<HTMLLIElement>(null); useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [log.length, live]);
  return <ol className="u-feed">{log.map((e, i) => <li key={i} className={`by-${e.who}`}><small>{WHO[e.who]}</small><strong>{e.what}: {e.pick}</strong>{e.because && <p>{e.because}</p>}</li>)}{live && <li className="live" ref={end}><strong>{live}…</strong></li>}</ol>;
}
const BACK = <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3 2.5 6.5 6 10M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7" /></svg>;
/** Where Undo goes: one place in the bar at the top, whatever's open and however it's being looked at. */
export const UndoSpot = createContext<HTMLElement | null>(null);
/** `what` is what each of them would take back or bring back. */
export function UndoBar({ undo, redo, what }: { undo?: () => void; redo?: () => void; what?: [string, string] }) {
  const spot = useContext(UndoSpot), tip = (word: string, on: unknown, x?: string) => (on ? `${word}${x ? ` "${x}"` : ""}` : `Nothing to ${word.toLowerCase()}`);
  const now = useRef({ undo, redo }); now.current = { undo, redo };
  // Cmd+Z or Ctrl+Z, with Shift for redo. In a box with something typed in it, that belongs to the typing, and with something else lying over the design it's nobody's.
  useEffect(() => { if (!spot) return; const down = (x: KeyboardEvent) => { const k = x.key.toLowerCase(), t = x.target as HTMLInputElement | null; if (x.defaultPrevented || x.altKey || document.querySelector("dialog[open]") || !(x.metaKey || x.ctrlKey) || !(k === "z" || (k === "y" && x.ctrlKey)) || (t?.matches?.("textarea, input:not([type=range]):not([type=checkbox]):not([type=color])") && t.value)) return; x.preventDefault(); (k === "y" || x.shiftKey ? now.current.redo : now.current.undo)?.(); }; addEventListener("keydown", down); return () => removeEventListener("keydown", down); }, [spot]);
  return spot && createPortal(<><button disabled={!undo} onClick={undo} title={tip("Undo", undo, what?.[0])}>{BACK}<span>Undo</span></button><button disabled={!redo} onClick={redo} aria-label="Redo" title={tip("Redo", redo, what?.[1])}>{BACK}</button></>, spot);
}
/** Every decision as a strip along the bottom, the way a CAD tool keeps its history. The ones from `gone` on were undone, and can be brought back. */
export function Timeline({ log, at, pick, gone = Infinity }: { log: Entry[]; at: number | null; pick: (i: number | null) => void; gone?: number }) {
  const box = useRef<HTMLDivElement>(null), n = Math.min(gone, log.length); useEffect(() => { const d = box.current; if (!d) return; const last = d.children[n - 1] as HTMLElement | undefined; const to = () => d.scrollTo({ left: gone < log.length && last ? last.offsetLeft - d.clientWidth / 2 : d.scrollWidth, behavior: "smooth" }); to(); const w = new ResizeObserver(to); w.observe(d); return () => w.disconnect(); }, [log.length, n]); // eslint-disable-line
  if (!log.length) return null; return <nav className="u-time" aria-label="Every decision, oldest first">
    <div ref={box}>{log.map((e, i) => <button key={i} className={`by-${e.who}${i >= gone ? " gone" : ""}`} aria-pressed={at === i} title={`${WHO[e.who]}. ${e.because}`} onClick={() => pick(at === i ? null : i)}><i />{e.what}<b>{e.pick}</b></button>)}</div></nav>;
}
/** Something that happened, and one thing to do about it. `fine` when it isn't trouble, `lost` when the model went away. */
export type Note = { says: string; act?: [string, () => void]; /** Said plainly, because nothing's wrong. */ fine?: true; /** Passes at the bottom of the page. */ toast?: true; lost?: true };
/** What the frame hands to every workspace. There's one place for notes, and whoever has something to say uses it. */
export type Space = { /** Which project it is, once it is one. */ id: string | null; studio: Studio; mind: Mind | null; mode: Mode; go: (m: Mode) => void; setup: () => void; note: Note | null; say: Dispatch<SetStateAction<Note | null>>; /** Opens the material library over whatever's on screen. */ stuff: (id: string | null) => void; /** Opens their workshop over whatever's on screen. */ workshop?: () => void; /** Nothing came of it, so back to the front page. */ failed: (says: string, /** It's an answer, not a fault. */ fine?: true, /** A bigger model that could do it. */ offer?: Offer) => void; /** Loads that model. It throws when it can't be, with the one that was there back in its place. */ bigger: (o: Offer, signal: AbortSignal) => Promise<void> };
export const Notice = ({ note, close }: { note: Note; close: () => void }) => <p className={note.fine ? "u-note fine" : "u-note"} role="status"><span>{note.says}</span>{note.act && <button className="u-act" onClick={() => { close(); note.act![1](); }}>{note.act[0]}</button>}<button onClick={close} aria-label="Close">×</button></p>;

/** One setting: a slider, a list or a switch. `free` lets go of one the person set, so the bench may choose it again. */
export function KnobRow({ k, set, busy, free, also, says }: { k: Knob; set: (v: Value) => void; busy?: boolean; free?: () => void; /** What else it changes. */ also?: string; /** Its value in words, where three figures are too few. */ says?: (v: number) => string }) {
  const [live, setLive] = useState<number | null>(null); useEffect(() => setLive(null), [k.now]); const name = <span title={cap(k.says)}>{k.name}{also && <small>{also}</small>}{free && <button type="button" className="u-free" title="Let the Bench choose this again" onClick={(e) => { e.preventDefault(); free(); }}>set by you ×</button>}</span>;
  if ("pick" in k) return <label className="u-knob">{name}<select value={String(k.now)} disabled={busy} onChange={(e) => set(e.target.value)}>{Object.entries(k.pick).map(([id, s]) => <option key={id} value={id}>{cap(s)}</option>)}</select></label>;
  if ("yes" in k) return <label className="u-knob row">{name}<input type="checkbox" checked={k.now === true} disabled={busy} onChange={(e) => set(e.target.checked)} /></label>;
  const v = live ?? Number(k.now), done = () => live !== null && live !== k.now && set(live); return <label className="u-knob">{name}<output>{says ? says(v) : say(v, k.unit ?? "")}</output><input type="range" min={k.min} max={k.max} step={k.step} value={v} disabled={busy} onChange={(e) => setLive(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} /></label>;
}

/** How close to its limit something is. The line is the limit. */
export function Margin({ f }: { f: Finding }) {
  const share = f.better === "less" ? f.value / Math.max(1e-12, f.limit) : f.limit / Math.max(1e-12, f.value), at = Math.min(1, share / 1.5) * 100;
  return <div className={f.ok ? "u-margin" : "u-margin bad"} role="img" aria-label={f.ok ? `${f.margin.toFixed(1)} times better than it has to be` : `Only ${Math.round(f.margin * 100)}% of what it needs`}><i style={{ width: `${at}%` }} /><b style={{ left: `${100 / 1.5}%` }} /></div>;
}
/** Met to the letter: all 33 parts, 7 days of 7. There's no more to be had, so there's no margin to talk about. */
export const exact = (f: Finding) => f.ok && f.value === f.limit;
/** The margin in words: what's to spare, or how short it falls. */
export const spare = (m: number) => (m >= 10 ? "plenty" : m >= 2 ? `${m.toFixed(1)}× over` : m >= 1.05 ? `${Math.round((m - 1) * 100)}% spare` : m >= 1 ? "just enough" : m > 0 ? `${Math.max(1, Math.round((1 - m) * 100))}% short` : "well short");
/** What the colours mean. */
export const Scale = ({ lo, hi, unit, name }: { lo: number; hi: number; unit: string; name: string }) => <figure className="u-scale"><figcaption>{name}</figcaption><i /><span>{say(lo, "")}</span><span>{say(hi, unit)}</span></figure>;
export const scaleOf = (s: Sheet) => ({ lo: s.lo, hi: s.hi, unit: s.unit, name: s.name });

/** Lines on axes, drawn plainly. */
export function Lines({ p }: { p: NonNullable<Finding["plots"]>[number] }) {
  const W = 300, H = 150, L = 40, B = 26, T = 8, R = 8, lx = p.log === "x" || p.log === "both", ly = p.log === "y" || p.log === "both", fx = (v: number) => (lx ? Math.log10(Math.max(1e-12, v)) : v), fy = (v: number) => (ly ? Math.log10(Math.max(1e-12, v)) : v), all = p.lines.flatMap((l) => l.at).filter(([x, y]) => Number.isFinite(fx(x)) && Number.isFinite(fy(y)));
  if (all.length < 2) return null; const xs = all.map(([x]) => fx(x)), ys = all.map(([, y]) => fy(y)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(ly ? Infinity : 0, ...ys), y1 = Math.max(...ys), X = (v: number) => L + ((fx(v) - x0) / Math.max(1e-12, x1 - x0)) * (W - L - R), Y = (v: number) => H - B - ((fy(v) - y0) / Math.max(1e-12, y1 - y0)) * (H - B - T), show = (v: number, log: boolean) => { const n = log ? 10 ** v : v; return Math.abs(n) >= 1e4 || (n !== 0 && Math.abs(n) < 0.01) ? n.toExponential(0) : String(Math.round(n * 100) / 100); };
  return <figure className="u-plot"><figcaption>{p.name}</figcaption><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${p.name}: ${p.y} against ${p.x}`}><path d={`M${L} ${T}V${H - B}H${W - R}`} className="ax" />{p.lines.map((l, i) => <path key={i} className={`l${i}`} d={l.at.filter(([x, y]) => Number.isFinite(fx(x)) && Number.isFinite(fy(y))).map(([x, y], j) => `${j ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join("")} />)}
    {p.marks?.map((m, i) => (m.x !== undefined ? <g key={i} className="mk"><path d={`M${X(m.x).toFixed(1)} ${T}V${H - B}`} /><text x={X(m.x) + 3} y={T + 9 + i * 10}>{m.says}</text></g> : m.y !== undefined ? <g key={i} className="mk"><path d={`M${L} ${Y(m.y).toFixed(1)}H${W - R}`} /><text x={W - R - 2} y={Y(m.y) - 3} textAnchor="end">{m.says}</text></g> : null))}
    <text x={L} y={H - B + 11}>{show(x0, lx)}</text><text x={W - R} y={H - B + 11} textAnchor="end">{show(x1, lx)}</text><text x={L - 4} y={H - B} textAnchor="end">{show(y0, ly)}</text><text x={L - 4} y={T + 8} textAnchor="end">{show(y1, ly)}</text><text x={(L + W - R) / 2} y={H - 3} textAnchor="middle">{p.x}</text><text transform={`translate(9 ${(H - B + T) / 2}) rotate(-90)`} textAnchor="middle">{p.y}</text></svg>
    {p.lines.length > 1 && <ul>{p.lines.map((l, i) => <li key={i} className={`l${i}`}>{l.name}</li>)}</ul>}</figure>;
}
/** Whether there is room for the card beside the picture. Follows the window. */
export function useWide() { const [wide, set] = useState(() => innerWidth > 900); useEffect(() => { const m = matchMedia("(min-width: 901px)"), on = () => set(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []); return wide; }
/** Runs slow work after the screen has had a chance to say so. */
export function useLater<T>(work: (() => T) | null): T | null {
  const [done, setDone] = useState<{ work: unknown; value: T } | null>(null);
  useEffect(() => { if (!work) return; const t = setTimeout(() => setDone({ work, value: work() }), 30); return () => clearTimeout(t); }, [work]);
  return done && done.work === work ? done.value : null;
}
