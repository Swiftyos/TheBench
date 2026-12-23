// A drawing of how the parts of a chip are joined up, as boxes and arrows, worked out from the same description as everything else.
import type { Bits, Mod, Net, Step, Use } from "./hdl";
import type { Size } from "./cells";
import type { Flat } from "./sim";

export type Box = { id: string; name: string; says: string; /** A part of the chip, or something plugged into it. */ kind: "part" | "outside"; /** The bigger part it sits in. */ in?: string; /** Estimated logic cells. */ cells?: number; /** Bits of memory. */ memory?: number; /** Where to draw it: column from the left, row from the top. */ col: number; row: number };
export type Arrow = { from: string; to: string; /** The wires in it, widest first. */ name: string; bits: number; wires: { name: string; bits: number; says?: string }[] };
export type Diagram = { boxes: Box[]; arrows: Arrow[]; groups: { id: string; name: string; says: string }[] };

const OUTSIDE: Record<string, [string, string, string[]]> = {
  pico: ["Pico", "sends the drawing or sound commands", ["sck", "mosi", "cs", "ready"]], serial: ["Serial port", "text to and from a computer", ["rx", "tx"]], buttons: ["Buttons", "pressed by whoever is there", ["keys"]], lights: ["Lights", "small lights on the board", ["leds"]],
  screen: ["Screen", "a monitor or television", ["hsync", "vsync", "de", "red", "green", "blue", "tmds_red", "tmds_green", "tmds_blue"]], speaker: ["Loudspeaker", "through a filter or an amplifier board", ["speaker", "bclk", "lrclk", "din"]], clock: ["Clock", "the board's crystal and clock generator", ["steady"]],
}, NAMES: Record<string, string> = { wake: "Power up", spi: "SPI", intake: "Word sorter", engine: "Drawing engine", scan: "Scanner", pixels: "Picture memory", dvi: "DVI coder", cpu: "Processor", buttons: "Button steadier", send: "Serial out", hear: "Serial in", synth: "Synth", buzz: "One-pin sound", i2s: "I2S sender", player: "Tune player", gpu: "Graphics", computer: "Computer" };
/** Drawn at the left edge; the other outside things go at the right. */ const LEFT = ["outside.clock", "outside.pico", "outside.buttons"];
/** Shown as a frame with its parts inside. */ const OPEN = new Set(["gpu", "computer"]);
type Place = { mod: Mod; path: string; up?: Place; use?: Use };

export function diagram(top: Mod, d: Flat, size: Size): Diagram {
  const boxes = new Map<string, Box>(), arrows = new Map<string, Arrow>(), groups: Diagram["groups"] = [], pinOf = (n: string) => Object.keys(OUTSIDE).find((k) => OUTSIDE[k][2].includes(n))!, OWN = "computer.memory";
  const within = (id: string, name: string) => (id === OWN ? name === "computer" : name === id || name.startsWith(id + ".")), put = (id: string, name: string, says: string, kind: Box["kind"], group?: string) => { if (!boxes.has(id)) boxes.set(id, { id, name, says, kind, col: 0, row: 0, ...(group ? { in: group } : {}), ...(kind === "part" ? { cells: Object.entries(size.parts).reduce((s, [k, n]) => s + (within(id, k) ? n : 0), 0), memory: d.mems.reduce((s, m) => s + (within(id, m.name.split(".").slice(0, -1).join(".")) ? m.w * m.depth : 0), 0) } : {}) }); return id; };
  const outside = (pin: string) => { const k = pinOf(pin), [name, says] = OUTSIDE[k]; return put("outside." + k, name, says, "outside"); }, child = (p: Place, u: Use): Place => ({ mod: u.mod, path: p.path ? `${p.path}.${u.name}` : u.name, up: p, use: u });
  /** One bundle can come from several places in the same box, but is never wider than where it goes. */ const join = (from: string, to: string, name: string, bits: number, most: number, says?: string) => { if (from === to) return; const k = `${from}>${to}`, a = arrows.get(k) ?? { from, to, name: "", bits: 0, wires: [] }, w = a.wires.find((x) => x.name === name); if (w) w.bits = Math.min(most, w.bits + bits); else a.wires.push({ name, bits: Math.min(most, bits), ...(says ? { says } : {}) }); arrows.set(k, a); };
  const setters = (l: Step[], n: Net): Bits[] => l.flatMap((s) => ("set" in s ? (s.set === n ? [s.v] : []) : "when" in s ? [...setters(s.yes, n), ...setters(s.no, n)] : "on" in s ? [...s.arms.flatMap((a) => setters(a.steps, n)), ...setters(s.other, n)] : [])), every = (l: Step[]): Bits[] => l.flatMap((s) => ("set" in s ? [s.v] : "when" in s ? [s.when, ...every(s.yes), ...every(s.no)] : "on" in s ? [s.on, ...s.arms.flatMap((a) => every(a.steps)), ...every(s.other)] : "store" in s ? [s.at, s.v] : [s.at]));
  /** Everything a value comes from, followed back to the edge of a box. */
  const back = (p: Place, e: Bits, hit: (id: string, w: number) => void, seen = new Set<Net>()): void => {
    if (e.op !== "net") { e.a.forEach((x) => back(p, x, hit, seen)); return; } const n = e.net!; if (seen.has(n)) return; seen.add(n);
    if (n.kind === "in") { if (p.up) back(p.up, p.use!.ins[n.name], hit, seen); else hit(outside(n.name), n.w); return; }
    if (n.kind === "tie") { const u = p.mod.uses.find((x) => Object.values(x.outs).includes(n))!, port = Object.keys(u.outs).find((k) => u.outs[k] === n)!, c = child(p, u); if (OPEN.has(u.mod.name)) back(c, c.mod.nets.find((x) => x.kind === "out" && x.name === port)!.from!, hit, seen); else hit(c.path, n.w); return; }
    if (n.kind !== "reg") { back(p, n.from!, hit, seen); return; } if (p.mod.name === "computer") hit(OWN, n.w); else for (const b of p.mod.blocks) for (const v of setters(b.steps, n)) back(p, v, hit, seen);
  };
  const walk = (p: Place, group?: string): void => { for (const u of p.mod.uses) { const c = child(p, u); if (OPEN.has(u.mod.name)) { groups.push({ id: c.path, name: NAMES[u.mod.name] ?? u.name, says: u.mod.says }); walk(c, c.path); continue; } put(c.path, NAMES[u.mod.name] ?? u.name, u.mod.says, "part", group); for (const [k, e] of Object.entries(u.ins)) back(p, e, (id, w) => join(id, c.path, k, w, e.w, u.mod.nets.find((n) => n.name === k)?.says)); }
    if (p.mod.name === "computer") { put(OWN, "Memory and ports", "Holds the program and its data, and the addresses where lights, buttons and the other parts answer.", "part", group); for (const b of p.mod.blocks) for (const e of every(b.steps)) { const leaf = (x: Bits): void => { if (x.op !== "net") { x.a.forEach(leaf); return; } back(p, x, (id, w) => join(id, OWN, x.net!.name.replace(/^(cpu|hear|buttons|send)_/, ""), w, x.w)); }; leaf(e); } } };
  const root: Place = { mod: top, path: "" }; walk(root); for (const n of top.nets) if (n.kind === "out" && pinOf(n.name)) back(root, n.from!, (id, w) => join(id, outside(n.name), n.name, w, n.w, n.says));
  // Columns: each part goes to the right of what feeds it, leaving out arrows that lead back. Rows: each frame gets a band of its own, so frames never overlap.
  const all = [...boxes.values()], list = [...arrows.values()], inner = all.filter((b) => b.kind === "part").map((b) => b.id), next = (id: string) => list.filter((a) => a.from === id && inner.includes(a.to)).map((a) => a.to), state = new Map<string, 1 | 2>(), order: string[] = [], ahead = new Set<string>(), go = (id: string): void => { state.set(id, 1); for (const t of next(id)) { if (state.get(t) !== 1) ahead.add(`${id}>${t}`); if (!state.has(t)) go(t); } state.set(id, 2); order.unshift(id); };
  for (const id of [...LEFT.filter((f) => boxes.has(f)), ...inner]) if (!state.has(id)) go(id); for (const id of inner) boxes.get(id)!.col = 1; for (const id of order) for (const t of next(id)) if (ahead.has(`${id}>${t}`)) boxes.get(t)!.col = Math.max(boxes.get(t)!.col, boxes.get(id)!.col + 1);
  const far = 1 + Math.max(...all.map((b) => b.col)), busy = (b: Box) => list.reduce((n, a) => n + (a.from === b.id || a.to === b.id ? a.wires.reduce((t, w) => t + w.bits, 0) : 0), 0); let down = 0;
  for (const g of [...groups.map((x) => x.id), undefined]) {
    const mine = all.filter((b) => b.kind === "part" && b.in === g), drop = (b: Box, from: number) => { let k = from; while (mine.some((o) => o !== b && o.col === b.col && o.row === k)) k++; b.row = k; }; mine.forEach((b) => { b.row = -1; }); mine.forEach((b) => drop(b, 0));
    // Where an arrow would run through a box, the least busy of the three moves down a row.
    for (let i = 0; i < 20; i++) { let who: Box[] | undefined; for (const a of list) { const p = boxes.get(a.from)!, q = boxes.get(a.to)!, x = mine.includes(p) && mine.includes(q) && p.row === q.row && mine.find((b) => b.row === p.row && (p.col - b.col) * (q.col - b.col) < 0); if (x) { who = [p, q, x]; break; } } if (!who) break; const b = who.sort((x, y) => busy(x) - busy(y))[0]; drop(b, b.row + 1); }
    const tall = 1 + Math.max(-1, ...mine.map((b) => b.row)); for (const b of mine) b.row += down; down += tall;
  }
  for (const side of [0, far]) all.filter((b) => b.kind === "outside" && (LEFT.includes(b.id) ? 0 : far) === side).forEach((b, i) => { b.col = side; b.row = i; });
  for (const a of list) { a.wires.sort((x, y) => y.bits - x.bits); a.bits = a.wires.reduce((s, w) => s + w.bits, 0); a.name = a.wires.slice(0, 3).map((w) => w.name).join(", ") + (a.wires.length > 3 ? ` and ${a.wires.length - 3} more` : ""); } return { boxes: all, arrows: list, groups };
}
