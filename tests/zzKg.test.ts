import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { made } from "./droneGoals";
import { tools } from "./machineKit";
it("x", async () => { const t = await tools(), d = await made(t, process.env.ASK!), w = new Map<string, [number, number]>(), out: string[] = [JSON.stringify(d.set), `${d.b.kg} kg`]; d.b.m.items.forEach((i, n) => { const q = w.get(i.name) ?? [0, 0]; w.set(i.name, [q[0] + d.b.bulk[n].kg, q[1] + 1]); }); for (const [n, [kg, c]] of [...w].sort((a, b) => b[1][0] - a[1][0]).slice(0, 22)) out.push(`${(kg * 1000).toFixed(0).padStart(7)} g  ${c} × ${n}`); out.push(`${d.minutes} min`, ...d.stops, ...d.p.log.filter((l) => l.who === "bench" || l.who === "model").map((l) => `${l.who} | ${l.what} | ${l.pick} | ${l.because.slice(0, 260)}`)); writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 170000);
