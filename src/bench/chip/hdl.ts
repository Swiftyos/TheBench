// The small language chips are described in: wires, registers, memories and modules. The simulation and the Verilog both come from this one description.
export type Op = "num" | "net" | "not" | "and" | "or" | "xor" | "add" | "sub" | "mul" | "muls" | "eq" | "ne" | "lt" | "lts" | "shl" | "shr" | "sar" | "mux" | "cat" | "part" | "sx" | "any" | "all" | "odd";
export type In = Bits | number | boolean;
export type Net = { name: string; w: number; kind: "in" | "out" | "wire" | "reg" | "tie" | "later"; says?: string; /** What drives a wire or an output. */ from?: Bits; /** A register's value at power up. */ first?: number; put?: (s: Step) => void; bits?: Bits };
export type Mem = { name: string; w: number; depth: number; /** Bits per separately writable lane. */ lane?: number; data?: ArrayLike<number>; /** Must sit in the big single-port blocks. */ huge?: boolean; /** Reads and writes never meet at one address, or it doesn't matter when they do. */ apart?: boolean; says?: string };
export type Step = { set: Net; v: Bits } | { when: Bits; yes: Step[]; no: Step[] } | { on: Bits; arms: { at: number; as?: string; steps: Step[] }[]; other: Step[] } | { store: Mem; at: Bits; v: Bits; lanes?: Bits } | { load: Mem; at: Bits; to: Net };
export type Use = { name: string; mod: Mod; ins: Record<string, Bits>; outs: Record<string, Net> };
export type Mod = { name: string; says: string; nets: Net[]; mems: Mem[]; uses: Use[]; blocks: { says?: string; steps: Step[] }[]; labels: { name: string; v: number; w: number }[]; /** Things in the order they were written, for printing. */ order: ({ net: Net } | { mem: Mem } | { use: Use } | { block: number } | { note: string })[] };

const fail = (s: string): never => { throw new Error(s); };
export const ones = (w: number) => (w >= 32 ? 0xffffffff : 2 ** w - 1);
/** A number with a width. Negative ones are stored the usual way, wrapped round. */
export const num = (v: number | boolean, w: number, as?: string): Bits => { const n = Number(v); if (!Number.isInteger(n) || n > ones(w) || n < -(2 ** (w - 1))) fail(`${n} doesn't fit in ${w} bits`); return new Bits("num", w, [], n < 0 ? n + 2 ** w : n, undefined, as); };
const fit = (v: In, w: number): Bits => (v instanceof Bits ? (v.w === w ? v : fail(`${tag(v)} is ${v.w} bits wide where ${w} are wanted`)) : num(v, w));
const tag = (b: Bits): string => b.net?.name ?? (b.op === "num" ? String(b.v) : `${b.op}(${b.a.map(tag).join(", ")})`.slice(0, 90));

/** Some bits: a wire, a register, a number, or a sum of those. Both sides of a sum must be equally wide, so nothing is stretched or cut by accident. */
export class Bits {
  constructor(readonly op: Op, readonly w: number, readonly a: readonly Bits[] = [], readonly v = 0, readonly net?: Net, readonly as?: string) { if (!(Number.isInteger(w) && w >= 1 && w <= 32)) fail(`${op} would be ${w} bits wide; 1 to 32 are allowed`); }
  private two(op: Op, b: In, w = this.w) { return new Bits(op, w, [this, fit(b, this.w)]); }
  add(b: In) { return this.two("add", b); }
  sub(b: In) { return this.two("sub", b); }
  and(b: In) { return this.two("and", b); }
  or(b: In) { return this.two("or", b); }
  xor(b: In) { return this.two("xor", b); }
  not() { return new Bits("not", this.w, [this]); }
  neg() { return num(0, this.w).sub(this); }
  /** Whole product, as wide as both sides put together. */
  mul(b: Bits) { return new Bits("mul", this.w + b.w, [this, b]); }
  /** The same with both sides signed. */
  muls(b: Bits) { return new Bits("muls", this.w + b.w, [this, b]); }
  eq(b: In) { return this.two("eq", b, 1); }
  ne(b: In) { return this.two("ne", b, 1); }
  lt(b: In) { return this.two("lt", b, 1); }
  ge(b: In) { return this.lt(b).not(); }
  gt(b: In) { return fit(b, this.w).lt(this); }
  le(b: In) { return this.gt(b).not(); }
  /** Less than, both signed. */
  lts(b: In) { return this.two("lts", b, 1); }
  ges(b: In) { return this.lts(b).not(); }
  gts(b: In) { return fit(b, this.w).lts(this); }
  les(b: In) { return this.gts(b).not(); }
  private by(op: Op, n: number | Bits) { if (n instanceof Bits ? n.w > 5 : n < 0 || n > 31) fail("shift by 0 to 31 only"); return typeof n === "number" ? (n ? new Bits(op, this.w, [this, num(n, Math.max(1, 32 - Math.clz32(n)))]) : this) : new Bits(op, this.w, [this, n]); }
  shl(n: number | Bits) { return this.by("shl", n); }
  shr(n: number | Bits) { return this.by("shr", n); }
  /** Shift right keeping the sign. */
  sar(n: number | Bits) { return this.by("sar", n); }
  /** One bit, or bits hi down to lo. */
  at(hi: number, lo = hi) { if (hi >= this.w || lo < 0 || hi < lo) fail(`${tag(this)} has no bits ${hi} to ${lo}`); return hi - lo + 1 === this.w ? this : this.op === "part" ? new Bits("part", hi - lo + 1, this.a, lo + this.v) : new Bits("part", hi - lo + 1, [this], lo); }
  low(n: number) { return this.at(n - 1, 0); }
  top(n = 1) { return this.at(this.w - 1, this.w - n); }
  zx(w: number) { return w === this.w ? this : w < this.w ? fail(`can't stretch ${this.w} bits to ${w}`) : cat(num(0, w - this.w), this); }
  sx(w: number) { return w === this.w ? this : w < this.w ? fail(`can't stretch ${this.w} bits to ${w}`) : new Bits("sx", w, [this]); }
  any() { return this.w === 1 ? this : new Bits("any", 1, [this]); }
  none() { return this.any().not(); }
  all() { return this.w === 1 ? this : new Bits("all", 1, [this]); }
  odd() { return this.w === 1 ? this : new Bits("odd", 1, [this]); }
  /** This one bit chooses: first if it's 1, second if it's 0. */
  pick(yes: In, no: In): Bits { if (this.w !== 1) fail("only one bit can choose"); const w = yes instanceof Bits ? yes.w : no instanceof Bits ? no.w : fail("a choice between two bare numbers has no width"); return new Bits("mux", w, [this, fit(yes, w), fit(no, w)]); }
  /** What a register becomes at the next tick of the clock. */
  set(v: In) { const n = this.net; if (n?.kind !== "reg" || !n.put) return fail(`${tag(this)} isn't a register`); n.put({ set: n, v: fit(v, this.w) }); }
  /** Drives a wire that was named before its value was known. */
  is(v: In) { const n = this.net; if (n?.kind !== "later" || n.from) return fail(`${tag(this)} already has a value`); n.from = fit(v, this.w); }
}
/** Bits side by side, the first one on top. */
export const cat = (...b: Bits[]): Bits => { const l: Bits[] = []; for (const x of b.flatMap((y) => (y.op === "cat" ? y.a : [y]))) { const p = l.at(-1); if (p?.op === "num" && x.op === "num" && !p.v && !x.v) l[l.length - 1] = num(0, p.w + x.w); else l.push(x); } return l.length === 1 ? l[0] : new Bits("cat", l.reduce((s, x) => s + x.w, 0), l); };
export const rep = (b: Bits, n: number): Bits => (n === 1 ? b : b.w === 1 ? b.sx(n) : cat(...Array.from({ length: n }, () => b)));
export const both = (...b: Bits[]): Bits => b.reduce((x, y) => x.and(y));
export const either = (...b: Bits[]): Bits => b.reduce((x, y) => x.or(y));
/** Picks list[index] with a tree of choices. */
export const choose = (index: Bits, list: Bits[]): Bits => { const go = (at: number, bit: number): Bits => { if (bit < 0) return list[Math.min(at, list.length - 1)]; const no = go(at, bit - 1), hi = at + 2 ** bit; return hi >= list.length ? no : index.at(bit).pick(go(hi, bit - 1), no); }; if (2 ** index.w < list.length) fail("the index is too narrow for the list"); return go(0, index.w - 1); };
/** First match wins: [condition, value] pairs, then what's left. */
export const first = (list: [Bits, In][], other: Bits): Bits => list.reduceRight<Bits>((no, [c, yes]) => c.pick(yes, no), other);
/** How many of these bits are 1. */
export const count = (b: Bits): Bits => { const go = (x: Bits): Bits => { if (x.w === 1) return x; const h = x.w >> 1, a = go(x.at(x.w - 1, h)), c = go(x.at(h - 1, 0)), w = Math.max(a.w, c.w) + 1; return a.zx(w).add(c.zx(w)); }; return go(b); };
export const wide = (max: number) => Math.max(1, 32 - Math.clz32(max));

export type States<K extends string> = { now: Bits; is: Record<K, Bits>; go: Record<K, () => void>; /** What to do in each state. */ match(arms: Partial<Record<K, () => void>>, other?: () => void): void };
export type Make = ReturnType<typeof maker>["m"];
/** Words Verilog keeps for itself, and SystemVerilog's too, as some tools read every file as that. */
const RESERVED = new Set("always and assign automatic begin buf bufif0 bufif1 case casex casez cell cmos config deassign default defparam design disable edge else end endcase endconfig endfunction endgenerate endmodule endprimitive endspecify endtable endtask event for force forever fork function generate genvar highz0 highz1 if ifnone incdir include initial inout input instance integer join large liblist library localparam macromodule medium module nand negedge nmos nor noshowcancelled not notif0 notif1 or output parameter pmos posedge primitive pull0 pull1 pulldown pullup rcmos real realtime reg release repeat rnmos rpmos rtran rtranif0 rtranif1 scalared showcancelled signed small specify specparam strong0 strong1 supply0 supply1 table task time tran tranif0 tranif1 tri tri0 tri1 triand trior trireg unsigned use vectored wait wand weak0 weak1 while wire wor xnor xor alias assert assume before bind bins binsof bit break byte chandle class clocking const constraint context continue cover covergroup coverpoint cross dist do endclass endclocking endgroup endinterface endpackage endprogram endproperty endsequence enum expect export extends extern final first_match foreach forkjoin iff ignore_bins illegal_bins import inside int interface intersect join_any join_none local logic longint matches modport new null package packed priority program property protected pure rand randc randcase randsequence ref return sequence shortint shortreal solve static string struct super tagged this throughout timeprecision timeunit type typedef union unique var virtual void wait_order wildcard with within".split(" "));
const proper = (n: string) => /^[a-z][a-z0-9_]*$/i.test(n) && !RESERVED.has(n);

function maker(name: string, says: string) {
  if (!proper(name)) fail(`${name} can't be a name in Verilog`);
  const mod: Mod = { name, says, nets: [], mems: [], uses: [], blocks: [], labels: [], order: [] }, taken = new Set<string>(["clk"]); let at: Step[] | null = null;
  const claim = (n: string) => { if (!proper(n)) fail(`${n} can't be a name in Verilog`); if (taken.has(n)) fail(`${name} has two things called ${n}`); taken.add(n); return n; };
  const put = (s: Step) => { if (!at) return fail(`${name}: this only makes sense inside m.clock`); at.push(s); };
  const net = (n: Net) => { claim(n.name); mod.nets.push(n); mod.order.push({ net: n }); return (n.bits = new Bits("net", n.w, [], 0, n)); };
  const inside = (f: () => void) => { const was = at, mine: Step[] = []; at = mine; try { f(); } finally { at = was; } return mine; };
  const m = {
    mod,
    in: (n: string, w = 1, why?: string) => net({ name: n, w, kind: "in", says: why }),
    out: (n: string, v: Bits, why?: string) => { net({ name: n, w: v.w, kind: "out", from: v, says: why }); return v; },
    wire: (n: string, v: Bits, why?: string) => net({ name: n, w: v.w, kind: "wire", from: v, says: why }),
    /** A wire named now and driven further down with .is(). */
    later: (n: string, w = 1, why?: string) => net({ name: n, w, kind: "later", says: why }),
    reg: (n: string, w = 1, start = 0, why?: string) => net({ name: n, w, kind: "reg", first: num(start, w).v, put, says: why }),
    mem: (n: string, w: number, depth: number, o: Partial<Omit<Mem, "name" | "w" | "depth">> = {}) => { if (w > 32) fail(`${n}: 32 bits is the widest memory`); if (o.lane && w % o.lane) fail(`${n}: lanes don't fill the word`); if ((o.data?.length ?? 0) > depth) fail(`${n}: more numbers than it has room for`); for (let i = 0; i < (o.data?.length ?? 0); i++) num(o.data![i], w); const mem: Mem = { name: claim(n), w, depth, ...o }; mod.mems.push(mem); mod.order.push({ mem }); return mem; },
    /** Reads a memory: the word turns up in the returned register one tick later. */
    read: (n: string, mem: Mem, addr: Bits, on?: Bits, why?: string) => { const r = net({ name: n, w: mem.w, kind: "reg", first: 0, says: why }); const s: Step = { load: mem, at: addr, to: r.net! }; mod.blocks.push({ steps: on ? [{ when: on, yes: [s], no: [] }] : [s] }); mod.order.push({ block: mod.blocks.length - 1 }); return r; },
    load: (mem: Mem, addr: Bits, to: Bits) => put({ load: mem, at: addr, to: to.net! }),
    store: (mem: Mem, addr: Bits, v: Bits, lanes?: Bits) => { if (v.w !== mem.w) fail(`${mem.name} holds ${mem.w} bits, not ${v.w}`); if (lanes ? lanes.w * (mem.lane ?? mem.w) !== mem.w : false) fail(`${mem.name}: wrong number of lanes`); put({ store: mem, at: addr, v, lanes }); },
    /** Everything in here happens together at the tick of the clock. */
    clock: (f: () => void, why?: string) => { if (at) fail("clock blocks don't nest"); mod.blocks.push({ says: why, steps: inside(f) }); mod.order.push({ block: mod.blocks.length - 1 }); },
    when: (c: Bits, yes: () => void, no?: () => void) => { if (c.w !== 1) fail("a condition is one bit"); put({ when: c, yes: inside(yes), no: no ? inside(no) : [] }); },
    match: (on: Bits, arms: Record<number, () => void>, other?: () => void) => put({ on, arms: Object.entries(arms).map(([k, f]) => ({ at: Number(k), steps: inside(f) })), other: other ? inside(other) : [] }),
    states: <const K extends string>(n: string, names: readonly K[], why?: string): States<K> => {
      const w = wide(names.length - 1), now = m.reg(n, w, 0, why), up = (k: string) => `${n}_${k}`.toUpperCase(), label = Object.fromEntries(names.map((k, i) => { mod.labels.push({ name: claim(up(k)), v: i, w }); return [k, num(i, w, up(k))]; })) as Record<K, Bits>;
      return { now, is: Object.fromEntries(names.map((k) => [k, now.eq(label[k])])) as Record<K, Bits>, go: Object.fromEntries(names.map((k) => [k, () => now.set(label[k])])) as Record<K, () => void>, match: (arms, other) => put({ on: now, arms: names.flatMap((k, i) => (arms[k] ? [{ at: i, as: up(k), steps: inside(arms[k]!) }] : [])), other: other ? inside(other) : [] }) };
    },
    /** Puts another module inside this one and hands back its outputs. */
    use: (n: string, sub: Mod, ins: Record<string, In> = {}): Record<string, Bits> => {
      const want = sub.nets.filter((x) => x.kind === "in"), outs: Record<string, Net> = {}, back: Record<string, Bits> = {}, given: Record<string, Bits> = {}; claim(n);
      for (const k of Object.keys(ins)) if (!want.some((x) => x.name === k)) fail(`${sub.name} has no input called ${k}`);
      for (const x of want) { if (!(x.name in ins)) fail(`${sub.name} needs its input ${x.name}`); given[x.name] = fit(ins[x.name], x.w); }
      const use: Use = { name: n, mod: sub, ins: given, outs }; for (const x of sub.nets) if (x.kind === "out") { const t: Net = { name: claim(`${n}_${x.name}`), w: x.w, kind: "tie", says: x.says }; mod.nets.push(t); outs[x.name] = t; back[x.name] = t.bits = new Bits("net", t.w, [], 0, t); }
      mod.uses.push(use); mod.order.push({ use }); return back;
    },
    note: (s: string) => void mod.order.push({ note: s }),
  };
  return { m, mod };
}
/** Describes a module. The clock is always there and always called clk. */
export function module(name: string, says: string, build: (m: Make) => void): Mod {
  const { m, mod } = maker(name, says); build(m);
  const owner = new Map<Net, number>(), see = (steps: Step[], b: number) => { for (const s of steps) if ("set" in s || "load" in s) { const n = "set" in s ? s.set : s.to; if ((owner.get(n) ?? b) !== b) fail(`${name}.${n.name} is set in two clock blocks`); owner.set(n, b); } else if ("when" in s) { see(s.yes, b); see(s.no, b); } else if ("on" in s) { s.arms.forEach((a) => see(a.steps, b)); see(s.other, b); } };
  mod.blocks.forEach((b, i) => see(b.steps, i));
  for (const n of mod.nets) if (n.kind === "later" && !n.from) fail(`${name}.${n.name} was never given a value`);
  return mod;
}
