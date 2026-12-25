// The wiring check says what would put a circuit right, and has tried it on a copy. This makes that change for real: in the circuit, on the shopping list and in the steps.
import { checkBoard, mend } from "../../lab/board";
import { wontWire } from "../../machine/adjust";
import type { Machine } from "../../machine/model";
import { wired } from "../checks";
import { build, type Plan } from "../plan";
import type { Mender } from "./kinds";
import { adjusted, made, patience, takenBack, without } from "./tries";

type Change = Record<string, string | number>;
/** A supply that doesn't say what it carries gets the smallest size that isn't asked for too much. */
function sized(m: Machine, change: Change): Change {
  const bare = /^(add REG [\d.]+ V) (step-down converter)/;
  if (!Object.values(change).some((v) => bare.test(String(v)))) return change;
  const had = new Set(m.comps.map((x) => x.ref));
  for (const amps of [2, 3, 5, 10]) {
    const next = Object.fromEntries(Object.entries(change).map(([k, v]) => [k, typeof v === "string" ? v.replace(bare, `$1 ${amps} A $2`) : v])),
      { comps } = mend(m.comps as never, next as never),
      fresh = comps.filter((x) => !had.has(x.ref)).map((x) => x.ref);
    if (!checkBoard(comps, { awg: m.wiring?.awg }).some((f) => !f.ok && fresh.some((r) => f.id.startsWith(`amps:${r}`)))) return next;
  }
  return change;
}
/** "an 11 V", not "a 11 V". */
const said = (s: string) =>
  s
    .replace(/ Then this gets worse:.*$/, "")
    .replace(/\.$/, "")
    .replace(/\ba (?=(8|11|18)\b)/g, "an ");
export const wiring: Mender = {
  id: "wiring",
  knows: (i, c) => c.made.m.comps.length > 0 && (i.on === "wiring" || i.check?.group === "wiring"),
  *tries(i, c) {
    const fixes = i.finding?.fixes ?? i.check?.finding?.fixes ?? [];
    // One that upsets something else says so. It's still worth trying, after the others.
    const clean = [...fixes].sort((a, b) => Number(/Then this gets worse/.test(a.says)) - Number(/Then this gets worse/.test(b.says)));
    // A small supply taken off a USB lead can't be wired. The 5 V supply is the same volts, and has terminals.
    const five = c.made.m.comps.some((x) => x.kind === "REG" && x.pins.some((p) => p.net === "5V")),
      tap = (v: string | number) => (typeof v === "string" && five ? v.replace(/ IN\+=USB\w*/, " IN+=5V") : v);
    let n = 0;
    for (const f of clean) {
      const told = Object.entries(f.change).filter(([k]) => k === "awg" || /^(do|\d+)$/.test(k)),
        change = sized(c.made.m, Object.fromEntries(told.map(([k, v]) => [k, tap(v)])));
      // Part of the change is a setting nobody would be told about, so it isn't one to offer.
      if (Object.keys(change).length !== Object.keys(f.change).length || !Object.keys(change).length || wontWire(c.made.m, change)) continue;
      yield { key: `wire-${i.id}-${n++}`, says: said(f.says), plan: adjusted(c.plan, { do: "wire", change }) };
    }
    // Nothing on the shelf does it, so something has to ask for less. With a change that may do it, these wait until it has been tried.
    const works = (late: () => boolean) => (p: Plan) => {
      if (n) return true;
      const b = late() ? undefined : made(() => build(c.k, c.e, p));
      return !!b && !wired(b).some((x) => x.id === i.id && x.state !== "ok");
    };
    for (const u of takenBack(c.plan, works(patience(40000, 10)))) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
    const bare = works(patience(40000, 8));
    for (const w of without(c.plan)) if (bare(w.plan)) yield { key: `without-${w.part}`, says: w.says, plan: w.plan, less: w.less };
  },
};
