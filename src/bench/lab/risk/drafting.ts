// What every part of the list of failures works from.
import type { Built, Item } from "../../machine/model";
import { oneIn, type Fit } from "../stack";
import { cap, say } from "./common";
import type { Row } from "./scores";
import { HARMLESS, type Seen, parts, within } from "./machine";

// ---- the rows ----
type Draft = Omit<Row, "s" | "o" | "d" | "items" | "after"> & { on?: Item[]; s: [number, string]; o: [number, string]; d: [number, string]; after: [number, number, number] };
/** What every part of the list works from: the machine, how hard it can hit, and `put`, which adds a row. */
export function beginDraft(b: Built, s: Seen, joints: Fit[]) {
  const { m, kg } = b, out: Row[] = [], { all, fact, set, box } = s, put = ({ on, s: bad, o, d, ...r }: Draft) => { out.push({ ...r, s: { n: bad[0], why: bad[1] }, o: { n: o[0], why: o[1] }, d: { n: d[0], why: d[1] }, items: on?.map((i) => i.key) }); };
  const sum = parts(b, s), risk = (re: RegExp) => within(sum.filter((p) => re.test(p.name)).reduce((a, p) => a + p.rate * p.qty, 0), s.hours), trip = s.per, one = m.rotors.length === 1, worked = (p: number): string => `${cap(oneIn(p))} ${trip}s, from nominal part figures`;
  const hits = s.joules > HARMLESS, down: [number, string] = hits ? [10, `It comes down with about ${say(s.joules)} J. A US rule stops at 15 J over people`] : [8, `It's wrecked. At ${say(s.joules)} J it's under the 15 J a US rule allows over people`], spin = [...m.rotors].sort((p, q) => q.prop.d * q.at_n - p.prop.d * p.at_n)[0], copter = s.lifts.length > 0 && !s.wings;
  const loose = joints.filter((j) => /^M\d(\.\d)? screw/.test(j.what) && j.verdict === "won't go" && j.items.some((k) => /^arm-/.test(k)));
  // ---- on the ground ----
  const helper = s.small ?? s.linux ?? "computer", low = b.lo[2], vac = all(/^(brush-core|side-brush)/), rooms = m.play.skills.some((x) => /clean|mow|patrol/.test(x.id));
  return { b, s, joints, m, kg, out, all, fact, set, box, put, sum, risk, one, worked, down, spin, copter, loose, helper, low, vac, rooms };
}
export type Drafting = ReturnType<typeof beginDraft>;
