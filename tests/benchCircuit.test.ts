import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { PART, PARTS, PICO_PINS } from "../src/bench/catalogue";
import { circuit, electricalFaults, kicad, nets } from "../src/bench/circuit";
import { STARTERS } from "../src/bench/design";
import { diagrams } from "../src/bench/diagrams";
import { SPACE, TITLE } from "../src/bench/sheet";
import { sanitize, type Spec } from "../src/bench/spec";

const every = (power: "usb" | "battery") => sanitize({ name: "All " + power, power, parts: PARTS.filter((p) => power === "battery" || p.id !== "wheels").map((p) => p.id), rules: [] });
const pairs = PARTS.flatMap((p) => (["usb", "battery"] as const).map((power) => sanitize({ name: `${p.id} ${power}`, power, parts: [p.id], rules: [] })));
const specs: Spec[] = [...STARTERS.map((s) => s.spec), every("usb"), every("battery"), ...pairs];

describe("circuit", () => {
  it("has no shorts, loose nets or missing grounds", () => { for (const s of specs) expect(electricalFaults(circuit(s)), s.name).toEqual([]); });
  it("notices when something is wrong", () => {
    const c = circuit(every("usb")), servo = c.find((q) => q.value === "SG90 servo")!, lamp = c.find((q) => q.kind === "LED")!;
    servo.pins[0].net = "3V3"; lamp.pins[1].net = lamp.pins[0].net;
    expect(electricalFaults(c).join()).toMatch(/shorted.*runs from 3.3 V|runs from 3.3 V.*shorted/);
  });
  it("agrees with the wiring list the code and the build guide use", () => {
    for (const s of specs) {
      const list = circuit(s), all = nets(list), load = s.power === "usb" ? "VBUS" : "VBAT_SW";
      for (const id of s.parts) for (const w of PART[id].wires) {
        const pins = all.get(w.to === "LOAD" ? load : w.to) ?? [];
        expect(pins.some((q) => list.find((c) => c.ref === q.ref)!.part === id), `${s.name}: ${id} ${w.pin} on ${w.to}`).toBe(true);
      }
      for (const p of list[0].pins) if (/^GP|^3V3$|^GND$/.test(p.net)) expect(PICO_PINS[Number(p.no) - 1]).toBe(p.net);
    }
  });
  it("buys every loose component it draws", () => {
    for (const p of PARTS) for (const x of p.extras ?? []) { const v = /^([\d.]+ ?k?Ω|\d+ µF|1N\d+)/.exec(x.name)?.[1]; if (v) expect(circuit(sanitize({ parts: [p.id] })).some((c) => c.value === v), `${p.id} ${v}`).toBe(true); }
  });
  it("draws every component and net without writing over itself", () => {
    const bad: string[] = [];
    for (const s of specs) {
      const sheets = diagrams(s, "2026-01-31"), [overview, drawn, table] = sheets.map((d) => d.words.map((w) => w.s).join(" | "));
      for (const c of circuit(s)) { if (!drawn.includes(c.ref)) bad.push(`${s.name}: ${c.ref} not drawn`); if (c.ref !== "A1" && !table.includes(c.ref)) bad.push(`${s.name}: ${c.ref} not listed`); }
      for (const id of s.parts) if (!overview.includes(PART[id].name)) bad.push(`${s.name}: ${id} not in overview`);
      for (const d of sheets) d.words.forEach((a, i) => {
        const over = (b: { x0: number; x1: number; y0: number; y1: number }) => a.x0 < b.x1 - 0.1 && b.x0 < a.x1 - 0.1 && a.y0 < b.y1 - 0.1 && b.y0 < a.y1 - 0.1;
        if (i >= d.framed && (a.x0 < SPACE.x0 || a.x1 > SPACE.x1 || a.y0 < SPACE.y0 || a.y1 > SPACE.y1 || over({ x0: TITLE.x, y0: TITLE.y, x1: 410, y1: 287 }))) bad.push(`${s.name} ${d.id}: "${a.s}" is out of place`);
        for (const b of d.words.slice(i + 1)) if (over(b)) bad.push(`${s.name} ${d.id}: "${a.s}" runs into "${b.s}"`);
      });
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });
  const found = (() => { try { execFileSync("which", ["kicad-cli"]); return true; } catch { return false; } })();
  it.skipIf(!found)("opens in KiCad with the same netlist and no errors", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bench-ki-")), run = promisify(execFile);
    await Promise.all(specs.slice(0, 6).map(async (s, i) => {
      const f = join(dir, `${i}.kicad_sch`), x = join(dir, `${i}.xml`), e = join(dir, `${i}.json`);
      writeFileSync(f, kicad(s, "2026-01-31"));
      await run("kicad-cli", ["sch", "export", "netlist", "--format", "kicadxml", "-o", x, f]); await run("kicad-cli", ["sch", "erc", "--severity-error", "--format", "json", "-o", e, f]);
      const theirs = Object.fromEntries([...readFileSync(x, "utf8").matchAll(/<net [^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/net>/g)].filter((m) => !m[1].startsWith("unconnected")).map((m) => [m[1], [...m[2].matchAll(/ref="([^"]+)" pin="([^"]+)"/g)].map((n) => `${n[1]}.${n[2]}`).sort()]));
      expect(theirs, s.name).toEqual(Object.fromEntries([...nets(circuit(s))].map(([k, v]) => [k, v.map((n) => `${n.ref}.${n.pin.no}`).sort()])));
      expect(JSON.parse(readFileSync(e, "utf8")).sheets.flatMap((q: { violations: unknown[] }) => q.violations), s.name).toEqual([]);
    }));
  }, 60_000);
});
