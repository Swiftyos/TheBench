import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { unzipSync } from "fflate";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { kitOf, papersOf } from "../src/bench/machine/papers";
import { THINGS } from "../src/bench/things";
import { tools } from "./machineKit";
// SETS='bag:{"kind":"pouch"}=pouch;bottle' : whole kits of everyday things, unpacked, with times. READY=1 makes every ready example instead.
const ROOT = "/private/tmp/claude-501/s/599461065596/scratchpad/papers/w";
it("makes kits of everyday things", async () => {
  const { k, e } = await tools(), log: string[] = [], jobs: [string, string, Record<string, unknown>][] = process.env.READY ? THINGS.flatMap((t) => t.ready.map((r, i): [string, string, Record<string, unknown>] => [`${t.id}-${i + 1}`, t.id, r.set])) : (process.env.SETS ?? THINGS.map((t) => t.id).join(";")).split(";").map((q) => { const g = /^([\w-]+)(?::(\{.*\}))?(?:=([\w-]+))?$/.exec(q)!; return [g[3] ?? g[1], g[1], g[2] ? JSON.parse(g[2]) : {}]; });
  const only = process.env.NAMES?.split(","); for (const [name, id, set] of jobs.filter((j) => !only || only.includes(j[0]))) { try {
    const t = THINGS.find((x) => x.id === id)!, m = t.build(settle(t, set as never), (t.ready.find((r) => JSON.stringify(r.set) === JSON.stringify(set)) ?? t.ready[0]).look, e); m.name = t.ready.find((r) => JSON.stringify(r.set) === JSON.stringify(set))?.name ?? t.name; const b = assemble(k, e, m), at = (t0: number) => Math.round(performance.now() - t0); let t0 = performance.now(); const p = papersOf(b, { kernel: k, engine: e, ask: t.ready[0].ask, findings: m.finds?.(b, e) ?? [], date: "2026-12-22" }), list = p.drawings(); const a = at(t0); t0 = performance.now(); list[0].draw(); const first = at(t0); t0 = performance.now(); for (const q of [...list, ...p.cutting(), ...p.circuit()]) q.draw(); const all = at(t0); t0 = performance.now(); const zip = kitOf(p), z = at(t0), dir = `${ROOT}/kits/${name}`; rmSync(dir, { recursive: true, force: true }); const files = unzipSync(zip); for (const [f, x] of Object.entries(files)) { mkdirSync(dirname(`${dir}/${f}`), { recursive: true }); writeFileSync(`${dir}/${f}`, x); }
    log.push(`${name}: list ${a}, first ${first}, all ${all} (${list.length}+${p.cutting().length} sheets), kit ${z} ms, ${Object.keys(files).length} files, ${Math.round(zip.length / 1024)} kB: ${list.map((q) => q.id).join(" ")} | ${p.cutting().map((q) => q.id).join(" ")}`);
  } catch (x) { log.push(`${name} FAILED ${(x as Error).stack?.split("\n").slice(0, 6).join(" ~ ")}`); } }
  writeFileSync(`${ROOT}/${process.env.OUT ?? "zed.txt"}`, log.join("\n") + "\n");
}, 280000);
