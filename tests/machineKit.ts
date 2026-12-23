import { readFileSync } from "node:fs";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { checkBoard } from "../src/bench/lab/board";
import { compose, construct, type Answers } from "../src/bench/machine/blocks/compose";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { settle, type Family, type Set } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { Engine } from "../src/bench/sim/engine";
let k: Kernel, e: Engine;
export async function tools() { k ??= await loadKernel(); e ??= await Engine.load(readFileSync(process.env.ENGINE ?? new URL("../src/bench/sim/engine.wasm", import.meta.url))); return { k, e }; }
export const make = (f: Family, set: Set = f.ready[0].set, look = { color: "#ff501d", accent: "#ceff35", label: "TEST" }): Built => assemble(k, e, f.build(settle(f, set), look, e));
export const play = (b: Built, place?: string) => new Sim(e, b, place);
/** Its usual settings, then each one at its ends or at every choice, the rest left alone. */
export const spread = (f: Family): [string, Set][] => [["as it comes", f.ready[0].set], ...f.slots.flatMap((s): [string, Set][] => ("pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, s.max]).map((v) => [`${s.name}: ${v}`, { ...f.ready[0].set, [s.id]: v }]))];
/** Everything the board checker finds wrong, in words. */
export const faults = (b: Pick<Built, "m">): string[] => checkBoard(b.m.comps as never, { awg: b.m.wiring?.awg }).filter((x) => !x.ok).map((x) => `${x.id}: ${x.says}`);
export const robot = (way: string, extras: Extra[], tune: Set = {}): Built => { const { load, minutes, ...rest } = tune; return construct(k, e, compose({ ask: way, name: "Test", sort: "robot", way, extras, look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, tune: rest, ...(load ? { load: Number(load) } : {}), ...(minutes ? { minutes: Number(minutes) } : {}) } as Answers)); };
