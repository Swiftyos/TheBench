// Every version of every machine on the lists in tests/jobs, built in full and put through the checks a design has to pass: nothing drawn in the same place, no part in pieces, everything held, nothing hit on the job, nothing too hot.
// Each benchSweep.….test.ts takes a share of a list, so that no file runs for more than a minute or so. A failure here is a fault in that machine, in the words the page uses.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { clashes, recorded } from "../src/bench/lab/clash";
import { boxed } from "../src/bench/lab/heat";
import { whole } from "../src/bench/lab/whole";
import { said } from "../src/bench/machine/blocks/interview";
import type { Engine } from "../src/bench/sim/engine";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

export type Job = { name: string; ask?: string };
export const jobs = (list: string): Job[] => JSON.parse(readFileSync(new URL(`./jobs/${list}.json`, import.meta.url), "utf8"));
/** The design a job stands for: its own settings over the plain ones, and whatever its words ask for. */
export const planOf = (j: Job): Plan => { const told = said(j.ask ?? ""); return { v: 1, blurb: "", works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [], extras: told.extras, sort: told.sort, way: told.way, ...j } as unknown as Plan; };
export const find = (list: string, name: string): Plan => { const j = jobs(list).find((x) => x.name === name); if (!j) throw Error(`There's no ${name} in tests/jobs/${list}.json`); return planOf(j); };
/** Everything that's wrong with one machine. */
export const wrong = (k: Kernel, e: Engine, b: Made): string[] => [...whole(b, k), ...(b.m.only ? [] : clashes(k, b, recorded(e, b))), ...b.m.tests.flatMap((t) => (t.kind === "warm" ? [boxed(e, t).finding] : []))].flatMap((f) => (f.ok ? [] : [`${f.name}: ${f.says}`]));
/** One test for every machine on a list, or on one share of it. They're dealt out like cards, so the slow ones, which stand together, are spread. */
export function sweep(lists: string[], share = 1, of = 1) {
  let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
  for (const list of lists) describe(list, () => { for (const j of jobs(list).filter((_, i) => i % of === share - 1)) it(j.name, () => { expect(wrong(k, e, build(k, e, planOf(j)))).toEqual([]); }, 120000); });
}
