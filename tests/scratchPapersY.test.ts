import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { tools, make } from "./machineKit";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { FAMILIES } from "../src/bench/machine";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { stages } from "../src/bench/machine/papers/order";
import { slant, tidied } from "../src/bench/machine/papers/tidy";
import { THINGS } from "../src/bench/things";
// What tidying up changes, and what goes on in each step of each everyday thing. ONLY=things or ONLY=bench,rack
it("tidies", async () => {
  const { k, e } = await tools(), out: string[] = [], steps: string[] = [], only = process.env.ONLY?.split(","), lk = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };
  const one = (name: string, f: () => Built, tell = false) => { let b: Built; try { b = f(); } catch (x) { out.push(`${name} FAILED ${String(x).slice(0, 200)}`); return; } const t = tidied(b), l: string[] = [], seen = new Set<string>(), types = new Set(b.m.items.map((i) => i.type));
    b.m.items.forEach((i, n) => { if (seen.has(i.type)) return; const q = t.m.items[n]; if (q !== i) { seen.add(i.type); const S = slant(i.bits[0].s); l.push(`${i.type}${S ? ` ${(Math.acos(Math.min(1, (S[0] + S[4] + S[8] - 1) / 2)) * 180 / Math.PI).toFixed(1)}° ${b.bulk[n].hi.map((v, a) => (v - b.bulk[n].lo[a]).toFixed(1)).join("x")} -> ${t.bulk[n].hi.map((v, a) => (v - t.bulk[n].lo[a]).toFixed(1)).join("x")}` : ""}${q.how !== i.how ? ` ${i.how}->${q.how}` : ""}`); } });
    b.m.steps.forEach((s, n) => { const lost = (s.items ?? []).filter((w) => !types.has(w)); if (lost.length) { const now = t.m.steps[n].items!, still = lost.filter((w) => now.includes(w)); l.push(`step ${n + 1} names ${lost.map((w) => (still.includes(w) ? `${w} (NOTHING)` : `${w} -> ${now.filter((x) => x.startsWith(w)).join("+")}`)).join(", ")}`); } }); if (l.length) out.push(`${name}: ${l.join("; ")}`);
    if (tell) try { const s = sceneOf(k, t), q = stages(s); steps.push(`== ${name}`); for (const x of q) { const by = new Map<string, number>(); for (const i of x.adds) by.set(t.m.items[i].type, (by.get(t.m.items[i].type) ?? 0) + 1); steps.push(`   ${x.no} ${x.step.title}: ${[...by].map(([a, c]) => `${x.step.items?.includes(a) ? "" : "*"}${a}${c > 1 ? ` x${c}` : ""}`).join(", ")}`); } } catch (x) { steps.push(`${name} threw ${(x as Error).stack?.slice(0, 400)}`); } };
  for (const t of THINGS) if (!only || only.includes("things") || only.includes(t.id)) t.ready.forEach((r, i) => one(`${t.id}-${i + 1}`, () => { const m = t.build(settle(t, r.set), r.look, e); m.name = r.name; return assemble(k, e, m); }, true));
  if (!only) { for (const [n, f] of Object.entries(FAMILIES)) one(n, () => make(f)); for (const [sort, s] of Object.entries(SORTS)) if (sort !== "aircraft") for (const way of Object.keys(s.ways)) one(`${sort}-${way.replace(/ /g, "-")}`, () => construct(k, e, compose({ look: lk, name: way, ask: `a ${way}`, sort, way, extras: s.extras.slice(0, 3) } as never))); }
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/tidy.txt", out.join("\n") + "\n"); if (steps.length) writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/thing-steps.txt", steps.join("\n") + "\n");
}, 280000);
