// The whole pack, checked on random builds and random changes. No model involved.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { ACTIONS, PART, PARTS, SIGNALS, type PartId } from "../src/bench/catalogue";
import { circuit, electricalFaults } from "../src/bench/circuit";
import { STARTERS } from "../src/bench/design";
import { bom, check, wiring } from "../src/bench/engine";
import { firmware } from "../src/bench/firmware";
import { build, loadKernel, type Kernel } from "../src/bench/geometry";
import { book, files, kit, makePack } from "../src/bench/pack";
import { apply, compare, type Edit } from "../src/bench/refine";
import { describeRule, logged, revision, sanitize, type Spec } from "../src/bench/spec";

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const randomSpec = (n: number): Spec => {
  const r = dice(n * 7919), some = <T,>(a: T[]) => a[Math.floor(r() * a.length)], parts = PARTS.filter(() => r() < 0.4).map((p) => p.id), acts = ACTIONS.filter((a) => parts.includes(a.id.split(".")[0] as PartId)), senses = SIGNALS.filter((s) => parts.includes(s.id.split(".")[0] as PartId));
  return sanitize({ name: `Build <${n}> & "co"`, blurb: "=1+1", form: some(["box", "desk"]), power: some(["usb", "battery"]), parts, rules: acts.length ? Array.from({ length: 1 + Math.floor(r() * 5) }, () => { const s = some(senses.length ? senses : SIGNALS), a = some(acts); return { if: senses.length ? s.id : "always", op: some(["above", "below"]), at: s.min + r() * (s.max - s.min), do: a.id, to: a.usual }; }) : [], look: { corner: 2 + r() * 10, wall: 1.6 + r() * 2.4, room: r() * 30 }, story: n % 2 ? { who: "Me, <b>mostly</b>" } : undefined });
};
const specs = [...STARTERS.map((s) => s.spec), ...Array.from({ length: 10 }, (_, i) => randomSpec(i + 1))], PIC = "data:image/png;base64,iVBORw0KGgo=";
let kernel: Kernel;
beforeAll(async () => { kernel = await loadKernel(); });

describe("the design pack", () => {
  it("covers every rule, part and wire, for random builds", () => {
    for (const s of specs) {
      const b = build(kernel, s), p = makePack(kernel, s, b, "2030-01-02"), { prd, registers: reg } = p.papers(), all = (rows: object[]) => JSON.stringify(rows);
      for (const r of s.rules) expect(prd, s.name).toContain(describeRule(r).replace(/</g, "<"));
      for (const id of s.parts) { expect(all(bom(s, b.grams)), `${s.name}: ${id} not bought`).toContain(`"shows":"${id}"`); expect(wiring(s).some((w) => w.part === id), `${s.name}: ${id} not wired`).toBe(true); }
      expect(reg.wiring.length).toBeGreaterThanOrEqual(wiring(s).length);
      const tested = all(reg.tests); for (const q of reg.requirements) expect(tested, `${s.name}: ${Object.values(q)[0]} has no test`).toContain(String(Object.values(q)[0]));
      for (const t of reg.tests) expect(all([t])).toMatch(/NOT RUN/);
      expect(reg.drawings).toHaveLength(p.drawings().length + p.circuits().length);
      expect(p.ideas()).toHaveLength(4);
      expect(p.ideas().every((c) => c.build.watertight && !electricalFaults(circuit(c.spec)).length)).toBe(true);
    }
  }, 60_000);
  it("packs a kit that opens anywhere and hides nothing nasty", async () => {
    for (const s of [specs[1], specs[5], specs[6]]) {
      const b = build(kernel, s), p = makePack(kernel, s, b, "2030-01-02"), zip = unzipSync(new Uint8Array(await (await kit(p, PIC, "https://example.com/#b=x")).arrayBuffer())), names = Object.keys(zip);
      for (const want of ["START-HERE.html", "design-book.html", "main.py", "parts.csv", "docs/prd.md", "docs/requirements.csv", "docs/tests.csv", "docs/hazards.csv", "cad/make-step.py", "cad/panel.dxf", "circuit/netlist.csv", "print/body.stl", "print/panel.stl", "print/fit-test.stl"]) expect(names, want).toContain(want);
      expect(names.filter((n) => n.startsWith("drawings/")).length).toBe(p.drawings().length);
      expect(names.filter((n) => n.startsWith("circuit/") && n.endsWith(".svg"))).toHaveLength(3);
      expect(names.some((n) => n.endsWith(".kicad_sch"))).toBe(true);
      expect(names.every((n) => /^[\w./-]+$/.test(n) && !n.includes(".."))).toBe(true);
      const page = strFromU8(zip["design-book.html"]);
      expect(page).not.toMatch(/<script|<b>mostly|onerror/i); expect(page).not.toMatch(/(src|href)="https?:/); expect(page).toContain("DRAFT");
      expect((page.match(/class="sheet"/g) ?? []).length).toBe(p.drawings().length + 3);
      for (const [n, v] of Object.entries(zip)) if (n.endsWith(".csv")) expect(strFromU8(v), n).not.toMatch(/(^|,)"?[=@]/m);
      if (process.env.OUT) for (const [n, v] of Object.entries(zip)) { const f = join(process.env.OUT, s.name.replace(/\W+/g, "") || "x", n); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, v); }
    }
  }, 60_000);
  it("keeps drawings, plan and parts in step with a change", () => {
    const next = logged(apply(specs[1], [{ edit: "add_rule", if: "distance.cm", op: "below", at: 5, do: "screen.alert", to: 1 }], "flash a screen when it's stuck"), "Flash a screen when it's stuck");
    const p = makePack(kernel, next, build(kernel, next), "2030-01-02"), svg = p.drawings()[0].svg, sheet = p.circuits().map((d) => d.svg).join("");
    expect(revision(next)).toBe("B"); expect(svg).toContain("Flash a screen"); expect(sheet).toContain("SSD1306");
    expect(p.papers().prd).toContain("Revision B"); expect(new TextDecoder().decode(files(p, PIC, "x")["parts.csv"])).toMatch(/OLED/i);
    expect(book(p, "javascript:alert(1)")).not.toContain("javascript:");
  });
});

it("stays buildable through 400 random changes", () => {
  const r = dice(77), some = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const signals = ["always", ...SIGNALS.map((s) => s.id)], kinds: (() => Edit)[] = [
    () => ({ edit: "change_rule", rule: 1 + Math.floor(r() * 6), ...(r() < 0.5 ? { at: r() * 400 - 50 } : {}), ...(r() < 0.5 ? { to: r() * 3000 } : {}), ...(r() < 0.3 ? { hold: r() * 9000 } : {}), ...(r() < 0.2 ? { if: some(signals) } : {}), ...(r() < 0.2 ? { do: some(ACTIONS).id } : {}), ...(r() < 0.2 ? { and: r() < 0.5 ? "none" : { if: some(SIGNALS).id, op: "below", at: r() * 100 } } : {}) }),
    () => ({ edit: "add_rule", if: some(signals), op: some(["above", "below"]), at: r() * 200, do: some(ACTIONS).id, to: r() * 200 }), () => ({ edit: "remove_rule", rule: 1 + Math.floor(r() * 6) }), () => ({ edit: "remove_part", part: some(PARTS).id }),
    () => ({ edit: "show", what: some(SIGNALS).id }), () => ({ edit: "colour", of: some(["case", "accent"]), to: some(["red", "pink", "mud"]) }), () => ({ edit: "power", to: some(["usb", "battery"]) }), () => ({ edit: "form", to: some(["box", "desk"]) }), () => ({ edit: "size", of: some(["roundness", "room", "walls"]), to: r() * 60 - 10 }), () => ({ edit: "text", of: some(["name", "front"]), to: "Ab<c>" })];
  let s = specs[0]; const bad: string[] = [];
  for (let i = 0; i < 400; i++) {
    const e = some(kinds)(), next = apply(s, [e], "");
    const at = `${i} ${JSON.stringify(e)}`;
    if (JSON.stringify(sanitize(next)) !== JSON.stringify(next)) bad.push(`${at}: not settled`);
    if (electricalFaults(circuit(next)).length) bad.push(`${at}: ${electricalFaults(circuit(next))}`);
    for (const x of next.rules) for (const id of [x.do, x.if, x.and?.if]) if (id && id !== "always" && !next.parts.includes(id.split(".")[0] as PartId)) bad.push(`${at}: rule uses missing ${id}`);
    if (check(next).some((c) => c.level === "stop" && !/Nothing in it yet|doesn't do anything yet|hungry|wheels|rover|pump|blind|power|current/i.test(c.title + c.detail))) bad.push(`${at}: ${check(next).find((c) => c.level === "stop")!.title}`);
    if (JSON.stringify(s) !== JSON.stringify(next) && !compare(s, next).length) bad.push(`${at}: changed something it doesn't show`);
    if (!firmware(next).includes("def ")) bad.push(`${at}: no code`);
    s = i % 40 === 39 ? specs[(i + 1) / 40 % specs.length | 0] : next;
  }
  expect(bad.slice(0, 6)).toEqual([]);
  expect(Object.keys(PART).length).toBeGreaterThan(10);
});
