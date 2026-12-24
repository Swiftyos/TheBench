// Prints a described chip as plain Verilog-2001 that a person can read. Every sum has equally wide sides, and anything whose meaning depends on where it's written gets a wire of its own.
import type { Bits, Mem, Mod, Net, Step } from "./hdl";
import type { Do, Flat } from "./sim";

const span = (w: number) => (w > 1 ? `[${w - 1}:0] ` : ""), say = (s?: string) => (s ? `  // ${s.replace(/\s+/g, " ")}` : "");
const number = (v: number, w: number) => (w === 1 ? `1'b${v}` : v < 1024 ? `${w}'d${v}` : `${w}'h${v.toString(16)}`);
const SIGN: Partial<Record<Bits["op"], [string, number]>> = { add: ["+", 9], sub: ["-", 9], shl: ["<<", 8], shr: [">>", 8], lt: ["<", 7], eq: ["==", 6], ne: ["!=", 6], and: ["&", 5], xor: ["^", 4], or: ["|", 3] };

/** The text of one module. */
export function print(mod: Mod): string {
  const lines: string[] = [], taken = new Set(["clk", ...mod.nets.map((n) => n.name), ...mod.mems.map((m) => m.name), ...mod.uses.map((u) => u.name), ...mod.labels.map((l) => l.name)]), made = new Map<Bits, string>(), uses = new Map<Bits, number>(), loaded = new Set<Net>();
  const size = (b: Bits): number => (b.net || b.op === "num" ? 0 : 1 + b.a.reduce((s, x) => s + size(x), 0)), tally = (b: Bits) => { const n = uses.get(b) ?? 0; uses.set(b, n + 1); if (!n) b.a.forEach(tally); };
  const steps = (l: Step[], f: (s: Step) => void) => { for (const s of l) { f(s); if ("when" in s) { steps(s.yes, f); steps(s.no, f); } else if ("on" in s) { s.arms.forEach((a) => steps(a.steps, f)); steps(s.other, f); } } };
  for (const n of mod.nets) if (n.from) tally(n.from); for (const u of mod.uses) Object.values(u.ins).forEach(tally);
  for (const b of mod.blocks) steps(b.steps, (s) => { if ("set" in s) tally(s.v); else if ("when" in s) tally(s.when); else if ("on" in s) tally(s.on); else { tally(s.at); if ("load" in s) loaded.add(s.to); else { tally(s.v); if (s.lanes) tally(s.lanes); } } });
  const pure = new Set<Bits["op"]>(["net", "num", "part", "cat", "sx"]);
  let owner = "t"; const wire = (b: Bits): string => { const old = made.get(b); if (old) return old; let i = 0, n = ""; do { n = `${owner}_${i < 26 ? String.fromCharCode(97 + i) : i}`; i++; } while (taken.has(n)); taken.add(n); const text = whole(b); lines.push(`  wire ${span(b.w)}${n} = ${text};`); made.set(b, n); return n; };
  /** Something a slice can be taken from. */ const named = (b: Bits): string => b.net?.name ?? wire(b);
  const text = (b: Bits, min = 0): string => {
    if (b.net) return b.net.name; if (b.op === "num") return b.as ?? number(b.v, b.w); const own = made.get(b); if (own) return own;
    if (b.op === "mul" || b.op === "muls" || b.op === "sar" || ((uses.get(b) ?? 0) > 1 && size(b) > 2)) return wire(b);
    return raw(b, min);
  };
  const raw = (b: Bits, min: number): string => {
    const [x, y, z] = b.a, put = (s: string, p: number) => (p < min ? `(${s})` : s);
    switch (b.op) {
      case "not": if (x.op === "lt" && !made.has(x)) { const [p, q] = x.a; return put(`${text(p, 8)} >= ${text(q, 8)}`, 7); } if (x.op === "lts" && !made.has(x)) { const [p, q] = x.a; return put(`$signed(${text(p)}) >= $signed(${text(q)})`, 7); } return put(`~${text(x, 12)}`, 11);
      case "lts": return put(`$signed(${text(x)}) < $signed(${text(y)})`, 7);
      case "mux": return put(`${text(x, 2)} ? ${text(y, 2)} : ${text(z, 1)}`, 1);
      case "cat": return `{${b.a.map((p) => text(p)).join(", ")}}`;
      case "part": return x.op === "num" ? number(Math.floor(x.v / 2 ** b.v) % 2 ** b.w, b.w) : `${named(x)}[${b.w === 1 ? b.v : `${b.v + b.w - 1}:${b.v}`}]`;
      case "sx": return x.w === 1 ? `{${b.w}{${text(x)}}}` : `{{${b.w - x.w}{${named(x)}[${x.w - 1}]}}, ${named(x)}}`;
      case "any": return put(`|${text(x, 12)}`, 2.5); case "all": return put(`&${text(x, 12)}`, 2.5); case "odd": return put(`^${text(x, 12)}`, 2.5);
      case "mul": return `${mulled(x)} * ${mulled(y)}`; case "muls": return `$signed(${text(x)}) * $signed(${text(y)})`; case "sar": return `$signed(${text(x)}) >>> ${text(y, 9)}`;
      default: { const [s, p] = SIGN[b.op]!, same = b.op === "and" || b.op === "or" || b.op === "xor", l = same && x.op !== b.op && SIGN[x.op] && !made.has(x) ? 12 : p, r = same && y.op !== b.op && SIGN[y.op] && !made.has(y) ? 12 : same || b.op === "add" ? p : p + 1; return put(`${text(x, b.op === "shl" || b.op === "shr" ? 10 : l)} ${s} ${text(y, r)}`, p); }
    }
  };
  // A product is worked out as wide as its answer, so a sum inside it would keep a carry it should have dropped.
  const mulled = (b: Bits) => (pure.has(b.op) ? text(b, 11) : wire(b));
  /** The whole right-hand side of an assignment. */
  const whole = (b: Bits): string => { if (b.net || b.op === "num" || made.has(b)) return text(b); if (b.op !== "mux" || size(b) < 6) return raw(b, 0); const rows: string[] = []; let at: Bits = b; while (at.op === "mux" && !made.has(at) && !(at !== b && (uses.get(at) ?? 0) > 1 && size(at) > 2)) { rows.push(`${text(at.a[0], 2)} ? ${text(at.a[1], 2)} :`); at = at.a[2]; } rows.push(text(at, 1)); return rows.join("\n      "); };
  const block = (l: Step[], pad: string): string[] => l.flatMap((s): string[] => {
    if ("set" in s) { owner = s.set.name; return [`${pad}${s.set.name} <= ${whole(s.v).replace(/\n\s+/g, `\n${pad}    `)};`]; }
    if ("load" in s) { owner = s.to.name; return [`${pad}${s.to.name} <= ${s.load.name}[${text(s.at)}];`]; }
    if ("store" in s) { owner = s.store.name; const at = text(s.at); if (!s.lanes) return [`${pad}${s.store.name}[${at}] <= ${whole(s.v)};`]; const v = named(s.v), on = named(s.lanes), k = s.store.lane!; return Array.from({ length: s.lanes.w }, (_, i) => `${pad}if (${on}[${i}]) ${s.store.name}[${at}][${i * k + k - 1}:${i * k}] <= ${v}[${i * k + k - 1}:${i * k}];`); }
    if ("on" in s) { owner = "pick"; return [`${pad}case (${text(s.on)})`, ...s.arms.flatMap((a) => branch(`${pad}  ${a.as ?? number(a.at, s.on.w)}:`, a.steps, pad + "  ")), ...(s.other.length ? branch(`${pad}  default:`, s.other, pad + "  ") : [`${pad}  default: ;`]), `${pad}endcase`]; }
    owner = "when"; const head = branch(`${pad}if (${text(s.when)})`, s.yes, pad); if (!s.no.length) return head; const alone = s.no.length === 1 && "when" in s.no[0], no = alone ? block(s.no, pad) : branch(`${pad}else`, s.no, pad); if (alone) no[0] = `${pad}else ${no[0].trimStart()}`;
    if (head.at(-1) === `${pad}end`) { head[head.length - 1] += ` ${no[0].trimStart()}`; no.shift(); } return [...head, ...no];
  });
  const simple = (s: Step) => "set" in s || "load" in s || ("store" in s && !s.lanes), branch = (head: string, l: Step[], pad: string): string[] => { const body = block(l, pad + "  "); return l.length === 0 ? [`${head} begin`, `${pad}end`] : l.length === 1 && simple(l[0]) && body.length === 1 && !body[0].includes("\n") && head.length + body[0].trimStart().length < 150 ? [`${head} ${body[0].trimStart()}`] : [`${head} begin`, ...body, `${pad}end`]; };
  const memory = (m: Mem) => { const about = [m.huge && `ram_style = "huge"`, m.apart && "no_rw_check"].filter(Boolean).join(", "); lines.push(`  ${about ? `(* ${about} *) ` : ""}reg ${span(m.w)}${m.name} [0:${m.depth - 1}];${say(m.says)}`); if (m.data) lines.push(`  initial $readmemh("${m.name}.hex", ${m.name});`); };
  for (const l of mod.labels) lines.push(`  localparam ${span(l.w)}${l.name} = ${number(l.v, l.w)};`);
  const ports = mod.nets.filter((n) => n.kind === "in" || n.kind === "out"), broad = Math.max(0, ...ports.map((p) => span(p.w).length));
  for (const o of mod.order) {
    if ("note" in o) { lines.push("", `  // ${o.note}`); continue; }
    if ("mem" in o) { memory(o.mem); continue; }
    if ("use" in o) { const u = o.use; owner = u.name; const ins = Object.entries(u.ins).map(([k, v]) => `.${k}(${text(v)})`), outs = Object.entries(u.outs).map(([k, n]) => { lines.push(`  wire ${span(n.w)}${n.name};${say(n.says)}`); return `.${k}(${n.name})`; }); lines.push(`  ${u.mod.name} ${u.name} (`, `    ${[".clk(clk)", ...ins, ...outs].join(",\n    ")}`, "  );"); continue; }
    if ("block" in o) { const b = mod.blocks[o.block], body = block(b.steps, "    "); if (!b.steps.length) continue; if (b.says) lines.push("", `  // ${b.says}`); if (b.steps.length === 1 && body.length === 1) lines.push(`  always @(posedge clk) ${body[0].trimStart()}`); else lines.push("  always @(posedge clk) begin", ...body, "  end"); continue; }
    const n = o.net; owner = n.name;
    if (n.kind === "reg") lines.push(`  reg ${span(n.w)}${n.name}${loaded.has(n) ? "" : ` = ${number(n.first ?? 0, n.w)}`};${say(n.says)}`);
    else if (n.kind === "later") lines.push(`  wire ${span(n.w)}${n.name};${say(n.says)}`);
    else if (n.kind === "wire") { const t = whole(n.from!); lines.push(`  wire ${span(n.w)}${n.name} = ${t};${say(n.says)}`); }
  }
  for (const n of mod.nets) if (n.kind === "later" || n.kind === "out") { owner = n.name; const t = whole(n.from!); lines.push(`  assign ${n.name} = ${t};`); }
  return [`// ${mod.says.replace(/\s+/g, " ")}`, `module ${mod.name} (`, [`  input  wire ${" ".repeat(broad)}clk`, ...ports.map((p) => `  ${p.kind === "in" ? "input " : "output"} wire ${span(p.w).padEnd(broad)}${p.name}`)].map((s, i, l) => `${s}${i < l.length - 1 ? "," : ""}${i ? say(ports[i - 1].says) : ""}`).join("\n"), ");", ...lines, "endmodule", ""].join("\n");
}

/** Every module of a chip, deepest first, and the memory contents they load. */
export function verilog(top: Mod): Record<string, string> {
  const texts = new Map<string, string>(), order: string[] = [], hex: Record<string, string> = {};
  const go = (m: Mod) => { for (const u of m.uses) go(u.mod); const t = print(m), old = texts.get(m.name); if (old === undefined) { texts.set(m.name, t); order.push(m.name); } else if (old !== t) throw new Error(`Two different modules are both called ${m.name}`); for (const x of m.mems) if (x.data) { const d = x.data, h = Array.from({ length: x.depth }, (_, i) => d[i] ?? 0).map((v) => (v >>> 0).toString(16).padStart(Math.ceil(x.w / 4), "0")).join("\n") + "\n", f = x.name + ".hex"; if (hex[f] !== undefined && hex[f] !== h) throw new Error(`Two memories both load ${f}`); hex[f] = h; } };
  go(top); return { [top.name + ".v"]: order.map((n) => texts.get(n)).join("\n"), ...hex };
}

/** The test that make check runs in Icarus Verilog: the chip, its feed and the total its pins must end on. Memories and the registers behind them start at 0, as in the simulation; a real chip never uses what they hold before it is written. */
export function checker(trial: Mod, d: Flat, ticks: number, total: number): string {
  const loads = new Set<string>(), look = (l: Do[]): void => l.forEach((s) => { if ("load" in s) loads.add(d.regs[s.to].name); else if ("when" in s) { look(s.yes); look(s.no); } else if ("on" in s) { s.arms.forEach((a) => look(a.steps)); look(s.other); } }); look(d.steps);
  const bare = d.mems.filter((m) => !m.data), sizes = [...new Set(bare.map((m) => m.depth))], mine = trial.uses.filter((u) => u.name !== "chip").map((u) => print(u.mod)), hex = (total >>> 0).toString(16).padStart(8, "0");
  return ["// Runs the chip for " + ticks + " ticks and compares everything its pins did with the simulation it was designed in.", "// Start it with: make check", "`timescale 1ns / 1ns", "", ...mine, print(trial), "module check;", "  reg clk = 1'b0;", "  wire [31:0] total;", "  wire done;", "  integer i;", "  trial t (.clk(clk), .total(total), .done(done));", "  initial begin", ...[...loads].map((n) => `    t.${n} = 0;`), ...sizes.flatMap((z) => [`    for (i = 0; i < ${z}; i = i + 1) begin`, ...bare.filter((m) => m.depth === z).map((m) => `      t.${m.name}[i] = 0;`), "    end"]), "  end", "  always #20 clk = ~clk;", "  always @(posedge clk) if (done) begin", `    if (total === 32'h${hex}) $display("The same as the simulation it was designed in, after ${ticks} ticks.");`, `    else $display("DIFFERENT from the simulation it was designed in: total %h, not ${hex}. Don't build this one.", total);`, "    $finish;", "  end", "endmodule", ""].join("\n");
}
