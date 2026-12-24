// The program a design was drawn with, for people who like that sort of thing. It is the design: change a line, and the picture follows half a second behind. What can't be read stays on the page and never gets into the design.
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Fault } from "../draw/build";
import type { Studio } from "../studio/client";
import type { Plan } from "../studio/plan";
import { missed, unread, written } from "../studio/redraw";
import { cap, Card } from "./bits";

/** How long after the last key the picture follows. */
const AFTER = 450;
/** What somebody was in the middle of when they left, by the drawing they had started from. */
const LEFT = new Map<string, string>();

const TOKEN = /(\/\/.*|\/\*.*?(?:\*\/|$))|("(?:[^"\\]|\\.)*"?)|(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|(\b(?:module|function|for|if|else|let|each|true|false|undef)\b)|([A-Za-z_$][\w$]*|[^\w"$./]+|[\s\S])/g;
/** One line of it, in quiet colours. `inside` is for one that starts in the middle of a long comment. */
const Line = memo(function Line({ t, inside }: { t: string; inside: boolean }) {
  const end = inside ? t.indexOf("*/") : -1, head = inside ? (end < 0 ? t : t.slice(0, end + 2)) : "", out = [...t.slice(head.length).matchAll(TOKEN)].map((m, i) => { const k = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : m[4] ? "w" : ""; return k ? <span key={i} className={k}>{m[0]}</span> : m[0]; }); return <>{head && <span className="c">{head}</span>}{out}{"\n"}</>;
});
/** Which lines start inside a long comment. */
const insides = (lines: string[]) => { let on = false; return lines.map((l) => { const was = on; let s = l; if (on) { const e = s.indexOf("*/"); if (e < 0) return was; s = s.slice(e + 2); on = false; } s = s.replace(/"(?:[^"\\]|\\.)*"/g, "").replace(/\/\*.*?\*\//g, "").replace(/\/\/.*$/, ""); if (s.includes("/*")) on = true; return was; }); };

export function Drawing({ plan, studio, put, close, at, bad }: { plan: Plan; studio: Studio; /** A new version of it that can be read. */ put: (prog: string) => void; close: () => void; /** The line to look at. `n` is another number every time. */ at?: { line: number; n: number } | null; /** Why it can't be built, if it can't. */ bad?: string }) {
  const made = plan.made!.draw!, own = useMemo(() => written(made), [made]), [text, setText] = useState(() => LEFT.get(own) ?? own), [wrong, setWrong] = useState<Fault | undefined>(() => (LEFT.has(own) ? unread(LEFT.get(own)!) : undefined)), [deep, setDeep] = useState<{ of: string; l: Fault[]; odd: Fault[] } | null>(null), [here, setHere] = useState(0), [mark, setMark] = useState(0);
  const box = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null), timer = useRef(0), /** The last version that went into the design, or came from it. */ mine = useRef(own), now = useRef(text), give = useRef(put); now.current = text; give.current = put;
  // Undo, or anything else that changes the design from outside, changes what's written here too.
  useEffect(() => { if (own === mine.current) return; mine.current = own; clearTimeout(timer.current); setText(own); setWrong(undefined); }, [own]);
  /** Puts it into the design, if it can be read. */
  const take = () => { clearTimeout(timer.current); const t = now.current, no = unread(t); setWrong(no); if (no || t === mine.current) return; mine.current = t; give.current(t); }, taking = useRef(take); taking.current = take;
  const typed = (t: string) => { setText(t); now.current = t; setMark(0); clearTimeout(timer.current); timer.current = window.setTimeout(() => taking.current(), AFTER); };
  // Whoever leaves in the middle of a word finds it here again. What was finished goes in at once.
  useEffect(() => () => { const t = now.current; LEFT.delete(mine.current); if (t !== mine.current && unread(t)) { LEFT.set(mine.current, t); clearTimeout(timer.current); } else taking.current(); }, []);
  // Whether its pieces meet, stand and are safe takes building it, so a worker says.
  useEffect(() => { const c = new AbortController(), t = setTimeout(() => void studio.run<{ faults: Fault[]; odd: Fault[] }, { do: "tried"; plan: Plan }>({ do: "tried", plan }, { signal: c.signal }).then((r) => !c.signal.aborted && setDeep({ of: own, l: r.faults, odd: r.odd }), () => undefined), 200); return () => { clearTimeout(t); c.abort(); }; }, [plan.made, plan.tune, studio]); // eslint-disable-line

  const lines = useMemo(() => text.split("\n"), [text]), into = useMemo(() => insides(lines), [lines]), known = !!deep && deep.of === text, faults: Fault[] = wrong ? [wrong] : bad ? [{ says: bad }] : known ? deep.l : [], placed = new Map<number, string>(); for (const f of faults) if (f.line && f.line <= lines.length) placed.set(f.line, placed.has(f.line) ? `${placed.get(f.line)} ${f.says}` : f.says);
  const show = (line: number, pick = false) => { const b = box.current, a = area.current; if (!b || !a) return; const h = parseFloat(getComputedStyle(b).lineHeight) || 19, to = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0); b.scrollTo({ top: (line - 0.5) * h - b.clientHeight / 2, left: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); if (pick) setMark(line); /* On a phone that would bring the keyboard up over it. */ else if (matchMedia("(hover:hover)").matches) { a.focus({ preventScroll: true }); a.setSelectionRange(to, to); setHere(line); } };
  useEffect(() => { if (at && at.line > 0) show(Math.min(at.line, lines.length), true); }, [at?.n]); // eslint-disable-line
  const caret = () => { const a = area.current; if (a) setHere(a.value.slice(0, a.selectionStart).split("\n").length); };
  /** Tab moves the line in, and a new line starts under the last one. Escape still leaves. */
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => { const a = e.currentTarget, add = (t: string) => { e.preventDefault(); document.execCommand("insertText", false, t); }; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); take(); } else if (e.metaKey || e.ctrlKey || e.altKey || e.nativeEvent.isComposing) return; else if (e.key === "Tab" && !e.shiftKey) add("  "); else if (e.key === "Enter") { const from = a.value.lastIndexOf("\n", a.selectionStart - 1) + 1, line = a.value.slice(from, a.selectionStart); add(`\n${/^ */.exec(line)![0]}${/[{[(]\s*$/.test(line) ? "  " : ""}`); } };
  /* Something that can be built but was hardly meant, such as a size nothing uses. */ const slip = known && !faults.length ? deep.odd[0] : undefined;
  const first = faults.find((f) => f.line) ?? faults[0], more = faults.length - 1, left = useMemo(() => (wrong ? [] : missed(own)), [own, wrong]);
  return <Card title="The drawing" line="Change a line and the design follows." close={close} label="The drawing">
    <div className="u-line" role="status">{first ? <p className="u-bad">{first.line ? <button onClick={() => show(first.line!)}>Line {first.line}</button> : null}{first.says}{more > 0 && ` And ${more} more.`}</p> : <p className="u-dim">{known ? "Its pieces fit together and it stands up." : "Checking that the pieces fit…"}{left.length > 0 && ` ${cap(left[0])}.`}{slip && <> {slip.line ? <button onClick={() => show(slip.line!)}>Line {slip.line}</button> : null}{slip.says}</>}</p>}</div>
    <div className="u-prog" ref={box}><div style={{ "--rows": lines.length } as CSSProperties}>
      {[...placed.keys(), ...(mark && !placed.has(mark) ? [mark] : [])].map((n) => <i key={n} className={placed.has(n) ? "bad" : undefined} style={{ "--at": n - 1 } as CSSProperties} />)}
      <ol aria-hidden="true">{lines.map((_, i) => <li key={i} className={placed.has(i + 1) ? "bad" : undefined}>{i + 1}</li>)}</ol>
      <pre aria-hidden="true">{lines.map((l, i) => <Line key={i} t={l} inside={into[i]} />)}</pre>
      <textarea ref={area} value={text} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" maxLength={24000} aria-label="The program this design is drawn with" aria-invalid={!!wrong} onChange={(e) => typed(e.target.value)} onSelect={caret} onKeyDown={key} onBlur={() => setHere(0)} />
      {[...placed].filter(([n]) => n !== here).map(([n, says]) => <b key={n} aria-hidden="true" style={{ "--at": n - 1 } as CSSProperties}><span>{says}</span></b>)}
    </div></div>
  </Card>;
}
