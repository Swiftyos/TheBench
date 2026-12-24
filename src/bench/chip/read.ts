// Reads the printed Verilog back and runs it, to catch printing mistakes. It shares nothing with the printer or the simulator: it goes by the width and sign rules of IEEE 1364-2001 (clause 4, expression bit lengths and signed expressions).
// It stands in for a real tool, and is stricter than one: anything outside the small subset, any width that doesn't match, any loop or double driver is an error.
type E = { k: "id"; n: string } | { k: "num"; v: number; w: number; s: boolean; sized: boolean } | { k: "bit"; n: string; at: E } | { k: "slice"; n: string; hi: number; lo: number } | { k: "cat"; l: E[] } | { k: "rep"; n: number; l: E[] } | { k: "un"; op: string; a: E } | { k: "bin"; op: string; a: E; b: E } | { k: "tern"; c: E; a: E; b: E } | { k: "signed"; a: E };
type S = { k: "block"; l: S[] } | { k: "if"; c: E; yes: S; no?: S } | { k: "case"; on: E; arms: { at: E[]; s: S }[]; other?: S } | { k: "set"; n: string; at?: E; hi?: number; lo?: number; v: E };
type Decl = { n: string; w: number; kind: "in" | "out" | "wire" | "reg" | "mem" | "const"; depth: number; from?: E; /** Driven by an assign further down, so it may use anything. */ late?: boolean; first?: E; file?: string; line: number };
type Cell = { mod: string; n: string; params: Record<string, E | string>; ports: Record<string, E | null>; line: number };
type Mod = { n: string; decls: Map<string, Decl>; always: { s: S; clk: string }[]; cells: Cell[]; ports: string[] };
type Tok = { t: string; line: number };

/** Splits the text into modules. */
export function parse(src: string, strict = true): Map<string, Mod> {
  const toks: Tok[] = [], re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(\$?[A-Za-z_][A-Za-z0-9_$]*|\d*\s*'\s*s?[bdho]\s*[0-9a-fA-F_xzXZ]+|\d+|"[^"\n]*"|\(\*|\*\)|<=|>=|==|!=|&&|\|\||<<<|>>>|<<|>>|[-+*/%&|^~!<>=?:;,.()[\]{}#@])/gy; let line = 1, m: RegExpExecArray | null;
  while (re.lastIndex < src.length) { const from = re.lastIndex; if (!(m = re.exec(src))) throw new Error(`Line ${line}: can't read "${src.slice(from, from + 20)}"`); if (m[1]) toks.push({ t: m[1], line }); line += m[0].split("\n").length - 1; }
  let p = 0; const end: Tok = { t: "", line }, now = () => toks[p] ?? end, bad = (s: string): never => { throw new Error(`Line ${now().line}: ${s}, found "${now().t}"`); }, eat = (t: string) => (now().t === t ? (p++, true) : false), need = (t: string) => { if (!eat(t)) bad(`expected ${t}`); }, id = () => { const t = now().t; if (!/^[A-Za-z_]/.test(t)) bad("expected a name"); p++; return t; };
  const plain = (e: E): number => (e.k === "num" ? e.v : e.k === "bin" && "+-*".includes(e.op) ? (e.op === "+" ? plain(e.a) + plain(e.b) : e.op === "-" ? plain(e.a) - plain(e.b) : plain(e.a) * plain(e.b)) : bad("expected a plain number"));
  const literal = (t: string): E => { const q = /^(\d*)\s*'\s*(s?)([bdho])\s*(.+)$/i.exec(t); if (!q) return { k: "num", v: Number(t), w: 32, s: true, sized: false }; const v = parseInt(q[4].replace(/_/g, ""), { b: 2, d: 10, h: 16, o: 8 }[q[3].toLowerCase() as "b"]); if (!Number.isFinite(v) || /[xz]/i.test(q[4])) bad(`x and z aren't used here`); const w = q[1] ? Number(q[1]) : 32; if (w > 32) bad("numbers go up to 32 bits"); if (strict && v >= 2 ** w) bad(`${t} doesn't fit its own width`); return { k: "num", v: v % 2 ** w, w, s: !!q[2], sized: !!q[1] }; };
  const LEVEL: Record<string, number> = { "||": 1, "&&": 2, "|": 3, "^": 4, "&": 5, "==": 6, "!=": 6, "<": 7, "<=": 7, ">": 7, ">=": 7, "<<": 8, ">>": 8, ">>>": 8, "<<<": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10 };
  const unit = (): E => {
    const t = now().t; if (["~", "!", "&", "|", "^", "-", "+"].includes(t)) { p++; return { k: "un", op: t, a: unit() }; } if (eat("(")) { const e = expr(); need(")"); return e; }
    if (eat("{")) { const x = expr(); if (eat("{")) { const l = [expr()]; while (eat(",")) l.push(expr()); need("}"); need("}"); return { k: "rep", n: plain(x), l }; } const l = [x]; while (eat(",")) l.push(expr()); need("}"); return { k: "cat", l }; }
    if (/^[\d']/.test(t)) { p++; return literal(t); } if (t === "$signed") { p++; need("("); const a = expr(); need(")"); return { k: "signed", a }; }
    const n = id(); if (!eat("[")) return { k: "id", n }; const a = expr(); if (eat(":")) { const lo = plain(expr()); need("]"); return { k: "slice", n, hi: plain(a), lo }; } need("]"); return { k: "bit", n, at: a };
  };
  const chain = (min: number): E => { let a = unit(); for (;;) { const op = now().t, l = LEVEL[op]; if (!l || l < min) return a; p++; a = { k: "bin", op, a, b: chain(l + 1) }; } }, expr = (): E => { const c = chain(1); if (!eat("?")) return c; const a = expr(); need(":"); return { k: "tern", c, a, b: expr() }; };
  const range = () => { if (!eat("[")) return 1; const hi = plain(expr()); need(":"); const lo = plain(expr()); need("]"); if (lo !== 0 || hi < 0) bad("ranges run from something down to 0"); return hi + 1; };
  const stmt = (): S => {
    if (eat(";")) return { k: "block", l: [] }; if (eat("begin")) { const l: S[] = []; while (!eat("end")) l.push(stmt()); return { k: "block", l }; }
    if (eat("if")) { need("("); const c = expr(); need(")"); const yes = stmt(); return { k: "if", c, yes, no: eat("else") ? stmt() : undefined }; }
    if (eat("case")) { need("("); const on = expr(); need(")"); const arms: { at: E[]; s: S }[] = []; let other: S | undefined; while (!eat("endcase")) { if (eat("default")) { need(":"); other = stmt(); } else { const at = [expr()]; while (eat(",")) at.push(expr()); need(":"); arms.push({ at, s: stmt() }); } } return { k: "case", on, arms, other }; }
    const n = id(); let at: E | undefined, hi: number | undefined, lo: number | undefined; if (eat("[")) { at = expr(); need("]"); if (eat("[")) { hi = plain(expr()); need(":"); lo = plain(expr()); need("]"); } } if (now().t === "=") bad("inside a clock block only <= is allowed"); need("<="); const v = expr(); need(";"); return { k: "set", n, at, hi, lo, v };
  };
  const mods = new Map<string, Mod>();
  while (p < toks.length) {
    need("module"); const mod: Mod = { n: id(), decls: new Map(), always: [], cells: [], ports: [] }, add = (d: Decl) => { if (mod.decls.has(d.n)) bad(`${d.n} is declared twice`); mod.decls.set(d.n, d); }; if (mods.has(mod.n)) bad(`module ${mod.n} appears twice`);
    need("("); while (!eat(")")) { const kind = eat("input") ? "in" : eat("output") ? "out" : bad("expected input or output"); eat("wire"); const w = range(), n = id(); add({ n, w, kind, depth: 0, line: now().line }); mod.ports.push(n); if (now().t !== ")") need(","); } need(";");
    while (!eat("endmodule")) {
      const l = now().line; while (eat("(*")) while (!eat("*)")) p++;
      if (eat("wire")) { const w = range(); do { const n = id(); add({ n, w, kind: "wire", depth: 0, line: l, from: eat("=") ? expr() : undefined }); } while (eat(",")); need(";"); }
      else if (eat("reg")) { const w = range(), n = id(); if (eat("[")) { const a = plain(expr()); need(":"); const b = plain(expr()); need("]"); if (a !== 0) bad("memories start at 0"); add({ n, w, kind: "mem", depth: b + 1, line: l }); } else add({ n, w, kind: "reg", depth: 0, line: l, first: eat("=") ? expr() : undefined }); need(";"); }
      else if (eat("localparam")) { const w = range(), n = id(); need("="); add({ n, w, kind: "const", depth: 0, line: l, from: expr() }); need(";"); }
      else if (eat("assign")) { const n = id(), d = mod.decls.get(n); need("="); if (!d) bad(`${n} isn't declared`); if (d!.kind === "reg") bad(`${n} is a register and can't be assigned`); if (d!.from) bad(`${n} is driven twice`); d!.from = expr(); d!.late = true; need(";"); }
      else if (eat("always")) { need("@"); need("("); need("posedge"); const clk = id(); need(")"); mod.always.push({ s: stmt(), clk }); }
      else if (eat("initial")) { need("$readmemh"); need("("); const f = now().t.replace(/"/g, ""); p++; need(","); const d = mod.decls.get(id()); need(")"); need(";"); if (d?.kind !== "mem") bad("only a memory can be loaded"); d!.file = f; }
      else { const mn = id(), params: Cell["params"] = {}, ports: Cell["ports"] = {}; const named = (into: Record<string, E | string | null>) => { need("("); while (!eat(")")) { need("."); const k = id(); need("("); if (k in into) bad(`${k} is connected twice`); if (now().t.startsWith('"')) { into[k] = now().t.slice(1, -1); p++; } else into[k] = now().t === ")" ? null : expr(); need(")"); if (now().t !== ")") need(","); } }; if (eat("#")) named(params); const n = id(); named(ports); need(";"); mod.cells.push({ mod: mn, n, params, ports, line: l }); }
    }
    mods.set(mod.n, mod);
  }
  return mods;
}

export type Model = { get(path: string): number; set(input: string, v: number): void; tick(n?: number): void; mem(path: string): Uint32Array; /** Every register and wire. */ names: string[]; at(path: string): number; now: Uint32Array };
/** Ready-made parts that only the real chip has, with their ports. They count as wired up but do nothing here. */
export type Boxes = Record<string, { in: string[]; out: string[]; params?: string[] }>;
/** Builds a running model out of the text. `strict` also refuses what a careful checker would warn about. */
export function read(files: Record<string, string>, top: string, o: { strict?: boolean; boxes?: Boxes; /** Ticks between edges, for clocks slower than the fastest, by their name in the outermost module. */ every?: Record<string, number> } = {}): Model {
  const strict = o.strict !== false, mods = parse(Object.entries(files).filter(([n]) => n.endsWith(".v")).map(([, t]) => t).join("\n"), strict), names: string[] = [], first: number[] = [], mems: Uint32Array[] = [], memAt = new Map<string, number>(), index = new Map<string, number>(), jobs: { out: number; f: () => number; needs: Set<number>; name: string }[] = [], clocked: (() => void)[] = [], ports = new Set<string>();
  let now = new Uint32Array(1 << 16); const mask = (w: number) => (w >= 32 ? 0xffffffff : 2 ** w - 1);
  // What waits for the end of the tick: registers first, then memory words.
  let nq = 0, nm = 0, time = 0; const qi = new Int32Array(1 << 16), qv = new Uint32Array(1 << 16), mm = new Int32Array(1 << 12), ma = new Uint32Array(1 << 12), mv = new Uint32Array(1 << 12), mk = new Uint32Array(1 << 12);
  const open = (mod: Mod, path: string, clocks = new Map<string, string>()) => {
    const err = (s: string, line?: number): never => { throw new Error(`${mod.n}${line ? ` line ${line}` : ""}: ${s}`); }, spot = new Map<string, number>(), used = new Set<string>(), set = new Map<string, string>();
    for (const d of mod.decls.values()) { if (d.w > 32) err(`${d.n} is ${d.w} bits wide`, d.line); if (d.kind === "mem") { const m = new Uint32Array(d.depth); if (d.file) { const t = files[d.file]; if (t === undefined) err(`${d.file} is missing`); t.trim().split(/\s+/).forEach((h, i) => { if (i >= d.depth) err(`${d.file} is longer than ${d.n}`); const v = parseInt(h, 16); if (!(v <= mask(d.w))) err(`${d.file} has a word that doesn't fit`); m[i] = v; }); } spot.set(d.n, mems.length); memAt.set(path + d.n, mems.length); mems.push(m); } else { spot.set(d.n, names.length); index.set(path + d.n, names.length); names.push(path + d.n); first.push(0); } }
    const decl = (n: string, line = 1e9): Decl => { const d = mod.decls.get(n) ?? err(`${n} isn't declared`); if (strict && d.line > line) err(`${n} is used on line ${line}, before it's declared`); used.add(n); return d; };
    /** Width and sign an expression has on its own. */
    const self = (e: E, line?: number): { w: number; s: boolean } => {
      switch (e.k) {
        case "num": if (strict && !e.sized) err(`the number ${e.v} has no width`, line); return { w: e.w, s: e.s };
        case "id": { const d = decl(e.n, line); if (d.kind === "mem") err(`${e.n} is a memory and needs an address`); return { w: d.w, s: false }; }
        case "bit": { const d = decl(e.n, line); if (d.kind === "mem" || e.at.k !== "num") self(e.at, line); if (d.kind !== "mem" && (d.w === 1 || (e.at.k === "num" && e.at.v >= d.w))) err(`${e.n} has no such bit`, line); if (strict && d.kind !== "mem" && e.at.k !== "num") err("bits are picked by a plain number here", line); return { w: d.kind === "mem" ? d.w : 1, s: false }; }
        case "slice": { const d = decl(e.n, line); if (d.kind === "mem" || e.hi >= d.w || e.lo > e.hi) err(`${e.n}[${e.hi}:${e.lo}] is outside it`, line); return { w: e.hi - e.lo + 1, s: false }; }
        case "cat": case "rep": { const w = e.l.reduce((s, x) => s + self(x, line).w, 0) * (e.k === "rep" ? e.n : 1); if (w > 32 || w < 1) err(`${w} bits side by side`, line); return { w, s: false }; }
        case "un": { const a = self(e.a, line); return "~-+".includes(e.op) ? a : { w: 1, s: false }; }
        case "signed": return { w: self(e.a, line).w, s: true };
        case "tern": { self(e.c, line); const a = self(e.a, line), b = self(e.b, line); if (strict && a.w !== b.w) err(`a choice between ${a.w} and ${b.w} bits`, line); return { w: Math.max(a.w, b.w), s: a.s && b.s }; }
        case "bin": { const a = self(e.a, line), b = self(e.b, line), shift = /^(<<|>>|>>>|<<<)$/.test(e.op); if (shift) return a; if (strict && a.w !== b.w && e.op !== "*") err(`${e.op} between ${a.w} and ${b.w} bits`, line); return /^(==|!=|<|<=|>|>=|&&|\|\|)$/.test(e.op) ? { w: 1, s: false } : { w: Math.max(a.w, b.w), s: a.s && b.s }; }
      }
    };
    const widen = (f: () => number, from: { w: number; s: boolean }, w: number, s: boolean): (() => number) => { if (w === from.w) return f; const m = mask(w); if (w < from.w) return () => (f() & m) >>> 0; if (!s) return f; const top = 2 ** (from.w - 1), more = (m - mask(from.w)) >>> 0; return () => { const v = f(); return v >= top ? (v | more) >>> 0 : v; }; };
    /** The value of an expression inside a surrounding one that is w bits wide, signed or not. */
    const make = (e: E, w: number, s: boolean, line?: number, needs?: Set<number>): (() => number) => {
      if (w > 32) err("a sum wider than 32 bits", line); const m = mask(w), alone = (x: E) => { const t = self(x, line); return make(x, t.w, t.s, line, needs); }, own = self(e, line);
      switch (e.k) {
        case "num": return widen(() => e.v, own, w, s);
        case "id": { const d = decl(e.n), i = spot.get(e.n)!; needs?.add(i); if (d.kind === "const") { const c = make(d.from!, d.w, false)(); return widen(() => c, own, w, s); } return widen(() => now[i], own, w, s); }
        case "bit": { const d = decl(e.n), i = spot.get(e.n)!, fixed = e.at.k === "num" ? e.at.v : -1; if (d.kind !== "mem" && fixed >= 0) { needs?.add(i); return widen(() => (now[i] >>> fixed) & 1, own, w, s); } const at = alone(e.at); if (d.kind === "mem") { const store = mems[i]; if (needs) err(`${e.n} is read without a clock`, line); return widen(() => store[at()] ?? 0, own, w, s); } needs?.add(i); return widen(() => (now[i] >>> at()) & 1, own, w, s); }
        case "slice": { const i = spot.get(e.n)!, lo = e.lo, k = mask(own.w); needs?.add(i); return widen(() => ((now[i] >>> lo) & k) >>> 0, own, w, s); }
        case "cat": case "rep": { const one = e.l.map((x) => ({ f: alone(x), w: self(x, line).w })), l = Array.from({ length: e.k === "rep" ? e.n : 1 }, () => one).flat(); return widen(() => { let v = 0; for (const x of l) v = x.w === 32 ? x.f() : ((v << x.w) | x.f()) >>> 0; return v; }, own, w, s); }
        case "signed": return widen(alone(e.a), own, w, s);
        case "un": { if ("~-+".includes(e.op)) { const a = make(e.a, w, s, line, needs); return e.op === "~" ? () => (~a() & m) >>> 0 : e.op === "-" ? () => (-a() & m) >>> 0 : a; } const a = alone(e.a), all = mask(self(e.a, line).w); return widen(e.op === "!" ? () => +(a() === 0) : e.op === "|" ? () => +(a() !== 0) : e.op === "&" ? () => +(a() === all) : () => { let v = a(); v ^= v >>> 16; v ^= v >>> 8; v ^= v >>> 4; v ^= v >>> 2; v ^= v >>> 1; return v & 1; }, own, w, s); }
        case "tern": { const c = alone(e.c), a = make(e.a, w, s, line, needs), b = make(e.b, w, s, line, needs); return () => (c() ? a() : b()); }
        case "bin": {
          if (/^(<<|>>|>>>|<<<)$/.test(e.op)) { const a = make(e.a, w, s, line, needs), n = alone(e.b); if (e.op === ">>>" && strict && !s) err(">>> here would lose the sign", line); if (e.op === ">>") return () => { const k = n(); return k > 31 ? 0 : a() >>> k; }; if (e.op !== ">>>" || !s) return e.op === ">>>" ? () => { const k = n(); return k > 31 ? 0 : a() >>> k; } : () => { const k = n(); return k > 31 ? 0 : ((a() << k) & m) >>> 0; }; const up = 32 - w; return () => ((((a() << up) >> up) >> Math.min(31, n())) & m) >>> 0; }
          if (/^(==|!=|<|<=|>|>=)$/.test(e.op)) { const l = self(e.a, line), r = self(e.b, line), k = Math.max(l.w, r.w), sg = l.s && r.s, bias = 2 ** (k - 1), a0 = make(e.a, k, sg, line, needs), b0 = make(e.b, k, sg, line, needs), flip = (f: () => number) => (sg ? () => { const v = f(); return v >= bias ? v - 2 * bias : v; } : f), a = flip(a0), b = flip(b0); return widen({ "==": () => +(a() === b()), "!=": () => +(a() !== b()), "<": () => +(a() < b()), "<=": () => +(a() <= b()), ">": () => +(a() > b()), ">=": () => +(a() >= b()) }[e.op as "=="], own, w, s); }
          if (e.op === "&&" || e.op === "||") { const a = alone(e.a), b = alone(e.b); return widen(e.op === "&&" ? () => +(a() !== 0 && b() !== 0) : () => +(a() !== 0 || b() !== 0), own, w, s); }
          const a = make(e.a, w, s, line, needs), b = make(e.b, w, s, line, needs), half = 2 ** (w - 1), sg = (v: number) => (s && v >= half ? v - 2 * half : v);
          switch (e.op) { case "+": return () => ((a() + b()) & m) >>> 0; case "-": return () => ((a() - b()) & m) >>> 0; case "*": return () => (Math.imul(a(), b()) & m) >>> 0; case "&": return () => (a() & b()) >>> 0; case "|": return () => (a() | b()) >>> 0; case "^": return () => (a() ^ b()) >>> 0; case "/": return () => (Math.trunc(sg(a()) / sg(b())) & m) >>> 0; case "%": return () => (sg(a()) % sg(b()) & m) >>> 0; default: return err(`${e.op} isn't in the subset`, line); }
        }
      }
    };
    /** Right-hand side of something w bits wide. */
    const value = (e: E, w: number, what: string, line?: number, needs?: Set<number>) => { const t = self(e, line), product = e.k === "bin" && e.op === "*" ? self(e.a).w + self(e.b).w : t.w; if (strict && product !== w) err(`${what} is ${w} bits wide and is given ${product}`, line); return widen(make(e, Math.max(w, t.w), t.s, line, needs), { w: Math.max(w, t.w), s: t.s }, w, false); };
    for (const d of mod.decls.values()) { if (d.first) { if (strict && self(d.first).w !== d.w) err(`${d.n} starts with a number of another width`, d.line); first[spot.get(d.n)!] = value(d.first, d.w, d.n, d.line)(); } if (d.kind === "const") value(d.from!, d.w, d.n, d.line); }
    const drive = (n: string, by: string) => { if (set.has(n)) err(`${n} is driven by ${set.get(n)} and by ${by}`); set.set(n, by); };
    for (const d of mod.decls.values()) if ((d.kind === "wire" || d.kind === "out") && d.from) { const needs = new Set<number>(); drive(d.n, "an assignment"); jobs.push({ out: spot.get(d.n)!, f: value(d.from, d.w, d.n, d.late ? undefined : d.line, needs), needs, name: path + d.n }); }
    const queue = (i: number, f: () => number) => () => { qi[nq] = i; qv[nq++] = f(); };
    const run = (s: S, by: string): (() => void) => {
      if (s.k === "block") { const l = s.l.map((x) => run(x, by)); return l.length === 1 ? l[0] : () => { for (const f of l) f(); }; }
      if (s.k === "if") { const t = self(s.c); if (strict && t.w !== 1) err("a condition wider than one bit"); const c = make(s.c, t.w, t.s), a = run(s.yes, by), b = s.no && run(s.no, by); return () => { if (c()) a(); else if (b) b(); }; }
      if (s.k === "case") { const t = self(s.on), on = make(s.on, t.w, t.s), arms = s.arms.map((a) => ({ at: a.at.map((x) => { if (strict && self(x).w !== t.w) err("a case label of another width"); return make(x, t.w, false)(); }), f: run(a.s, by) })), other = s.other && run(s.other, by); const seen = arms.flatMap((a) => a.at); if (new Set(seen).size !== seen.length) err("a case label appears twice"); return () => { const v = on(); for (const a of arms) if (a.at.includes(v)) { a.f(); return; } if (other) other(); }; }
      const d = decl(s.n), i = spot.get(s.n)!; if (d.kind === "reg") { if (s.at) err(`${s.n}: whole registers only`); if (!set.has(s.n)) set.set(s.n, by); else if (set.get(s.n) !== by) err(`${s.n} is set in two clock blocks`); return queue(i, value(s.v, d.w, s.n)); }
      if (d.kind !== "mem" || !s.at) return err(`${s.n} can't be set in a clock block`); const t = self(s.at), at = make(s.at, t.w, t.s), lo = s.lo ?? 0, w = (s.hi ?? d.w - 1) - lo + 1, v = value(s.v, w, s.n), k = ((mask(w) << lo) & 0xffffffff) >>> 0; return () => { mm[nm] = i; ma[nm] = at(); mv[nm] = (v() << lo) >>> 0; mk[nm++] = k; };
    };
    mod.always.forEach((a, i) => { if (a.clk !== "clk" && !o.boxes) err("the clock is called clk"); decl(a.clk); const f = run(a.s, `clock block ${i + 1}`), slow = o.every?.[clocks.get(a.clk) ?? path + a.clk] ?? 1; clocked.push(slow > 1 ? () => { if (time % slow === 0) f(); } : f); });
    const shares = new Map<string, { lo: number; from: number }[]>(); // wires whose bits come from different parts
    for (const c of mod.cells) {
      const box = o.boxes?.[c.mod], sub = mods.get(c.mod); if (!sub && !box) err(`there is no module ${c.mod}`, c.line); const ins = sub ? sub.ports.filter((n) => sub.decls.get(n)!.kind === "in") : box!.in, outs = sub ? sub.ports.filter((n) => sub.decls.get(n)!.kind === "out") : box!.out;
      for (const k of Object.keys(c.ports)) if (!ins.includes(k) && !outs.includes(k)) err(`${c.mod} has no port ${k}`, c.line); for (const k of Object.keys(c.params)) if (!box?.params?.includes(k)) err(`${c.mod} has no parameter ${k}`, c.line); if (sub) for (const k of [...ins, ...outs]) if (!(k in c.ports)) err(`${c.n}.${k} isn't connected`, c.line);
      if (sub) open(sub, `${path}${c.n}.`, new Map(Object.entries(c.ports).flatMap(([k, e]) => (e?.k === "id" ? [[k, clocks.get(e.n) ?? path + e.n]] : []))));
      for (const [k, e] of Object.entries(c.ports)) { if (!e) continue; const inner = sub ? index.get(`${path}${c.n}.${k}`)! : -1; if (ins.includes(k)) { const needs = new Set<number>(); if (sub) { if (k === "clk") { decl((e as { n: string }).n); continue; } jobs.push({ out: inner, f: value(e, sub.decls.get(k)!.w, `${c.n}.${k}`, c.line, needs), needs, name: `${path}${c.n}.${k}` }); } else self(e, c.line); } else if (e.k === "id") { const d = decl(e.n, c.line); if (d.kind !== "wire" && d.kind !== "out") err(`${e.n} can't take an output`, c.line); if (sub && d.w !== sub.decls.get(k)!.w) err(`${c.n}.${k} is ${sub.decls.get(k)!.w} bits and ${e.n} is ${d.w}`, c.line); drive(e.n, `${c.n}.${k}`); if (sub) jobs.push({ out: spot.get(e.n)!, f: () => now[inner], needs: new Set([inner]), name: path + e.n }); } else if (!box && strict) err(`${c.n}.${k} must go to a plain wire`, c.line); else if (e.k === "bit" || e.k === "slice") { const d = decl(e.n, c.line), lo = e.k === "slice" ? e.lo : e.at.k === "num" ? e.at.v : 0; if (sub) { const l = shares.get(d.n) ?? []; if (l.some((x) => x.lo === lo)) err(`${e.n}[${lo}] is driven twice`, c.line); l.push({ lo, from: inner }); shares.set(d.n, l); } } }
    }
    for (const [n, l] of shares) { drive(n, "several parts"); jobs.push({ out: spot.get(n)!, f: () => { let v = 0; for (const x of l) v |= now[x.from] << x.lo; return v >>> 0; }, needs: new Set(l.map((x) => x.from)), name: path + n }); }
    for (const d of mod.decls.values()) if ((d.kind === "wire" || d.kind === "out") && !set.has(d.n) && !o.boxes) err(`${d.n} is never given a value`, d.line);
    if (!path) for (const n of mod.ports) if (mod.decls.get(n)!.kind === "in") ports.add(n);
  };
  open(mods.get(top) ?? (() => { throw new Error(`There is no module ${top}`); })(), "");
  // Wires settle in one pass if each is worked out after everything it needs.
  const by = new Map(jobs.map((j) => [j.out, j])), done = new Set<number>(), busy: string[] = [], sorted: typeof jobs = [], visit = (j: (typeof jobs)[number]) => { if (done.has(j.out)) return; if (busy.includes(j.name)) throw new Error(`These wires go round in a circle: ${[...busy.slice(busy.indexOf(j.name)), j.name].join(" > ")}`); busy.push(j.name); for (const n of j.needs) { const k = by.get(n); if (k) visit(k); } busy.pop(); done.add(j.out); sorted.push(j); };
  jobs.forEach(visit); if (names.length > now.length) now = new Uint32Array(names.length); now.set(first); const outs = Int32Array.from(sorted, (j) => j.out), sums = sorted.map((j) => j.f), settle = () => { for (let i = 0; i < sums.length; i++) now[outs[i]] = sums[i](); }; settle(); let stale = false;
  return {
    names, now, at: (p) => index.get(p) ?? -1, mem: (p) => mems[memAt.get(p)!], get(p) { if (stale) { settle(); stale = false; } const i = index.get(p); if (i === undefined) throw new Error(`Nothing here is called ${p}`); return now[i]; }, set(p, v) { if (!ports.has(p)) throw new Error(`${p} isn't an input`); now[index.get(p)!] = v; stale = true; },
    tick(n = 1) { if (stale) { settle(); stale = false; } for (let i = 0; i < n; i++, time++) { nq = nm = 0; for (const f of clocked) f(); for (let j = 0; j < nq; j++) now[qi[j]] = qv[j]; for (let j = 0; j < nm; j++) { const s = mems[mm[j]], a = ma[j]; if (a < s.length) s[a] = ((s[a] & ~mk[j]) | (mv[j] & mk[j])) >>> 0; } settle(); } },
  };
}
