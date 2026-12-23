import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { FAMILIES } from "../src/bench/machine";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { papersOf } from "../src/bench/machine/papers";
import { coats, stock, unsaid } from "../src/bench/machine/papers/coat";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { rowsOf } from "../src/bench/machine/paint";
import { THINGS } from "../src/bench/things";
import { make, tools } from "./machineKit";
// What gets painted, and the filament by colour, for every machine and thing. ONLY=things|machines
it("lists colours", async () => {
  const { k, e } = await tools(), out: string[] = [], only = process.env.ONLY, lk = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };
  const one = (name: string, f: () => Built) => { try { const b = f(), t0 = performance.now(), s = sceneOf(k, b), c = coats(s, b), t = performance.now() - t0; if (b.m.paper === "card") return; const p = papersOf(b, { kernel: k, engine: e, date: "2026-12-22" }), csv = Object.entries(p.docs().registers).find(([n]) => n === "materials.csv")?.[1] ?? [], md = p.guide().md, at = md.indexOf("## Paint it");
    out.push(`== ${name} (${Math.round(t)} ms) paint: ${c.length ? c.map((q) => `${q.kind} ${q.colour} ${q.area.toFixed(3)} m2 ${q.tins}x${q.tin} [${q.parts.map((x) => `${x.no} ${x.type}`).join(", ")}]`).join(" | ") : "-"}`);
    if (c.length) { const u = unsaid(b.m, c); out.push(`   left to buy ${u.buy.length}, to do ${u.do.length}${at >= 0 ? `\n   ${md.slice(at, md.indexOf("\n## ", at + 5)).replace(/\n+/g, "\n   ")}` : ""}`); }
    out.push(...csv.map((r) => `   ${r.material} | ${r.colour} | ${r.amount} ${r.unit} | ${r.for_items}`)); if (c.length || process.env.ROWS) out.push(`   rows ${rowsOf(b, { color: b.m.color, accent: b.m.accent }).map((r) => `${r.name} ${r.c} ${r.dye}`).join("; ")}`);
  } catch (x) { out.push(`== ${name} FAILED ${(x as Error).stack?.split("\n").slice(0, 5).join(" ~ ")}`); } };
  if (only !== "machines") for (const t of THINGS) t.ready.forEach((r, i) => one(`${t.id}-${i + 1}`, () => { const m = t.build(settle(t, r.set), r.look, e); m.name = r.name; return assemble(k, e, m); }));
  if (only !== "things") { for (const [n, f] of Object.entries(FAMILIES)) one(n, () => make(f)); for (const [sort, s] of Object.entries(SORTS)) if (sort !== "aircraft" && sort !== "thing") for (const way of Object.keys(s.ways)) one(`${sort}-${way.replace(/ /g, "-")}`, () => construct(k, e, compose({ look: lk, name: way, ask: `a ${way}`, sort, way, extras: s.extras.slice(0, 3) } as never))); }
  writeFileSync(`/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/colours${only ? `-${only}` : ""}.txt`, out.join("\n") + "\n");
}, 280000);
