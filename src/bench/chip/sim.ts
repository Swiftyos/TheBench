// Runs a described chip, one clock tick at a time. The description is flattened into one long list of sums and written out as WebAssembly, because a picture needs 420,000 ticks.
import { ones, type Bits, type Mod, type Net, type Op, type Step, type Use } from "./hdl";

export type FOp = Exclude<Op, "net"> | "reg";
/** One sum in the finished chip. For a register, v is its place in the list. */
export type F = { id: number; op: FOp; w: number; a: F[]; v: number };
export type Reg = { name: string; w: number; first: number; /** Set from outside, not by the chip. */ host?: boolean };
export type Store = { name: string; w: number; depth: number; lane: number; data?: ArrayLike<number>; huge?: boolean };
export type Do = { set: number; v: F } | { when: F; yes: Do[]; no: Do[] } | { on: F; arms: { at: number; steps: Do[] }[]; other: Do[] } | { store: number; at: F; v: F; lanes?: F } | { load: number; at: F; to: number };
export type Flat = { nodes: F[]; regs: Reg[]; mems: Store[]; steps: Do[]; /** Every named wire and register, by its full path. */ names: Map<string, F>; outs: F[] };

const wrap = (v: number, w: number) => { const m = 2 ** w, r = v % m; return r < 0 ? r + m : r; };
const signed = (v: number, w: number) => (v >= 2 ** (w - 1) ? v - 2 ** w : v);
/** Every operator in plain arithmetic, on whole numbers from 0 up. The WebAssembly is checked against this. */
export function work(op: FOp, w: number, x: number[], ws: number[], v: number): number {
  const [a, b, c] = x;
  switch (op) {
    case "num": return v;
    case "not": return ones(w) - a;
    case "and": return (a & b) >>> 0; case "or": return (a | b) >>> 0; case "xor": return (a ^ b) >>> 0;
    case "add": return wrap(a + b, w); case "sub": return wrap(a - b, w);
    case "mul": return a * b; case "muls": return wrap(signed(a, ws[0]) * signed(b, ws[1]), w);
    case "eq": return +(a === b); case "ne": return +(a !== b); case "lt": return +(a < b); case "lts": return +(signed(a, ws[0]) < signed(b, ws[1]));
    case "shl": return wrap(a * 2 ** b, w); case "shr": return Math.floor(a / 2 ** b); case "sar": return wrap(Math.floor(signed(a, w) / 2 ** b), w);
    case "mux": return a ? b : c;
    case "cat": return x.reduce((s, y, i) => s * 2 ** ws[i] + y, 0);
    case "part": return wrap(Math.floor(a / 2 ** v), w);
    case "sx": return wrap(signed(a, ws[0]), w);
    case "any": return +(a !== 0); case "all": return +(a === ones(ws[0])); case "odd": { let n = 0; for (let y = a; y; y = Math.floor(y / 2)) n ^= y % 2; return n; }
    default: throw new Error("no value for " + op);
  }
}

/** Takes the modules apart into one flat chip, dropping sums whose answer never changes and doing equal sums once. */
export function flatten(top: Mod): Flat {
  const nodes: F[] = [], seen = new Map<string, F>(), regs: Reg[] = [], mems: Store[] = [], steps: Do[] = [], names = new Map<string, F>();
  const raw = (op: FOp, w: number, a: F[], v = 0): F => { const key = `${op} ${w} ${v} ${a.map((x) => x.id).join(" ")}`, old = seen.get(key); if (old) return old; const f = { id: nodes.length, op, w, a, v }; nodes.push(f); seen.set(key, f); return f; };
  const k = (v: number, w: number) => raw("num", w, [], v), is = (f: F, v: number) => f.op === "num" && f.v === v;
  const mk = (op: FOp, w: number, a: F[], v = 0): F => {
    if (op !== "reg" && a.length && a.every((x) => x.op === "num")) return k(work(op, w, a.map((x) => x.v), a.map((x) => x.w), v), w);
    if (["and", "or", "xor", "add", "eq", "ne", "mul", "muls"].includes(op) && (a[0].op === "num" || (a[1].op !== "num" && a[0].id > a[1].id))) a = [a[1], a[0]];
    const [x, y, z] = a, full = x ? ones(x.w) : 0;
    switch (op) {
      case "not": if (x.op === "not") return x.a[0]; if (x.op === "eq") return raw("ne", 1, x.a); if (x.op === "ne") return raw("eq", 1, x.a); break;
      case "and": if (x === y || is(y, full)) return x; if (is(y, 0)) return y; break;
      case "or": if (x === y || is(y, 0)) return x; if (is(y, full)) return y; break;
      case "xor": if (x === y) return k(0, w); if (is(y, 0)) return x; if (is(y, full)) return mk("not", w, [x]); break;
      case "add": case "shl": case "shr": case "sar": if (is(y, 0)) return x; break;
      case "sub": if (is(y, 0)) return x; if (x === y) return k(0, w); break;
      case "mul": case "muls": if (is(y, 0)) return k(0, w); break;
      case "eq": case "ne": if (x === y) return k(+(op === "eq"), 1); if (x.w === 1 && y.op === "num") return !!y.v === (op === "eq") ? x : mk("not", 1, [x]); break;
      case "lt": case "lts": if (x === y || (op === "lt" && is(y, 0))) return k(0, 1); break;
      case "mux": if (x.op === "num") return x.v ? y : z; if (y === z) return y; if (x.op === "not") return mk("mux", w, [x.a[0], z, y]); if (w === 1) { if (is(y, 1)) return mk("or", 1, [x, z]); if (is(z, 0)) return mk("and", 1, [x, y]); if (is(y, 0)) return mk("and", 1, [mk("not", 1, [x]), z]); if (is(z, 1)) return mk("or", 1, [mk("not", 1, [x]), y]); } break;
      case "part": {
        if (!v && w === x.w) return x; if (x.op === "part") return mk("part", w, x.a, v + x.v); if (x.op === "sx" && v + w <= x.a[0].w) return mk("part", w, x.a, v);
        if (x.op === "cat") { let lo = x.w; for (const p of x.a) { lo -= p.w; if (v >= lo && v + w <= lo + p.w) return mk("part", w, [p], v - lo); } } break;
      }
      case "cat": {
        const out: F[] = []; for (const p of a.flatMap((q) => (q.op === "cat" ? q.a : [q]))) { const l = out.at(-1); if (l?.op === "num" && p.op === "num") out[out.length - 1] = k(l.v * 2 ** p.w + p.v, l.w + p.w); else if (l?.op === "part" && p.op === "part" && l.a[0] === p.a[0] && l.v === p.v + p.w) out[out.length - 1] = mk("part", l.w + p.w, p.a, p.v); else out.push(p); }
        if (out.length === 1) return out[0]; a = out; break;
      }
      case "sx": if (w === x.w) return x; break;
      case "any": case "all": case "odd": if (w === x.w) return x; if (op !== "all" && x.op === "cat" && is(x.a[0], 0)) return mk(op, 1, [mk("cat", x.w - x.a[0].w, x.a.slice(1))]); break;
    }
    return raw(op, w, a, v);
  };
  type Env = { mod: Mod; path: string; ins: (n: Net) => F; of(b: Bits): F; subs: Map<Use, Env>; mem: Map<string, number>; reg: Map<Net, F> };
  const busy: string[] = [];
  const open = (mod: Mod, path: string, ins: (n: Net) => F): Env => {
    const memo = new Map<Bits, F>(), subs = new Map<Use, Env>(), reg = new Map<Net, F>(), mem = new Map<string, number>(), wires = new Map<Net, F>();
    const wire = (n: Net, from: () => F): F => { const old = wires.get(n); if (old) return old; const name = path + n.name; if (busy.includes(name)) throw new Error(`This goes round in a circle without a register: ${[...busy.slice(busy.indexOf(name)), name].join(" > ")}`); busy.push(name); const f = from(); busy.pop(); wires.set(n, f); return f; };
    const of = (b: Bits): F => {
      const old = memo.get(b); if (old) return old; const n = b.net; let f: F;
      if (n) f = n.kind === "reg" ? reg.get(n)! : wire(n, () => { if (n.kind === "in") return ins(n); if (n.kind === "tie") { const u = mod.uses.find((x) => Object.values(x.outs).includes(n))!, port = Object.keys(u.outs).find((p) => u.outs[p] === n)!; return subs.get(u)!.of(u.mod.nets.find((x) => x.kind === "out" && x.name === port)!.bits!); } return of(n.from!); });
      else f = b.op === "num" ? k(b.v, b.w) : mk(b.op as FOp, b.w, b.a.map(of), b.v);
      memo.set(b, f); return f;
    };
    const env: Env = { mod, path, ins, of, subs, mem, reg };
    for (const n of mod.nets) if (n.kind === "reg") { reg.set(n, mk("reg", n.w, [], regs.length)); regs.push({ name: path + n.name, w: n.w, first: n.first ?? 0 }); }
    for (const x of mod.mems) { mem.set(x.name, mems.length); mems.push({ name: path + x.name, w: x.w, depth: x.depth, lane: x.lane ?? x.w, data: x.data, huge: x.huge }); }
    for (const u of mod.uses) subs.set(u, open(u.mod, path + u.name + ".", (n) => of(u.ins[n.name])));
    return env;
  };
  const root = open(top, "", (n) => mk("reg", n.w, [], (regs.push({ name: n.name, w: n.w, first: 0, host: true }), regs.length - 1)));
  const flat = (e: Env, list: Step[]): Do[] => list.flatMap((s): Do[] => {
    if ("set" in s) return [{ set: e.reg.get(s.set)!.v, v: e.of(s.v) }];
    if ("when" in s) { const when = e.of(s.when); return when.op === "num" ? flat(e, when.v ? s.yes : s.no) : [{ when, yes: flat(e, s.yes), no: flat(e, s.no) }]; }
    if ("on" in s) return [{ on: e.of(s.on), arms: s.arms.map((a) => ({ at: a.at, steps: flat(e, a.steps) })), other: flat(e, s.other) }];
    return "store" in s ? [{ store: e.mem.get(s.store.name)!, at: e.of(s.at), v: e.of(s.v), lanes: s.lanes && e.of(s.lanes) }] : [{ load: e.mem.get(s.load.name)!, at: e.of(s.at), to: e.reg.get(s.to)!.v }];
  });
  const walk = (e: Env) => { for (const b of e.mod.blocks) steps.push(...flat(e, b.steps)); for (const n of e.mod.nets) names.set(e.path + n.name, e.of(n.bits!)); for (const s of e.subs.values()) walk(s); };
  walk(root); return { nodes, regs, mems, steps, names, outs: top.nets.filter((n) => n.kind === "out").map((n) => root.of(n.bits!)) };
}

type Blk = { up: Blk | null; at: number; deep: number; todo: Map<number, F[]> };
type Pos = { b: Blk; at: number };
const O = { block: 2, loop: 3, if: 4, else: 5, end: 11, brif: 13, select: 27, get: 32, set: 33, eqz: 69, eq: 70, ne: 71, lts: 72, ltu: 73, popcnt: 105, add: 106, sub: 107, mul: 108, and: 113, or: 114, xor: 115, shl: 116, sar: 117, shr: 118 } as const;
const LOAD = { 1: [45, 0], 2: [47, 1], 4: [40, 2] } as const, SAVE = { 1: [58, 0], 2: [59, 1], 4: [54, 2] } as const;

/** Puts steps that wait for the same thing under one question, so an idle part of the chip is passed over in one go. Steps that write the same register or memory stay together and in order. */
function gather(list: Do[]): Do[] {
  type Item = { need: F[]; body: Do[] }; const lead = list.map((_, i) => i), find = (i: number): number => (lead[i] === i ? i : (lead[i] = find(lead[i]))), by = new Map<string, number>(), claim = (k: string, i: number) => { const o = by.get(k); if (o === undefined) by.set(k, i); else lead[find(i)] = find(o); }, look = (l: Do[], i: number): void => l.forEach((s) => { if ("set" in s) claim("r" + s.set, i); else if ("load" in s) claim("r" + s.to, i); else if ("store" in s) claim("m" + s.store, i); else if ("when" in s) { look(s.yes, i); look(s.no, i); } else { s.arms.forEach((a) => look(a.steps, i)); look(s.other, i); } });
  list.forEach((s, i) => look([s], i)); const terms = (f: F): F[] => (f.op === "and" && f.w === 1 ? f.a.flatMap(terms) : [f]), groups = new Map<number, Do[]>(); list.forEach((s, i) => { const g = groups.get(find(i)); if (g) g.push(s); else groups.set(find(i), [s]); });
  const drop = (l: F[], t: F[]) => l.filter((x) => !t.includes(x)), wrap = (need: F[], body: Do[]): Do[] => need.reduceRight<Do[]>((b, when) => [{ when, yes: b, no: [] }], body);
  const items = [...groups.values()].map((g): Item => { if (g.some((s) => !("when" in s) || s.no.length)) return { need: [], body: g }; const all = g.map((s) => terms((s as { when: F }).when)), same = [...new Set(all[0])].filter((t) => all.every((l) => l.includes(t))); return { need: same, body: g.flatMap((s, i) => wrap(drop([...new Set(all[i])], same), (s as { yes: Do[] }).yes)) }; });
  const nest = (l: Item[]): Do[] => { const n = new Map<F, number>(); for (const i of l) for (const t of i.need) n.set(t, (n.get(t) ?? 0) + 1); let best: F | undefined; for (const [t, k] of n) if (k > 1 && (!best || k > n.get(best)!)) best = t; if (!best) return l.flatMap((i) => wrap(i.need, i.body)); const b = best; return [{ when: b, yes: nest(l.filter((i) => i.need.includes(b)).map((i) => ({ need: drop(i.need, [b]), body: i.body }))), no: [] }, ...nest(l.filter((i) => !i.need.includes(b)))]; };
  return nest(items);
}
/** Orders the steps so that a register is overwritten only after everything that reads it, and a memory too. Registers caught in a ring need a second copy, handed over at the end of the tick. */
function arrange(d: Flat, list: Do[]): { steps: Do[]; twice: Set<number> } {
  const R = d.regs.length, N = R + d.mems.length, W = (N + 31) >> 5, behind: Uint32Array[] = [], twice = new Set<number>(), none = () => new Uint32Array(W), join = (a: Uint32Array, b: Uint32Array) => { for (let i = 0; i < W; i++) a[i] |= b[i]; }, has = (b: Uint32Array, i: number) => (b[i >> 5] >>> (i & 31)) & 1, mark = (b: Uint32Array, i: number) => { b[i >> 5] |= 1 << (i & 31); };
  for (const f of d.nodes) { const b = none(); if (f.op === "reg") mark(b, f.v); for (const x of f.a) join(b, behind[x.id]); behind.push(b); }
  // What a step reads and writes. A register it writes and then still reads needs its second copy.
  const study = (s: Do) => { const reads = none(), writes = new Set<number>(), look = (f: F, done: Set<number>) => { const b = behind[f.id]; join(reads, b); for (const w of done) if (has(b, w)) twice.add(w); }, wrote = (w: number, done: Set<number>) => { done.add(w); writes.add(w); }, go = (l: Do[], done: Set<number>) => { for (const x of l) if ("set" in x) { look(x.v, done); wrote(x.set, done); } else if ("load" in x) { look(x.at, done); mark(reads, R + x.load); wrote(x.to, done); } else if ("store" in x) { look(x.at, done); look(x.v, done); if (x.lanes) look(x.lanes, done); writes.add(R + x.store); } else { const arms = "when" in x ? [x.yes, x.no] : [...x.arms.map((a) => a.steps), x.other]; look("when" in x ? x.when : x.on, done); const after = arms.map((a) => { const mine = new Set(done); go(a, mine); return mine; }); for (const a of after) for (const w of a) done.add(w); } }; go([s], new Set()); return { s, reads, writes }; };
  const sort = (l: Do[]): Do[] => {
    const all = l.map((s) => ("when" in s ? { ...s, yes: sort(s.yes), no: sort(s.no) } : "on" in s ? { ...s, arms: s.arms.map((a) => ({ ...a, steps: sort(a.steps) })), other: sort(s.other) } : s)).map(study); if (all.length < 2) return all.map((x) => x.s);
    const readers = Array.from({ length: N }, () => new Set<number>()), writers = Array.from({ length: N }, () => [] as number[]); all.forEach((x, i) => { for (let r = 0; r < N; r++) if (has(x.reads, r)) readers[r].add(i); for (const w of x.writes) writers[w].push(i); });
    const left = new Set(all.keys()), steps: Do[] = [], blocks = (i: number) => { const b: number[] = []; for (const w of all[i].writes) { if (writers[w].some((j) => j < i && left.has(j))) return null; if (!twice.has(w)) for (const j of readers[w]) if (j !== i && left.has(j)) { b.push(w); break; } } return b; };
    while (left.size) { let best = -1, held: number[] = []; for (const i of left) { const b = blocks(i); if (b && (best < 0 || b.length < held.length)) { best = i; held = b; if (!b.length) break; } } held.forEach((w) => twice.add(w)); left.delete(best); steps.push(all[best].s); }
    // Two writers of one register keep their order, and the first must not hide the old value from the second.
    writers.forEach((x, w) => { if (x.length > 1 && x.slice(1).some((i) => readers[w].has(i))) twice.add(w); }); return steps;
  };
  const steps = sort(list); return { steps, twice: new Set([...twice].filter((w) => w < R)) };
}

/** Writes the WebAssembly. A sum used only inside one branch is done in that branch, so parts of the chip that sit idle cost nothing. */
export function assemble(d: Flat) {
  const { steps, twice } = arrange(d, gather(d.steps));
  const refs = new Int32Array(d.nodes.length), own = new Int32Array(d.nodes.length), root: Blk = { up: null, at: 0, deep: 0, todo: new Map() }, spot: (Pos | undefined)[] = [], count = new Int32Array(d.nodes.length), arms = new Map<F, [Blk, Blk]>(), half = new Map<F, { first: F; rest: F; in: Blk }>(), inner = new Map<object, Blk>();
  // Where each memory sits, and how wide its addresses get.
  const reach = d.mems.map((m) => Math.ceil(Math.log2(m.depth))), each = (list: Do[], f: (s: Do) => void) => { for (const s of list) { f(s); if ("when" in s) { each(s.yes, f); each(s.no, f); } else if ("on" in s) { s.arms.forEach((a) => each(a.steps, f)); each(s.other, f); } } };
  const lastLoad = new Map<number, number>(), order = new Map<Do, number>(); each(steps, (s) => { order.set(s, order.size); if ("load" in s) { lastLoad.set(s.load, order.size); reach[s.load] = Math.max(reach[s.load], s.at.w); } else if ("store" in s) reach[s.store] = Math.max(reach[s.store], s.at.w); });
  const size = d.mems.map((m) => (m.w <= 8 ? 1 : m.w <= 16 ? 2 : 4) as 1 | 2 | 4); let top = d.regs.length * 4; const lanes = new Map<string, number>(), base = d.mems.map((_, i) => { top = (top + 15) & ~15; const at = top; top += 2 ** reach[i] * size[i]; return at; });
  for (const m of d.mems) if (m.lane !== m.w && !lanes.has(`${m.w} ${m.lane}`)) { top = (top + 15) & ~15; lanes.set(`${m.w} ${m.lane}`, top); top += 4 * 2 ** (m.w / m.lane); }
  // How often each sum is wanted, and how much work hangs on it alone.
  const uses = (s: Do): F[] => ("set" in s ? [s.v] : "when" in s ? [s.when] : "on" in s ? [s.on] : "store" in s ? [s.at, s.v, ...(s.lanes ? [s.lanes] : [])] : [s.at]);
  const ref = (f: F) => { if (refs[f.id]++) return; f.a.forEach(ref); }; each(steps, (s) => uses(s).forEach(ref));
  for (const f of d.nodes) own[f.id] = f.op === "num" || f.op === "reg" ? 0 : 1 + f.a.reduce((s, x) => s + (refs[x.id] === 1 ? own[x.id] : 0), 0);
  const lift = (p: Pos): Pos => ({ b: p.b.up!, at: p.b.at }), want = (f: F, b: Blk, at: number) => { count[f.id]++; let q: Pos = { b, at }, p = spot[f.id]; if (!p) { spot[f.id] = q; return; } while (p.b !== q.b) if (p.b.deep >= q.b.deep) p = lift(p); else q = lift(q); spot[f.id] = { b: p.b, at: Math.min(p.at, q.at) }; };
  const blk = (up: Blk, at: number): Blk => ({ up, at, deep: up.deep + 1, todo: new Map() }), plan = (list: Do[], b: Blk) => list.forEach((s, i) => { uses(s).forEach((f) => want(f, b, i)); const sub = (l: Do[]) => { const c = blk(b, i); inner.set(l, c); plan(l, c); }; if ("when" in s) { sub(s.yes); sub(s.no); } else if ("on" in s) { s.arms.forEach((a) => sub(a.steps)); sub(s.other); } });
  plan(steps, root); let locals = 1 + d.regs.length * 2; const local = new Map<number, number>();
  for (let i = d.nodes.length - 1; i >= 0; i--) {
    const f = d.nodes[i], p = spot[i]; if (!p || f.op === "num" || f.op === "reg") continue; if (count[i] > 1) { local.set(i, locals++); const l = p.b.todo.get(p.at); if (l) l.push(f); else p.b.todo.set(p.at, [f]); }
    if (f.op === "mux" && (own[f.a[1].id] >= 7 || own[f.a[2].id] >= 7)) { const y = blk(p.b, p.at), n = blk(p.b, p.at); arms.set(f, [y, n]); want(f.a[0], p.b, p.at); want(f.a[1], y, 0); want(f.a[2], n, 0); }
    // Half of an "and" is often costly and seldom matters: work out the cheap half first.
    else if ((f.op === "and" || f.op === "or") && f.w === 1 && Math.max(own[f.a[0].id], own[f.a[1].id]) >= 8) { const l = own[f.a[0].id] <= own[f.a[1].id] ? 0 : 1, y = blk(p.b, p.at); half.set(f, { first: f.a[l], rest: f.a[1 - l], in: y }); want(f.a[l], p.b, p.at); want(f.a[1 - l], y, 0); } else for (const x of f.a) want(x, p.b, p.at);
  }
  const out: number[] = [], u = (n: number) => { n >>>= 0; do { const b = n & 127; n >>>= 7; out.push(n ? b | 128 : b); } while (n); }, num = (n: number) => { n |= 0; out.push(65); for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && b & 64)) { out.push(b); return; } out.push(b | 128); } };
  const get = (i: number) => { out.push(O.get); u(i); }, put = (i: number) => { out.push(O.set); u(i); }, cut = (w: number) => { if (w < 32) { num(ones(w)); out.push(O.and); } }, reg = (i: number) => 1 + i, next = (i: number) => 1 + (twice.has(i) ? d.regs.length : 0) + i;
  const up = (f: F) => { if (f.op === "num") num((f.v << (32 - f.w)) | 0); else { emit(f); if (f.w < 32) { num(32 - f.w); out.push(O.shl); } } }, sx = (f: F) => { if (f.op === "num") num(f.w < 32 ? (f.v << (32 - f.w)) >> (32 - f.w) : f.v); else { up(f); if (f.w < 32) { num(32 - f.w); out.push(O.sar); } } };
  const todo = (b: Blk, at: number) => { const l = b.todo.get(at); if (l) for (let i = l.length - 1; i >= 0; i--) { make(l[i]); put(local.get(l[i].id)!); } };
  const emit = (f: F) => { const l = local.get(f.id); if (l !== undefined) get(l); else make(f); };
  const make = (f: F) => {
    const [a, b, c] = f.a, two = (o: number) => { emit(a); emit(b); out.push(o); };
    switch (f.op) {
      case "num": num(f.v); break; case "reg": get(reg(f.v)); break;
      case "not": emit(a); if (f.w === 1) out.push(O.eqz); else { num(ones(f.w)); out.push(O.xor); } break;
      case "and": case "or": { const h = half.get(f); if (!h) { two(O[f.op]); break; } emit(h.first); out.push(O.if, 127); if (f.op === "or") { num(1); out.push(O.else); } todo(h.in, 0); emit(h.rest); if (f.op === "and") { out.push(O.else); num(0); } out.push(O.end); break; } case "xor": two(O.xor); break;
      case "add": two(O.add); cut(f.w); break; case "sub": two(O.sub); cut(f.w); break; case "mul": two(O.mul); break;
      case "muls": sx(a); sx(b); out.push(O.mul); cut(f.w); break;
      case "eq": if (b.op === "num" && !b.v) { emit(a); out.push(O.eqz); } else two(O.eq); break; case "ne": two(O.ne); break; case "lt": two(O.ltu); break;
      case "lts": up(a); up(b); out.push(O.lts); break;
      case "shl": two(O.shl); cut(f.w); break; case "shr": two(O.shr); break; case "sar": sx(a); emit(b); out.push(O.sar); cut(f.w); break;
      case "mux": { const s = arms.get(f); if (s) { emit(a); out.push(O.if, 127); todo(s[0], 0); emit(b); out.push(O.else); todo(s[1], 0); emit(c); out.push(O.end); } else { emit(b); emit(c); emit(a); out.push(O.select); } break; }
      case "cat": f.a.forEach((x, i) => { if (!i) { emit(x); return; } num(x.w); out.push(O.shl); if (x.op === "num" && !x.v) return; emit(x); out.push(O.or); }); break;
      case "part": emit(a); if (f.v) { num(f.v); out.push(O.shr); } if (f.v + f.w < a.w) cut(f.w); break;
      case "sx": sx(a); cut(f.w); break;
      case "any": emit(a); num(0); out.push(O.ne); break; case "all": emit(a); num(ones(a.w)); out.push(O.eq); break; case "odd": emit(a); out.push(O.popcnt); num(1); out.push(O.and); break;
    }
  };
  const later: { m: number; at: number; v: number; lanes: number; on: number; has: boolean }[] = [];
  const address = (m: number, f: () => void) => { f(); if (size[m] > 1) { num(size[m] === 2 ? 1 : 2); out.push(O.shl); } }, save = (m: number, at: () => void, v: () => void, mask?: () => void) => {
    const [op, al] = SAVE[size[m]], [lop, lal] = LOAD[size[m]]; address(m, at);
    if (mask) { const t = lanes.get(`${d.mems[m].w} ${d.mems[m].lane}`)!, table = () => { mask(); num(2); out.push(O.shl, 40, 2); u(t); }; address(m, at); out.push(lop, lal); u(base[m]); num(-1); table(); out.push(O.xor, O.and); v(); table(); out.push(O.and, O.or); } else v(); out.push(op, al); u(base[m]);
  };
  const go = (list: Do[], b: Blk) => list.forEach((s, i) => {
    todo(b, i);
    if ("set" in s) { emit(s.v); put(next(s.set)); }
    else if ("load" in s) { address(s.load, () => emit(s.at)); const [op, al] = LOAD[size[s.load]]; out.push(op, al); u(base[s.load]); put(next(s.to)); }
    else if ("store" in s) {
      if ((lastLoad.get(s.store) ?? 0) > order.get(s)!) { const l = { m: s.store, at: locals++, v: locals++, lanes: locals++, on: locals++, has: !!s.lanes }; later.push(l); emit(s.at); put(l.at); emit(s.v); put(l.v); if (s.lanes) { emit(s.lanes); put(l.lanes); } num(1); put(l.on); }
      else save(s.store, () => emit(s.at), () => emit(s.v), s.lanes && (() => emit(s.lanes!)));
    } else if ("when" in s) { emit(s.when); out.push(O.if, 64); go(s.yes, inner.get(s.yes)!); if (s.no.length) { out.push(O.else); go(s.no, inner.get(s.no)!); } out.push(O.end); }
    else { const on = (j: number) => { if (j === s.arms.length) { go(s.other, inner.get(s.other)!); return; } emit(s.on); if (s.arms[j].at) { num(s.arms[j].at); out.push(O.eq); } else out.push(O.eqz); out.push(O.if, 64); go(s.arms[j].steps, inner.get(s.arms[j].steps)!); if (j + 1 < s.arms.length || s.other.length) { out.push(O.else); on(j + 1); } out.push(O.end); }; on(0); }
  });
  const moves = new Set<number>(); each(steps, (s) => { if ("set" in s) moves.add(s.set); else if ("load" in s) moves.add(s.to); });
  for (let i = 0; i < d.regs.length; i++) { num(0); out.push(40, 2); u(i * 4); put(reg(i)); }
  out.push(O.loop, 64); for (const i of twice) { get(reg(i)); put(next(i)); } const hole = out.length; go(steps, root);
  for (const l of later) { get(l.on); out.push(O.if, 64); save(l.m, () => get(l.at), () => get(l.v), l.has ? () => get(l.lanes) : undefined); out.push(O.end); }
  for (const i of twice) { get(next(i)); put(reg(i)); }
  get(0); num(-1); out.push(O.add, 34, 0, O.brif, 0, O.end);
  for (const i of moves) { num(0); get(reg(i)); out.push(54, 2); u(i * 4); }
  out.push(O.end); const body = out.splice(0), pages = Math.ceil(top / 65536) + 1;
  // Flags for the stores that wait must be cleared at the start of every tick.
  if (later.length) { for (const l of later) { num(0); put(l.on); } body.splice(hole, 0, ...out.splice(0)); }
  const vec = (b: number[]) => { u(b.length); const n = out.splice(0); return [...n, ...b]; }, code = (() => { u(1); u(locals - 1); out.push(127); const head = out.splice(0), all = head.length + body.length; u(all); const n = out.splice(0); return { n, head }; })();
  const section = (id: number, b: number[]) => [id, ...vec(b)], pre = [0, 97, 115, 109, 1, 0, 0, 0, ...section(1, [1, 96, 1, 127, 0]), ...section(3, [1, 0]), ...section(5, [1, 0, ...(() => { u(pages); return out.splice(0); })()]), ...section(7, [2, 1, 109, 2, 0, 1, 114, 0, 0])];
  const inside = 1 + code.n.length + code.head.length + body.length; u(inside); const len = out.splice(0), bytes = new Uint8Array(pre.length + 1 + len.length + inside); let p = 0; const add = (b: number[]) => { bytes.set(b, p); p += b.length; }; add(pre); add([10, ...len, 1, ...code.n, ...code.head]); add(body);
  return { bytes, base, size, reach, lanes };
}

export type Sim = {
  /** Runs this many ticks. */ run(ticks: number): void; ticks: number;
  /** What a wire or register holds now, by its full name. */ get(name: string): number; /** Sets an input, or a register from outside. */ set(name: string, v: number): void;
  /** The live contents of a memory. */ mem(name: string): Uint8Array | Uint16Array | Uint32Array; /** Memories written past their end, which a real chip wouldn't have. */ strays(): string[]; reset(): void; flat: Flat; bytes: number;
};
export function simulate(top: Mod | Flat): Sim {
  const d = "nodes" in top ? top : flatten(top), a = assemble(d), inst = new WebAssembly.Instance(new WebAssembly.Module(a.bytes as BufferSource)), { m, r } = inst.exports as { m: WebAssembly.Memory; r: (n: number) => void }, regs = new Uint32Array(m.buffer, 0, d.regs.length), at = new Map(d.regs.map((x, i) => [x.name, i]));
  const view = (i: number, n = 2 ** a.reach[i]) => (a.size[i] === 1 ? new Uint8Array(m.buffer, a.base[i], n) : a.size[i] === 2 ? new Uint16Array(m.buffer, a.base[i], n) : new Uint32Array(m.buffer, a.base[i], n)), where = new Map(d.mems.map((x, i) => [x.name, i]));
  for (const [key, t] of a.lanes) { const [w, lane] = key.split(" ").map(Number), v = new Uint32Array(m.buffer, t, 2 ** (w / lane)); for (let i = 0; i < v.length; i++) for (let l = 0; l < w / lane; l++) if ((i >> l) & 1) v[i] += ones(lane) * 2 ** (l * lane); }
  const memo = new Map<F, number>(), look = (f: F): number => { if (f.op === "reg") return regs[f.v]; if (f.op === "num") return f.v; const old = memo.get(f); if (old !== undefined) return old; const v = work(f.op, f.w, f.a.map(look), f.a.map((x) => x.w), f.v); memo.set(f, v); return v; };
  const sim: Sim = {
    ticks: 0, flat: d, bytes: a.bytes.length, run(n) { sim.ticks += n; memo.clear(); while (n > 0) { const now = Math.min(n, 20000); r(now); n -= now; } },
    get(name) { const i = at.get(name); if (i !== undefined) return regs[i]; const f = d.names.get(name); if (!f) throw new Error(`Nothing here is called ${name}`); return look(f); },
    set(name, v) { const i = at.get(name); if (i === undefined) throw new Error(`${name} can't be set from outside`); regs[i] = v; memo.clear(); },
    mem(name) { const i = where.get(name); if (i === undefined) throw new Error(`No memory is called ${name}`); return view(i, d.mems[i].depth); },
    strays: () => d.mems.flatMap((x, i) => (view(i).subarray(x.depth).some((v) => v) ? [x.name] : [])),
    reset() { sim.ticks = 0; memo.clear(); d.regs.forEach((x, i) => (regs[i] = x.first)); d.mems.forEach((x, i) => { const v = view(i); v.fill(0); if (x.data) v.set(Array.from(x.data).slice(0, x.depth)); }); },
  };
  sim.reset(); return sim;
}
