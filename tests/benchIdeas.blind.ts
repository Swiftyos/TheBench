// Asks and changes written by somebody who never saw the tool, kept as plain JSON outside the project, turned into what the runner scores. Patterns come as text.
import { readFileSync } from "node:fs";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { COLORS } from "../src/bench/spec";
import type { Got } from "./benchIdeas.judge";
import type { Num, Unseen } from "./benchUnseen";

type Ask = { ask: string; kind?: string[]; has?: Unseen["has"]; fine?: Extra[]; num?: [string, Num[1], number][]; says?: string; refuse?: boolean; never?: boolean; color?: string };
/** `add` and `off` are parts, `way` is the bare name, `moves` says which way a number has to go. `cant` and `refuse` want an honest no with nothing changed. */
export type Swap = { on: string; ask: string; add?: Extra[]; off?: Extra[]; way?: string; num?: [string, Num[1], number][]; moves?: [string, "up" | "down"][]; color?: string; accent?: string; name?: string; cant?: boolean; refuse?: boolean };
const read = (file: string) => JSON.parse(readFileSync(file, "utf8")) as { asks: Ask[]; changes: Swap[] };
export const blindAsks = (file: string): Unseen[] => read(file).asks.map((a) => ({ ask: a.ask, kind: a.kind ?? [], has: a.has, fine: a.fine, num: a.num?.map(([re, op, n]) => [new RegExp(re, "i"), op, n]), ...(a.says ? { says: new RegExp(a.says, "i") } : {}), ...(a.refuse ? { refuse: true as const } : {}), ...(a.never ? { never: true as const } : {}), color: a.color }));
export const blindTurns = (file: string): Swap[] => read(file).changes;

type Side = Pick<Got, "extras" | "ms" | "ks" | "checks" | "refused" | "failed" | "kind"> & { name?: string; color?: string; accent?: string };
/** What was measured under that name, or a setting when nothing measured goes by it. */
const found = (x: Side, about: RegExp): [string, number][] => { const real = x.ms.filter((m) => about.test(m.id) || about.test(m.label)).map((m): [string, number] => [m.label, m.value]); return real.length ? real : x.ks.filter((k) => about.test(k.key) || about.test(k.key.split(".").pop()!) || about.test(k.name)).map((k): [string, number] => [k.name, Number(k.now)]).filter(([, v]) => Number.isFinite(v)); };
/** Did the change do what was asked, and leave everything else alone? */
export function swapped(t: Swap, was: Side, now: Side): { good: boolean; why: string[] } {
  const why: string[] = [], end = () => ({ good: !why.length, why }); if (t.cant || t.refuse) { if (!now.refused) why.push(now.kind ? "did something instead of saying it can't" : `nothing came back${now.failed ? `: ${now.failed}` : ""}`); return end(); }
  if (!now.kind) { why.push(now.refused ? `turned down: ${now.refused}` : `nothing came back${now.failed ? `: ${now.failed}` : ""}`); return end(); }
  for (const x of t.add ?? []) if (!now.extras.includes(x)) why.push(`no ${x}`); for (const x of t.off ?? []) if (now.extras.includes(x)) why.push(`still has ${x}`); const [sort, way] = now.kind.split("/"), [sort0, way0] = was.kind!.split("/"); if (t.way ? way !== t.way : way !== way0 || sort !== sort0) why.push(`${t.way ? "is still" : "turned into"} ${now.kind}`);
  for (const [re, op, n] of t.num ?? []) { const l = found(now, new RegExp(re, "i")); if (!l.some(([, v]) => (op === ">=" ? v >= n * 0.985 : op === "<=" ? v <= n * 1.015 : Math.abs(v - n) <= Math.abs(n) * 0.1))) why.push(`${op} ${n} wanted, got ${l.map(([a, v]) => `${a} ${Math.round(v * 100) / 100}`).join(", ") || "nothing like it"}`); }
  for (const [re, to] of t.moves ?? []) { const about = new RegExp(re, "i"), a = found(was, about), b = found(now, about); if (!a.some(([l, v]) => { const y = b.find(([m]) => m === l)?.[1]; return y !== undefined && (to === "up" ? y > v * 1.005 : y < v * 0.995); })) why.push(`${re} should go ${to}: ${a.map(([l, v]) => `${l} ${Math.round(v * 100) / 100}`).join(", ")} became ${b.map(([, v]) => Math.round(v * 100) / 100).join(", ")}`); }
  if (t.color ? now.color !== COLORS[t.color] : now.color !== was.color) why.push(t.color ? `not ${t.color}` : "its colour changed"); if (t.accent ? now.accent !== COLORS[t.accent] : !t.color && now.accent !== was.accent) why.push(t.accent ? `no ${t.accent} on it` : "its second colour changed"); if (t.name ? !now.name?.toLowerCase().includes(t.name.toLowerCase()) : now.name !== was.name) why.push(t.name ? `not called ${t.name}` : "its name changed");
  const may = new Set([...(t.add ?? []), ...(t.off ?? [])]), odd = [...now.extras.filter((x) => !was.extras.includes(x)), ...was.extras.filter((x) => !now.extras.includes(x))].filter((x) => !may.has(x)); if (odd.length && !t.way) why.push(`also changed ${odd.join(", ")}`);
  const bad = now.checks.filter((c) => c.state === "stop" || (c.group === "asked" && c.state === "warn")); if (bad.length) why.push(`fails: ${bad.map((c) => `${c.name}: ${c.says}`).join(" | ")}`); return end();
}
