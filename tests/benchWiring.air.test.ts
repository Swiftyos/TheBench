// Every flying machine at its smallest, usual and largest settings: does the electrics list hold up on the board checker?
import { describe, expect, it } from "vitest";
import { faults, spread, tools, make } from "./machineKit";
import { DRONE } from "../src/bench/machine/families/drone";
import { HELI } from "../src/bench/machine/families/heli";
import { JET } from "../src/bench/machine/families/jet";
import { JETPACK } from "../src/bench/machine/families/jetpack";
import { PLANE } from "../src/bench/machine/families/plane";
import { VTOL } from "../src/bench/machine/families/vtol";

const { k, e } = await tools(); void k; void e;
for (const f of [DRONE, PLANE, JET, VTOL, HELI, JETPACK]) describe(f.name, () => { for (const [name, set] of spread(f)) it(name, () => expect(faults(make(f, set))).toEqual([]), 60000); });
describe("the settings file and the wires agree", () => {
  /** ArduPilot's numbers for what an output does, against the net each one drives. */
  const JOBS: Record<string, string> = { "4": "aileron", "19": "elevator", "21": "udder", "26": "Nosewheel", "70": "THR", "33": "LIFT1", "34": "LIFT2", "35": "LIFT3", "36": "LIFT4", "56": "Brake", "57": "KILL" };
  for (const f of [PLANE, JET, VTOL]) it(f.name, () => { const b = make(f), text = b.m.code["ardupilot.param"], fc = b.m.comps.find((c) => c.value.startsWith("Flight controller"))!, rows = [...text.matchAll(/SERVO(\d+)_FUNCTION[ ,]+(\d+)/g)]; expect(rows.length).toBeGreaterThan(4);
    for (const [, out, job] of rows) { const net = fc.pins.find((p) => p.name === `S${out}`)?.net; expect(net, `output ${out}`).toBeTruthy(); const servo = b.m.comps.find((c) => c !== fc && c.pins.some((p) => p.net === net))!; expect(`${net} ${servo.value}`.toLowerCase()).toContain(JOBS[job].toLowerCase()); }
    for (const p of fc.pins) if (/^S\d+$/.test(p.name)) expect(rows.map((r) => `S${r[1]}`)).toContain(p.name); });
});
