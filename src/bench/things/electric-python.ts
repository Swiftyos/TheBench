// A small Python, enough to run what the kit writes. The simulator runs the very lines that go on the chip, so the two can't drift apart.
// Numbers, words, lists, dicts, functions, if, while, for, list building and % formatting. `import` takes a module from what's given. `@micropython.viper` runs as the chip runs it, in whole 32-bit numbers that wrap round.
// No classes or try: the drivers that need those stay on the chip.

/** Whatever a Python value is over here: a number, a string, true, false, null, an array for a list or tuple, a Map for a dict, or a function. */
export type Value = any;
type Tok = { k: "num" | "name" | "str" | "op" | "nl" | "in" | "out" | "end"; v: string; n: number };
export type Node = [string, ...any[]];
type Run = (l: Value[]) => Value;
const KEY = new Set("if elif else while for in not and or def return global break continue pass True False None lambda import from class try except finally with as del raise yield assert is".split(" "));
const OPS = ["->", "@", "**=", "//=", "<<=", ">>=", "**", "//", "<<", ">>", "<=", ">=", "==", "!=", "+=", "-=", "*=", "/=", "%=", "|=", "&=", "^=", "+", "-", "*", "/", "%", "&", "|", "^", "~", "<", ">", "=", "(", ")", "[", "]", "{", "}", ",", ":", ".", ";"];
const bad = (n: number, says: string): never => { throw new Error(`Python line ${n}: ${says}`); };

function tokens(src: string): Tok[] {
  const out: Tok[] = [], deep = [0]; let i = 0, n = 1, nest = 0, fresh = true;
  while (i < src.length) {
    if (fresh && !nest) { let d = 0; while (src[i] === " ") { d++; i++; } if (src[i] === "\t") bad(n, "a tab"); if (src[i] === "\n" || src[i] === "#" || i >= src.length) { while (i < src.length && src[i] !== "\n") i++; i++; n++; continue; } if (d > deep[deep.length - 1]) { deep.push(d); out.push({ k: "in", v: "", n }); } while (d < deep[deep.length - 1]) { deep.pop(); out.push({ k: "out", v: "", n }); } if (d !== deep[deep.length - 1]) bad(n, "indented by an odd amount"); fresh = false; }
    const c = src[i]; if (c === "\n") { if (!nest) { out.push({ k: "nl", v: "", n }); fresh = true; } i++; n++; continue; } if (c === " ") { i++; continue; } if (c === "#") { while (i < src.length && src[i] !== "\n") i++; continue; }
    const num = /^(?:0x[\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/.exec(src.slice(i, i + 40)); if (num && /[\d.]/.test(c) && !(c === "." && !/\d/.test(src[i + 1] ?? ""))) { out.push({ k: "num", v: num[0], n }); i += num[0].length; continue; }
    if (/[A-Za-z_]/.test(c)) { let j = i; while (/\w/.test(src[j] ?? "")) j++; out.push({ k: KEY.has(src.slice(i, j)) ? "op" : "name", v: src.slice(i, j), n }); i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1, s = ""; while (src[j] !== c) { if (j >= src.length || src[j] === "\n") bad(n, "a string with no end"); if (src[j] === "\\") { const e = src[++j]; s += e === "n" ? "\n" : e === "t" ? "\t" : e === "x" ? String.fromCharCode(parseInt(src.slice(j + 1, (j += 2) + 1), 16)) : e; j++; } else s += src[j++]; } out.push({ k: "str", v: s, n }); i = j + 1; continue; }
    const op = OPS.find((o) => src.startsWith(o, i)); if (!op) return bad(n, `don't know "${c}"`); if ("([{".includes(op)) nest++; if (")]}".includes(op)) nest--; out.push({ k: "op", v: op, n }); i += op.length;
  }
  if (!fresh) out.push({ k: "nl", v: "", n }); while (deep.length > 1) { deep.pop(); out.push({ k: "out", v: "", n }); } out.push({ k: "end", v: "", n }); return out;
}

/** The program as a tree. */
export function parse(src: string): Node[] {
  const t = tokens(src); let p = 0; const at = (v: string) => t[p].k === "op" && t[p].v === v, eat = (v: string) => (at(v) ? (p++, true) : false), need = (v: string) => { if (!eat(v)) bad(t[p].n, `wanted "${v}" and got "${t[p].v || t[p].k}"`); }, name = (): string => (t[p].k === "name" ? t[p++].v : bad(t[p].n, `wanted a name and got "${t[p].v}"`));
  const left = (next: () => Node, ops: string[]) => (): Node => { let a = next(); while (t[p].k === "op" && ops.includes(t[p].v)) { const op = t[p++].v; a = ["bin", op, a, next()]; } return a; };
  const list = (end: string): Node[] => { const out: Node[] = []; while (!at(end)) { out.push(test()); if (!eat(",")) break; } need(end); return out; };
  function atom(): Node {
    const k = t[p++]; if (k.k === "num") return ["is", Number(k.v)]; if (k.k === "str") { let s = k.v; while (t[p].k === "str") s += t[p++].v; return ["is", s]; } if (k.k === "name") return ["name", k.v]; if (k.v === "True") return ["is", true]; if (k.v === "False") return ["is", false]; if (k.v === "None") return ["is", null];
    if (k.v === "(") { if (eat(")")) return ["list", []]; const a = test(); if (at("for")) return built(a, ")"); if (eat(",")) return ["list", [a, ...list(")")]]; need(")"); return a; }
    if (k.v === "[") { if (eat("]")) return ["list", []]; const a = test(); if (at("for")) return built(a, "]"); if (eat(",")) return ["list", [a, ...list("]")]]; need("]"); return ["list", [a]]; }
    if (k.v === "{") { const out: [Node, Node][] = []; while (!at("}")) { const a = test(); need(":"); out.push([a, test()]); if (!eat(",")) break; } need("}"); return ["dict", out]; }
    return bad(k.n, `didn't expect "${k.v || k.k}"`);
  }
  function built(a: Node, end: string): Node { need("for"); const to = targets(); need("in"); const from = or(), when = eat("if") ? or() : undefined; need(end); return ["build", a, to, from, when]; }
  function tail(): Node {
    let a = atom(); for (;;) {
      if (eat("(")) { const args: Node[] = []; let shut = false; while (!shut && !at(")")) { if (t[p].k === "name" && t[p + 1].k === "op" && t[p + 1].v === "=") { const id = t[p].v; p += 2; args.push(["named", id, test()]); } else args.push(test()); if (at("for")) { args.push(built(args.pop()!, ")")); shut = true; } else if (!eat(",")) break; } if (!shut) need(")"); a = ["call", a, args]; }
      else if (eat("[")) { const from = at(":") ? undefined : test(); if (eat(":")) { const to = at("]") || at(":") ? undefined : test(), by = eat(":") ? test() : undefined; need("]"); a = ["slice", a, from, to, by]; } else { need("]"); a = ["at", a, from]; } }
      else if (eat(".")) a = ["dot", a, name()]; else return a;
    }
  }
  const power = (): Node => { const a = tail(); return eat("**") ? ["bin", "**", a, unary()] : a; };
  function unary(): Node { for (const op of ["-", "+", "~"]) if (eat(op)) return ["un", op, unary()]; return power(); }
  const times = left(unary, ["*", "/", "//", "%"]), plus = left(times, ["+", "-"]), shift = left(plus, ["<<", ">>"]), band = left(shift, ["&"]), xor = left(band, ["^"]), bor = left(xor, ["|"]);
  function compare(): Node { const a = bor(), out: [string, Node][] = []; for (;;) { const op = t[p].k === "op" ? t[p].v : ""; if (["<", ">", "<=", ">=", "==", "!=", "in"].includes(op)) { p++; out.push([op, bor()]); } else if (op === "is") { p++; out.push([eat("not") ? "!=" : "==", bor()]); } else if (op === "not" && t[p + 1].v === "in") { p += 2; out.push(["not in", bor()]); } else break; } return out.length ? ["cmp", a, out] : a; }
  function not(): Node { return eat("not") ? ["un", "not", not()] : compare(); }
  function and(): Node { const a = not(); return at("and") ? (p++, ["and", a, and()]) : a; }
  function or(): Node { const a = and(); return at("or") ? (p++, ["or", a, or()]) : a; }
  function test(): Node { const a = or(); if (!eat("if")) return a; const c = or(); need("else"); return ["either", c, a, test()]; }
  function targets(): Node { const a = tail(); if (!at(",")) return a; const out = [a]; while (eat(",")) { if (at("in") || at("=")) break; out.push(tail()); } return ["list", out]; }
  const several = (): Node => { const a = test(); if (!at(",")) return a; const out = [a]; while (eat(",")) { if (t[p].k === "nl" || at("=")) break; out.push(test()); } return ["list", out]; };
  function block(): Node[] { need(":"); if (t[p].k !== "nl") { const s = simple(); return s; } p++; if (t[p].k !== "in") bad(t[p].n, "nothing inside"); p++; const out: Node[] = []; while (t[p].k !== "out") out.push(...statement()); p++; return out; }
  function simple(): Node[] { const out = [one()]; while (eat(";")) { if (t[p].k === "nl") break; out.push(one()); } if (t[p].k !== "nl") bad(t[p].n, `didn't expect "${t[p].v || t[p].k}"`); p++; return out; }
  function one(): Node {
    const n = t[p].n; if (eat("pass")) return ["pass"]; if (eat("import")) { const out = [name()]; while (eat(",")) out.push(name()); return ["import", null, out, n]; } if (eat("from")) { const from = name(); need("import"); const out = [name()]; while (eat(",")) out.push(name()); return ["import", from, out, n]; } if (eat("break")) return ["break"]; if (eat("continue")) return ["continue"]; if (eat("return")) return ["return", t[p].k === "nl" || at(";") ? ["is", null] : several()]; if (eat("global")) { const out = [name()]; while (eat(",")) out.push(name()); return ["global", out]; }
    const a = several(), op = t[p].k === "op" ? t[p].v : ""; if (/^(\+|-|\*\*?|\/\/?|%|\||&|\^|<<|>>)=$/.test(op)) { p++; return ["aug", op.slice(0, -1), a, several(), n]; } if (op !== "=") return ["do", a, n]; const to = [a]; let v = a; while (eat("=")) { v = several(); to.push(v); } to.pop(); return ["set", to, v, n];
  }
  function statement(): Node[] {
    if (eat("if")) { const ways: [Node, Node[]][] = [[test(), block()]]; let other: Node[] = []; for (;;) { if (eat("elif")) ways.push([test(), block()]); else if (eat("else")) { other = block(); break; } else break; } return [["if", ways, other]]; }
    if (eat("while")) return [["while", test(), block()]]; if (eat("for")) { const to = targets(); need("in"); return [["for", to, several(), block()]]; }
    if (eat("@")) { const n = t[p].n, by = tail(); if (t[p].k !== "nl") bad(n, "only a name goes after @"); p++; if (!at("def")) bad(n, "nothing to put that on"); const [d] = statement(); d[6] = by; return [d]; }
    if (eat("def")) { const n = t[p].n, id = name(), args: string[] = [], usual: (Node | undefined)[] = [], kinds: string[] = []; need("("); while (!at(")")) { args.push(name()); kinds.push(eat(":") ? name() : ""); usual.push(eat("=") ? test() : undefined); if (!eat(",")) break; } need(")"); if (eat("->")) name(); return [["def", id, args, usual, block(), { n, kinds }]]; }
    return simple();
  }
  const out: Node[] = []; while (t[p].k !== "end") out.push(...statement()); return out;
}

const STOP = 1, NEXT = 2, BACK = 3;

// ---- how Python does its sums ----
export const yes = (v: Value): boolean => !(v === null || v === undefined || v === false || v === 0 || v === "" || (Array.isArray(v) && !v.length) || (v instanceof Map && !v.size));
const same = (a: Value, b: Value): boolean => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : typeof a === "boolean" || typeof b === "boolean" ? Number(a) === Number(b) && a !== null && b !== null : (a ?? null) === (b ?? null));
const mod = (a: number, b: number) => { if (!b) throw new Error("divided by nothing"); const r = a % b; return r && r < 0 !== b < 0 ? r + b : r; };
/** So many decimals. An exact half goes to the even side, as it does in Python; JavaScript sends it up. */
const fixed = (x: number, dp: number): string => { const v = Math.abs(x), long = v.toFixed(Math.min(100, dp + 50)), at = long.length - 50; return dp <= 50 && /^50*$/.test(long.slice(at)) && Number(long.slice(0, at).replace(/\.$/, "").at(-1)) % 2 === 0 ? long.slice(0, at).replace(/\.$/, "") : v.toFixed(dp); };
export const round = (x: number, n = 0): number => (x < 0 ? -1 : 1) * Number(fixed(x, n));
export const show = (v: Value): string => (v === true ? "True" : v === false ? "False" : v === null || v === undefined ? "None" : Array.isArray(v) ? `[${v.map(show).join(", ")}]` : String(v));
/** "%05.1f" and the rest of it. */
export function format(s: string, args: Value[]): string {
  let i = 0; return s.replace(/%([-+0 ]*)(\d*)(?:\.(\d+))?([difsxX%])/g, (_, flags: string, wide: string, dp: string | undefined, k: string) => { if (k === "%") return "%"; if (i >= args.length) throw new Error("not enough values to fill the words in"); const v = args[i++]; let out = k === "s" ? show(v) : k === "f" ? fixed(Number(v), dp === undefined ? 6 : Number(dp)) : /x/i.test(k) ? Math.trunc(Number(v)).toString(16) : String(Math.abs(Math.trunc(Number(v)))); if (k === "X") out = out.toUpperCase(); const sign = /[dif]/.test(k) ? (Number(v) < 0 ? "-" : flags.includes("+") ? "+" : "") : ""; const w = Number(wide || 0); return flags.includes("-") ? (sign + out).padEnd(w) : flags.includes("0") && k !== "s" ? sign + out.padStart(w - sign.length, "0") : (sign + out).padStart(w); });
}
const BIN: Record<string, (a: Value, b: Value) => Value> = {
  "+": (a, b) => (Array.isArray(a) ? [...a, ...b] : typeof a === "string" && typeof b !== "string" ? bad(0, `added ${show(b)} to words`) : (a === true || a === false ? Number(a) : a) + (b === true || b === false ? Number(b) : b)), "-": (a, b) => a - b, "*": (a, b) => (Array.isArray(a) ? Array.from({ length: Math.max(0, b) }, () => a).flat(1) : typeof a === "string" ? a.repeat(Math.max(0, b)) : typeof b === "string" ? b.repeat(Math.max(0, a)) : a * b),
  "/": (a, b) => { if (!Number(b)) throw new Error("divided by nothing"); return a / b; }, "//": (a, b) => { const m = mod(a, b), d = (a - m) / b, f = Math.floor(d); return d - f > 0.5 ? f + 1 : f; }, "%": (a, b) => (typeof a === "string" ? format(a, Array.isArray(b) ? b : [b]) : mod(Number(a), Number(b))), "**": (a, b) => a ** b, "&": (a, b) => a & b, "|": (a, b) => a | b, "^": (a, b) => a ^ b, "<<": (a, b) => a << b, ">>": (a, b) => a >> b,
};
const has = (b: Value, a: Value): boolean => (typeof b === "string" ? b.includes(a) : b instanceof Map ? b.has(a) : (b as Value[]).some((x) => same(x, a)));
const CMP: Record<string, (a: Value, b: Value) => boolean> = { "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b, "==": same, "!=": (a, b) => !same(a, b), in: (a, b) => has(b, a), "not in": (a, b) => !has(b, a) };
const each = (v: Value): Value[] => (Array.isArray(v) ? v : ArrayBuffer.isView(v) ? [...(v as Uint8Array)] : typeof v === "string" ? [...v] : v instanceof Map ? [...v.keys()] : (() => { throw new Error(`can't go through ${show(v)}`); })());
const spot = (v: Value, i: number) => { const n = v.length, k = i < 0 ? i + n : i; if (!(k >= 0 && k < n)) throw new Error(`asked for number ${i} of ${n}`); return k; };
const METHODS: Record<string, (me: Value, ...a: Value[]) => Value> = {
  append: (l, x) => { l.push(x); return null; }, pop: (l, i) => (l instanceof Map ? (() => { const v = l.get(i); l.delete(i); return v; })() : l.splice(i === undefined ? l.length - 1 : spot(l, i), 1)[0]), clear: (l) => { if (l instanceof Map) l.clear(); else l.length = 0; return null; }, insert: (l, i, x) => { l.splice(i, 0, x); return null; }, index: (l, x) => { const i = (l as Value[]).findIndex((y) => same(x, y)); if (i < 0) throw new Error(`${show(x)} isn't in the list`); return i; }, count: (l, x) => each(l).filter((y) => same(x, y)).length,
  get: (d, k, o = null) => (d.has(k) ? d.get(k) : o), keys: (d) => [...d.keys()], values: (d) => [...d.values()], items: (d) => [...d.entries()], join: (s, l) => (l as string[]).join(s), split: (s, by) => (by === undefined ? s.trim().split(/\s+/) : s.split(by)), upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(), strip: (s) => s.trim(), startswith: (s, x) => s.startsWith(x), endswith: (s, x) => s.endsWith(x), replace: (s, a, b) => s.split(a).join(b),
};
const least = (up: number) => (...a: Value[]) => { const l = a.length === 1 ? each(a[0]) : a; if (!l.length) throw new Error("nothing to pick from"); return l.reduce((x, y) => (up * (y - x) > 0 ? y : x)); };
const BUILT: Record<string, Value> = {
  abs: Math.abs, min: least(-1), max: least(1), len: (v: Value) => (v instanceof Map ? v.size : v.length), sum: (v: Value) => each(v).reduce((a, b) => a + Number(b), 0), round, int: (v: Value) => { const n = typeof v === "string" ? parseInt(v, 10) : Math.trunc(Number(v)); if (!Number.isFinite(n)) throw new Error(`${show(v)} isn't a number`); return n + 0; }, float: Number, bool: yes, str: show, list: (v: Value) => (v === undefined ? [] : [...each(v)]), tuple: (v: Value) => [...each(v)], dict: () => new Map(), sorted: (v: Value) => [...each(v)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), reversed: (v: Value) => [...each(v)].reverse(),
  range: (a: number, b?: number, by = 1) => { const [x, y] = b === undefined ? [0, a] : [a, b], out: number[] = []; for (let i = x; by > 0 ? i < y : i > y; i += by) out.push(i); return out; }, enumerate: (v: Value) => each(v).map((x, i) => [i, x]), zip: (a: Value, b: Value) => each(a).slice(0, each(b).length).map((x, i) => [x, each(b)[i]]), divmod: (a: number, b: number) => [BIN["//"](a, b), mod(a, b)], ord: (s: string) => s.charCodeAt(0), chr: (n: number) => String.fromCharCode(n), print: () => null, all: (v: Value) => each(v).every(yes), any: (v: Value) => each(v).some(yes),
  math: { pi: Math.PI, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, sqrt: Math.sqrt, exp: Math.exp, log: Math.log, log10: Math.log10, floor: Math.floor, ceil: Math.ceil, pow: Math.pow, fabs: Math.abs },
};

// ---- the fast part: what the chip turns into its own instructions ----
type Quick = (l: Int32Array, p: Int32Array[]) => number;
/** A function under `@micropython.viper`: whole numbers of 32 bits that wrap round, and pointers into lists of them. It refuses whatever the chip would refuse, so a program that runs here isn't stopped there. */
function viper(d: Node): (...a: Value[]) => number | null {
  const [, id, args, usual, inside] = d as [string, string, string[], (Node | undefined)[], Node[]], { n, kinds } = d[5] as { n: number; kinds: string[] }, no = (says: string): never => bad(n, `${id}: the fast part ${says}`);
  if (args.length > 4) no("takes four things at most"); if (usual.some(Boolean)) no("can't have usual values");
  const nums = new Map<string, number>(), lists = new Map<string, number>(); args.forEach((a, i) => { if (kinds[i] === "int") nums.set(a, nums.size); else if (kinds[i] === "ptr32") lists.set(a, lists.size); else no(`needs to know what ${a} is: int or ptr32`); });
  const whole = (n: Node): number | undefined => { const v = n[0] === "is" ? n[1] : n[0] === "un" && n[1] === "-" && n[2][0] === "is" ? -n[2][1] : undefined; if (v === undefined) return undefined; if (!Number.isInteger(v) || Math.abs(v) >= 2 ** 30) no(`only knows whole numbers under 2 to the 30, not ${show(v)}`); return v; };
  const DO: Record<string, (a: Quick, b: Quick) => Quick> = {
    "+": (a, b) => (l, p) => (a(l, p) + b(l, p)) | 0, "-": (a, b) => (l, p) => (a(l, p) - b(l, p)) | 0, "*": (a, b) => (l, p) => Math.imul(a(l, p), b(l, p)), "&": (a, b) => (l, p) => a(l, p) & b(l, p), "|": (a, b) => (l, p) => a(l, p) | b(l, p), "^": (a, b) => (l, p) => a(l, p) ^ b(l, p), "<<": (a, b) => (l, p) => a(l, p) << b(l, p), ">>": (a, b) => (l, p) => a(l, p) >> b(l, p),
    "<": (a, b) => (l, p) => (a(l, p) < b(l, p) ? 1 : 0), ">": (a, b) => (l, p) => (a(l, p) > b(l, p) ? 1 : 0), "<=": (a, b) => (l, p) => (a(l, p) <= b(l, p) ? 1 : 0), ">=": (a, b) => (l, p) => (a(l, p) >= b(l, p) ? 1 : 0), "==": (a, b) => (l, p) => (a(l, p) === b(l, p) ? 1 : 0), "!=": (a, b) => (l, p) => (a(l, p) !== b(l, p) ? 1 : 0) };
  const op = (k: string, a: Node, b: Node): Quick => { const go = DO[k] ?? no(`has no ${k}`); if (k === "<<" || k === ">>") { const by = whole(b); if (by === undefined || by < 0 || by > 31) no("shifts by a number from 0 to 31"); } return go(num(a), num(b)); };
  const list = (n: Node): number => (n[0] === "name" ? lists.get(n[1]) : undefined) ?? no("can only look in a ptr32");
  const num = (n: Node): Quick => {
    const v = whole(n); if (v !== undefined) return () => v;
    if (n[0] === "name") { const i = nums.get(n[1]); if (i === undefined) no(lists.has(n[1]) ? `can't do sums with ${n[1]}, a ptr32` : `doesn't know ${n[1]}`); return (l) => l[i!]; }
    if (n[0] === "bin") return op(n[1], n[2], n[3]); if (n[0] === "cmp" && n[2].length === 1) return op(n[2][0][0], n[1], n[2][0][1]);
    if (n[0] === "at") { const from = list(n[1]), i = num(n[2]); return (l, p) => { const o = p[from], k = i(l, p); if (!(k >= 0 && k < o.length)) throw new Error(`${id} looked in place ${k} of ${o.length}`); return o[k]; }; }
    if (n[0] === "and") { const a = num(n[1]), b = num(n[2]); return (l, p) => (a(l, p) ? b(l, p) : 0); } if (n[0] === "or") { const a = num(n[1]), b = num(n[2]); return (l, p) => a(l, p) || b(l, p); }
    return no(`can't do "${n[0]}"`);
  };
  const into = (n: Node): ((l: Int32Array, p: Int32Array[], v: number) => void) => { if (n[0] === "name") { if (lists.has(n[1])) no(`can't change what ${n[1]} is`); if (!nums.has(n[1])) nums.set(n[1], nums.size); const i = nums.get(n[1])!; return (l, _, v) => { l[i] = v; }; } if (n[0] === "at") { const to = list(n[1]), i = num(n[2]); return (l, p, v) => { const o = p[to], k = i(l, p); if (!(k >= 0 && k < o.length)) throw new Error(`${id} wrote in place ${k} of ${o.length}`); o[k] = v; }; } return no("sets one thing at a time"); };
  const body = (b: Node[]): Quick => { const l = b.map(line); return (x, p) => { for (let i = 0; i < l.length; i++) { const r = l[i](x, p); if (r) return r; } return 0; }; };
  const line = (n: Node): Quick => {
    switch (n[0]) {
      case "pass": return () => 0; case "break": return () => STOP; case "continue": return () => NEXT; case "return": { if (n[1][0] === "is" && n[1][1] === null) return () => BACK; const v = num(n[1]); return (l, p) => { l[l.length - 1] = v(l, p); return BACK; }; }
      case "set": { if (n[1].length > 1) no("sets one thing at a time"); const v = num(n[2]), to = into(n[1][0]); return (l, p) => { to(l, p, v(l, p)); return 0; }; }
      case "aug": { const v = op(n[1], n[2], n[3]), to = into(n[2]); return (l, p) => { to(l, p, v(l, p)); return 0; }; }
      case "if": { const l = (n[1] as [Node, Node[]][]).map(([c, b]) => [num(c), body(b)] as const), other = body(n[2]); return (x, p) => { for (const [c, b] of l) if (c(x, p)) return b(x, p); return other(x, p); }; }
      case "while": { const c = num(n[1]), b = body(n[2]); return (l, p) => { for (let i = 0; c(l, p); i++) { if (i > 1e6) throw new Error("goes round for ever"); const r = b(l, p); if (r === STOP) break; if (r === BACK) return r; } return 0; }; }
    } return no(`can't do "${n[0]}"`);
  };
  const go = body(inside), size = nums.size;
  return (...a) => {
    if (a.length !== args.length) throw new Error(`${id} takes ${args.length} and got ${a.length}`); const l = new Int32Array(size + 1), p: Int32Array[] = [];
    args.forEach((x, i) => { if (kinds[i] === "int") { if (!Number.isInteger(a[i])) throw new Error(`${id} wants a whole number for ${x}`); l[nums.get(x)!] = a[i]; } else { if (!ArrayBuffer.isView(a[i])) throw new Error(`${id} wants a list of numbers for ${x}`); p[lists.get(x)!] = new Int32Array(a[i].buffer, a[i].byteOffset, a[i].byteLength >> 2); } });
    return go(l, p) === BACK ? l[size] : null;
  };
}

// ---- turning it into something that runs ----
type Scope = { slot: Map<string, number> } | null;
/** Every name a function gives a value to is its own, unless it says `global`. */
function owned(body: Node[], out: string[] = [], global = new Set<string>()): { own: string[]; global: Set<string> } {
  const to = (n: Node) => { if (n[0] === "name") out.push(n[1]); else if (n[0] === "list") (n[1] as Node[]).forEach(to); }, inside = (n: any) => { if (!Array.isArray(n)) return; if (n[0] === "build") to(n[2]); n.forEach(inside); };
  for (const s of body) { if (s[0] === "global") (s[1] as string[]).forEach((x) => global.add(x)); else if (s[0] === "set") (s[1] as Node[]).forEach(to); else if (s[0] === "aug") to(s[2]); else if (s[0] === "for") { to(s[1]); owned(s[3], out, global); } else if (s[0] === "while") owned(s[2], out, global); else if (s[0] === "if") { for (const [, b] of s[1]) owned(b, out, global); owned(s[2], out, global); } if (s[0] !== "def") inside(s); }
  return { own: out, global };
}
/** Something ready to run, with its own names. */
export type Program = { get(name: string): Value; set(name: string, v: Value): void; has(name: string): boolean; call(name: string, ...args: Value[]): Value };
/** Reads the program and runs it down to the end once. `given` is what the chip's own drivers would supply: lights, sounds, screens. */
export function python(src: string, given: Record<string, Value> = {}, /** Where to keep its names. Somebody who holds this can still ask them after a program that never ends has been stopped. */ names: Record<string, Value> = Object.create(null), /** Modules the program only has once it has imported them, as on the chip. Leave it out and every module is there from the start. */ shelf?: Record<string, Value>): Program {
  const g: Record<string, Value> = Object.assign(names, BUILT, given), tree = parse(src); if (shelf) delete g.math;
  const box = (id: string): Value => (shelf ? shelf[id] ?? (id === "math" ? BUILT.math : undefined) : g[id]);
  const expr = (n: Node, s: Scope): Run => {
    switch (n[0]) {
      case "is": { const v = n[1]; return () => v; }
      case "name": { const id = n[1] as string, i = s?.slot.get(id); if (i !== undefined) return (l) => { const v = l[i]; if (v === undefined) throw new Error(`${id} has no value yet`); return v; }; return () => { const v = g[id]; if (v === undefined) throw new Error(`there's nothing called ${id}`); return v; }; }
      case "list": { const l = (n[1] as Node[]).map((x) => expr(x, s)); return (f) => l.map((x) => x(f)); }
      case "dict": { const l = (n[1] as [Node, Node][]).map(([a, b]) => [expr(a, s), expr(b, s)] as const); return (f) => new Map(l.map(([a, b]) => [a(f), b(f)])); }
      case "bin": { const op = BIN[n[1]], a = expr(n[2], s), b = expr(n[3], s); return (f) => op(a(f), b(f)); }
      case "un": { const a = expr(n[2], s); return n[1] === "-" ? (f) => -a(f) : n[1] === "not" ? (f) => !yes(a(f)) : n[1] === "~" ? (f) => ~a(f) : (f) => +a(f); }
      case "cmp": { const a = expr(n[1], s), l = (n[2] as [string, Node][]).map(([op, b]) => [CMP[op], expr(b, s)] as const); return (f) => { let x = a(f); for (const [op, b] of l) { const y = b(f); if (!op(x, y)) return false; x = y; } return true; }; }
      case "and": { const a = expr(n[1], s), b = expr(n[2], s); return (f) => { const v = a(f); return yes(v) ? b(f) : v; }; }
      case "or": { const a = expr(n[1], s), b = expr(n[2], s); return (f) => { const v = a(f); return yes(v) ? v : b(f); }; }
      case "either": { const c = expr(n[1], s), a = expr(n[2], s), b = expr(n[3], s); return (f) => (yes(c(f)) ? a(f) : b(f)); }
      case "at": { const a = expr(n[1], s), i = expr(n[2], s); return (f) => { const o = a(f), k = i(f); if (o instanceof Map) { if (!o.has(k)) throw new Error(`there's no ${show(k)} in it`); return o.get(k); } return o[spot(o, k)]; }; }
      case "slice": { const a = expr(n[1], s), [x, y, z] = [n[2], n[3], n[4]].map((q) => (q ? expr(q, s) : undefined)); return (f) => { const o = a(f), by = z?.(f) ?? 1; if (by === -1 && !x && !y) return typeof o === "string" ? [...o].reverse().join("") : [...o].reverse(); const out = o.slice(x?.(f) ?? 0, y?.(f) ?? undefined); return by === 1 ? out : (out as Value[]).filter((_: Value, i: number) => i % by === 0); }; }
      case "dot": { const a = expr(n[1], s), id = n[2] as string; return (f) => { const o = a(f); if (o && (typeof o === "object" || typeof o === "function") && !Array.isArray(o) && !(o instanceof Map) && id in o) return o[id]; const m = METHODS[id]; if (!m) throw new Error(`doesn't know .${id}`); return (...args: Value[]) => m(o, ...args); }; }
      case "call": {
        const fn = expr(n[1], s), said = (n[2] as Node[]).filter((x) => x[0] === "named").map((x) => [x[1] as string, expr(x[2], s)] as const), args = (n[2] as Node[]).filter((x) => x[0] !== "named").map((x) => expr(x, s));
        // Named values go to their own places in a function written here. One that was given gets them last, all together.
        if (said.length) return (f) => { const go = fn(f), a = args.map((x) => x(f)); if (typeof go !== "function") throw new Error(`${n[1][1]} isn't a function`); if (!go.args) a.push(Object.fromEntries(said.map(([id, x]) => [id, x(f)]))); else for (const [id, x] of said) { const i = go.args.indexOf(id); if (i < 0) throw new Error(`there's no ${id} to give it`); a[i] = x(f); } const v = go(...a); return v === undefined ? null : v; };
        return (f) => { const go = fn(f); if (typeof go !== "function") throw new Error(`${n[1][1]} isn't a function`); const v = go(...args.map((x) => x(f))); return v === undefined ? null : v; }; }
      case "build": { const a = expr(n[1], s), to = into(n[2], s), from = expr(n[3], s), when = n[4] ? expr(n[4], s) : undefined; return (f) => { const out: Value[] = []; for (const x of each(from(f))) { to(f, x); if (!when || yes(when(f))) out.push(a(f)); } return out; }; }
    } throw new Error(`can't work out ${n[0]}`);
  };
  const into = (n: Node, s: Scope): ((l: Value[], v: Value) => void) => {
    if (n[0] === "name") { const id = n[1] as string, i = s?.slot.get(id); return i !== undefined ? (l, v) => { l[i] = v; } : (_, v) => { g[id] = v; }; }
    if (n[0] === "list") { const l = (n[1] as Node[]).map((x) => into(x, s)); return (f, v) => { const w = each(v); if (w.length !== l.length) throw new Error(`${w.length} values for ${l.length} names`); l.forEach((x, i) => x(f, w[i])); }; }
    if (n[0] === "at") { const a = expr(n[1], s), i = expr(n[2], s); return (f, v) => { const o = a(f), k = i(f); if (o instanceof Map) o.set(k, v); else o[spot(o, k)] = v; }; } throw new Error("can't put a value there");
  };
  const body = (list: Node[], s: Scope): Run => { const l = list.map((x) => line(x, s)); return l.length === 1 ? l[0] : (f) => { for (const x of l) { const r = x(f); if (r) return r; } return 0; }; };
  const told = (n: number | undefined, go: Run): Run => (n === undefined ? go : (f) => { try { return go(f); } catch (e) { const m = e instanceof Error ? e.message : String(e); throw m.startsWith("Python line") && !m.startsWith("Python line 0") ? e : new Error(`Python line ${n}: ${m.replace(/^Python line 0: /, "")}`); } });
  const line = (n: Node, s: Scope): Run => {
    switch (n[0]) {
      case "pass": case "global": return () => 0; case "break": return () => STOP; case "continue": return () => NEXT;
      case "do": { const e = expr(n[1], s); return told(n[2], (f) => { e(f); return 0; }); }
      case "return": { const e = expr(n[1], s); return (f) => { f[0] = e(f); return BACK; }; }
      case "set": { const to = (n[1] as Node[]).map((x) => into(x, s)), v = expr(n[2], s); return told(n[3], (f) => { const x = v(f); for (const q of to) q(f, x); return 0; }); }
      case "aug": { const op = BIN[n[1]], was = expr(n[2], s), to = into(n[2], s), v = expr(n[3], s); return told(n[4], (f) => { to(f, op(was(f), v(f))); return 0; }); }
      case "if": { const l = (n[1] as [Node, Node[]][]).map(([c, b]) => [expr(c, s), body(b, s)] as const), other = body(n[2], s); return (f) => { for (const [c, b] of l) if (yes(c(f))) return b(f); return other(f); }; }
      case "while": { const c = expr(n[1], s), b = body(n[2], s); return (f) => { for (let i = 0; yes(c(f)); i++) { if (i > 1e6) throw new Error("goes round for ever"); const r = b(f); if (r === STOP) break; if (r === BACK) return r; } return 0; }; }
      case "for": { const to = into(n[1], s), from = expr(n[2], s), b = body(n[3], s); return (f) => { for (const x of each(from(f))) { to(f, x); const r = b(f); if (r === STOP) break; if (r === BACK) return r; } return 0; }; }
      case "import": { const [, from, ids] = n as [string, string | null, string[]]; return told(n[3], () => { for (const id of ids) { const v = from ? (box(from) as Record<string, Value> | undefined)?.[id] : box(id); if (v === undefined) throw new Error(from ? `can't get ${id} from ${from}` : `there's no ${id} to import`); g[id] = v; } return 0; }); }
      case "def": {
        const by = n[6] as Node | undefined, how = by ? expr(by, null) : undefined, fast = by && by[0] === "dot" && by[2] === "viper", dressed = (go: Value) => (how ? (how([]) as (x: Value) => Value)(go) : go);
        if (fast) { const go = viper(n), put = into(["name", n[1]], s); return (f) => { put(f, dressed(go)); return 0; }; }
        const [, id, args, usual, inside] = n as [string, string, string[], (Node | undefined)[], Node[]], { own, global } = owned(inside), slot = new Map<string, number>(); for (const x of [...args, ...own]) if (!global.has(x) && !slot.has(x)) slot.set(x, slot.size + 1); const scope: Scope = { slot }, go = body(inside, scope), extra = usual.map((u) => (u ? expr(u, s) : undefined)), put = into(["name", id], s);
        return (f) => { const def = extra.map((u) => u?.(f)); const made = (...a: Value[]) => { if (a.length > args.length) throw new Error(`${id} takes ${args.length} and got ${a.length}`); const l: Value[] = new Array(slot.size + 1); l[0] = null; for (let i = 0; i < args.length; i++) { const v = i < a.length ? a[i] : def[i]; if (v === undefined) throw new Error(`${id} needs ${args[i]}`); l[i + 1] = v; } go(l); return l[0]; }; made.args = args; put(f, dressed(made)); return 0; };
      }
    } throw new Error(`can't do ${n[0]}`);
  };
  body(tree, null)([]); return { get: (id) => g[id], set: (id, v) => { g[id] = v; }, has: (id) => g[id] !== undefined, call: (id, ...args) => g[id](...args) };
}
