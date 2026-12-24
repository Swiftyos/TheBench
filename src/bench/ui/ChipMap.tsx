// Inside a chip: its parts as boxes, joined by what passes between them, and the wires themselves over time.
import { useMemo } from "react";
import type { Diagram, Box } from "../chip";
import type { Signal } from "../chip/index";

const W = 154, H = 74, GX = 46, GY = 40, PAD = 14;
/** Boxes left to right in the order things flow. Darker boxes take more of the chip. */
export function ChipMap({ d, picked, pick, total }: { d: Diagram; picked: string | null; pick: (id: string | null) => void; total: number }) {
  const at = (b: Box) => ({ x: PAD + b.col * (W + GX), y: PAD + 18 + b.row * (H + GY) }), wide = PAD * 2 + Math.max(...d.boxes.map((b) => b.col)) * (W + GX) + W, tall = PAD * 2 + 18 + Math.max(...d.boxes.map((b) => b.row)) * (H + GY) + H, most = Math.max(1, ...d.boxes.map((b) => b.cells ?? 0));
  const by = useMemo(() => new Map(d.boxes.map((b) => [b.id, b])), [d]);
  /** Each arrow gets a lane of its own in the gap it turns in, so two never lie on top of each other. */
  const lanes = useMemo(() => { const used = new Map<string, number>(), next = (k: string) => { const n = used.get(k) ?? 0; used.set(k, n + 1); return n; }; return d.arrows.map((a) => { const p = by.get(a.from)!, q = by.get(a.to)!; return { a, out: next("o" + a.from), into: next("i" + a.to), gap: next("g" + p.col), back: next("g" + (q.col - 1)), far: next("r" + (q.col > p.col + 1 || q.col <= p.col ? Math.max(p.row, q.row) : "")) }; }); }, [d, by]);
  const near = (n: number, step: number) => ((n % 2 ? -1 : 1) * Math.ceil(n / 2)) * step;
  return <svg className="u-map" viewBox={`0 0 ${wide} ${tall}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="The parts of the chip and what passes between them" onClick={() => pick(null)}>
    <defs><marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.6L7.4 4L0 7.4z" /></marker></defs>
    {d.groups.map((g) => { const l = d.boxes.filter((b) => b.in === g.id); if (!l.length) return null; const x0 = Math.min(...l.map((b) => at(b).x)) - 14, y0 = Math.min(...l.map((b) => at(b).y)) - 24, x1 = Math.max(...l.map((b) => at(b).x)) + W + 14, y1 = Math.max(...l.map((b) => at(b).y)) + H + 12; return <g key={g.id} className="grp"><rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={12} /><text x={x0 + 12} y={y0 + 15}>{g.name}</text></g>; })}
    {lanes.map(({ a, out, into, gap, back }, i) => { const p = by.get(a.from)!, q = by.get(a.to)!, A = at(p), B = at(q), y0 = A.y + H / 2 + near(out, 8), y1 = B.y + H / 2 + near(into, 8), x0 = A.x + W, x1 = B.x - 2, on = picked !== null && (a.from === picked || a.to === picked); let path: string;
      const lane0 = (k: number) => 9 + (k * 6) % (GX - 20); if (q.col === p.col + 1) { const m = x0 + lane0(gap); path = `M${x0} ${y0}H${m}V${y1}H${x1}`; } else { const m = x0 + lane0(gap), n = x1 - lane0(back), lane = Math.max(A.y, B.y) + H + 8 + (i % 5) * 5; path = `M${x0} ${y0}H${m}V${lane}H${n}V${y1}H${x1}`; }
      return <path key={i} className={on ? "wire on" : picked ? "wire off" : "wire"} d={path} strokeWidth={a.bits > 24 ? 3 : a.bits > 4 ? 2 : 1.2} markerEnd="url(#tip)"><title>{`${p.name} to ${q.name}: ${a.name}, ${a.bits} ${a.bits === 1 ? "wire" : "wires"}`}</title></path>; })}
    {d.boxes.map((b) => { const { x, y } = at(b), share = (b.cells ?? 0) / most; return <g key={b.id} className={`box ${b.kind}${picked === b.id ? " on" : ""}`} role="button" tabIndex={0} aria-label={b.name} aria-pressed={picked === b.id} onClick={(e) => { e.stopPropagation(); pick(picked === b.id ? null : b.id); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(picked === b.id ? null : b.id); } }}>
      <rect x={x} y={y} width={W} height={H} rx={9} />{b.kind === "part" && b.cells ? <rect className="fill" x={x + 10} y={y + H - 11} width={Math.max(2, (W - 20) * share)} height={3} rx={1.5} /> : null}<text x={x + 12} y={y + 28}>{b.name}</text><text className="sm" x={x + 12} y={y + 48}>{b.kind === "outside" ? "outside" : [b.cells ? `${Math.round((b.cells / total) * 100) || "<1"}%` : "", (b.memory ?? 0) >= 1024 ? `${Math.round(b.memory! / 1024)} Kbit` : ""].filter(Boolean).join(", ")}</text></g>; })}
  </svg>;
}
/** Some wires over a stretch of time, the way a logic analyser shows them. */
export function Waves({ list, data, every, hz }: { list: Signal[]; data: Record<string, number[]>; every: number; hz: number }) {
  const n = Math.max(1, ...list.map((s) => data[s.id]?.length ?? 0)), w = 320, h = 27, x = (i: number) => 96 + (i / n) * (w - 98), span = (n * every) / hz, time = span < 2e-6 ? `${(span * 1e9).toFixed(0)} ns` : span < 2e-3 ? `${(span * 1e6).toFixed(1)} µs` : `${(span * 1e3).toFixed(1)} ms`;
  return <figure className="u-waves"><svg viewBox={`0 0 ${w} ${list.length * h + 8}`} role="img" aria-label={`${list.length} wires over ${time}`}>{list.map((s, k) => { const v = data[s.id] ?? [], y = 6 + k * h, lo = y + h - 10, hi = y + 2; if (!v.length) return null;
    let body; if (s.bits === 1) { let d = `M${x(0)} ${v[0] ? hi : lo}`; for (let i = 1; i < v.length; i++) if (v[i] !== v[i - 1]) d += `H${x(i).toFixed(1)}V${v[i] ? hi : lo}`; body = <path d={d + `H${x(v.length)}`} />; }
    else if (/sample|wave|loud/.test(s.id)) { const half = 2 ** (s.bits - 1), sign = v.map((q) => (q >= half ? q - 2 * half : q)), top = Math.max(1, ...sign.map(Math.abs)); body = <path d={sign.map((q, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${((hi + lo) / 2 - (q / top) * ((lo - hi) / 2)).toFixed(1)}`).join("")} />; }
    else { const runs: [number, number, number][] = []; for (let i = 0; i < v.length; i++) { const l = runs.at(-1); if (l && l[2] === v[i]) l[1] = i + 1; else runs.push([i, i + 1, v[i]]); } body = <>{runs.map(([a, b, q], i) => { const x0 = x(a), x1 = x(b), t = s.names?.[q] ?? q.toString(16).toUpperCase(); return <g key={i}><path d={`M${x0} ${(hi + lo) / 2}L${Math.min(x1, x0 + 2)} ${hi}H${Math.max(x0, x1 - 2)}L${x1} ${(hi + lo) / 2}L${Math.max(x0, x1 - 2)} ${lo}H${Math.min(x1, x0 + 2)}Z`} />{x1 - x0 > t.length * 5 + 4 && <text x={(x0 + x1) / 2} y={(hi + lo) / 2 + 3.4} textAnchor="middle">{t}</text>}</g>; })}</>; }
    return <g key={s.id}><text className="nm" x={0} y={lo - 4}><title>{s.says}</title>{s.name}</text>{body}</g>; })}</svg><figcaption>{time} of its life, {(n * every).toLocaleString("en-GB")} ticks</figcaption></figure>;
}
