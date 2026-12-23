// The electrical design as components and nets. The diagram, netlist, connection table and KiCad file are all printed from this.
// Symbols follow IEC 60617, reference letters IEC 81346-2 as commonly used (R, C, D, S, M, B, G, A).
import { PART, PICO_PINS, type PartId } from "./catalogue";
import type { Spec } from "./spec";

export type Pin = { no: string; name: string; net: string };
export type Kind = "module" | "R" | "LDR" | "POT" | "LED" | "D" | "C" | "SW" | "PB" | "BZ" | "M" | "BAT";
export type Comp = { ref: string; kind: Kind; value: string; part: PartId | "pico" | "power"; pins: Pin[] };
export const NC = "";

/** Motors, pump and light bar drink from LOAD, which is USB 5 V or the switched battery. Never the 3.3 V regulator. */
export function circuit(spec: Spec): Comp[] {
  const out: Comp[] = [], count: Record<string, number> = {}, usb = spec.power === "usb";
  const LOAD = usb ? "VBUS" : "VBAT_SW";
  const add = (letter: string, kind: Kind, value: string, part: Comp["part"], pins: [string, string][]) => {
    const n = (count[letter] = (count[letter] ?? 0) + 1);
    out.push({ ref: letter + n, kind, value, part, pins: pins.map(([name, net], i) => ({ no: String(i + 1), name, net })) });
  };
  const used = new Set(spec.parts.flatMap((id) => PART[id].wires.map((w) => w.to)));
  out.push({ ref: "A1", kind: "module", value: "Raspberry Pi Pico", part: "pico", pins: PICO_PINS.map((name, i) => ({ no: String(i + 1), name, net: name === "GND" ? "GND" : name === "VSYS" ? (usb ? NC : "VSYS") : name === "VBUS" ? (usb && used.has("LOAD") ? "VBUS" : NC) : used.has(name as never) ? name : NC })) });
  count.A = 1;
  if (!usb) {
    add("G", "BAT", "3 × AA, 4.5 V", "power", [["+", "VBAT"], ["-", "GND"]]);
    add("S", "SW", "On/off", "power", [["1", "VBAT"], ["2", "VBAT_SW"]]);
    add("D", "D", "1N5817", "power", [["A", "VBAT_SW"], ["K", "VSYS"]]);
  }
  for (const id of spec.parts) {
    const wires = PART[id].wires, net = (to: string) => (to === "LOAD" ? LOAD : to);
    const module = (value: string, letter = "A", drop = /^$/, strip = /^$/) => add(letter, "module", value, id, wires.filter((w) => !drop.test(w.pin)).map((w) => [w.pin.replace(strip, ""), net(w.to)]));
    if (id === "distance") module("RCWL-1601"); else if (id === "climate") module("SHT31"); else if (id === "motion") module("AM312"); else if (id === "soil") module("Soil sensor v1.2"); else if (id === "screen") module("SSD1306 OLED"); // On 5 V the light bar wants a taller signal than the Pico's 3.3 V. A plain diode brings its supply down to where it listens.
    else if (id === "lights") { add("A", "module", "8 × WS2812", id, wires.map((w) => [w.pin, usb && w.to === "LOAD" ? "VLED" : net(w.to)])); if (usb) add("D", "D", "1N4001", id, [["A", LOAD], ["K", "VLED"]]); }
    else if (id === "light") { add("R", "LDR", "GL5528", id, [["1", "3V3"], ["2", "GP26"]]); add("R", "R", "10 kΩ", id, [["1", "GP26"], ["2", "GND"]]); }
    else if (id === "button") add("S", "PB", "12 mm button", id, [["1", "GP7"], ["2", "GND"]]);
    else if (id === "knob") add("R", "POT", "10 kΩ lin", id, [["1", "GND"], ["2", "GP27"], ["3", "3V3"]]);
    else if (id === "lamp") { add("R", "R", "330 Ω", id, [["1", "GP10"], ["2", "LED_A"]]); add("P", "LED", "5 mm LED", id, [["A", "LED_A"], ["K", "GND"]]); }
    else if (id === "buzzer") { add("R", "R", "100 Ω", id, [["1", "GP8"], ["2", "BZ_P"]]); add("P", "BZ", "Passive piezo", id, [["+", "BZ_P"], ["-", "GND"]]); }
    else if (id === "servo") { module("SG90 servo", "M"); add("C", "C", "470 µF", id, [["+", LOAD], ["-", "GND"]]); }
    else if (id === "pump") {
      add("A", "module", "MOSFET module", id, [["SIG", "GP9"], ["VIN", LOAD], ["GND", "GND"], ["OUT+", "PUMP_P"], ["OUT-", "PUMP_N"]]);
      add("M", "M", "5 V pump", id, [["+", "PUMP_P"], ["-", "PUMP_N"]]); add("D", "D", "1N5819", id, [["A", "PUMP_N"], ["K", "PUMP_P"]]);
    } else if (id === "wheels") {
      const inputs = wires.map((w): [string, string] => [w.pin.replace("DRV ", ""), net(w.to)]);
      add("A", "module", "DRV8833", id, [...inputs, ["OUT1", "MOT_L1"], ["OUT2", "MOT_L2"], ["OUT3", "MOT_R1"], ["OUT4", "MOT_R2"]]);
      add("M", "M", "Left N20", id, [["1", "MOT_L1"], ["2", "MOT_L2"]]); add("M", "M", "Right N20", id, [["1", "MOT_R1"], ["2", "MOT_R2"]]);
    }
  }
  return out;
}
export const nets = (list: Comp[]) => {
  const out = new Map<string, { ref: string; pin: Pin }[]>();
  for (const c of list) for (const pin of c.pins) if (pin.net !== NC) out.set(pin.net, [...(out.get(pin.net) ?? []), { ref: c.ref, pin }]);
  return out;
};

/** Mistakes that would stop it working or damage something. An empty list is the only pass. */
export function electricalFaults(list: Comp[]): string[] {
  const out: string[] = [], all = nets(list), rails = ["3V3", "GND", "VBUS", "VBAT", "VBAT_SW", "VSYS"];
  for (const [name, pins] of all) if (pins.length < 2) out.push(`${name} goes nowhere (${pins[0].ref} ${pins[0].pin.name})`);
  for (const c of list) {
    if (c.kind !== "module" && new Set(c.pins.map((p) => p.net)).size < 2) out.push(`${c.ref} is shorted`);
    if (c.kind === "module" && c.part !== "pico" && !c.pins.some((p) => p.net === "GND")) out.push(`${c.ref} has no ground`);
    if (c.kind === "LED" && !list.some((r) => r.kind === "R" && r.pins.some((p) => p.net === c.pins[0].net))) out.push(`${c.ref} has no resistor`);
  }
  // Two outputs on one pin is only right for the shared I²C pair.
  for (const [name, pins] of all) if (/^GP/.test(name) && !["GP4", "GP5", "GP26"].includes(name) && pins.length > 2) out.push(`${name} is shared by ${pins.map((p) => p.ref).join(", ")}`);
  for (const c of list) if (["servo", "pump", "wheels", "lights"].includes(c.part)) for (const p of c.pins) if (/^(5V|RED|VIN|VM)$/.test(p.name) && p.net === "3V3") out.push(`${c.ref} runs from 3.3 V`);
  if (!rails.slice(1, 2).every((r) => all.has(r))) out.push("No ground");
  return out;
}

// ---- KiCad ----
const KI = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
/** Repeatable ids, so the same build always gives the same file. */
function uuid(seed: string) {
  let h = 0x811c9dc5; const next = (salt: number) => { for (const c of seed + salt) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0; return h.toString(16).padStart(8, "0"); };
  const x = next(1) + next(2) + next(3) + next(4);
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-a${x.slice(17, 20)}-${x.slice(20, 32)}`;
}
/** A real schematic file: one box per component, joined by named global labels. */
export function kicad(spec: Spec, date: string): string {
  const list = circuit(spec), root = uuid(spec.name + "root"), P = 2.54, size = '(effects (font (size 1.27 1.27)))';
  const symbols: string[] = [], placed: string[] = [];
  let x = 60 * P / 2, y = 20 * P, tallest = 0;
  for (const c of list) {
    const half = Math.ceil(c.pins.length / 2), sides = c.pins.length > 8 ? [c.pins.slice(0, half), [...c.pins.slice(half)].reverse()] : [c.pins, []];
    const rows = Math.max(...sides.map((s) => s.length)), W = (c.part === "pico" ? 6 : 5) * P, H = rows * P + P, id = `Bench:${c.ref}`;
    const pins = sides.flatMap((s, side) => s.map((p, i) => ({ p, x: side ? W + P : -W - P, y: H / 2 - P - i * P, turn: side ? 180 : 0 })));
    symbols.push(`(symbol ${KI(id)} (pin_names (offset 1.016)) (exclude_from_sim no) (in_bom yes) (on_board yes)
  (property "Reference" ${KI(c.ref.replace(/\d+$/, ""))} (at 0 ${H / 2 + P} 0) ${size}) (property "Value" ${KI(c.value)} (at 0 ${-H / 2 - P} 0) ${size}) (property "Footprint" "" (at 0 0 0) (effects (font (size 1.27 1.27)) hide)) (property "Datasheet" "" (at 0 0 0) (effects (font (size 1.27 1.27)) hide)) (property "Description" ${KI(c.value)} (at 0 0 0) (effects (font (size 1.27 1.27)) hide))
  (symbol ${KI(c.ref + "_0_1")} (rectangle (start ${-W} ${H / 2}) (end ${W} ${-H / 2}) (stroke (width 0.254) (type default)) (fill (type background))))
  (symbol ${KI(c.ref + "_1_1")} ${pins.map(({ p, x, y, turn }) => `(pin passive line (at ${x} ${y.toFixed(2)} ${turn}) (length ${P}) (name ${KI(p.name)} ${size}) (number ${KI(p.no)} ${size}))`).join("\n    ")}))`);
    if (x + W * 2 > 380) { x = 30 * P; y += tallest + 6 * P; tallest = 0; }
    // Everything sits on the 1.27 mm grid, or KiCad won't call it connected.
    const g = (v: number) => Math.round(v / 1.27) * 1.27, cx = g(x + W), cy = g(y + H / 2);
    placed.push(`(symbol (lib_id ${KI(id)}) (at ${cx.toFixed(2)} ${cy.toFixed(2)} 0) (unit 1) (exclude_from_sim no) (in_bom yes) (on_board yes) (dnp no) (uuid ${KI(uuid(spec.name + c.ref))})
  (property "Reference" ${KI(c.ref)} (at ${cx.toFixed(2)} ${(cy - H / 2 - P).toFixed(2)} 0) ${size}) (property "Value" ${KI(c.value)} (at ${cx.toFixed(2)} ${(cy + H / 2 + P).toFixed(2)} 0) ${size}) (property "Footprint" "" (at ${cx.toFixed(2)} ${cy.toFixed(2)} 0) (effects (font (size 1.27 1.27)) hide)) (property "Datasheet" "" (at ${cx.toFixed(2)} ${cy.toFixed(2)} 0) (effects (font (size 1.27 1.27)) hide))
  ${pins.map(({ p }) => `(pin ${KI(p.no)} (uuid ${KI(uuid(spec.name + c.ref + "p" + p.no))}))`).join(" ")}
  (instances (project ${KI("bench")} (path ${KI("/" + root)} (reference ${KI(c.ref)}) (unit 1)))))`);
    for (const { p, x: px, y: py, turn } of pins) {
      const at = `${(cx + px).toFixed(2)} ${(cy - py).toFixed(2)}`;
      placed.push(p.net === NC ? `(no_connect (at ${at}) (uuid ${KI(uuid(spec.name + c.ref + "n" + p.no))}))` : `(global_label ${KI(p.net)} (shape passive) (at ${at} ${turn ? 0 : 180}) (effects (font (size 1.27 1.27)) (justify ${turn ? "left" : "right"})) (uuid ${KI(uuid(spec.name + c.ref + "l" + p.no))}))`);
    }
    x += W * 2 + 16 * P; tallest = Math.max(tallest, H);
  }
  return `(kicad_sch (version 20231120) (generator "protoran_bench") (generator_version "1") (uuid ${KI(root)}) (paper "A3")
(title_block (title ${KI(spec.name)}) (date ${KI(date)}) (rev "A") (company "") (comment 1 "DRAFT. Not checked by a person"))
(lib_symbols
${symbols.join("\n")})
${placed.join("\n")}
(sheet_instances (path "/" (page "1"))))
`;
}
