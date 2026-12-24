// The written half of the design: PRD, requirements, tests, hazards and registers. Every number is computed from the
// build. Results a computer worked out are kept apart from tests a person still has to do, and those say NOT RUN.
import { PART, SIGNAL } from "./catalogue";
import type { Drawing } from "./blueprints";
import { CRITERIA, pick, WEIGHTS, type Concept } from "./concepts";
import { circuit, electricalFaults } from "./circuit";
import { AA_MAH, bom, check, powerBudget, rehearse, total, wiring } from "./engine";
import { WHEEL, type Build } from "./geometry";
import { describeRule, history, revision, type Spec } from "./spec";

export type Row = Record<string, string | number>;
export type Register = "requirements" | "tests" | "hazards" | "drawings" | "wiring" | "trade-study";
export type Papers = { decision: string; prd: string; registers: Record<Register, Row[]> };
const id = (p: string, n: number) => `${p}-${String(n).padStart(3, "0")}`;
const one = (n: number) => String(Math.round(n * 10) / 10);

type Need = { source: string; shall: string; conditions: string; limit: string; unit: string; method: string; owner: string; test: string; sample: string; hazard?: string; abort?: string };
function needs(spec: Spec, build: Build): Need[] {
  const out: Need[] = [], has = (p: string) => spec.parts.includes(p as never), L = build.layout, p = powerBudget(spec), cost = total(bom(spec, build.grams));
  if (spec.story?.success) out.push({ source: "maker", shall: `Succeed in the maker's words: ${spec.story.success}`, conditions: "normal use", limit: "yes", unit: "yes/no", method: "demonstration", owner: "maker", test: "Use it for a week, then ask whoever it is for", sample: "1 person, 7 days" });
  spec.rules.forEach((r, i) => {
    const s = r.if === "always" ? undefined : SIGNAL[r.if], slack = s && !s.toggle && !r.follow ? ` ± ${Math.max(1, s.band)}` : "";
    out.push({ source: `rule ${i + 1}`, shall: describeRule(r), conditions: s ? "within 0.5 s of the change" : "whenever it has power", limit: s && !r.follow ? (s.toggle ? "every time" : `${r.at}${slack}`) : r.follow ? "smoothly" : "always on", unit: s && !s.toggle && !r.follow ? s.unit : "", method: "test", owner: "firmware", test: s ? `Bring ${s.label.toLowerCase()} slowly past the limit both ways and note where it switches` : "Power up and watch", sample: s ? "5 times each way" : "3 power-ups" });
  });
  if (spec.screen) out.push({ source: "screen", shall: `Show ${SIGNAL[spec.screen].label.toLowerCase()} and keep it up to date`, conditions: "indoors", limit: "1", unit: "s or less", method: "test", owner: "firmware", test: "Change the reading and time the screen", sample: "5" });
  out.push({ source: "power", shall: "Run without resetting when everything is on at once", conditions: spec.power === "usb" ? (p.peak > 500 ? "1 A USB charger" : "500 mA USB port") : "3 fresh AA cells", limit: `${p.peak}`, unit: "mA peak, expected", method: "test", owner: "electronics", test: "Force every output on together for 60 s while watching current", sample: "3", hazard: "power", abort: "smell, smoke or a part too hot to touch" });
  if (spec.power === "battery" && !has("wheels")) out.push({ source: "power", shall: "Last between battery changes", conditions: "normal use, room temperature", limit: one(p.hours!), unit: "hours, expected", method: "test", owner: "electronics", test: "Run on fresh cells until it resets", sample: "1" });
  out.push({ source: "shape", shall: "Fit together without forcing or cutting", conditions: "PLA, 0.2 mm layers", limit: "every part", unit: "yes/no", method: "inspection", owner: "mechanical", test: "Push each bought part through the fit test plate before printing the case", sample: "every hole" });
  out.push({ source: "shape", shall: "Stay within its outside size", conditions: "after cooling", limit: `${one(L.w)} × ${one(L.h + L.tan * L.d)} × ${one(L.d + L.panel)}, ± 0.8`, unit: "mm", method: "inspection", owner: "mechanical", test: "Measure with a caliper against the drawings", sample: "3 places each way" });
  out.push({ source: "safety", shall: "Turn off everything that moves, heats or pumps when the program stops", conditions: "stopped from a computer", limit: "1", unit: "s or less", method: "test", owner: "firmware", test: "Stop the program while everything is on", sample: "5", hazard: "stuck", abort: "anything still running after 2 s" });
  if (spec.parts.some((x) => ["distance", "climate"].includes(x))) out.push({ source: "safety", shall: "Take no action on a reading it doesn't have", conditions: "sensor unplugged", limit: "0", unit: "actions", method: "test", owner: "firmware", test: "Unplug the sensor's signal wire while running", sample: "3", hazard: has("wheels") ? "runaway" : "stuck" });
  if (has("wheels")) out.push({ source: "safety", shall: "Stop before it reaches what it sees", conditions: "hard floor, box in front", limit: "3", unit: "cm gap or more", method: "test", owner: "whole build", test: "Drive at a cardboard box from 1 m", sample: "10", hazard: "runaway", abort: "any contact" });
  if (has("pump")) out.push({ source: "safety", shall: "Never pump longer than one dose", conditions: "soil probe left in dry air", limit: `${Math.max(...spec.rules.filter((r) => r.do === "pump.dose").map((r) => r.to), 1)}`, unit: "s, then 60 s rest", method: "test", owner: "firmware", test: "Pump into a measuring jug, probe in air, for 5 minutes", sample: "1", hazard: "water", abort: "water near the electronics" });
  out.push({ source: "safety", shall: "Stay cool enough to hold", conditions: "1 hour, everything on", limit: "45", unit: "°C or less", method: "test", owner: "whole build", test: "Measure the outside of the case after an hour", sample: "5 points", hazard: "power", abort: "over 60 °C" });
  out.push({ source: "use", shall: "Survive a tug on its cable", conditions: "10 N, 5 s", limit: "0", unit: "loose wires", method: "test", owner: "mechanical", test: "Hang a 1 kg bag from the cable for 5 s", sample: "3" });
  out.push({ source: "cost", shall: "Stay near its parts budget", conditions: "one build, no tools or delivery", limit: String(Math.ceil(cost / 5) * 5), unit: "USD or less", method: "analysis", owner: "maker", test: "Add up what you really paid", sample: "1" });
  return out;
}

type Hazard = { key: string; mode: string; person: string; hazard: string; risk: string; control: string };
function dangers(spec: Spec): Hazard[] {
  const has = (p: string) => spec.parts.includes(p as never), out: Hazard[] = [];
  out.push({ key: "power", mode: "wiring", person: "maker", hazard: spec.power === "usb" ? "Short circuit heats a wire or a part" : "Shorted or reversed cells get hot or leak", risk: "burn possible", control: "Check red and black before power. Switch off at once if anything is hot. Test loose on the table first" });
  out.push({ key: "stuck", mode: "software fault", person: "anyone nearby", hazard: "An output stays on after a crash", risk: "nuisance to minor injury", control: "Program turns outputs off when it ends. A frozen chip can't, so pull the plug to be sure" });
  if (has("servo")) out.push({ key: "pinch", mode: "arm moves", person: "child or pet", hazard: "Fingers caught by the arm", risk: "pinch possible", control: "Keep the arm's sweep clear. The servo is weak and can be stalled by hand" });
  if (has("wheels")) out.push({ key: "runaway", mode: "driving", person: "anyone nearby", hazard: "Drives off a table, down stairs or into someone", risk: "trip or falling object possible", control: "Floor only. Stops when it can't see. It can't see edges, so block stairs" });
  if (has("pump") || has("soil")) out.push({ key: "water", mode: "leak or siphon", person: "maker", hazard: "Water reaches the electronics or a socket", risk: "damage; shock if mains is near", control: "Case above the waterline, cable loops down first, low voltage only, charger away from water" });
  if (has("button") || has("lamp") || spec.power === "battery") out.push({ key: "small", mode: "left lying about", person: "small child", hazard: "Swallows a small part or a battery", risk: "serious", control: "Keep loose parts and open cases away from small children" });
  if (spec.parts.some((p) => ["motion", "climate", "buzzer", "distance"].includes(p))) out.push({ key: "trust", mode: "relied on", person: "anyone", hazard: "Someone trusts it as a smoke, gas, medical or burglar alarm", risk: "serious if it fails", control: "It isn't one. Keep real alarms" });
  return out;
}

/** Things arithmetic can settle now. These are predictions about the design, never about a real build. */
export function sizing(spec: Spec, build: Build): { what: string; result: string; how: string }[] {
  const out: { what: string; result: string; how: string }[] = [], p = powerBudget(spec), has = (x: string) => spec.parts.includes(x as never), L = build.layout;
  const plays = rehearse(spec.rules), good = plays.filter((r) => r.on && r.off && r.blocked == null).length, faults = electricalFaults(circuit(spec));
  if (plays.length) out.push({ what: "Rules played through the rule engine", result: good === plays.length ? `PASS, ${good} of ${plays.length}` : `${good} of ${plays.length}. See Checks`, how: "Each rule tried just past its limit, halfway and at the end of the range, and just short of it" });
  out.push({ what: "Circuit checked for shorts, loose wires and missing grounds", result: faults.length ? `FAIL: ${faults.join("; ")}` : "PASS", how: "Every pin of every part followed through the net list" });
  out.push({ what: "Printed shapes closed and solid", result: build.watertight ? "PASS" : "FAIL", how: "Solid modeller status for each piece" });
  out.push({ what: "Current", result: `${p.average} mA average, ${p.peak} mA peak`, how: "Typical part currents times how often each is on, plus the Pico" });
  if (p.hours) out.push({ what: "Battery life", result: `about ${p.hours < 72 ? `${Math.round(p.hours)} hours` : `${Math.round(p.hours / 24)} days`}`, how: `${AA_MAH} mAh cells ÷ ${p.average} mA` });
  if (has("wheels")) {
    const share = Math.max(0, ...spec.rules.filter((r) => r.do === "wheels.forward").map((r) => r.to)) / 100, v = (100 / 60) * (4.5 / 6) * Math.PI * WHEEL.d * share;
    if (v) out.push({ what: "Speed", result: `about ${Math.round(v / 10)} cm/s`, how: `100 rpm motors at 4.5 of 6 V, ${WHEEL.d} mm wheels, ${Math.round(share * 100)}% power, no load` }, { what: "Travel before it reacts", result: `about ${one((v * 0.08) / 10)} cm`, how: "Speed × 0.08 s for one look and one decision" });
  }
  if (has("servo")) out.push({ what: "Push at the end of the arm", result: "about 300 g", how: "1 kg at 1 cm (nominal SG90), arm 3.2 cm" });
  if (has("lamp")) out.push({ what: "Status light current", result: "about 4 mA", how: "(3.3 V − 2.0 V) ÷ 330 Ω" });
  out.push({ what: "Plastic", result: `${Math.round(build.grams)} g if printed solid`, how: "Solid volume × 1.24 g/cm³. Real prints use less" });
  out.push({ what: "Size", result: `${one(L.w)} × ${one(L.h + L.tan * L.d)} × ${one(L.d + L.panel)} mm`, how: "Outside of the case" });
  return out;
}

const cell = (v: unknown) => String(v).replace(/[\\|]/g, "/").replace(/\s+/g, " ").trim() || "-";
const table = (head: string[], rows: unknown[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => " --- |").join("")}`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");
const plain = (s: string) => s.replace(/[\r\n]+/g, " ").replace(/^[#\-|>\s]+/, "").replace(/([*_`])/g, "");

export function papers(spec: Spec, build: Build, list: Concept[], drawings: Drawing[], date: string): Papers {
  const rev = revision(spec), need = needs(spec, build), risk = dangers(spec), L = build.layout, cost = total(bom(spec, build.grams)), best = pick(list);
  const stops = check(spec, { w: L.w, h: L.h, d: L.d + L.panel }, build.watertight).filter((c) => c.level === "stop");
  const hazardId = (key?: string) => { const i = risk.findIndex((h) => h.key === key); return i < 0 ? "" : id("HAZ", i + 1); };
  const requirements = need.map((n, i): Row => ({ id: id("REQ", i + 1), source: n.source, shall: n.shall, conditions: n.conditions, limit: n.limit, unit: n.unit, method: n.method, owner: n.owner, status: "PROPOSED" }));
  const tests = need.map((n, i): Row => ({ test_id: id("TEST", i + 1), requirement_id: id("REQ", i + 1), hazard_id: hazardId(n.hazard), serial: "", revision: rev, method: n.test, conditions: n.conditions, sample: n.sample, limit: `${n.limit} ${n.unit}`.trim(), uncertainty: "", abort: n.abort ?? "", raw_path: "", actual: "", result: "NOT RUN", reviewer: "" }));
  const hazards = risk.map((h, i): Row => {
    const at = need.map((n, j) => (n.hazard === h.key ? j + 1 : 0)).filter(Boolean);
    return { id: id("HAZ", i + 1), mode: h.mode, person: h.person, hazard: h.hazard, initial_risk: `${h.risk}; how often is unknown`, control: h.control, requirement_id: at.map((j) => id("REQ", j)).join(" "), test_id: at.map((j) => id("TEST", j)).join(" "), residual_risk: "unknown", reviewer: "", status: "OPEN" };
  });
  const wires = wiring(spec).map((w, i): Row => ({ id: id("W", i + 1), from_pin: `${w.partName} ${w.pin}`, to_pin: `${w.to}${w.physical === "pack" ? "" : ` (Pico pin ${w.physical})`}`, wire: "jumper, 26 AWG or thicker", length: "to suit", tolerance: "-", terminal: "female header", tool: "none", label: w.note ?? "", test: "continuity, power off" }));
  const sheets = drawings.map((d): Row => ({ drawing_id: d.number, part_id: d.id, revision: rev, sheet: d.title, convention: /-E\d/.test(d.number) ? "IEC 60617 symbols" : "ISO, third angle, mm", native_path: `drawings/${d.number}.svg`, pdf_path: "print design-book.html", model_path: d.id === "body" || d.id === "panel" || d.id === "skid" ? `print/${d.id}.stl` : "", critical_features: d.about, inspection_method: "caliper and fit test", reviewer: "", status: "DRAFT" }));
  const keys = Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[];
  const trade = list.map((c): Row => ({ id: c.id, concept: c.name, cost_usd: one(c.cost), connections: c.wires, litres: c.litres.toFixed(2), printed_g: Math.round(c.grams), average_mA: c.mA, ...Object.fromEntries(keys.map((k) => [`score_${k}`, c.score[k].toFixed(2)])), total: c.total.toFixed(3), blocked_by: c.stops.join("; ") }));

  const decision = stops.length ? `Don't build it yet. ${stops[0].title}: ${stops[0].detail}` : "Build one and test it. Nothing in the numbers says it can't work, and nothing has been tried for real.";
  const s = spec.story, or = (v: string | undefined, no: string) => plain(v || no);
  const prd = [
    `# ${plain(spec.name)}: product requirements`,
    `Revision ${rev}, ${date}. Status: DRAFT. Nobody has approved it.`,
    "## Decision", `**${decision}**`,
    `It should cost about $${cost.toFixed(0)} in parts and measure ${one(L.w)} × ${one(L.h + L.tan * L.d)} × ${one(L.d + L.panel)} mm. The biggest unknown is whether cheap parts match their usual sizes, so print the fit test first.`,
    "## 1. Why make it",
    `- **Who it's for:** ${or(s?.who, "Not written yet")}`, `- **The problem:** ${or(s?.problem, spec.blurb || "Not written yet")}`, `- **It worked if:** ${or(s?.success, "Not written yet")}`, `- **It won't:** ${or([s?.not, spec.gap && `include ${spec.gap}`].filter(Boolean).join(". "), "Not written yet")}`,
    "", "Not researched: other products, what people would pay, and the rules for selling it. This plan is for making one at home.",
    "## 2. What it does", ...(spec.rules.length ? spec.rules.map((r, i) => `${i + 1}. ${plain(describeRule(r))}`) : [spec.screen ? `Shows ${SIGNAL[spec.screen].label.toLowerCase()} on its screen.` : "Nothing yet."]),
    "", "Later rules win when two want the same part.",
    "## 3. Where it's used", table(["", ""], [["Place", "Indoors, dry, 5 to 35 °C"], ["Power", spec.power === "usb" ? "5 V from USB. No mains inside" : "3 × AA, 4.5 V"], ["Connects to", "Nothing. No Wi-Fi, no account, no data leaves it"], ["Build scale", "One, by hand"]]),
    "## 4. Requirements", "Limits are proposals until you agree them.", "", table(["ID", "It shall", "When", "Limit", "Unit", "How to check"], requirements.map((r) => [r.id, r.shall, r.conditions, r.limit, r.unit, r.method])),
    "## 5. Worked out by computer", "Predictions about the design, not measurements of a real one.", "", table(["What", "Result", "How"], sizing(spec, build).map((r) => [r.what, r.result, r.how])),
    "## 6. Tests still to do", "All NOT RUN. Fill in tests.csv as you go.", "", table(["Test", "For", "Do this", "How many", "Pass", "Stop if", "Result"], tests.map((t) => [t.test_id, t.requirement_id, t.method, t.sample, t.limit, t.abort, t.result])),
    "## 7. What could hurt someone", table(["ID", "Hazard", "Who", "Harm", "What we do about it"], hazards.map((h, i) => [h.id, h.hazard, h.person, risk[i].risk, h.control])),
    "## 8. Four ways to build it", `Scored on a fixed scale. Weights were set before scoring: ${keys.map((k) => `${CRITERIA[k].label.toLowerCase()} ${Math.round(WEIGHTS[k] * 100)}%`).join(", ")}. "Does the job" is a judgement; the rest is computed.`, "",
    table(["", "Concept", "The bet", "The catch", "Cost", "Wires", "Litres", "mA", "Score"], list.map((c) => [c.id, c.name, c.bet, c.stops.length ? `Blocked: ${c.stops.join(", ")}` : c.risk, `$${c.cost.toFixed(0)}`, c.wires, c.litres.toFixed(2), c.mA, c.total.toFixed(2)])),
    "", best ? `**${best.id === "C1" ? "Keep the design as it is" : `Look hard at ${best.id}, ${best.name.toLowerCase()}`}.** Scores within 0.02 of each other are a tie.` : "**None of the four passes every check.**",
    "## 9. What we're assuming", ...[`Part sizes, currents and prices are typical hobby-shop figures, not taken from the parts you'll buy.`, "The case is PLA, printed at 0.2 mm layers with 3 walls.", ...(spec.power === "battery" ? [`AA cells hold ${AA_MAH} mAh and are fresh.`] : []), ...(spec.parts.includes("soil") ? ["The soil probe gets calibrated in dry air and in water."] : []), "Tolerances on the drawings are proposals. Nobody has checked them on a real print."].map((x) => `- ${x}`),
    "## 10. Changes", table(["Revision", "Date", "Change", "Approved by"], history(spec, date).map((h) => [h.rev, h.on, h.what, "Nobody yet"])),
  ].filter(Boolean).join("\n\n").replace(/^((?:- |\d+\. ).*)\n\n(?=- |\d+\. )/gm, "$1\n") + "\n";
  return { decision, prd, registers: { requirements, tests, hazards, drawings: sheets, wiring: wires, "trade-study": trade } };
}

/** Quotes everything and disarms cells a spreadsheet would run as a formula. */
const quote = (s: unknown) => { let v = String(s); if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return /[",\n']/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
export const csv = (rows: Row[]) => (rows.length ? [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map(quote).join(","))].join("\n") + "\n" : "");

/** Just enough Markdown for the papers above. Everything is escaped first, so names can't inject markup. */
export function html(md: string): string {
  const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const out: string[] = [], lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; let m;
    if (!l.trim()) continue;
    if ((m = /^(#{1,3}) (.*)/.exec(l))) out.push(`<h${m[1].length}>${safe(m[2])}</h${m[1].length}>`);
    else if (l.startsWith("|")) {
      const rows: string[][] = []; for (; lines[i]?.startsWith("|"); i++) rows.push(lines[i].slice(1, -1).split("|").map((c) => safe(c.trim()))); i--;
      const [head, , ...body] = rows;
      out.push(`<div class="scroll"><table>${head.some(Boolean) ? `<thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead>` : ""}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if ((m = /^(- |\d+\. )/.exec(l))) {
      const mark = m[1] === "- " ? /^- / : /^\d+\. /, tag = m[1] === "- " ? "ul" : "ol", items: string[] = []; for (; mark.test(lines[i] ?? ""); i++) items.push(`<li>${safe(lines[i].replace(mark, ""))}</li>`); i--;
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    } else out.push(`<p>${safe(l)}</p>`);
  }
  return out.join("\n");
}
