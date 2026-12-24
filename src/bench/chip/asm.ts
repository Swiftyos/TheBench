// Turns a written program into numbers for the processor, for both of them.
export type Program = { words: number[]; /** Which line of the source each instruction came from, by word. */ lines: { at: number; line: number; text: string }[]; labels: Record<string, number> };
type Names = Map<string, number>;

const NAMES = "zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6".split(" ");
const ESC: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0", "\\": "\\", '"': '"', "'": "'" }, unquote = (s: string) => s.replace(/\\(.)/g, (_, c: string) => ESC[c] ?? c);
/** Works out a number, a name, or a sum of those. Undefined if a name isn't known yet. */
function value(text: string, names: Names): number | undefined {
  let sum = 0, op = "+", rest = text.trim(); if (!rest) return undefined;
  while (rest) { const q = /^(-\s*)?(0x[0-9a-f]+|0b[01]+|\d+|'(?:\\.|[^\\'])'|[a-z_.$][\w.$]*)\s*/i.exec(rest); if (!q) throw new Error(`can't read "${text}"`); const t = q[2], v = /^'/.test(t) ? unquote(t.slice(1, -1)).charCodeAt(0) : /^\d/.test(t) ? Number(t) : names.get(t); if (v === undefined) return undefined; const x = q[1] ? -v : v; sum = op === "+" ? sum + x : op === "-" ? sum - x : sum * x; rest = rest.slice(q[0].length); if (rest) { op = rest[0]; if (!"+-*".includes(op)) throw new Error(`can't read "${text}"`); rest = rest.slice(1).trim(); if (!rest) throw new Error(`"${text}" stops short`); } } return sum;
}
/** Commas split a line, but not inside quotes. */
const parts = (s: string) => s.match(/(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'|[^,"'])+/g)?.map((x) => x.trim()) ?? [];
const strip = (s: string) => { let q = ""; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === "\\") i++; else if (c === q) q = ""; } else if (c === '"' || (c === "'" && /^'(\\.|[^\\'])'/.test(s.slice(i)))) q = c; else if (c === "#" || c === ";" || (c === "/" && s[i + 1] === "/")) return s.slice(0, i); } return s; };
/** What the two assemblers share: labels, names, data, two passes. unit is bytes per address. */
function pass(src: string, unit: 1 | 2, code: (op: string, a: string[], at: number, names: Names, last: boolean) => number[] | null): Program {
  const names: Names = new Map(), labels: Record<string, number> = {}, size = unit === 1 ? 4 : 2; let bytes: number[] = [], lines: Program["lines"] = [];
  for (const last of [false, true]) {
    bytes = []; lines = []; const put = (v: number, n: number) => { for (let i = 0; i < n; i++) bytes.push(Math.floor((v < 0 ? v + 2 ** 32 : v) / 256 ** i) & 255); }, align = (n: number) => { while (bytes.length % n) bytes.push(0); };
    src.split("\n").forEach((raw, i) => {
      try {
        let s = strip(raw).trim(), l: RegExpExecArray | null; while ((l = /^([a-z_.$][\w.$]*)\s*:\s*/i.exec(s))) { if (!last && l[1] in labels) throw new Error(`${l[1]} is defined twice`); if (!/^\.(byte|string|asci[iz])/.test(s.slice(l[0].length))) align(size); names.set(l[1], bytes.length / unit); labels[l[1]] = bytes.length / unit; s = s.slice(l[0].length); } if (!s) return;
        const [, op, rest] = /^(\S+)\s*(.*)$/.exec(s)!, a = parts(rest), num = (t: string) => { const v = value(t, names); if (v === undefined && last) throw new Error(`${t} isn't defined`); return v ?? 0; };
        if (op === ".equ") { const v = value(a[1], names); if (v === undefined) throw new Error(`${a[1]} must be known before here`); names.set(a[0], v); return; }
        if (op === ".word") { align(size); a.forEach((t) => put(num(t), size)); return; } if (op === ".half") { align(2); a.forEach((t) => put(num(t), 2)); return; } if (op === ".byte") { a.forEach((t) => put(num(t), 1)); return; } if (op === ".space" || op === ".zero") { const n = num(a[0]) * (unit === 1 ? 1 : 2); for (let j = 0; j < n; j++) bytes.push(0); return; }
        // Everything goes in one place, in the order written, so words that sort a program into sections do nothing.
        if (/^\.(text|data|globl|global|section|option|type|size)$/.test(op)) return; if (op === ".align") { align(Math.max(size, 2 ** num(a[0]))); return; }
        // Letters take a byte each on RISC-V and a whole word each on the easy one.
        if (/^\.(string|asci[iz])$/.test(op)) { if (!/^".*"$/.test(a[0] ?? "")) throw new Error("the text must be in double quotes"); for (const c of unquote(a[0].slice(1, -1)) + (op === ".ascii" ? "" : "\0")) put(c.charCodeAt(0), unit); return; }
        align(size); names.set(".", bytes.length / unit); const words = code(op.toLowerCase(), a, bytes.length / unit, names, last); if (!words) throw new Error(`there is no instruction called ${op}`); words.forEach((w, j) => { lines.push({ at: bytes.length / size, line: i + 1, text: j ? "" : raw.trim() }); put(w, size); });
      } catch (e) { throw new Error(`Line ${i + 1}, "${raw.trim()}": ${e instanceof Error ? e.message : e}`); }
    });
  }
  while (bytes.length % size) bytes.push(0); return { words: Array.from({ length: bytes.length / size }, (_, i) => bytes.slice(i * size, i * size + size).reduce((s, b, j) => s + b * 256 ** j, 0)), lines, labels };
}

const F3: Record<string, number> = { add: 0, sub: 0, sll: 1, slt: 2, sltu: 3, xor: 4, srl: 5, sra: 5, or: 6, and: 7, beq: 0, bne: 1, blt: 4, bge: 5, bltu: 6, bgeu: 7, lb: 0, lh: 1, lw: 2, lbu: 4, lhu: 5, sb: 0, sh: 1, sw: 2 };
/** RISC-V, with the usual short forms such as li, mv, call and ret. */
export const riscv = (src: string): Program => pass(src, 1, function code(op, a, at, names, last): number[] | null {
  const reg = (t = ""): number => { const i = NAMES.indexOf(t), x = /^x(\d+)$/.exec(t); if (i >= 0) return i; if (t === "fp") return 8; if (x && Number(x[1]) < 32) return Number(x[1]); throw new Error(t ? `"${t}" isn't a register` : "a register is missing"); };
  const num = (t = "", min = -2048, max = 2047): number => { const part = /^%(hi|lo)\((.*)\)$/.exec(t), v0 = value(part ? part[2] : t, names); if (v0 === undefined) { if (last || !t) throw new Error(t ? `${t} isn't defined` : "a number is missing"); return 0; } const v = part ? (part[1] === "hi" ? ((v0 + 0x800) >>> 12) & 0xfffff : ((v0 & 0xfff) ^ 0x800) - 0x800) : v0; if (last && (v < min || v > max)) throw new Error(`${v} is outside ${min} to ${max}`); return v; };
  const R = (f7: number, r2: number, r1: number, f3: number, d: number, k: number) => ((f7 << 25) | (r2 << 20) | (r1 << 15) | (f3 << 12) | (d << 7) | k) >>> 0, I = (v: number, r1: number, f3: number, d: number, k: number) => (((v & 0xfff) << 20) | (r1 << 15) | (f3 << 12) | (d << 7) | k) >>> 0, U = (v: number, d: number, k: number) => ((v << 12) | (d << 7) | k) >>> 0;
  const B = (f3: number, r1: number, r2: number, to: string) => { const v = num(to, 0, 2 ** 31) - at; if (last && (v < -4096 || v > 4094)) throw new Error(`${to} is too far for a branch`); return ((((v >> 12) & 1) << 31) | (((v >> 5) & 63) << 25) | (r2 << 20) | (r1 << 15) | (f3 << 12) | (((v >> 1) & 15) << 8) | (((v >> 11) & 1) << 7) | 0x63) >>> 0; }, J = (d: number, to: string) => { const v = num(to, 0, 2 ** 31) - at; if (last && (v < -1048576 || v > 1048574)) throw new Error(`${to} is too far for a jump`); return ((((v >> 20) & 1) << 31) | (((v >> 1) & 1023) << 21) | (((v >> 11) & 1) << 20) | (((v >> 12) & 255) << 12) | (d << 7) | 0x6f) >>> 0; };
  const spot = (t = ""): [string, number] => { const q = /^(.*)\(\s*(\w+)\s*\)$/.exec(t); if (!q) throw new Error(`"${t}" should look like 4(sp)`); return [q[1].trim() || "0", reg(q[2])]; }, wide = (d: number, v: number) => [U(((v + 0x800) >>> 12) & 0xfffff, d, 0x37), I(v, d, 0, d, 0x13)];
  if (["add", "sub", "sll", "slt", "sltu", "xor", "srl", "sra", "or", "and"].includes(op)) return [R(op === "sub" || op === "sra" ? 32 : 0, reg(a[2]), reg(a[1]), F3[op], reg(a[0]), 0x33)]; if (["addi", "slti", "sltiu", "xori", "ori", "andi"].includes(op)) return [I(num(a[2]), reg(a[1]), F3[op === "sltiu" ? "sltu" : op.slice(0, -1)], reg(a[0]), 0x13)];
  if (["slli", "srli", "srai"].includes(op)) return [R(op === "srai" ? 32 : 0, num(a[2], 0, 31), reg(a[1]), F3[op.slice(0, -1)], reg(a[0]), 0x13)]; if (["lb", "lh", "lw", "lbu", "lhu"].includes(op)) { const [v, r] = spot(a[1]); return [I(num(v), r, F3[op], reg(a[0]), 3)]; } if (["sb", "sh", "sw"].includes(op)) { const [t, r] = spot(a[1]), v = num(t); return [R((v >> 5) & 127, reg(a[0]), r, F3[op], v & 31, 0x23)]; }
  if (["beq", "bne", "blt", "bge", "bltu", "bgeu"].includes(op)) return [B(F3[op], reg(a[0]), reg(a[1]), a[2])]; const swap: Record<string, string> = { bgt: "blt", ble: "bge", bgtu: "bltu", bleu: "bgeu" }; if (swap[op]) return [B(F3[swap[op]], reg(a[1]), reg(a[0]), a[2])]; const zero: Record<string, [string, boolean]> = { beqz: ["beq", false], bnez: ["bne", false], bltz: ["blt", false], bgez: ["bge", false], bgtz: ["blt", true], blez: ["bge", true] }; if (zero[op]) { const [n, turn] = zero[op], r = reg(a[0]); return [B(F3[n], turn ? 0 : r, turn ? r : 0, a[1])]; }
  switch (op) {
    case "lui": return [U(num(a[1], 0, 0xfffff), reg(a[0]), 0x37)]; case "auipc": return [U(num(a[1], 0, 0xfffff), reg(a[0]), 0x17)]; case "jal": return [a.length === 1 ? J(1, a[0]) : J(reg(a[0]), a[1])]; case "j": return [J(0, a[0])]; case "call": return [J(1, a[0])]; case "ret": return [I(0, 1, 0, 0, 0x67)]; case "jr": return [I(0, reg(a[0]), 0, 0, 0x67)];
    case "jalr": { if (a.length === 1) return [I(0, reg(a[0]), 0, 1, 0x67)]; const [v, r] = spot(a[1]); return [I(num(v), r, 0, reg(a[0]), 0x67)]; } case "fence": return [0x0ff0000f]; case "ecall": return [0x73]; case "ebreak": return [0x100073]; case "nop": return [0x13]; case "mv": return [I(0, reg(a[1]), 0, reg(a[0]), 0x13)]; case "not": return [I(-1, reg(a[1]), 4, reg(a[0]), 0x13)]; case "neg": return [R(32, reg(a[1]), 0, 0, reg(a[0]), 0x33)]; case "seqz": return [I(1, reg(a[1]), 3, reg(a[0]), 0x13)]; case "snez": return [R(0, reg(a[1]), 0, 3, reg(a[0]), 0x33)];
    case "la": return wide(reg(a[0]), num(a[1], 0, 2 ** 32 - 1)); case "li": { const v = value(a[1] ?? "", names), d = reg(a[0]); if (v === undefined) throw new Error(`${a[1]} must be known before here; use la for a label`); if (v < -(2 ** 31) || v > 2 ** 32 - 1) throw new Error(`${v} doesn't fit in 32 bits`); const s = v | 0; return s >= -2048 && s <= 2047 ? [I(s, 0, 0, d, 0x13)] : s & 0xfff ? wide(d, s) : [U(s >>> 12, d, 0x37)]; }
  } return null;
});

/** The easy processor's own language. */
export const simple = (src: string): Program => pass(src, 2, (op, a, at, names, last): number[] | null => {
  const reg = (t = ""): number => { const x = /^r([0-7])$/.exec(t); if (!x) throw new Error(t ? `"${t}" isn't a register` : "a register is missing"); return Number(x[1]); }, num = (t = "", min: number, max: number): number => { const v = value(t, names); if (v === undefined) { if (last || !t) throw new Error(t ? `${t} isn't defined` : "a number is missing"); return 0; } if (last && (v < min || v > max)) throw new Error(`${v} is outside ${min} to ${max}`); return v; };
  const far = (t = "") => { const v = num(t, 0, 65535) - at; if (last && (v < -256 || v > 255)) throw new Error(`${t} is too far; load its address and use jr`); return v & 511; }, spot = (t = ""): [number, number] => { const q = /^\[\s*(\w+)\s*(?:([+-])\s*(.+))?\]$/.exec(t); if (!q) throw new Error(`"${t}" should look like [r1 + 2]`); const v = q[3] ? num(q[3], -32, 32) : 0; return [reg(q[1]), (q[2] === "-" ? -v : v) & 63]; };
  const math = ["add", "sub", "and", "or", "xor", "lt", "shl", "shr"].indexOf(op); if (math >= 0) return [(reg(a[0]) << 9) | (reg(a[1]) << 6) | (math < 6 ? reg(a[2]) << 3 : 0) | math];
  switch (op) {
    case "addi": return [0x1000 | (reg(a[0]) << 9) | (reg(a[1]) << 6) | (num(a[2], -32, 31) & 63)]; case "mv": return [0x1000 | (reg(a[0]) << 9) | (reg(a[1]) << 6)]; case "li": return [0x2000 | (reg(a[0]) << 9) | (num(a[1], -256, 255) & 511)]; case "set": return [0x3000 | (reg(a[0]) << 9), num(a[1], -32768, 65535) & 0xffff]; case "ld": { const [r, v] = spot(a[1]); return [0x4000 | (reg(a[0]) << 9) | (r << 6) | v]; } case "st": { const [r, v] = spot(a[1]); return [0x5000 | (reg(a[0]) << 9) | (r << 6) | v]; }
    case "bz": return [0x6000 | (reg(a[0]) << 9) | far(a[1])]; case "bnz": return [0x7000 | (reg(a[0]) << 9) | far(a[1])]; case "jal": return [0x8000 | (reg(a[0]) << 9) | far(a[1])]; case "jr": return [0x9000 | (reg(a[1] ?? "r6") << 9) | (reg(a[0]) << 6)]; case "halt": return [0xf000];
  } return null;
});
