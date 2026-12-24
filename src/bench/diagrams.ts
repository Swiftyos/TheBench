// Circuit sheets: an overview, a schematic with IEC 60617 symbols, and the connection list. All drawn from circuit().
import { ACTION, PART, SIGNAL, type PartId } from "./catalogue";
import { circuit, NC, nets, type Comp } from "./circuit";
import type { Drawing } from "./blueprints";
import { powerBudget } from "./engine";
import { describeRule, history, slug, type Spec } from "./spec";
import { clip, frame, Sheet, THIN, TITLE, WIDE, wrap } from "./sheet";

const P = 6; // pitch of signal wires
const LINE = `fill="none" stroke="#000" stroke-width="${WIDE}" stroke-linecap="round" stroke-linejoin="round"`;
const RAIL: Record<string, string> = { "3V3": "3V3", VBUS: "VBUS 5 V", VBAT: "VBAT", VBAT_SW: "VBAT_SW", VSYS: "VSYS" };

/** An ordinary diode. The hooks on the other one mark a Schottky. */
const PLAIN = "M0 0H5M5 -2V2L9 0ZM9 -2V2M9 0H14";
/** Every two-terminal symbol is 14 long, drawn left to right, then turned. */
const SYMBOL: Partial<Record<Comp["kind"], string>> = {
  R: "M0 0H3.5M3.5 -1.6H10.5V1.6H3.5ZM10.5 0H14",
  LDR: "M0 0H3.5M3.5 -1.6H10.5V1.6H3.5ZM10.5 0H14M4 -6L6.2 -2.8M4.6 -3.4L6.2 -2.8L6.3 -4.5M7 -6L9.2 -2.8M7.6 -3.4L9.2 -2.8L9.3 -4.5",
  D: "M0 0H5M5 -2V2L9 0ZM9 -2V2M9 -2H9.8V-1.3M9 2H8.2V1.3M9 0H14",
  LED: "M0 0H5M5 -2V2L9 0ZM9 -2V2M9 0H14M7 -3L9 -5.6M9 -4V-5.6L7.6 -5M10 -3L12 -5.6M12 -4V-5.6L10.6 -5",
  C: "M0 0H6.2M6.2 -2.6V2.6M7.8 -2.6V2.6M7.8 0H14M4 -2.6V-1.2M3.3 -1.9H4.7",
  SW: "M0 0H4M4 0L10.4 -2.6M10 0H14",
  PB: "M0 0H4M10 0H14M3.6 -1.9H10.4M7 -1.9V-4.6M5.6 -4.6H8.4",
  BZ: "M0 0H5M9 0H14M4 0A3 3 0 0 1 10 0ZM5.4 0V0M8.6 0V0",
  BAT: "M0 0H4M4 -3V3M5.4 -1.5V1.5M7 -3V3M8.4 -1.5V1.5M10 -3V3M11.4 -1.5V1.5M11.4 0H14",
};
class Diagram extends Sheet {
  wire(...p: number[]) { let d = `M${p[0]} ${p[1]}`; for (let i = 2; i < p.length; i += 2) { d += `L${p[i]} ${p[i + 1]}`; this.saw(p[i - 2], p[i - 1], p[i], p[i + 1]); } return this.add(`<path d="${d}" fill="none" stroke="#000" stroke-width="${THIN * 1.4}"/>`); }
  dot(x: number, y: number) { return this.circle(x, y, 0.75, 0, "#000"); }
  ground(x: number, y: number) { return this.wire(x, y, x, y + 2.5).add(`<path d="M${x - 2.4} ${y + 2.5}h4.8M${x - 1.5} ${y + 3.6}h3M${x - 0.6} ${y + 4.7}h1.2" ${LINE}/>`); }
  rail(x: number, y: number, net: string) { return this.wire(x, y, x, y - 2.5).add(`<path d="M${x - 2.2} ${y - 2.5}h4.4" ${LINE}/>`).text(x, y - 3.6, RAIL[net] ?? net, 2.5, { at: "middle" }); }
  end(x: number, y: number, net: string) { return net === "GND" ? this.ground(x, y) : this.rail(x, y, net); }
  symbol(c: Comp, x: number, y: number, turn = 0, label: "above" | "below" | "right" | "left" = "above") {
    if (c.kind === "M") this.wire(...(turn ? [x, y, x, y + 3.5, x, y + 3.5] : [x, y, x + 3.5, y])).circle(turn ? x : x + 7, turn ? y + 7 : y, 3.5, WIDE).text(turn ? x : x + 7, (turn ? y + 7 : y) + 1.25, "M", 2.5, { at: "middle" }).wire(...(turn ? [x, y + 10.5, x, y + 14] : [x + 10.5, y, x + 14, y]));
    else this.add(`<path transform="translate(${x} ${y}) rotate(${turn})" d="${/^1N4\d/.test(c.value) ? PLAIN : SYMBOL[c.kind]}" ${LINE}/>`);
    const cx = turn ? x : x + 7, cy = turn ? y + 7 * Math.sign(turn) : y;
    if (label === "above") return this.text(cx, cy - 7.2, `${c.ref}  ${c.value}`, 2.5, { at: "middle" });
    if (label === "below") return this.text(cx, cy + 6.6, `${c.ref}  ${c.value}`, 2.5, { at: "middle" });
    const side = label === "right" ? 1 : -1, at = side > 0 ? "start" : "end"; return this.text(cx + side * 5, cy - 0.8, c.ref, 2.5, { at }).text(cx + side * 5, cy + 3.2, c.value, 2.5, { at });
  }
}
type Port = { net: string; y: number };

function schematic(spec: Spec, s: Diagram) {
  const list = circuit(spec), of = (id: Comp["part"]) => list.filter((c) => c.part === id), pico = list[0];
  const LEFT: PartId[] = ["distance", "climate", "screen", "light", "motion", "button", "knob", "soil"], RIGHT: PartId[] = ["lamp", "lights", "buzzer", "servo", "pump", "wheels"];
  const boxW = 38, L = { box: 84, port: 122, bus: 134 }, B = { x0: 172, x1: 212 }, R = { port: 256, box: 256 };

  /** Draws one part's circuit with its wires ending at the `port` line. Returns the ports and the height used. */
  const cell = (id: PartId, y: number, side: -1 | 1): { ports: Port[]; h: number } => {
    const c = of(id), port = side < 0 ? L.port : R.port, out = -side; // `out` points towards the Pico
    if (c[0].kind === "module") {
      const m = c[0], sig = m.pins.filter((p) => /^GP/.test(p.net)), top = m.pins.filter((p) => RAIL[p.net]), low = m.pins.filter((p) => p.net === "GND"), extra = m.pins.filter((p) => !/^GP/.test(p.net) && !RAIL[p.net] && p.net !== "GND");
      const rows = Math.max(sig.length, extra.length), x = side < 0 ? L.box : R.box, y0 = y + 9, h = rows * P + 5;
      s.rect(x, y0, boxW, h, WIDE, "#fff").text(x, y0 - 1.5, m.ref, 2.5);
      top.forEach((p, i) => { const px = x + boxW - 9 - i * 16; s.rail(px, y0, p.net).text(px, y0 + 3.2, p.name, 2, { at: "middle" }); });
      low.forEach((p) => { s.ground(x + boxW / 2, y0 + h).text(x + boxW / 2 + 3.4, y0 + h + 3.2, p.name, 2); });
      const ports = sig.map((p, i) => { const py = y0 + 5.5 + i * P; s.text(port + (side < 0 ? -1.5 : 1.5), py + 0.9, p.name, 2, { at: side < 0 ? "end" : "start" }); return { net: p.net, y: py }; });
      s.text(x + boxW / 2 + (sig.length ? side * 4 : 0) - (extra.length ? 3 : 0), y0 + h - 1.6, m.value, 2.5, { at: "middle" });
      const ex = x + boxW, pinY = new Map(extra.map((p, i) => { const py = y0 + 5.5 + i * P; s.text(ex - 1.5, py + 0.9, p.name, 2, { at: "end" }); return [p.net, py]; }));
      if (id === "servo") { const k = c[1], cx = ex + 20; s.symbol(k, cx, y0 - 1, 90, "right").rail(cx, y0 - 1, k.pins[0].net).ground(cx, y0 + 13); return { ports, h: Math.max(h + 16, 29) }; }
      if (id === "lights" && c[1]) { const py = pinY.get("VLED")!, cx = ex + 20; s.rail(cx, y0 - 1, c[1].pins[0].net).symbol(c[1], cx, y0 - 1, 90, "right").wire(ex, py, ex + 8, py, ex + 8, y0 + 13, cx, y0 + 13); return { ports, h: Math.max(h + 16, 29) }; }
      if (id === "pump") {
        const [a, b] = [pinY.get("PUMP_P")!, pinY.get("PUMP_N")!], my = a - 4, [mx, dx] = [ex + 42, ex + 14];
        s.wire(ex, a, ex + 6, a, ex + 6, my, mx, my).wire(ex, b, ex + 6, b, ex + 6, my + 14, mx, my + 14).dot(dx, my).dot(dx, my + 14);
        s.symbol(c[1], mx, my, 90, "right").symbol(c[2], dx, my + 14, -90, "right"); return { ports, h: h + 16 };
      }
      if (id === "wheels") {
        c.slice(1).forEach((m2, i) => { const [a, b] = m2.pins.map((p) => pinY.get(p.net)!), my = y0 - 2.5 + i * 18, mx = ex + 22, vx = ex + 6 + i * 3; s.wire(ex, a, vx, a, vx, my, mx, my).wire(ex, b, vx + 6, b, vx + 6, my + 14, mx, my + 14).symbol(m2, mx, my, 90, "right"); });
        return { ports, h: Math.max(h + 16, 44) };
      }
      return { ports, h: h + 16 };
    }
    if (id === "light" || id === "knob") {
      const x = L.port - 16, y0 = y + 7;
      if (id === "light") { s.rail(x, y0, "3V3").symbol(c[0], x, y0, 90, "left").symbol(c[1], x, y0 + 14, 90, "left").ground(x, y0 + 28).dot(x, y0 + 14).wire(x, y0 + 14, port, y0 + 14); return { ports: [{ net: "GP26", y: y0 + 14 }], h: 41 }; }
      s.rail(x, y0, "3V3").add(`<path transform="translate(${x} ${y0}) rotate(90)" d="${SYMBOL.R}" ${LINE}/>`).ground(x, y0 + 14).text(x - 5, y0 + 6.2, c[0].ref, 2.5, { at: "end" }).text(x - 5, y0 + 10.2, c[0].value, 2.5, { at: "end" }).arrow(x + 1.6, y0 + 7, -1, 0, 2.2).wire(x + 1.6, y0 + 7, port, y0 + 7);
      return { ports: [{ net: "GP27", y: y0 + 7 }], h: 27 };
    }
    // A straight run from the Pico pin through each component to ground.
    const y0 = y + 10; let x = port;
    for (const k of c) { s.symbol(k, out > 0 ? x - 14 : x, y0, 0, "above"); x += side * 14 + side * (c.length > 1 && k !== c.at(-1) ? 14 : 0); if (k !== c.at(-1)) s.wire(x - side * 14, y0, x, y0); }
    s.wire(x, y0, x + side * 4, y0).ground(x + side * 4, y0);
    return { ports: [{ net: c[0].pins[0].net, y: y0 }], h: 17 };
  };

  const stack = (ids: PartId[], side: -1 | 1, from: number, to: number) => {
    const mine = ids.filter((id) => spec.parts.includes(id)), dry = new Diagram(), real = s, ports: Port[] = [];
    // Measure first, then spread the cells evenly down the page.
    s = dry; const need = mine.map((id) => cell(id, 0, side).h); s = real;
    const gap = Math.min(10, Math.max(0, (to - from - need.reduce((a, b) => a + b, 0)) / Math.max(1, mine.length))); let y = from;
    mine.forEach((id, i) => { ports.push(...cell(id, y, side).ports); y += need[i] + gap; });
    return ports;
  };
  const left = stack(LEFT, -1, 20, 284), right = stack(RIGHT, 1, 26, TITLE.y - 3);
  const pinNo = (net: string) => pico.pins.find((p) => p.name === net)!.no;
  const first = new Map<string, number>();
  const top = Math.min(...left.map((p) => p.y), ...right.map((p) => p.y), 60) - 9, bottom = Math.max(...left.map((p) => p.y), ...right.map((p) => p.y), 90) + 8;
  s.rect(B.x0, top, B.x1 - B.x0, bottom - top, WIDE, "#fff");
  for (const p of left) {
    const lane = L.bus + (p.net === "GP5" ? 6 : 0), was = first.get(p.net);
    if (was == null) { first.set(p.net, p.y); s.wire(L.port, p.y, B.x0, p.y).text(B.x0 + 1.5, p.y + 1.25, p.net, 2.5).text(B.x0 - 1.5, p.y - 1, pinNo(p.net), 2, { at: "end" }); }
    else s.wire(L.port, p.y, lane, p.y, lane, was).dot(lane, was);
  }
  for (const p of right) s.wire(B.x1, p.y, R.port, p.y).text(B.x1 - 1.5, p.y + 1.25, p.net, 2.5, { at: "end" }).text(B.x1 + 1.5, p.y - 1, pinNo(p.net), 2);
  const mid = (B.x0 + B.x1) / 2, supplies = ["3V3", "VBUS", "VSYS"].filter((n) => pico.pins.some((p) => p.net === n) && (n !== "3V3" || list.some((c) => c.part !== "pico" && c.pins.some((p) => p.net === n))));
  supplies.forEach((n, i) => { const x = mid + (i - (supplies.length - 1) / 2) * 20; s.rail(x, top, n).text(x, top + 3.4, n, 2, { at: "middle" }).text(x + 3.2, top - 0.8, pinNo(n), 2); });
  s.ground(mid, bottom).text(mid + 2, bottom - 1, "GND", 2, { at: "start" }).text(mid + 3.4, bottom + 3.2, "38", 2).text(mid, (top + bottom) / 2 - 2, "A1", 3.5, { at: "middle" }).text(mid, (top + bottom) / 2 + 3, "Raspberry Pi", 2.5, { at: "middle" }).text(mid, (top + bottom) / 2 + 7, "Pico", 2.5, { at: "middle" });
  if (spec.power === "battery") {
    const [g, k, d] = of("power"), x = 40, y = 30;
    s.ground(x, y + 14).symbol(g, x, y + 14 - 14, 90, "right").wire(x, y, x, y - 4, 33, y - 4);
    // Read down: cells, switch, then the diode that feeds the Pico.
    s.wire(33, y - 4, 28, y - 4, 28, y + 24).symbol(k, 28, y + 24, 90, "right").dot(28, y + 38).wire(28, y + 38, 62, y + 38).rail(62, y + 38, "VBAT_SW").symbol(d, 28, y + 38, 90, "right").wire(28, y + 52, 62, y + 52).rail(62, y + 52, "VSYS");
  } else s.text(26, 22, "Power comes in through the Pico's USB socket.", 2.5);
}

function overview(spec: Spec, s: Diagram) {
  const inputs = spec.parts.filter((id) => PART[id].kind === "sense"), outputs = spec.parts.filter((id) => PART[id].kind === "act"), p = powerBudget(spec);
  const block = (x: number, y: number, w: number, h: number, title: string, sub: string) => { s.rect(x, y, w, h, WIDE).text(x + w / 2, y + h / 2 + (sub ? -0.5 : 1.7), title, 3.5, { at: "middle" }); if (sub) s.text(x + w / 2, y + h / 2 + 5, sub, 2.5, { at: "middle" }); };
  const rules = spec.rules.map(describeRule), lines = rules.flatMap((r, i) => wrap(`${i + 1}. ${r}`, 2.5, 86)), h = Math.max(60, lines.length * 4.6 + 24, Math.max(inputs.length, outputs.length) * 22), top = 34 + Math.max(0, (150 - h) / 2), mid = top + h / 2;
  s.rect(150, top, 96, h, WIDE).text(198, top + 9, "Raspberry Pi Pico", 3.5, { at: "middle" }).line(150, top + 14, 246, top + 14);
  let y = top + 21; if (!lines.length) s.text(155, y, "Shows a live reading.", 2.5); for (const l of lines) { s.text(155, y, l, 2.5); y += 4.6; }
  const col = (ids: PartId[], x: number, w: number, into: boolean) => ids.forEach((id, i) => {
    const pitch = Math.min(24, h / ids.length), cy = mid + (i - (ids.length - 1) / 2) * pitch, a = into ? x + w : 246, b = into ? 150 : x;
    const does = [...new Set(spec.rules.filter((r) => r.do.startsWith(id + ".")).map((r) => ACTION[r.do].label))], shows = id === "screen" && spec.screen ? ["Shows " + SIGNAL[spec.screen].label.toLowerCase()] : [];
    block(x, cy - 7, w, 14, PART[id].name, clip((PART[id].signals ?? []).map((q) => q.label).join(", ") || [...shows, ...does].join(", "), 2.5, w - 4));
    s.line(a, cy, b, cy, WIDE).arrow(b, cy, 1, 0, 3);
    s.text((a + b) / 2, cy - 1.2, PART[id].wires.filter((w2) => /^GP/.test(w2.to)).map((w2) => w2.to).join(", "), 2, { at: "middle" });
  });
  col(inputs, 38, 70, true); col(outputs, 300, 70, false);
  s.text(73, 28, "Senses", 5, { at: "middle" }).text(198, 28, "Decides", 5, { at: "middle" }).text(335, 28, "Does", 5, { at: "middle" });
  const py = Math.min(204, top + h + 16); block(150, py, 96, 16, spec.power === "usb" ? "USB, 5 V" : "3 × AA, 4.5 V, with a switch", `about ${p.average} mA, up to ${p.peak} mA at once`);
  s.line(198, py, 198, top + h, WIDE).arrow(198, top + h, 0, -1, 3);
}

function connections(spec: Spec, s: Diagram) {
  const list = circuit(spec), pico = list[0], all = nets(list);
  const rows = list.slice(1).flatMap((c) => c.pins.map((p) => {
    const hub = pico.pins.find((q) => q.net === p.net && q.net !== NC), others = (all.get(p.net) ?? []).filter((q) => q.ref !== c.ref && q.ref !== "A1");
    return [c.ref, c.value, p.name, p.net, hub ? (p.net === "GND" ? "any GND" : `pin ${hub.no}, ${hub.name}`) : others.map((q) => `${q.ref} ${q.pin.name}`).join(", ")];
  }));
  const half = rows.length > 50 ? 50 : rows.length;
  const t = s.table(26, 16, ["Ref", "Part", "Pin", "Net", "Joins"], rows.slice(0, half), { row: Math.min(5, 262 / (half + 1)) });
  const more = half < rows.length ? s.table(t.x + 8, 26, ["Ref", "Part", "Pin", "Net", "Joins"], rows.slice(half)) : null;
  const x = Math.max(t.x + 10, TITLE.x), top = Math.max(150, (more?.y ?? 0) + 10); s.text(x, top, "NOTES", 3.5); let y = top + 6;
  ["Pin numbers are the Pico's board pins, counted from the USB end.", "Wire with the power off. Every GND is the same net.", ...(spec.power === "battery" ? ["VBAT_SW is the battery after the switch. It feeds motors, pump and lights directly."] : []), "Checked by computer for shorts, missing grounds and loose nets. Not built or measured."].forEach((n, i) => { s.text(x, y, `${i + 1}.`); y = s.para(x + 6, y, n, 404 - x - 6) + 0.8; });
}

export function diagrams(spec: Spec, date: string): Drawing[] {
  const code = slug(spec.name).toUpperCase().slice(0, 12).replace(/-$/, "");
  const list: [string, string, string, string, (spec: Spec, s: Diagram) => void][] = [
    ["overview", "Block diagram", "Overview diagram", "What senses, what decides and what acts.", overview],
    ["schematic", "Circuit diagram", "Circuit diagram", "Every component and wire, in standard symbols.", schematic],
    ["connections", "Connection list", "Connection table", "The same circuit as a checklist.", connections],
  ];
  return list.map(([id, title, type, about, draw], i) => {
    const s = new Diagram(), number = `${code}-E0${i + 1}`;
    frame(s, { title: spec.name, sub: title, type, number, scale: "-", sheet: `${i + 1}/${list.length}`, date, history: history(spec, date), material: "-", tolerances: "-", flat: true });
    draw(spec, s);
    return { id, number, title, about, svg: s.svg(`${spec.name}: ${title}`), words: s.words, lines: s.lines, framed: s.framed };
  });
}
