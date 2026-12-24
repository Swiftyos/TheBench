// Builds the ideas the small model thought up, with every check, and draws them. Where it wasn't sure how the thing goes together, both ways are built.
// FILE=ideas.json (from the model: [{ ask, idea, other?, found, notes }]) OUT=folder [ONLY=regex] pnpm exec vitest run tests/benchIdeas.built.live.test.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { crowded, shattered } from "../src/bench/lab/clash";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { off, quick } from "../src/bench/studio/checks";
import "../src/bench/studio/pay";
import { build, measures, type Plan } from "../src/bench/studio/plan";
import { SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";
import { tools } from "./machineKit";

const { FILE, OUT, ONLY } = process.env;
type Row = { ask: string; idea: Idea; other?: Idea };
/** A plan with nothing chosen yet but the idea itself. */
export const planOf = (ask: string, idea: Idea): Plan => ({ v: 1, ask, name: idea.name, blurb: "", sort: "thing", way: SCRATCH, extras: [], works: idea.works, tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], made: idea }) as unknown as Plan;
it.skipIf(!FILE)("builds what was thought up", async () => {
  const { k, e } = await tools(), out = OUT!, rows = (JSON.parse(readFileSync(FILE!, "utf8")) as Row[]).filter((r) => !ONLY || new RegExp(ONLY, "i").test(r.ask)), said: string[] = []; mkdirSync(out, { recursive: true });
  rows.forEach((r, n) => { for (const [tag, idea] of [["a", r.idea], ["b", r.other]] as const) {
    if (!idea) continue; const name = `${String(n).padStart(2, "0")}${tag}-${idea.thing.replace(/[^a-z0-9]+/gi, "-").slice(0, 36)}`, t0 = performance.now();
    try {
      const plan = planOf(r.ask, idea), made = build(k, e, plan), ms = measures(made), cs = quick(plan, made, ms), bad = cs.filter((c) => c.state === "stop" || ((c.group === "asked" || c.group === "strength") && c.over > 0)), warn = cs.filter((c) => !bad.includes(c) && c.state !== "ok"), part = (i: number) => made.m.items[i]?.name ?? String(i), share = crowded(k, made).filter((c) => c.mm3 > 12).slice(0, 5), bits = shattered(k, made).slice(0, 4);
      writeFileSync(`${out}/${name}.png`, png(shoot(made, { from: FROM.corner, w: 480, h: 480 } as Parameters<typeof shoot>[1])));
      said.push(`${bad.length || share.length || bits.length ? "BAD " : "ok  "} ${name} (${idea.way}) ${idea.of} | ${[0, 1, 2].map((a) => Math.round(made.hi[a] - made.lo[a])).join(" × ")} mm (asked ${idea.W.join(" × ")}), ${made.kg.toFixed(2)} kg, ${cs.length} checks, ${Math.round(performance.now() - t0)} ms, off ${off(cs).toFixed(2)}${[...bad.map((c) => `FAILS ${c.name}: ${c.says}`), ...share.map((c) => `${part(c.a)} and ${part(c.b)} share ${Math.round(c.mm3)} mm³`), ...bits.map((s) => `in bits: ${part(s.i)}`), ...warn.slice(0, 4).map((c) => `(${c.state}) ${c.name}: ${c.says}`)].map((x) => `\n      ${x.slice(0, 260)}`).join("")}`);
    } catch (x) { said.push(`FAIL ${name} (${idea.way}): ${x instanceof Error ? x.stack?.split("\n").slice(0, 4).join(" | ") : x}`); }
    writeFileSync(`${out}/said.txt`, said.join("\n"));
  } });
}, 900000);
