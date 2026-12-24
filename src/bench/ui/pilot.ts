// Who decides: the Bench, both of us, or me. It's one choice for the whole app. It changes how much is shown and what the Bench does without being asked, never what a check says.
import { useSyncExternalStore } from "react";
import type { Check } from "../studio/checks";

export type Pilot = "bench" | "both" | "me";
export const PILOTS: { id: Pilot; name: string; /** What it means, in one plain sentence. */ says: string }[] = [
  { id: "bench", name: "The Bench", says: "You say what you want. The Bench works out the rest and puts right what it can." },
  { id: "both", name: "Both of us", says: "The Bench does the sums and offers changes. You pick, and turn the main settings." },
  { id: "me", name: "Me", says: "Only what you ask for changes, and what goes with it. The Bench says what's wrong, but fixes nothing by itself." },
];
/** At least this much is in the person's hands. */
export const hands = (now: Pilot, least: Pilot) => PILOTS.findIndex((p) => p.id === now) >= PILOTS.findIndex((p) => p.id === least);
/** What makes one failure the same as another. What's wrong with a drawing has no name of its own and moves up its list, so it goes by its words. The same thing about another piece is something else. */
const gist = (c: Check) => `${/^drawn-/.test(c.id) ? c.says.replace(/[\d.,]+/g, "") : c.id} ${c.finding?.piece ?? ""}`;
/** What a change has broken: what fails now and didn't before it. Nothing, when nobody had looked before it. A design that fails something else isn't tried in the simulator, so failing there is only news once it has worked there. */
export function broken(was: Check[] | null, now: Check[]): Check[] { if (!was) return []; const had = new Set(was.filter((c) => c.state === "stop").map(gist)); return now.filter((c) => c.state === "stop" && !had.has(gist(c)) && (c.id !== "works" || was.some((x) => x.id === "works"))); }
/** Whether a part has to be let go for that to show. The card of a piece made from scratch says what's wrong with that piece. No other card says anything of the kind. */
export const hides = (l: Check[], part: string) => l.length > 0 && !l.some((c) => c.finding?.piece !== undefined && part === `@${c.finding.piece}`);
const KEY = "bench.pilot", heard = new Set<() => void>();
const read = (): Pilot => { try { const v = localStorage.getItem(KEY); return PILOTS.some((p) => p.id === v) ? (v as Pilot) : "bench"; } catch { return "bench"; } };
let now: Pilot | undefined;
export const pilot = (): Pilot => (now ??= typeof localStorage === "undefined" ? "bench" : read());
export function hand(to: Pilot) { now = to; try { localStorage.setItem(KEY, to); } catch { /* Private windows may keep nothing. It still holds until the page closes. */ } for (const f of heard) f(); }
export const usePilot = (): Pilot => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, pilot, () => "bench");
