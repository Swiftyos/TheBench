// Looking at the whole of a design at once: which ways of looking suit it, and the one call that works any of them out.
import type { Kernel } from "../../geometry";
import type { Built } from "../../machine/model";
import type { Engine } from "../../sim/engine";
import { airAll, airCases, CLOSE, QUICK, windFor } from "./air";
import { heatAll, heatCases } from "./heat";
import { pressAll, pressCases, type Pushed } from "./press";
import { waveAll, waveCases } from "./waves";
import type { Case, Lens, Whole } from "./shown";

export type { Case, Lens, Whole } from "./shown";
export type { Pushed } from "./press";
export const LENSES: { id: Lens; name: string; /** What it shows, in a few plain words. */ says: string }[] = [
  { id: "stress", name: "Stress", says: "How hard every part works" }, { id: "air", name: "Air", says: "Where the wind presses and which way it goes round" },
  { id: "heat", name: "Heat", says: "How warm every part gets" }, { id: "radio", name: "Radio", says: "How strong its radio waves are, and which way they go" },
];
/** What to look at and how. `close` takes longer and shows more. */
export type Ask = { lens: Lens; case: string; close?: boolean; /** Wind, metres a second. */ speed?: number; /** A push somebody chose, for stress. */ push?: Pushed };
export type Looks = { lens: Lens; cases: Case[]; /** Where the wind starts from, m/s. */ speed?: number };
/** The ways of looking that suit this design, and what each can be asked. One that has nothing to show isn't there. */
export const looksFor = (e: Engine, b: Built): Looks[] => ([{ lens: "stress", cases: pressCases(b) }, { lens: "air", cases: airCases(b), speed: windFor(b) }, { lens: "heat", cases: heatCases(e, b) }, { lens: "radio", cases: waveCases(b) }] as Looks[]).filter((l) => l.cases.length);
export function whole(_k: Kernel, e: Engine, b: Built, a: Ask, tell: (share: number, says: string) => void = () => {}): Whole {
  if (a.lens === "stress") return pressAll(e, b, a.case, { most: a.close ? 2.5e5 : 5e4, own: a.push, tell });
  if (a.lens === "air") return airAll(e, b, a.case, { speed: a.speed, work: a.close ? CLOSE : QUICK, tell });
  if (a.lens === "heat") return heatAll(e, b, a.case, { most: a.close ? 6e4 : 2e4, tell });
  return waveAll(e, b, a.case, { close: a.close, tell });
}
