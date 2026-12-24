// Builds real designs and says what each came out as, and what it cost. judge.mjs bundles this with the code being judged and runs it.
//   look <part> <parts> <all|names> <out.json>  every design in that share, as short fingerprints plus the checks it fails. A name can end in *
//   cost <design> <times>                       build and check one design that many times, for counting instructions from outside
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { loadKernel } from "../../src/bench/geometry";
import { Engine } from "../../src/bench/sim/engine";
import { compose, construct, type Answers } from "../../src/bench/machine/blocks/compose";
import { SORTS } from "../../src/bench/machine/blocks/interview";
import { KINDS } from "../../src/bench/machine/blocks/kit";
import { FAMILIES } from "../../src/bench/machine";
import { settle } from "../../src/bench/machine/family";
import { assemble, type Built } from "../../src/bench/machine/model";
import { Sim } from "../../src/bench/machine/play";
import * as risk from "../../src/bench/lab/risk";
import * as stack from "../../src/bench/lab/stack";
import * as board from "../../src/bench/lab/board";

const [mode, a, b, c, d] = process.argv.slice(2);
if (mode === "cost" && a === "nothing") process.exit(0); // Start-up alone, with everything loaded.

const kernel = await loadKernel();
const engine = await Engine.load(readFileSync(`${process.env.ROOT}/src/bench/sim/engine.wasm`));
const LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };

type Job = { name: string; make: () => Built };
const jobs: Job[] = [];
for (const [sort, s] of Object.entries(SORTS) as [string, { ways: object; extras?: string[] }][]) {
  if (sort === "aircraft" || sort === "thing") continue; // These two come from the families below.
  const ask = (way: string, extras: string[]) => () => construct(kernel, engine, compose({ ask: `${way} ${sort}`, name: "Test", sort, way, extras, look: LOOK } as unknown as Answers));
  for (const way of Object.keys(s.ways)) {
    jobs.push({ name: `${sort}/${way}`, make: ask(way, []) });
    for (let i = 0; i < (s.extras?.length ?? 0); i += 3) {
      const some = s.extras!.slice(i, i + 3);
      jobs.push({ name: `${sort}/${way} with ${some.join(", ")}`, make: ask(way, some) });
    }
  }
}
for (const [n, f] of Object.entries(FAMILIES)) f.ready.slice(0, 2).forEach((r, i) => jobs.push({ name: `family/${n}/${i + 1}`, make: () => assemble(kernel, engine, f.build(settle(f, r.set), LOOK, engine)) }));

/** Anything as text that's the same every time. A function's effect shows in what it makes, so here it's only noted. */
const text = (x: unknown, seen = new Set<unknown>()): string => {
  if (typeof x === "function") return "fn";
  if (typeof x === "number") return Object.is(x, -0) ? "0" : String(x);
  if (x === null || typeof x !== "object") return JSON.stringify(x) ?? "none";
  if (ArrayBuffer.isView(x)) return "bytes:" + createHash("sha1").update(Buffer.from(x.buffer, x.byteOffset, x.byteLength)).digest("hex");
  if (seen.has(x)) return "again";
  seen.add(x);
  const all = Array.isArray(x) ? `[${x.map((v) => text(v, seen)).join()}]`
    : x instanceof Map ? `map${text([...x], seen)}` : x instanceof Set ? `set${text([...x], seen)}`
    : `{${Object.keys(x).map((n) => `${n}:${text((x as Record<string, unknown>)[n], seen)}`).join()}}`;
  seen.delete(x);
  return all;
};
const hash = (x: unknown) => createHash("sha1").update(text(x)).digest("hex").slice(0, 12);

/** The same checks the app runs on a finished design. */
const checks = (m: Built): Record<string, { name?: string; ok?: boolean }[]> => ({
  "what can fail": risk.fmea(m),
  hazards: risk.hazards(m),
  "fault trees": risk.trees(m).map((t) => risk.faultTree(t.tree, t)),
  lasting: [risk.outing(m)],
  fit: stack.fits(m),
  wiring: board.checkBoard(m.m.comps as never, { awg: m.m.wiring?.awg }),
});

if (mode === "look") {
  const out: Record<string, unknown> = {};
  if (a === "1") out["list of parts"] = { "names and order": hash(Object.keys(KINDS)) };
  const names = c.split(","), wanted = (n: string) => c === "all" || names.some((w) => (w.endsWith("*") ? n.startsWith(w.slice(0, -1)) && !n.includes(" with ") : n === w));
  jobs.filter((j) => wanted(j.name)).forEach((j, i) => {
    if (i % Number(b) !== Number(a) - 1) return;
    try {
      const m = j.make(), found = checks(m), row: Record<string, unknown> = { parts: m.m.items.length, kg: Number(m.kg.toFixed(3)), description: hash(m.m), shape: hash([m.shapes.map((s) => s.map((x) => x)), m.rest, m.com, m.lo, m.hi, m.links]) };
      for (const [n, l] of Object.entries(found)) row[n] = hash(l);
      try {
        const s = new Sim(engine, m); s.run(m.m.play.self);
        for (let t = 0; t < 60; t++) s.go(0.05);
        row["how it moves"] = hash([s.at, s.yaw, s.doing, s.said, s.broke, s.steps, s.specks]); s.free();
      } catch (x) { row["how it moves"] = "stopped: " + String(x).slice(0, 160); }
      row.fails = Object.fromEntries(Object.entries(found).map(([n, l]) => [n, l.filter((f) => f.ok === false).map((f) => f.name ?? "?")]));
      out[j.name] = row;
    } catch (x) { out[j.name] = { refuses: String(x).slice(0, 200) }; }
  });
  writeFileSync(d, JSON.stringify(out));
} else if (mode === "cost") {
  const j = jobs.find((x) => x.name === a);
  if (!j) { console.error(`no design called ${a}`); process.exit(3); }
  for (let i = 0; i < Number(b); i++) checks(j.make());
} else console.log(jobs.map((j) => j.name).join("\n"));
