// Scratch: which recipes put a loose link in the middle of another tree's links. Delete after use.
import { appendFileSync } from "node:fs";
import { beforeAll, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import type { Engine } from "../src/bench/sim/engine";
import { THINGS } from "../src/bench/things";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
it("every recipe's links come one tree at a time", () => { const out = process.env.TREES!; for (const t of THINGS) { const kinds = t.slots.find((s) => s.id === "kind"); for (const id of kinds && "pick" in kinds ? Object.keys(kinds.pick) : [""]) { try { const m = t.build(settle(t, id ? { kind: id } : {}), { color: "#3b6fb5", accent: "#e08a2c" } as never, e); const { links } = m, root = (i: number): number => (links[i].loose || links[i].parent < 0 ? i : root(links[i].parent)); const done = new Set<number>(); let last = -1; const bad: string[] = []; links.forEach((l, i) => { const r = root(i); if (r !== last) { if (done.has(r)) bad.push(l.name); done.add(r); last = r; } }); if (bad.length) appendFileSync(out, `${t.id} ${id}: ${bad.join(", ")}\n`); } catch (x) { appendFileSync(out, `${t.id} ${id}: did not build: ${String(x).slice(0, 100)}\n`); } } } appendFileSync(out, `done, ${THINGS.length} recipes\n`); }, 600000);
