// How much the connected model is trusted with: short questions one at a time, or drawing whole things itself. The Bench guesses from the model's name, and the person can say otherwise. It's remembered for each model.
import type { Provider } from "../../lib/openAICompatible";
import { callIt, type Draws } from "./drawers";
import { isLevel, levelFor, type LevelId } from "./levels";

const KEY = "bench.trust", all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return x && typeof x === "object" ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
/** What the person chose for this model, if they ever did. */
export const chosen = (model: string): LevelId | undefined => { const x = all()[model]; return isLevel(x) ? x : undefined; };
/** Choosing what the Bench would have guessed lets go of the choice, so a better guess later on still counts. Not for guided: that also keeps a bigger one nearby from drawing, which the guess doesn't. */
export function trust(p: Pick<Provider, "model" | "baseUrl">, to: LevelId) { const now = all(); if (to !== "guided" && to === levelFor(p.model, p)) delete now[p.model]; else now[p.model] = to; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* A private window may keep nothing. */ } }
/** What a design may do with the model, once the person has had their say. Guided means it never draws, and neither does a bigger one nearby. Full means it draws even if nobody can tell from its name that it can. Anything else is as the Bench found it. */
export function trusted(p: Provider, d: Draws, to = chosen(p.model)): Draws { if (to === "guided") { const { now: _n, could: _c, ...rest } = d; return rest; } return to === "full" && !d.now ? { ...d, now: { model: p.model, name: callIt(p.model), sees: false }, could: undefined } : d; }
