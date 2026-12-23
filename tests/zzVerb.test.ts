import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { givenIn, settle } from "../src/bench/machine/family";
import { DRONE } from "../src/bench/machine/families/drone";
import { droneGoal } from "../src/bench/machine/families/goal";
import { said } from "../src/bench/machine/blocks/interview";
it("x", () => { const out: string[] = []; for (const [n, g] of JSON.parse(readFileSync(process.env.IN!, "utf8")) as [string, string][]) for (const ask of [g, `a drone: ${g}`]) { const h = droneGoal(ask), raw = Object.fromEntries(Object.entries(h).map(([k, x]) => [k, x.v])), s = settle(DRONE, { camera: true, ...raw }); out.push(`${n} [${said(ask).sort ?? "-"}] ${s.frame} ${s.prop}in x${s.rotors} ${s.kit} ${s.payload} ${s.eye} ${s.sense} ${s.minutes}min ${s.limit}g | ${JSON.stringify(raw)}`); } writeFileSync(process.env.OUT!, out.join("\n") + "\n"); });
