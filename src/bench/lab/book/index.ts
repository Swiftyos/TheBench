// Every sum an engineer's data book holds, in one list: the ones in hand.ts and the ones in this folder. Anything that picks or runs a sum by name asks here.
import { METHODS, work } from "../hand";
import type { Answer, Method } from "../life";
import { FLOW } from "./flow";
import { LASTING } from "./lasting";
import { TURNING } from "./turning";
import { WARM } from "./warm";

export const SUMS: Method[] = [...METHODS.filter((m) => m.id !== "vessel"), ...TURNING, ...FLOW, ...WARM, ...LASTING];
/** The tank sum knows all that the older one for low pressure did, and also what water ruins, what splits along its grain and what flies about in shards. So that one is out of the list, and whoever still asks for it by name gets the tank. */
const OLD = "vessel";
/** Runs one by its name, tidying what a small model tends to send, and saying plainly what's missing or can't be. */
export const sum = (id: string, given: Record<string, unknown>): Answer => { if (id !== OLD) return work(id, given, SUMS); const { lid, ends, ...rest } = given; return work("tank", { ...rest, ...(ends === undefined ? {} : { ends: ends === "round" ? "ball" : ends }), ...(lid === undefined ? {} : { endwall: lid }) }, SUMS); };
