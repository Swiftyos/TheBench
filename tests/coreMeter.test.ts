// Somebody asks for something that shows how loud it is within 3 dB, from 35 to 95 dB(A), and runs 5 hours on a charge. It's worked out from those words alone, for somebody with hand tools and for somebody with a printer as well. Then it's taken to bits in every way that ought to stop it working.
import { describe, expect, it } from "vitest";
import { tools } from "./machineKit";
import { START } from "../src/bench/materials/tools";
import { assemble } from "../src/bench/machine/model";
import { ball, join, rod, shapeOf } from "../src/bench/machine/solid";
import { boxOf } from "../src/bench/core/blocks/boxes";
import { screen, showing, wakes } from "../src/bench/core/blocks/dots";
import { ear } from "../src/bench/core/blocks/ear";
import { smallComputer } from "../src/bench/core/blocks/small-computer";
import { laid, strung, through } from "../src/bench/core/blocks/strung";
import { circuit, get as lead, kindOf, longOf, reaches, wiring } from "../src/bench/core/blocks/wires";
import { working } from "../src/bench/core/done";
import { guide } from "../src/bench/core/guide";
import type { Done } from "../src/bench/core/kept";
import { lay, plan } from "../src/bench/core/lay";
import { dropped, handled } from "../src/bench/core/life";
import { piecesOf } from "../src/bench/core/ready";
import { compose, HOME, rig, spotOf, type Draft } from "../src/bench/core/rig";
import { run } from "../src/bench/core/runs";
import { about, thing } from "../src/bench/core/shelf";
import { jobsOf, price } from "../src/bench/core/solve";
import { CHIPS, check, code, MODULES, play as sound, run as play } from "../src/bench/core/sound";
import { bounces, hiss, type Hole } from "../src/bench/core/sound/hole";
import { isNo, type Gear, type Port, type Thing, type Use, type Workshop } from "../src/bench/core/types";
import { WAYS } from "../src/bench/core/ways";
import { add, dot, len, mul, sub, turned, type Vec } from "../src/bench/sim/engine";
import { gaps, treeOf } from "../src/bench/sim/touch";

const { k, e } = await tools(), g: Gear = { k, e }, sure = <T extends object>(x: T): Exclude<T, { no: string }> => { if (isNo(x)) throw new Error(x.no); return x as Exclude<T, { no: string }>; };
const PRINTER: Workshop = { tools: [...START], hour: 15 }, HANDS: Workshop = { tools: START.filter((t) => t !== "printer"), hour: 15 }, jobs = sure(jobsOf([{ measure: "tells", want: 3 }, { measure: "lasts", want: 5 }])), [TELLS, LASTS, CHARGES] = ["tells", "lasts", "charges"].map((m) => jobs.find((j) => j.measure === m)!);
const uses: Use[] = sure(plan(jobs, HANDS, g)), bare = lay("t", uses), on = { fixed: { member: "base", at: HOME } }, ask = { shop: HANDS, picked: {}, g, on, so: compose("", []) }, one = (d: Draft, id: string): Thing => d.things.find((t) => t.thing.id === id)!.thing;
/** The same design with one thing changed. */
const but = (d: Draft, id: string, f: (t: Thing) => Thing): Draft => ({ ...d, things: d.things.map((t) => (t.thing.id === id ? { ...t, thing: f(t.thing) } : t)) }), wrong = (d: Draft) => [...wiring(d), ...reaches(d)].filter((f) => !f.ok && !f.advice).map((f) => f.says).join(" ");

describe("what plugs into what", () => {
  it("buys the cheapest lot that goes together without a soldering iron", () => {
    const l = bare.things.map((t) => kindOf(t.thing)).sort(); expect(l).toEqual(["felt-3", "grove-jumper", "lipo-500", "sen0232", "sen0232-lead", "xiao-base", "xiao-esp32s3-pins"]); expect(bare.things.flatMap((t) => t.thing.pieces).reduce((a, p) => a + p.price, 0)).toBeCloseTo(72.24, 1);
  });
  it("asks for one battery, and that has to last as long as they said", () => { const l = uses.filter((u) => u.need.does === "feeds"); expect(l).toHaveLength(1); expect(l[0].need.with.hours).toBe(5); });
  it("meets the right pin with every pin, and every lead reaches", () => {
    const l = [...wiring(bare), ...reaches(bare)]; expect(wrong(bare)).toBe(""); expect(l.filter((f) => f.ok).length).toBeGreaterThanOrEqual(10); const c = circuit(bare); expect([c.ears[0].pin, c.screen!.sda, c.screen!.scl, c.button!.pin]).toEqual([1, 5, 6, 2]);
    // What goes in the wrong way round just as easily gets said out loud.
    expect(l.filter((f) => f.advice && !f.ok).map((f) => f.says).join(" ")).toMatch(/other way round too.*red pin goes to \+, the black one to - and the yellow one to A/s);
  });
  it("sees a battery that's wired the other way round, and a lead that's too short", () => {
    const flip = but(bare, "feed.cell", (t) => ({ ...t, ports: t.ports.map((p) => (p.kind === "plug" ? ({ ...p, is: { ...p.is, pins: p.is.pins.map((q, i, all) => ({ ...q, net: all[1 - i].net })) } } as Port) : p)) })); expect(wrong(flip)).toMatch(/carries battery/); expect(run(g, flip, LASTS)).toMatchObject({ got: -Infinity });
    const far: Draft = { ...bare, things: bare.things.map((t) => (t.thing.id === "hear.ear" ? { ...t, pose: { ...t.pose, at: add(t.pose.at, [400, 0, 0]) } } : t)) }; expect(wrong(far)).toMatch(/it's at least 400 mm long/);
  });
  it("says no to a motor, to nothing at all, and to a sound that no part here can hear", () => {
    const so = (id: string) => compose("", [{ things: [{ thing: thing(id, { id: "m" }), pose: HOME }], mates: [], members: [] }]), no = (x: object) => (isNo(x) ? x.no : "it said yes"); expect(no(smallComputer.size({ does: "runs", with: {} }, { ...ask, so: so("nema17-40") }))).toMatch(/nowhere to plug in/); expect(no(smallComputer.size({ does: "runs", with: {} }, ask))).toMatch(/nothing here/);
    expect(no(ear.size({ does: "hears", with: { what: "loud", lo: 20, hi: 95 } }, ask))).toMatch(/only goes from 30 to 130 dB/); expect(no(ear.size({ does: "hears", with: { what: "loud", lo: 35, hi: 95 } }, { ...ask, shop: { ...HANDS, tools: ["hexkeys"] } }))).toMatch(/no scissors or knife/);
  });
});

describe("what somebody asks for", () => {
  it("keeps the hours they said for charging, though that comes along by itself with running on a charge", () => { const l = (list: Parameters<typeof jobsOf>[0]) => sure(jobsOf(list)).map((j) => `${j.measure} ${j.least ?? j.most} ${j.set}`); expect(l([{ measure: "lasts", want: 5 }])).toEqual(["lasts 5 said", "charges 3 rule"]); expect(l([{ measure: "lasts", want: 5 }, { measure: "charges", want: 1 }])).toEqual(["lasts 5 said", "charges 1 said"]); });
  it("says no when there's nothing to charge or to run", () => { for (const measure of ["charges", "lasts"]) { const x = plan(sure(jobsOf([{ measure }])), HANDS, g); expect(isNo(x) ? x.no : "it said yes").toMatch(/no battery|socket for a rechargeable battery/i); } });
  it("takes loud to quiet for the same as quiet to loud", () => { const x = ear.size({ does: "hears", with: { what: "loud", lo: 140, hi: 35 } }, ask); expect(isNo(x) ? x.no : "it said yes").toMatch(/from 35 to 140 dB/); const at = (lo: number, hi: number) => sure(run(g, bare, { ...TELLS, with: { ...TELLS.with, lo, hi } })).got; expect(at(95, 35)).toBe(at(35, 95)); });
});

describe("the hole in front of the microphone", () => {
  // Felt with its rings pushed down by a sixteenth: 9 mm of them in 6.8 mm of room.
  const hole = (wide: number, deep: number, wall: number, o: Partial<Hole> = {}): Hole => ({ open: (Math.PI * wide ** 2) / 4, deep, wall, r: 3.2, inside: 2e5, felt: 4, dense: (280 * 9) / 6.8, ...o });
  it("may be 3.5 mm deep when it's as wide as the microphone: that takes hardly more off than a narrower one that's 2 mm deep", () => { const thin = hiss(hole(6, 2, 1.5)), ours = hiss(hole(6.4, 3.5, 3)); expect(thin).toBeCloseTo(-0.71, 1); expect(ours).toBeCloseTo(-0.86, 1); expect(hiss(hole(6.4, 3.9, 3))).toBeLessThan(ours - 0.5); });
  it("is no use without the felt", () => { expect(hiss(hole(6.4, 3.5, 3, { felt: undefined }))).toBeLessThan(hiss(hole(6.4, 3.5, 3)) - 3); });
  // The hole alone would want 0.4 put back. But the side of the case it's in adds up to 1.3 dB to a note of 2 kHz that comes in over the edge, and that's more than the hole takes off. So the middle of all of them is a little under nothing.
  it("gets put right by the program: what's in the design's files starts from there", () => { const add_db = one(bare, "hear.ear").facts!.add_db; expect(add_db).toBeGreaterThan(-0.5); expect(add_db).toBeLessThan(0.1); expect(bare.files![0].text).toContain(`CAL = ${add_db} `); });
  it("is wide enough for a microphone that isn't quite where the photo of its board has it", () => { const w = one(bare, "hear.ear").ports.find((p): p is Port<"window"> => p.id === "ear")!; expect(Math.min(...w.is.line.map((p) => Math.hypot(...p)))).toBeGreaterThanOrEqual(3.2 + 0.5); });
});

describe("the side of the case that the hole is in", () => {
  // A wall that's wide against the waves doubles the sound that comes straight at it: 6 dB. The edges of a box add up to 2 more at some notes. Low notes go round the lot.
  it("makes sound from straight in front twice as strong, and hardly changes what comes in over the edge", () => {
    expect(bounces(110, 125, "front")).toBeLessThan(0.1); for (const hz of [1600, 2000, 3000, 4000]) { expect(bounces(110, hz, "front")).toBeGreaterThan(5.9); expect(bounces(110, hz, "front")).toBeLessThan(8.5); }
    for (let hz = 31.5; hz < 9000; hz *= 1.1) { const [edge, round, front] = (["edge", "round", "front"] as const).map((from) => bounces(110, hz, from)); expect(Math.abs(edge)).toBeLessThan(1.4); expect(round).toBeGreaterThanOrEqual(edge); expect(front).toBeGreaterThanOrEqual(round - 0.01); } expect(bounces(110, 1e5, "front")).toBe(6.1);
  });
  it("would put it 5 dB out if the hole pointed at the sound, so it says how to hold it", () => {
    const at: Hole = { open: Math.PI * 4 ** 2, deep: 3.5, wall: 3, r: 3.2, inside: 2e5, felt: 3, dense: 370, side: 108 }; expect(hiss(at, "front")).toBeGreaterThan(5); expect(Math.abs(hiss(at, "edge"))).toBeLessThan(0.3); expect(hiss(at, "round")).toBeLessThan(2.5);
    const says = one(bare, "hear.ear").says!.map((s) => s.text).join(" "); expect(says).toMatch(/Lay it flat, or hold it level.*over the edges.*Never point that side at what you're listening to.*about 5 dB too loud/); expect(says).toMatch(/Tilted towards you like a phone.*2 dB too low/); expect(says).toMatch(/two of these modules side by side have read 5 dB apart/);
  });
});

describe("a lead", () => {
  const room = { lo: [0, 0, 0] as Vec, hi: [60, 60, 20] as Vec }, block = { lo: [20, -1, -1] as Vec, hi: [40, 45, 21] as Vec };
  it("goes round what's in its way without wandering", () => { const a: Vec = [5, 5, 10], b: Vec = [55, 5, 10], way = through(a, b, room, [block]), long = way.slice(1).reduce((s, p, i) => s + len(sub(p, way[i])), 0); expect(through(a, b, room, [])).toEqual([a, b]); expect(Math.max(...way.map((p) => p[1]))).toBeGreaterThan(46); /* By hand, 2 mm off the block: 44 mm up to its corner, 24 across and 44 down again. It looks in steps of 3 mm, so it may be a fifth longer. */ expect(long).toBeGreaterThan(112 - 1); expect(long).toBeLessThan(1.2 * 112); });
  it("goes straight across when there's no way round, rather than nowhere", () => { const a: Vec = [5, 5, 10], b: Vec = [55, 5, 10]; expect(through(a, b, room, [{ lo: [20, -1, -1], hi: [40, 61, 21] }])).toEqual([a, b]); });
  it("keeps its plugs, its pins and every wire when it's bent", () => {
    const t = lead("grove-jumper", "l"), way: Vec[] = [[0, 0, 0], [10, 0, 0], [10, 30, 0], [40, 30, 0]], s = strung(t, way), [a, b] = s.ports.filter((p) => p.kind === "plug"), was = (n: number) => boxOf(k, [{ s: t.pieces[0].bits[n].s, pose: HOME }]), now = (n: number) => boxOf(k, [{ s: s.pieces[0].bits[n].s, pose: HOME }]); expect(s.pieces[0].bits).toHaveLength(t.pieces[0].bits.length); expect(a.at).toEqual([0, 0, 0]); expect(a.out).toEqual([-1, 0, 0]); expect(b.at).toEqual([40, 30, 0]); expect(b.out).toEqual([1, 0, 0]);
    // The plug and the pins only move. Each wire gets from one to the other.
    for (const n of [0, 1, 2]) { const p = sub(was(n).hi, was(n).lo), q = sub(now(n).hi, now(n).lo); p.forEach((v, i) => expect(q[i]).toBeCloseTo(v, 2)); } for (const n of [3, 4, 5, 6]) { expect(now(n).lo[0]).toBeLessThan(9); expect(now(n).hi[0]).toBeGreaterThan(30); expect(now(n).hi[1]).toBeGreaterThan(27); }
  });
});

describe("where the leads fold up", () => {
  // The room for them is as thick as they need, and place.ts puts it right under a board. A post that stands in it is another matter.
  it("goes round a post, even right under a board", () => {
    const spare = { lo: [0, 0, 0] as Vec, hi: [43, 33, 10] as Vec }, room = { lo: [-30, -30, 0] as Vec, hi: [80, 80, 30] as Vec }, board = { lo: [0, 0, 10.6] as Vec, hi: [60, 42, 18] as Vec }, post = { lo: [1, 0, -5] as Vec, hi: [9, 7, 11] as Vec }, end = (at: Vec) => ({ at, out: [1, 0, 0] as Vec });
    for (const from of [[62, 20, 14], [62, 2, 14]] as Vec[]) { const l = laid(end(from), end([62, -20, 5]), [300, 200], spare, room, [board, post]).flat(); expect(l.length).toBeGreaterThan(12); for (let i = 1; i < l.length; i++) for (let k = 0; k <= 20; k++) { const p = add(l[i - 1], mul(sub(l[i], l[i - 1]), k / 20)); expect(p.every((v, j) => v > post.lo[j] && v < post.hi[j])).toBe(false); } }
  });
});

describe("the program that goes on its computer", () => {
  it("hears every sound right through that hole, with the screen that's really there", () => {
    const c = circuit(bare), at = { sda: c.screen!.sda, scl: c.screen!.scl, button: c.button!.pin }, off = -one(bare, "hear.ear").facts!.add_db; for (const f of check(MODULES.sen0232, CHIPS["esp32-s3"], { text: bare.files![0].text, unit: { off }, wants: { pins: { A: c.ears[0].pin } }, also: screen(at).also })) expect(`${f.id} ${f.ok} ${f.says}`).toMatch(/ true /);
  }, 30000);
});

/** Works it all out, right to the guide. */
const made = (shop: Workshop): { x: Done; d: Draft } => { const w = working("meter", { thing: "sound level meter", jobs, shop, picks: {} }, g, { ways: WAYS }); let r = w.next(); while (!r.done) r = w.next(); const x = sure(r.value); return { x, d: lay("meter", x.uses, { made: x.made, dt: x.dt }) }; };
const both = [["hand tools", HANDS], ["a printer as well", PRINTER]].map(([name, shop]) => { let had: ReturnType<typeof made> | undefined; return [name as string, () => (had ??= made(shop as Workshop))] as const; });

describe.each(both)("worked out for %s", (_, get) => {
  it("does its jobs with everything a bit wrong, and passes every check there is", () => {
    const { x, d } = get(), went = (id: string) => x.proof!.went.find((w) => w.job === id)!; expect(x.proof!.open).toEqual([]); expect(x.proof!.ready).toBe(true); expect(x.dt).toBe(1e-3);
    expect(went(TELLS.id).got).toBeLessThan(1); expect(went(TELLS.id).worst).toBeLessThanOrEqual(3); expect(went(LASTS.id).got).toBeGreaterThan(5.5); expect(went(LASTS.id).worst).toBeGreaterThanOrEqual(5); expect(went(CHARGES.id).worst).toBeLessThan(2); expect(price(d)).toBeLessThan(105);
  }, 60000);
  it("lists every tool that its steps ask for, and not only the keys", () => { const { x } = get(); for (const t of [/^Hex keys/, /rule/i, /shears|scissors/i]) expect(`${t} ${x.tools.some((q) => t.test(q))}`).toBe(`${t} true`); });
  it("stops doing a job without any one of its things", () => { const { x } = get(); expect(x.proof!.cuts.map((c) => c.piece).length).toBeGreaterThanOrEqual(7); for (const c of x.proof!.cuts) expect(`${c.piece}: ${c.fails}`).toMatch(/: \S/); });
  it("has a button that a matchstick finds, even where the maker's board file has it", () => { const { x, d } = get(), at = (knob: number) => sure(run(g, lay("meter", x.uses.map((u) => (u.as === "run" ? { ...u, sizes: { ...u.sizes, knob } } : u)), { made: d.made, dt: d.dt }), CHARGES)); for (const knob of [-1.5, 1.5]) expect(at(knob).got).toBeLessThan(2); expect(at(-4).broke).toMatch(/nothing to switch it off with from outside/); });
  it("gives the same number with half the time step", () => { const { x, d } = get(); for (const j of jobs) { const a = sure(run(g, d, j)).got, b = sure(run(g, lay("meter", x.uses, { made: x.made, dt: x.dt / 2 }), j)).got; expect(Math.abs(b / a - 1)).toBeLessThan(0.01); } });
  it("stands on spacers that are sold, with its battery just as high as what it's stuck to", () => {
    const { d } = get(), floor = d.members[0].cover!.over.lo[2], high = (id: string, kind: string) => { const t = d.things.find((q) => q.thing.id === id)!, p = t.thing.ports.find((q) => q.kind === kind && turned(t.pose.turn, q.out)[2] < -0.9)!; return t.pose.at[2] + turned(t.pose.turn, p.at)[2] - floor; };
    for (const id of ["hear.ear", "run.base"]) expect(Math.abs(high(id, "holes") * 2 - Math.round(high(id, "holes") * 2))).toBeLessThan(0.03); expect(high("feed.cell", "face")).toBeCloseTo(3, 1); expect(high("run.base", "holes")).toBeGreaterThanOrEqual(5.99);
  });
  it("runs its leads inside the case, from socket to socket, through nothing that's hard", () => {
    const { x, d } = get(), over = d.members[0].cover!.over, l = d.things.filter((t) => t.thing.pieces[0].soft && t.thing.ports.some((p) => p.kind === "plug")); expect(l).toHaveLength(2);
    for (const t of l) { const b = boxOf(k, t.thing.pieces[0].bits.map((q) => ({ s: q.s, pose: t.pose }))); for (const i of [0, 1, 2]) { expect(b.lo[i]).toBeGreaterThan(over.lo[i]); expect(b.hi[i]).toBeLessThan(over.hi[i]); } }
    for (const m of d.mates.filter((q) => l.some((t) => t.thing.id === q.a[0] || t.thing.id === q.b[0]))) { const [p, q] = [m.a, m.b].map((r) => spotOf(d, r)); expect(len(sub(p.at, q.at))).toBeLessThan(0.02); expect(dot(p.out, q.out)).toBeLessThan(-0.99); }
    const ways = x.uses.flatMap((u) => Object.entries(u.sizes).flatMap(([key, v]) => (key.startsWith("way ") ? [{ id: key.slice(4), way: String(v).split(", ").map((q) => q.split(" ").map(Number) as Vec) }] : []))), grain = treeOf(shapeOf(k, ball(0.5))), hard = piecesOf(d).filter((p) => !p.piece.soft && !p.piece.bits.every((q) => q.shine === "rubber")); expect(ways).toHaveLength(2);
    for (const { id, way } of ways) {
      const t = l.find((q) => q.thing.id === id)!.thing, steps = way.slice(1).map((p, i) => len(sub(p, way[i]))), long = steps.reduce((a, v) => a + v, 0); expect(long).toBeLessThanOrEqual(longOf(t, true) + 1); expect(long).toBeGreaterThan(longOf(t) / 2);
      // A grain of a millimetre is sent along it. Beside its own socket it touches, and after that nothing hard is within half a millimetre.
      const spots = way.slice(1).flatMap((p, i) => Array.from({ length: Math.ceil(steps[i] / 3) }, (_, n) => add(way[i], mul(sub(p, way[i]), (n * 3) / steps[i])))).slice(5), all = [...spots.map((at) => ({ trees: [grain], R: HOME.turn, t: at })), ...hard.map((p) => ({ trees: [treeOf(shapeOf(k, join(...p.piece.bits.map((q) => q.s))))], R: p.pose.turn, t: p.pose.at }))];
      const least = Math.min(...gaps(all, spots.flatMap((_, i) => hard.map((_, j): [number, number, number] => [i, spots.length + j, 5])))); expect(least).toBeGreaterThan(0.5);
    }
  });
  it("tells somebody who has never built anything what to do, in an order that works", () => {
    const { x, d } = get(), at = (t: RegExp) => { const i = x.steps.findIndex((s) => t.test(s.title)); expect(`${t} ${i >= 0}`).toBe(`${t} true`); return i; }, all = x.steps.map((s) => `${s.title}. ${s.text}`).join("\n"), order = [/^Measure the microphone/, /^(Saw|Print)/, /^Load main\.py/, /^Start with the case/, /^Screw in the sound/, /^Join the lead/, /rechargeable battery/, /^Slide its switch on/, /^Close it/, /^Switch it on/, /^Try it: show/].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b)); expect(order[0]).toBe(0); expect(x.steps.length).toBeLessThan(30); expect(all).not.toMatch(/undefined|NaN|\bthe the\b|\ba a\b|\ban? an?\b|foots|\. and|\brun\.|\bhear\.|\bfeed\./); for (const s of x.steps) expect(s.text).toMatch(/[.!?]$/);
    // Nobody can plug in a lead that's shut in. So whatever goes in goes in while it's open, and a lead goes in once both things it joins are there. The base has four sockets alike, so the guide says which.
    const goes = /^(Fit|Join|Put in|Screw in|Stick|Leave its|Cut|Load|Plug)/, shut = at(/^Close it/), leads = at(/^Join the lead/); expect(x.steps.slice(shut).map((s) => s.title).filter((t) => goes.test(t))).toEqual([]); expect(leads).toBeGreaterThan(at(/^Screw in the base/)); expect(x.steps[leads].text).toMatch(/A0\/D0.*beside the computer/); expect(x.steps.filter((s) => /feet|foot/i.test(s.title)).length).toBeLessThanOrEqual(1); expect(all).not.toMatch(/Start with .*foot/);
    // The two boards ruin each other when they're pushed together with the power on. So the base is off until the battery, the leads and the computer are all in, and only then on for good: the battery doesn't charge while it's off.
    const on = at(/^Slide its switch on/); expect(at(/^Slide its switch off/)).toBeLessThan(Math.min(at(/^Join the lead/), at(/rechargeable battery, 3/), at(/thumb-sized/))); expect(on).toBeGreaterThan(Math.max(at(/^Join the lead/), at(/rechargeable battery, 3/), at(/thumb-sized/))); expect(x.steps[at(/^Load main\.py/)].text).toMatch(/pull the lead out\. Push the computer onto its base.*only then push the lead in/); expect(x.steps[on].text).toMatch(/only charges while it's on.*has to go dark, and stay dark/);
    // What somebody can only find out by looking, before they've bought or cut anything that hangs on it.
    expect(at(/^Look at the lead that came with/)).toBeLessThan(at(/^(Saw|Print)/)); expect(all).toMatch(/Under Releases, get the top file marked \.bin: not the one marked \.app-bin/); expect(all).toMatch(/Set that to dB\(A\) and slow\. Lay yours flat on a table, with the small hole up\. Lay theirs on books, so that its tip is a finger's width above your hole/); expect(all).not.toMatch(/both facing/);
    // Through a clear lid you just look. A hole over the screen lets fingers and crumbs in, so then it says to cover that, while the case is still open.
    const clear = d.made.base!.pieces.some((p) => p.bits.some((b) => b.shine === "glass")), hole = x.steps.findIndex((s) => /^The hole over the screen is open/.test(s.title)); expect(hole >= 0 && hole < shut).toBe(!clear); expect((d.checks ?? []).some((f) => f.id.startsWith("open-") && f.advice && !f.ok)).toBe(!clear); expect(at(/^Dropped: does the rechargeable battery/)).toBeLessThan(shut);
    // Boards go in two ways round, so it says which. Its left and right are those of somebody with the front of the case towards them, and so are the case maker's own.
    const to = (r: [string, string]) => { const [a, b] = spotOf(d, r).out; return a > 0.9 ? "right" : a < -0.9 ? "left" : b < -0.9 ? "front" : "back"; }, says = (t: RegExp) => x.steps[at(t)].text; expect(says(/^Start with/)).toContain("with its front towards you"); expect(says(/^Screw in the base/)).toContain(`Its button goes to the ${to(["run.base", "button"])}.`); expect(says(/thumb-sized/)).toContain(`Its socket goes to the ${to(["run.board", "usb"])}.`); expect(says(/^Screw in the sound/)).toContain(`The side its wires come from goes to the ${to(["hear.ear", "out"])}.`); expect(says(/battery, 3/)).toContain(`The side its wires come from goes to the ${to(["feed.cell", "lead"])}.`);
    if (/Drill the other holes/.test(all)) { const cap = (t: string) => t[0].toUpperCase() + t.slice(1); const side = (r: [string, string], what: string) => expect(all).toMatch(new RegExp(`${cap(to(r))}( side)?, for the ${what}`)); side(["run.base", "button"], "button"); side(["run.board", "usb"], "plug"); }
    expect(all).toMatch(/red pin goes to \+/); expect(all).toMatch(/isn't a class 2 meter itself, so never use it to decide whether a noise is safe/); expect(all).toMatch(/CAL =/); for (const once of [/Join the two leads/g, /Plug the battery in/g, /Do the screws up by hand/g]) expect(all.match(once)!.length).toBeLessThanOrEqual(2);
  });
});

describe("the finished thing, spoilt", () => {
  const get = both[1][1], fails = (d: Draft, j = TELLS) => { const r = run(g, d, j); return isNo(r) || !Number.isFinite(r.got) ? "fails" : `did ${r.got}`; };
  it("works as it is", () => { expect(fails(get().d)).toMatch(/^did 0\.\d/); });
  it("is never further out at some loudness in between than the test says", () => {
    const { d, x } = get(), at = (input: number, lo: number, hi: number) => sure(run(g, lay("meter", x.uses.map((u) => (u.as === "run" ? { ...u, sizes: { ...u.sizes, input } } : u)), { made: d.made, dt: d.dt }), { ...TELLS, with: { ...TELLS.with, lo, hi } })).got;
    for (const input of [-1, 0, 1]) { const all = at(input, 35, 95), l = Array.from({ length: 13 }, (_, i) => at(input, 35 + 5 * i, 35 + 5 * i)); expect(Math.max(...l)).toBeLessThanOrEqual(all + 0.05); /* They asked for 3, and 3 is what it comes to with one part as bad as it may be. */ expect(all).toBeLessThanOrEqual(TELLS.most!); }
  }, 30000);
  it("counts what real ones of its module do, and not only what their maker says", () => { const { d, x } = get(), at = (o: object) => sure(run(g, lay("meter", x.uses.map((u) => (u.as === "hear" ? { ...u, sizes: { ...u.sizes, ...o } } : u)), { made: d.made, dt: d.dt }), TELLS)).got, n = about("sen0232").numbers; expect(n.two_units_apart_db.v / 2).toBeGreaterThan(n.error_db.v); expect(at({ off: 1 })).toBeGreaterThan(n.two_units_apart_db.v / 2); expect(at({ off: 1 })).toBeLessThanOrEqual(TELLS.most!); /* A small room. */ expect(at({ round: 1 })).toBeGreaterThan(1.5); expect(at({ round: 1 })).toBeLessThan(2.6); /* Half a millimetre off its place it still hears. Two, and it doesn't. */ for (const aside of [-0.5, 0.5]) expect(at({ aside })).toBeLessThan(1); expect(at({ aside: 2 })).toBe(Infinity); });
  it("stays asleep when it's switched off, and wouldn't if its program didn't hold the button's pin up", () => {
    // Asleep, the chip pulls that pin down by itself, and down is what wakes it. Pin 2 has its word at 0x60008484 + 4 × 2.
    const { d } = get(), text = d.files![0].text, was = text.replace(/\n +pull = .*\n +machine\.mem32.*/, ""); expect(text).toContain("pull = 0x6000848C"); expect(was.length).toBeLessThan(text.length - 100); expect(fails(d, CHARGES)).toMatch(/^did 1\.5/); const r = sure(run(g, { ...d, files: [{ ...d.files![0], text: was }] }, CHARGES)); expect(r.got).toBe(Infinity); expect(r.broke).toMatch(/wakes again the moment/);
    expect(wakes(14)).toBe(true); expect(wakes(15)).toBe(false); expect(() => showing({ sda: 5, scl: 6, button: 15 })).toThrow(/can't wake/);
    // That's how one kind of chip sleeps. On another the same lines do nothing good, so there they don't run, and no button there counts as a switch.
    const at = { sda: 5, scl: 6, button: 2 }, on = (chip: string) => { const s = screen(at, { chip }); return play(text, CHIPS[chip], hum, { also: s.also }).broke; }, hum = sound({ kind: "tone", dba: 60 }, MODULES.sen0232); expect(wakes(2, "rp2040")).toBe(false); expect(on("esp32-s3")).toBeUndefined(); expect(on("rp2040")).toMatch(/esp32/);
  });
  it("shows nothing with any lead pulled out", () => { const { d } = get(), l = d.mates.filter((m) => m.join?.how === "plug"); expect(l.length).toBe(5); for (const m of l) expect(`${m.b.join(" ")} ${fails({ ...d, mates: d.mates.filter((x) => x !== m) })}`).toBe(`${m.b.join(" ")} fails`); });
  it("shows nothing with two of the loose pins swapped, and says which", () => { const { d } = get(), r = sure(run(g, but(d, "run.lead-1-2", (t) => ({ ...t, ports: t.ports.map((p) => (p.kind === "plug" && p.id === "pins" ? ({ ...p, is: { ...p.is, pins: p.is.pins.map((q) => (q.name === "red" ? { ...q, net: "level" } : q.name === "yellow" ? { ...q, net: "3.3 V" } : q)) } } as Port) : p)) })), TELLS)); expect(r.got).toBe(Infinity); expect(r.broke).toMatch(/It isn't listening|carries|isn't joined/); });
  it("shows nothing with another computer or another part to listen with in the same place", () => { const { d } = get(), swap = (id: string, kind: string) => but(d, id, (t) => ({ ...t, pieces: t.pieces.map((p, i) => (i ? p : { ...p, id: kind })) })); expect(fails(swap("run.board", "feather-rtft"))).toBe("fails"); expect(fails(swap("hear.ear", "pdm-mic"))).toBe("fails"); });
  it("shows nothing without its program, or with one for another chip", () => { const { d } = get(), file = (text: string): Draft => ({ ...d, files: [{ name: "main.py", text, says: "" }] }); expect(fails({ ...d, files: [] })).toBe("fails"); expect(fails(file("while True: pass"))).toBe("fails"); expect(fails(file(code(MODULES.sen0232, CHIPS.rp2040).text))).toBe("fails"); });
  it("hears nothing through a case without its hole", () => {
    const { d } = get(), t = d.things.find((q) => q.thing.id === "hear.ear")!, w = t.thing.ports.find((p) => p.id === "ear")!, m = d.made.base!, at: Vec = add(add(t.pose.at, turned(t.pose.turn, w.at)), [0, 0, 2]); expect(fails({ ...d, made: { base: { ...m, pieces: [...m.pieces, { id: "stop", name: "Something over the hole", bits: [{ s: rod(8, 1), c: "#000" }], pose: { at, turn: HOME.turn }, kg: 0.001, price: 0, how: "buy" }] } } })).toBe("fails");
  });
  it("hears nothing right with its felt pushed over the microphone", () => { const { d } = get(), r = sure(run(g, { ...d, things: d.things.map((t) => (t.thing.id === "hear.collar" ? { ...t, pose: { ...t.pose, at: add(t.pose.at, [2, 0, 0]) } } : t)) }, TELLS)); expect(r.got).toBe(Infinity); expect(r.broke).toMatch(/felt lies over the microphone/); });
  it("still shows how loud it is with a switch that slides, and never asks anybody to try what it can't do", () => {
    const x = lay("t", sure(plan(jobs, PRINTER, g, { picks: { off: "slide" } }))), says = x.things.flatMap((t) => t.thing.says ?? []).map((s) => s.text).join(" "); expect(sure(run(g, x, TELLS)).got).toBeLessThan(1); expect(says).toMatch(/Slide it to OFF, and it's really off\. It has to be on for the battery to charge/); expect(smallComputer.picks![0].of.slide).toMatch(/only charges while it's on, so it never passes the test/);
    const { d } = get(), r = sure(rig(d)), last = guide({ d, b: assemble(k, e, r.m, { rough: true }), order: [], how: new Map(), tried: [{ job: CHARGES, got: Infinity, worst: Infinity }] }).at(-1)!; expect(last.title).toMatch(/^Try it: charge/); expect(last.text).toBe("The drawing says that it doesn't do this yet, so there's nothing to try.");
  });
  it("won't say that it charges when it's switched off with the slide in the battery's own wire", () => { const d = lay("t", sure(plan(jobs, PRINTER, g, { picks: { off: "slide" } }))), r = sure(run(g, d, CHARGES)); expect(r.got).toBe(Infinity); expect(r.broke).toMatch(/doesn't charge with its switch off/); });
});

describe("what happens to it in a hand", () => {
  it("tugs at its battery with about 146 N when it's dropped a metre, and says that it may come loose", () => {
    const { d } = both[1][1](), l = dropped(d), v = Math.sqrt(2 * 9.81 * 1), push = 0.0105 * ((Math.PI * v) / (2 * 0.0005)); expect(l.map((f) => f.id)).toEqual(["drop-feed.cell"]); expect(l[0].value).toBeCloseTo(push, 0); expect(push).toBeCloseTo(146, 0); expect(l[0].ok).toBe(false); expect(l[0].advice).toBe(true); expect(one(d, "feed.cell").dangers!.join(" ")).toMatch(/gets dropped, open it and look at the battery/);
  });
  it("is never pushed or picked up by what's shut in", () => { const { d } = both[1][1](), r = sure(rig(d)), l = handled(g, r, assemble(k, e, r.m, { rough: true })), said: string[] = []; for (let i = 0; i < 200; i++) { const s = (l[0].says as (n: number) => string | undefined)(i); if (!s) break; said.push(s); } expect(said.join(" ")).not.toMatch(/battery|sound level module/i); }, 30000);
});

it("warns about what would hurt somebody, or ruin it", () => {
  const said = bare.things.flatMap((t) => t.thing.dangers ?? []).join(" "); for (const w of [/cut, bent, crushed/, /never with another charger/, /Never charge it where nobody's there.*never overnight/, /hot car/, /swells, gets hot/, /gets dropped, open it/, /anything made of metal into the hole/, /decide whether a noise is safe/]) expect(said).toMatch(w);
  /* Neither board comes with a lead, and without one there's no program on it and nothing in its battery. */ expect(one(bare, "run.board").get).toMatchObject({ name: expect.stringMatching(/^USB-C lead that carries data/), price: 4.95 }); expect(one(bare, "run.board").says!.map((s) => s.text).join(" ")).toMatch(/aerial in its box.*leave that off/);
  expect(wiring(bare).find((f) => f.id.startsWith("volts-"))!.says).toMatch(/It gets 3\.33 V.*3\.27 V/); /* 0.6 V × (1 + 99 / 22.22): each resistor 1% out, the wrong way. */ expect(0.6 * (1 + 99 / 22.22)).toBeCloseTo(3.27, 2);
});
it("has a price for everything that has to be bought", () => { const { d } = both[0][1](); for (const p of piecesOf(d)) if (p.piece.how === "buy" && !/^Lead that came with/.test(p.piece.name)) expect(`${p.piece.name} ${p.piece.price > 0 && !!(p.piece.search ?? p.piece.size)}`).toBe(`${p.piece.name} true`); expect(about("sen0232").price).toBe(39.5); });
