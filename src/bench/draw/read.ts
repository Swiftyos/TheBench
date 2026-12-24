// Reads a drawing written as a small program: the part of the OpenSCAD language people use to draw things. Sizes are variables, so changing one moves everything that hangs on it.
// Nothing in here can reach anything outside it, and a program that runs too long is stopped: drawings come in from links and from models, and neither is trusted.
export type Val = number | string | boolean | undefined | Val[] | Range | Fn;
export type Range = { from: number; by: number; to: number };
type Fn = { args: Param[]; body: Expr; env: Env };
type Param = { name: string; or?: Expr };
type Arg = { name?: string; v: Expr };
type Expr =
  | { t: "val"; v: Val } | { t: "name"; name: string } | { t: "list"; of: Item[] } | { t: "range"; from: Expr; by?: Expr; to: Expr } | { t: "not" | "neg"; a: Expr }
  | { t: "op"; op: string; a: Expr; b: Expr } | { t: "if"; c: Expr; a: Expr; b: Expr } | { t: "call"; f: Expr; args: Arg[] } | { t: "at"; a: Expr; i: Expr } | { t: "let"; set: Arg[]; in: Expr } | { t: "fn"; args: Param[]; body: Expr };
type Item = Expr | { t: "for"; set: Arg[]; of: Item } | { t: "when"; c: Expr; a: Item; b?: Item } | { t: "each"; a: Item } | { t: "with"; set: Arg[]; of: Item };
export type Stmt =
  | { t: "set"; name: string; v: Expr; line: number } | { t: "module"; name: string; args: Param[]; body: Stmt[] } | { t: "function"; name: string; args: Param[]; body: Expr }
  | { t: "do"; name: string; args: Arg[]; of: Stmt[]; line: number } | { t: "if"; c: Expr; a: Stmt[]; b: Stmt[] } | { t: "block"; of: Stmt[] };
/** What a program draws, before it's turned into shapes. `of` are the shapes inside. */
export type Node = { op: string; of: Node[]; p: Record<string, Val>; line: number; /** Copies made by a loop. */ loop?: boolean };
/** A number at the top of the program: what somebody may turn up or down. */
export type Knob = { name: string; value: number; says: string; line: number; /** The least and the most it may be, when the words after it end in them: `// how wide it is [60:200]`, or `[60:5:200]` to go in steps of 5. */ range?: { lo: number; hi: number; step?: number } };
/** Takes the range off the end of the words, if there is one that makes sense. */
const ranged = (says: string): Pick<Knob, "says" | "range"> => { const m = /^(.*?)\s*\[\s*(-?[\d.]+)\s*:\s*(?:([\d.]+)\s*:\s*)?(-?[\d.]+)\s*\]$/.exec(says), lo = Number(m?.[2]), hi = Number(m?.[4]), step = Number(m?.[3]); return m && m[1] && lo < hi ? { says: m[1].slice(0, 120), range: { lo, hi, ...(step > 0 && step <= hi - lo ? { step } : {}) } } : { says: says.slice(0, 120) }; };
/** The same program with no ranges in its words. Its sliders go as far as they did before the words could say how far. */
export const unranged = (src: string): string => src.replace(/\/\/[ \t]*(\S[^\n]*)/g, (all, says: string) => { const r = ranged(says.trim()); return r.range ? `// ${r.says}` : all; });
export class Wrong extends Error { constructor(says: string, public line: number) { super(says); } }

// ---- words ----
type Tok = { k: "num" | "str" | "id" | "op" | "end"; v: string; n?: number; line: number };
const MOST = 24000;
function words(src: string): Tok[] {
  if (src.length > MOST) throw new Wrong("the program is too long", 1); const out: Tok[] = [], re = /(\s+)|(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|"((?:[^"\\]|\\.)*)"|([A-Za-z_$][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*/%^<>=!?:;,.(){}[\]#])/y; let line = 1;
  while (re.lastIndex < src.length) { const at = re.lastIndex, m = re.exec(src); if (!m) throw new Wrong(`"${src.slice(at, at + 12).split("\n")[0]}" makes no sense here`, line); if (m[3] !== undefined) out.push({ k: "num", v: m[3], n: Number(m[3]), line }); else if (m[4] !== undefined) out.push({ k: "str", v: m[4].replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\(.)/g, "$1"), line }); else if (m[5]) out.push({ k: "id", v: m[5], line }); else if (m[6]) out.push({ k: "op", v: m[6], line }); for (const c of m[0]) if (c === "\n") line++; }
  out.push({ k: "end", v: "the end", line }); return out;
}

// ---- grammar ----
const BIND: Record<string, number> = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6, "^": 8 };
function grammar(src: string): Stmt[] {
  const T = words(src); let i = 0, deep = 0; const is = (v: string) => T[i].k === "op" && T[i].v === v, word = (v: string) => T[i].k === "id" && T[i].v === v, bad = (what: string): never => { throw new Wrong(`expected ${what}, not "${T[i].v.slice(0, 30)}"`, T[i].line); }, eat = (v: string) => { if (!is(v)) bad(`"${v}"`); i++; }, id = () => (T[i].k === "id" ? T[i++].v : bad("a name"));
  const args = (): Arg[] => { const out: Arg[] = []; eat("("); while (!is(")")) { const named = T[i].k === "id" && T[i + 1]?.k === "op" && T[i + 1].v === "="; if (named) { const name = id(); i++; out.push({ name, v: expr() }); } else out.push({ v: expr() }); if (is(",")) i++; else break; } eat(")"); return out; };
  const params = (): Param[] => { const out: Param[] = []; eat("("); while (!is(")")) { const name = id(); if (is("=")) { i++; out.push({ name, or: expr() }); } else out.push({ name }); if (is(",")) i++; else break; } eat(")"); return out; };
  const item = (): Item => { if (word("for")) { i++; const set = args(); return { t: "for", set, of: item() }; } if (word("each")) { i++; return { t: "each", a: item() }; } if (word("if")) { i++; eat("("); const c = expr(); eat(")"); const a = item(); if (word("else")) { i++; return { t: "when", c, a, b: item() }; } return { t: "when", c, a }; } if (word("let")) { const at = i; i++; const set = args(); if (word("for") || word("if") || word("each") || word("let")) return { t: "with", set, of: item() }; i = at; } if (is("(") && T[i + 1].k === "id" && /^(?:for|each|if)$/.test(T[i + 1].v)) { i++; const a = item(); eat(")"); return a; } return expr(); };
  const atom = (): Expr => {
    const t = T[i]; if (t.k === "num") { i++; return { t: "val", v: t.n! }; } if (t.k === "str") { i++; return { t: "val", v: t.v }; }
    if (is("(")) { i++; const e = expr(); eat(")"); return e; }
    if (is("[")) { i++; if (is("]")) { i++; return { t: "list", of: [] }; } const a = item(); if (is(":")) { i++; const b = expr(); if (is(":")) { i++; const c = expr(); eat("]"); return { t: "range", from: a as Expr, by: b, to: c }; } eat("]"); return { t: "range", from: a as Expr, to: b }; } const of = [a]; while (is(",")) { i++; if (is("]")) break; of.push(item()); } eat("]"); return { t: "list", of }; }
    if (t.k === "id") { i++; if (t.v === "true" || t.v === "false") return { t: "val", v: t.v === "true" }; if (t.v === "undef") return { t: "val", v: undefined }; if (t.v === "PI") return { t: "val", v: Math.PI }; if (t.v === "let" && is("(")) { const set = args(); return { t: "let", set, in: expr() }; } if (t.v === "function" && is("(")) { const p = params(); return { t: "fn", args: p, body: expr() }; } return { t: "name", name: t.v }; }
    return bad("a number or a name");
  };
  const tail = (): Expr => { let e = atom(); for (;;) { if (is("[")) { i++; const x = expr(); eat("]"); e = { t: "at", a: e, i: x }; } else if (is("(")) e = { t: "call", f: e, args: args() }; else if (is(".")) { i++; const n = id(); e = { t: "at", a: e, i: { t: "val", v: Math.max(0, "xyz".indexOf(n)) } }; } else return e; } };
  const unary = (): Expr => { if (is("-")) { i++; return { t: "neg", a: unary() }; } if (is("+")) { i++; return unary(); } if (is("!")) { i++; return { t: "not", a: unary() }; } const a = tail(); if (is("^")) { i++; return { t: "op", op: "^", a, b: unary() }; } return a; };
  const binary = (least: number): Expr => { let a = unary(); for (;;) { const op = T[i].k === "op" ? T[i].v : "", b = BIND[op]; if (!b || b < least || op === "^") return a; i++; a = { t: "op", op, a, b: binary(b + 1) }; } };
  const expr = (): Expr => { if (++deep > 120) throw new Wrong("too many brackets inside each other", T[i].line); const a = binary(1); let e = a; if (is("?")) { i++; const x = expr(); eat(":"); e = { t: "if", c: a, a: x, b: expr() }; } deep--; return e; };
  const body = (): Stmt[] => { if (is(";")) { i++; return []; } if (is("{")) { i++; const l: Stmt[] = []; while (!is("}")) { if (T[i].k === "end") bad(`"}"`); l.push(...stmt()); } i++; return l; } return stmt(); };
  const stmt = (): Stmt[] => {
    if (++deep > 120) throw new Wrong("too many shapes inside each other", T[i].line); try {
      const line = T[i].line; if (is(";")) { i++; return []; } if (is("{")) return [{ t: "block", of: body() }];
      if (is("*") || is("%")) { i++; stmt(); return []; } if (is("#") || is("!")) { i++; return stmt(); }
      if (word("module")) { i++; const name = id(), p = params(); return [{ t: "module", name, args: p, body: body() }]; }
      if (word("function")) { i++; const name = id(), p = params(); eat("="); const e = expr(); eat(";"); return [{ t: "function", name, args: p, body: e }]; }
      if (word("if")) { i++; eat("("); const c = expr(); eat(")"); const a = body(); let b: Stmt[] = []; if (word("else")) { i++; b = body(); } return [{ t: "if", c, a, b }]; }
      if (word("include") || word("use")) throw new Wrong("a drawing can't bring in other files", line);
      const name = id(); if (is("=")) { i++; const v = expr(); if (is(";")) i++; else if (T[i].line === line) bad(`";"`); return [{ t: "set", name, v, line }]; }
      const a = args(); return [{ t: "do", name, args: a, of: body(), line }];
    } finally { deep--; }
  };
  const out: Stmt[] = []; while (T[i].k !== "end") { if (is("}")) bad("another shape"); out.push(...stmt()); } return out;
}

// ---- running it ----
class Env { v = new Map<string, Val>(); m = new Map<string, Stmt & { t: "module" }>(); at = new Map<string, Env>(); constructor(public up?: Env, public kids?: () => Node[][]) {} get(n: string): Val { let e: Env | undefined = this; while (e) { if (e.v.has(n)) return e.v.get(n); e = e.up; } return undefined; } mod(n: string): [Stmt & { t: "module" }, Env] | undefined { let e: Env | undefined = this; while (e) { const m = e.m.get(n); if (m) return [m, e]; e = e.up; } return undefined; } inner(): (() => Node[][]) | undefined { let e: Env | undefined = this; while (e) { if (e.kids) return e.kids; e = e.up; } return undefined; } }
const num = (v: Val): number => (typeof v === "number" ? v : typeof v === "boolean" ? Number(v) : NaN), isRange = (v: Val): v is Range => typeof v === "object" && !Array.isArray(v) && v !== null && "by" in v, isFn = (v: Val): v is Fn => typeof v === "object" && !Array.isArray(v) && v !== null && "body" in v, yes = (v: Val) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== 0 && v !== "" && v !== false), rad = Math.PI / 180;
const snap = (v: number) => (Math.abs(v) < 1e-15 ? 0 : v), show = (v: Val): string => (v === undefined ? "undef" : typeof v === "number" ? String(Math.round(v * 1e6) / 1e6) : Array.isArray(v) ? `[${v.map((x) => (typeof x === "string" ? `"${x}"` : show(x))).join(", ")}]` : typeof v === "object" ? "…" : String(v)), same = (a: Val, b: Val): boolean => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a === b);
/** Pseudo-random numbers that come out the same every time, so a drawing never changes by itself. */
const dice = (seed: number) => { let s = (Math.floor(seed * 1000) ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const one = (f: (x: number) => number) => (a: Val[]): Val => (Array.isArray(a[0]) ? undefined : f(num(a[0])));
const EXACT = new Map([[0, 0], [30, 0.5], [90, 1], [150, 0.5], [180, 0], [210, -0.5], [270, -1], [330, -0.5]]), sine = (d: number) => { const m = ((d % 360) + 360) % 360; return EXACT.get(m) ?? Math.sin(m * rad); };
const flat = (a: Val[]): number[] => a.flatMap((x) => (Array.isArray(x) ? flat(x) : [num(x)]));
const MATHS: Record<string, (a: Val[]) => Val> = {
  sin: one((x) => sine(x)), cos: one((x) => sine(x + 90)), tan: one((x) => sine(x) / sine(x + 90)), asin: one((x) => Math.asin(x) / rad), acos: one((x) => Math.acos(x) / rad), atan: one((x) => Math.atan(x) / rad), atan2: (a) => Math.atan2(num(a[0]), num(a[1])) / rad, abs: one(Math.abs), sign: one(Math.sign), floor: one(Math.floor), ceil: one(Math.ceil), round: one(Math.round), sqrt: one(Math.sqrt), exp: one(Math.exp), ln: one(Math.log), log: one(Math.log10), pow: (a) => num(a[0]) ** num(a[1]),
  min: (a) => Math.min(...flat(a)), max: (a) => Math.max(...flat(a)), len: (a) => (Array.isArray(a[0]) || typeof a[0] === "string" ? a[0].length : undefined), norm: (a) => (Array.isArray(a[0]) ? Math.hypot(...flat(a[0])) : undefined), concat: (a) => a.flatMap((x) => (Array.isArray(x) ? x : [x])), str: (a) => a.map(show).join(""), chr: (a) => String.fromCodePoint(...flat(a).filter((c) => c > 0 && c < 0x110000)), ord: (a) => (typeof a[0] === "string" ? a[0].codePointAt(0) : undefined),
  cross: (a) => { const [u, v] = [flat([a[0]]), flat([a[1]])]; return u.length === 2 ? u[0] * v[1] - u[1] * v[0] : [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; },
  lookup: (a) => { const x = num(a[0]), t = (Array.isArray(a[1]) ? a[1] : []).map((p) => flat([p])).sort((p, q) => p[0] - q[0]); if (!t.length) return undefined; if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (x - t[i - 1][0])) / (t[i][0] - t[i - 1][0] || 1); return t.at(-1)![1]; },
  rands: (a) => { const [lo, hi, n, seed] = a.map(num), r = dice(Number.isFinite(seed) ? seed : 7); return Array.from({ length: Math.min(2000, Math.max(0, Math.floor(n) || 0)) }, () => lo + (hi - lo) * r()); }, search: () => [],
  is_undef: (a) => a[0] === undefined, is_num: (a) => typeof a[0] === "number", is_list: (a) => Array.isArray(a[0]), is_string: (a) => typeof a[0] === "string", is_bool: (a) => typeof a[0] === "boolean", version: () => [2021, 1, 0],
};
const maths = (op: string, a: Val, b: Val): Val => {
  if (op === "==") return same(a, b); if (op === "!=") return !same(a, b); if (typeof a === "string" && typeof b === "string") return op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : op === ">=" ? a >= b : undefined;
  if (Array.isArray(a) || Array.isArray(b)) { if (op === "+" || op === "-") return Array.isArray(a) && Array.isArray(b) ? a.slice(0, Math.min(a.length, b.length)).map((x, i) => maths(op, x, b[i])) : undefined; if (op === "*") { if (Array.isArray(a) && Array.isArray(b)) { if (Array.isArray(a[0])) return a.map((r) => maths("*", r, b)); if (Array.isArray(b[0])) return (b[0] as Val[]).map((_, k) => a.reduce<number>((s, x, i) => s + num(x) * num((b[i] as Val[])?.[k]), 0)); return a.reduce<number>((s, x, i) => s + num(x) * num(b[i]), 0); } return Array.isArray(a) ? a.map((x) => maths("*", x, b)) : (b as Val[]).map((x) => maths("*", a, x)); } if (op === "/" && Array.isArray(a)) return a.map((x) => maths("/", x, b)); return undefined; }
  const x = num(a), y = num(b); if (op === "<") return x < y; if (op === ">") return x > y; if (op === "<=") return x <= y; if (op === ">=") return x >= y; if (a === undefined || b === undefined) return undefined; return snap(op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : op === "/" ? x / y : op === "%" ? x % y : x ** y);
};
const listed = (v: Val, line: number): Val[] => { if (isRange(v)) { const n = Math.floor((v.to - v.from) / v.by + 1e-9) + 1; if (!Number.isFinite(n) || n > 3000) throw new Wrong("a loop that never ends", line); return Array.from({ length: Math.max(0, n) }, (_, i) => v.from + i * v.by); } return Array.isArray(v) ? v : typeof v === "string" ? [...v] : v === undefined ? [] : [v]; };

/** What each plain shape and change calls the values it's given without a name. */
const ARGS: Record<string, string[]> = { cube: ["size", "center"], sphere: ["r"], cylinder: ["h", "r1", "r2", "center"], polyhedron: ["points", "faces"], circle: ["r"], square: ["size", "center"], polygon: ["points", "paths"], text: ["text", "size"], translate: ["v"], rotate: ["a", "v"], scale: ["v"], resize: ["newsize"], mirror: ["v"], multmatrix: ["m"], color: ["c", "alpha"], offset: ["r"], linear_extrude: ["height"], rotate_extrude: ["angle"], union: [], difference: [], intersection: [], hull: [], minkowski: [], render: [], projection: [], group: [], piece: ["name", "of", "colour", "does"], turns: ["at", "axis", "by"], opens: ["at", "axis", "by"], slides: ["axis", "by"], holds: ["kg", "what", "on"], place: ["where"],
  // Steps: each works on what has been drawn so far.
  cut: ["deep", "from"], keep: ["from"], extrude: ["h", "from"], hole: ["d", "at", "from", "deep"], fillet: ["r", "edges"], chamfer: ["c", "edges"], bevel: ["a", "b", "edges"], shell: ["t", "open"],
  revolve: ["angle"], sweep: ["path", "d"], loft: ["at"], slot: ["l", "d"] };
/** Copies: in a row, round a ring, in a grid, or the other way round as well. Each says where its copies go. */
const COPIES: Record<string, (p: Val[], named: Record<string, Val>) => { op: string; p: Record<string, Val> }[][]> = {
  row: ([k, by], o) => { const m = Math.max(0, Math.min(1000, Math.round(num(k ?? o.n)))), s = o.by ?? by, v = Array.isArray(s) ? s.map(num) : [num(s), 0, 0], from = o.center === true ? -(m - 1) / 2 : 0; return Array.from({ length: m }, (_, i) => [{ op: "translate", p: { v: [0, 1, 2].map((q) => (v[q] || 0) * (i + from)) } }]); },
  ring: ([k, r], o) => { const m = Math.max(0, Math.min(1000, Math.round(num(k ?? o.n)))), R = num(o.r ?? r) || 0, all = o.angle === undefined ? 360 : num(o.angle), step = Math.abs(all) >= 360 ? all / m : all / Math.max(1, m - 1); return Array.from({ length: m }, (_, i) => { const a = i * step + (num(o.start ?? 0) || 0); return o.turn === false ? [{ op: "translate", p: { v: [R * sine(a + 90), R * sine(a), 0] } }] : [{ op: "rotate", p: { a: [0, 0, a] } }, { op: "translate", p: { v: [R, 0, 0] } }]; }); },
  grid: ([k, by], o) => { const pair = (v: Val): [number, number] => (Array.isArray(v) ? [num(v[0]), num(v[1])] : [num(v), num(v)]), [a, b] = pair(k ?? o.n).map((v) => Math.max(0, Math.min(200, Math.round(v)))), [x, y] = pair(o.by ?? by), [u, v] = o.center === true ? [(a - 1) / 2, (b - 1) / 2] : [0, 0]; return Array.from({ length: Math.min(3000, a * b) }, (_, i) => [{ op: "translate", p: { v: [((i % a) - u) * x, (Math.floor(i / a) - v) * y, 0] } }]); },
  mirrored: ([v], o) => [[], [{ op: "mirror", p: { v: o.v ?? v ?? [1, 0, 0] } }]],
};
export type Ran = { nodes: Node[]; knobs: Knob[]; notes: string[] };
/** Runs a program. `set` turns its top numbers up or down. */
export function run(src: string, set: Record<string, number> = {}): Ran {
  const prog = grammar(src), notes = new Set<string>(); let steps = 0, depth = 0, made = 0; const tick = (line = 0) => { if (++steps > 400000) throw new Wrong("the program takes too long", line); };
  const call = (f: Fn, a: Val[], named: Map<string, Val>): Val => { if (++depth > 400) throw new Wrong("a sum that never ends", 0); try { const e = new Env(f.env); f.args.forEach((p, i) => e.v.set(p.name, named.has(p.name) ? named.get(p.name) : i < a.length ? a[i] : p.or ? ev(p.or, e) : undefined)); return ev(f.body, e); } finally { depth--; } };
  const loop = (set_: Arg[], env: Env, line: number, each: (e: Env) => void, i = 0) => { if (i === set_.length) return each(env); const s = set_[i]; for (const v of listed(ev(s.v, env), line)) { tick(line); const e = new Env(env); if (s.name) e.v.set(s.name, v); loop(set_, e, line, each, i + 1); } };
  const items = (x: Item, env: Env, out: Val[]): void => { if (x.t === "for") loop(x.set, env, 0, (e) => items(x.of, e, out)); else if (x.t === "when") { if (yes(ev(x.c, env))) items(x.a, env, out); else if (x.b) items(x.b, env, out); } else if (x.t === "each") { const l: Val[] = []; items(x.a, env, l); for (const v of l) out.push(...listed(v, 0)); } else if (x.t === "with") { const e = new Env(env); for (const s of x.set) if (s.name) e.v.set(s.name, ev(s.v, e)); items(x.of, e, out); } else out.push(ev(x, env)); if (out.length > 20000) throw new Wrong("a list that never ends", 0); };
  const ev = (x: Expr, env: Env): Val => {
    tick(); switch (x.t) {
      case "val": return x.v; case "name": return env.get(x.name); case "neg": { const v = ev(x.a, env); return Array.isArray(v) ? maths("*", v, -1) : v === undefined ? undefined : snap(-num(v)); } case "not": return !yes(ev(x.a, env));
      case "list": { const out: Val[] = []; for (const i of x.of) items(i, env, out); return out; } case "range": { const from = num(ev(x.from, env)), to = num(ev(x.to, env)), by = x.by ? num(ev(x.by, env)) : 1; return by ? { from, by, to } : []; }
      case "op": { const a = ev(x.a, env); if (x.op === "&&") return yes(a) && yes(ev(x.b, env)); if (x.op === "||") return yes(a) || yes(ev(x.b, env)); return maths(x.op, a, ev(x.b, env)); }
      case "if": return yes(ev(x.c, env)) ? ev(x.a, env) : ev(x.b, env); case "let": { const e = new Env(env); for (const s of x.set) if (s.name) e.v.set(s.name, ev(s.v, e)); return ev(x.in, e); } case "fn": return { args: x.args, body: x.body, env };
      case "at": { const a = ev(x.a, env), i = num(ev(x.i, env)); return isRange(a) ? [a.from, a.by, a.to][i] : Array.isArray(a) || typeof a === "string" ? a[i] : undefined; }
      case "call": { const f = x.f.t === "name" ? env.get(x.f.name) ?? undefined : ev(x.f, env), a = x.args.filter((q) => !q.name).map((q) => ev(q.v, env)); if (isFn(f)) return call(f, a, new Map(x.args.filter((q) => q.name).map((q) => [q.name!, ev(q.v, env)]))); const m = x.f.t === "name" ? MATHS[x.f.name] : undefined; if (!m) { if (x.f.t === "name") notes.add(`there's no sum called ${x.f.name}`); return undefined; } return m(a.length ? a : x.args.map((q) => ev(q.v, env))); }
    }
  };
  /** Sizes first, then shapes, so the order they're written in doesn't matter. */
  const go = (list: Stmt[], env: Env, top = false): Node[] => {
    for (const s of list) if (s.t === "module") { env.m.set(s.name, s); env.at.set(s.name, env); } else if (s.t === "function") env.v.set(s.name, { args: s.args, body: s.body, env });
    for (const s of list) if (s.t === "set") env.v.set(s.name, top && set[s.name] !== undefined && typeof ev(s.v, env) === "number" ? set[s.name] : ev(s.v, env));
    const out: Node[] = []; for (const s of list) { tick(); if (s.t === "if") out.push(...go(yes(ev(s.c, env)) ? s.a : s.b, new Env(env))); else if (s.t === "block") { const of = go(s.of, new Env(env)); if (of.length) out.push({ op: "group", of, p: {}, line: 0 }); } else if (s.t === "do") out.push(...make(s, env)); } if ((made += out.length) > 12000) throw new Wrong("it draws too many shapes", 0); return out;
  };
  const make = (s: Stmt & { t: "do" }, env: Env): Node[] => {
    const n = s.name; if (n === "for" || n === "intersection_for") { const of: Node[] = []; loop(s.args, env, s.line, (e) => { const g = go(s.of, new Env(e)); if (g.length) of.push(g.length === 1 ? g[0] : { op: "group", of: g, p: {}, line: s.line }); }); return of.length ? [{ op: n === "for" ? "group" : "intersection", of, p: {}, line: s.line, loop: true }] : []; }
    if (n === "echo" || n === "assert") return go(s.of, new Env(env)); if (n === "let") { const e = new Env(env); for (const a of s.args) if (a.name) e.v.set(a.name, ev(a.v, e)); return go(s.of, e); }
    if (n === "children") { const k = env.inner()?.() ?? [], i = s.args[0] ? ev(s.args[0].v, env) : undefined; return i === undefined ? k.flat() : (Array.isArray(i) || isRange(i) ? listed(i, s.line).map(num) : [num(i)]).flatMap((j) => k[j] ?? []); }
    const own = env.mod(n), given = s.args.map((a) => ({ name: a.name, v: ev(a.v, env) }));
    if (own && n !== "piece") { if (++depth > 120) throw new Wrong(`${n} draws itself for ever`, s.line); try { const [m, at] = own, e = new Env(at); let j = 0; const by = new Map(given.filter((g) => g.name).map((g) => [g.name!, g.v])), free = given.filter((g) => !g.name); for (const p of m.args) e.v.set(p.name, by.has(p.name) ? by.get(p.name) : j < free.length ? free[j++].v : p.or ? ev(p.or, e) : undefined); for (const [k, v] of by) if (k.startsWith("$")) e.v.set(k, v); const fn = env.get("$fn"); if (fn !== undefined && !by.has("$fn")) e.v.set("$fn", fn); let kids: Node[][] | undefined; const each = () => (kids ??= s.of.map((c) => go([c], new Env(env)))); e.v.set("$children", s.of.filter((c) => c.t === "do" || c.t === "if" || c.t === "block").length); e.kids = each; const of = go(m.body, e); return of.length ? [{ op: "group", of, p: { module: n }, line: s.line }] : []; } finally { depth--; } }
    if (COPIES[n]) { const of = go(s.of, new Env(env)), all = Object.fromEntries(given.filter((g) => g.name).map((g) => [g.name!, g.v])); if (!of.length) return []; const l = COPIES[n](given.filter((g) => !g.name).map((g) => g.v), all).map((q) => q.reduceRight<Node[]>((k, c) => [{ op: c.op, of: k, p: c.p, line: s.line }], of)).map((q): Node => (q.length === 1 ? q[0] : { op: "group", of: q, p: {}, line: s.line })); return l.length ? [{ op: "group", of: l, p: {}, line: s.line, loop: true }] : []; }
    const names = ARGS[n]; if (!names) { notes.add(`there's no shape called ${n}`); return go(s.of, new Env(env)); }
    const p: Record<string, Val> = {}; let j = 0; for (const g of given) if (g.name) p[g.name] = g.v; else p[names[j++] ?? `more${j}`] = g.v; const fn = p.$fn ?? env.get("$fn"); if (fn !== undefined) p.$fn = fn; delete p.convexity; const of = s.of.length ? go(s.of, new Env(env)) : [];
    if (n === "union" || n === "render" || n === "group") return of.length ? [{ op: "group", of, p: {}, line: s.line }] : []; if (!["cube", "sphere", "cylinder", "polyhedron", "circle", "square", "polygon", "text", "holds", "place", "hole", "fillet", "chamfer", "bevel", "shell", "slot", "sweep"].includes(n) && !of.length) return []; return [{ op: n, of, p, line: s.line }];
  };
  const env = new Env(), nodes = go(prog, env, true), said = src.split("\n");
  const knobs = prog.flatMap((s): Knob[] => { if (s.t !== "set" || s.name.startsWith("$")) return []; const v = env.v.get(s.name); if (typeof v !== "number" || !Number.isFinite(v) || !(s.v.t === "val" || (s.v.t === "neg" && s.v.a.t === "val"))) return []; const line = said[s.line - 1] ?? "", after = line.slice(line.indexOf(s.name)), m = new RegExp(`^${s.name.replace(/\$/g, "\\$")}\\s*=[^;]*;\\s*//\\s*(.+)$`).exec(after); return [{ name: s.name, value: v, ...ranged(m ? m[1].trim() : ""), line: s.line }]; });
  return { nodes, knobs, notes: [...notes] };
}
