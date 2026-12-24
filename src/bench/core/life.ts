// Ordinary life. Between jobs somebody leans on a thing, bumps it, and picks it up by whatever sticks out. No job's run ever shows that, and it decides how thick most small parts have to be.
import { finding, type Finding } from "../lab/finding";
import type { Built } from "../machine/model";
import { Sim } from "../machine/play";
import { add, mul, type Vec } from "../sim/engine";
import type { Heard } from "./asks";
import { lotsOf } from "./blocks/boxes";
import { listen } from "./cases";
import { memberNode, type Rig } from "./rig";
import type { V2 } from "../machine/solid";
import type { Gear, Member, PortKinds } from "./types";

/** How hard a hand pushes, N. The safety rules for electric things press on the outside of whatever gets carried about or held with 100 N, and on what sits further in with 30 N (IEC 62368-1, annex T, as UL explains it: https://japan.ul.com/wp-content/uploads/sites/27/2014/06/1_techbrief_safeguardrobustness.pdf).
 * It fits what people can do: standing at a bench, 19 men in 20 can push 160 N with one hand and pinch with 60 N, and these figures are four fifths of that: 128 and 48 (FAA Human Factors Design Standard, exhibit 14.5.2.1: https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch14_Anthropometry_and_biomechanics_Oct2009.pdf). */
export const HAND = { still: 100, moves: 30 };
const WAYS: [Vec, string][] = [[[1, 0, 0], "forwards"], [[-1, 0, 0], "backwards"], [[0, 1, 0], "to the left"], [[0, -1, 0], "to the right"], [[0, 0, -1], "down"]];

/** What gets held in the hand gets dropped. The safety rules for electric things let those fall from 1 m onto a hard floor (IEC 62368-1, annex T). A small hard case stops in about half a thousandth of a second: test labs give things for the hand a knock that long, of 1,500 times their own weight (JEDEC JESD22-B111, condition B), and for a push that grows and fades like half a wave that's a fall of 1.1 m. */
export const FALL = { high: 1, stops: 0.0005 };
/** Whether what only rests inside something for the hand, or is stuck there, stays put when that falls. What's bolted on isn't asked: what a bolt may carry is far less than what tears it. It's one sum and no run, so it's for looking at, not for passing: how hard a thing lands depends on the floor, and on which corner comes down first. */
export function dropped(d: Rig["draft"]): Finding[] {
  const speed = Math.sqrt(2 * 9.81 * FALL.high), times = (Math.PI * speed) / (2 * FALL.stops) / 9.81, lots = d.members.some((m) => d.made[m.id] && m.own?.some((o) => o.kind === "hand")) ? lotsOf(d, () => true) : [];
  return d.members.filter((m) => m.own?.some((o) => o.kind === "hand")).flatMap((m) => lots.flatMap((l): Finding[] => {
    const by = m.holds.flatMap((h, n) => { const g = d.made[m.id]?.grips[n]; return !h.loose && g?.may && l.of.some((o) => o.thing.id === h.port[0]) ? [g] : []; }), may = by.reduce((a, g) => a + Math.min(g.may!.pull, g.may!.shear), 0); if (!may || by.some((g) => g.undo !== "hand")) return [];
    const kg = l.of.reduce((a, o) => a + o.thing.pieces.reduce((b, p) => b + p.kg, 0), 0), F = kg * times * 9.81, name = l.first.name.split(/[:,(]/)[0].toLowerCase(), n = (v: number) => Math.round(v), ok = F <= may;
    return [finding({ id: `drop-${l.first.id}`, piece: l.first.id, name: `Dropped: does the ${name} stay in its place?`, value: Math.round(F * 10) / 10, limit: Math.round(may * 10) / 10, unit: "N", better: "less", advice: true, says: `In a fall of ${FALL.high} m onto a hard floor the ${name} tugs with about ${n(F)} N for a moment, and what holds it is good for ${n(may)} N. ${ok ? "It stays." : "So it may come loose. After a fall, open it and look before you use it or charge it again."}`, how: "Its weight, times how suddenly it stops, against what its hold may carry.", sums: [["Speed when it lands", `${speed.toFixed(1)} m/s`], ["It stops in", `${FALL.stops * 1000} thousandths of a second`], ["That's", `${n(times / 10) * 10} times its own weight`], ["It weighs", `${(kg * 1000).toFixed(1)} g`]], source: "JEDEC JESD22-B111, condition B, for how long the knock lasts", limits: "One sum, not a test. On wood or carpet it stops more slowly, and then it's many times less." })]; }));
}

/** Everything standing there, ready and left alone: what pushes on it for days on end. */
export function resting(g: Gear, r: Rig, b: Built): Heard[] { const ear = listen(r, b, { like: 0 }), s = new Sim(g.e, b), dt = r.m.play.dt * r.m.play.every; try { ear.hear(s, 0); for (let t = 0; t < 0.8; t += dt) { s.go(dt); if (t > 0.75) ear.hear(s, 0); } } finally { s.free(); } return [{ says: "It stands there, ready", from: "always", times: 1000, long: true, ear, only: (m) => m.t > 0.76 }]; }
/** Which of its things no finger gets to, because the member closes them in: all but the ones with something to press or plug in, or an opening as wide as a finger, 12 mm (IEC 60529). A hand can't lean on those, or lift by them. */
const closed = (d: Rig["draft"], m: Member) => { const wide = (l: V2[]) => Math.min(...[0, 1].map((k) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k])))), open = new Set(m.holds.filter((h) => { const p = d.things.find((x) => x.thing.id === h.port[0])!.thing.ports.find((q) => q.id === h.port[1])!; if (p.kind !== "window") return p.kind === "plug"; const w = p.is as PortKinds["window"]; return w.for === "pressed" || w.for === "plugged" || wide(w.line) >= 12; }).map((h) => h.port[0])); return (id: string) => !!m.cover?.against.includes("fingers") && !open.has(id); };
/** Pushes every place where something is held, each way, while the whole thing stands there ready, and picks it up by each. A push grows slowly and stops once the thing tips or slides away from under it, so nothing gets more than it can stand up to. */
export function handled(g: Gear, r: Rig, b: Built, o: { hand?: typeof HAND; members?: string[] } = {}): Heard[] {
  const d = r.draft, hand = o.hand ?? HAND, dt = r.m.play.dt * r.m.play.every, ear = listen(r, b, { like: 0.05 }), says: string[] = [], kg = b.links.reduce((a, l, i) => a + (r.m.links[i].loose ? 0 : l.kg), 0), still = new Set(ear.lumps[0].links);
  const once = (link: number, at: Vec, way: Vec, most: number, grow: number, stay: number) => { const s = new Sim(g.e, b), run = says.length - 1; try { ear.hear(s, run); for (let t = 0; t < 0.1; t += dt) { s.go(dt); ear.hear(s, run); } const start = r.bones.map((x) => s.w.place(x.link)); for (let t = 0; t < grow + stay && !s.broke; t += dt) { s.w.push(link, at, mul(way, most * Math.min(1, t / grow))); s.go(dt); ear.hear(s, run); if (r.bones.some((x, i) => !r.m.links[x.link].loose && Math.hypot(...add(s.w.place(x.link), mul(start[i], -1))) > 0.03)) break; } } finally { s.free(); } };
  for (const m of d.members) { if (o.members && !o.members.includes(m.id)) continue; const most = still.has(r.bone(memberNode(m.id)).link) ? hand.still : hand.moves, seen = new Set<string>(), shut = closed(d, m);
    for (const h of m.holds) { const t = d.things.find((x) => x.thing.id === h.port[0])!.thing; if (h.loose || t.from === "given" || shut(t.id)) continue; const [link, at] = r.me(h.port[0]).port(h.port[1]), k = `${link}:${at.map((v) => v.toFixed(3))}`; if (seen.has(k)) continue; seen.add(k); const name = t.name.split(/[:,(]/)[0].trim().toLowerCase();
      for (const [way, word] of WAYS) { says.push(`Somebody pushes the ${name} ${word} with ${most} N`); once(link, at, way, most, 0.2, 0.05); } says.push(`Somebody picks it all up by the ${name}`); once(link, at, [0, 0, 1], 2 * 9.81 * kg, 0.05, 0.1); } }
  return [{ says: (n) => says[n], from: "life", times: 1000, ear }];
}
