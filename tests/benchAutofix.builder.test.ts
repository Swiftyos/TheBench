// The fix button, read as somebody at a bench would: could you really make the mended design from its papers? Each test is a fix that used to leave you stuck.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { fits } from "../src/bench/lab/stack";
import { asked, reprint } from "../src/bench/machine/inside";
import { papersOf } from "../src/bench/machine/papers";
import { printed } from "../src/bench/machine/papers/bed";
import { barrelsIn, seatsIn } from "../src/bench/machine/reshape";
import { solidOf } from "../src/bench/machine/solid";
import { wayIn } from "../src/bench/machine/wayin";
import type { Engine } from "../src/bench/sim/engine";
import { autofix, issuesOf } from "../src/bench/studio/autofix";
import type { Case } from "../src/bench/studio/menders/kinds";
import { build, type Plan } from "../src/bench/studio/plan";
import { SCRATCH } from "../src/bench/things/any/family";
import { find } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const LOOK = { color: "#ece5d0", accent: "#ff501e", label: "" };
const plain = (way: string): Plan => ({
  v: 1,
  ask: way,
  name: "Test",
  blurb: "",
  sort: "thing",
  way,
  extras: [],
  works: "",
  tune: {},
  locked: [],
  look: LOOK,
  brief: { musts: [], goals: [], loose: [] },
  log: [],
  by: "catalogue",
});
const caseOf = (plan: Plan): Case => ({ k, e, plan, made: build(k, e, plan) });
const planFor = (name: string) => (name.includes("/") ? find(...(name.split("/") as [string, string])) : plain(name));
/** The design with every issue of this kind fixed by the button. */
async function pressed(name: string | Plan, kind: RegExp) {
  const was = caseOf(typeof name === "string" ? planFor(name) : name),
    mine = issuesOf(was).filter((i) => kind.test(i.id));
  expect(mine.length, "the design has the issue to begin with").toBeGreaterThan(0);
  const r = await autofix(was, { only: mine.map((i) => i.key), wall: 200000 }),
    now = caseOf(r.plan);
  expect(issuesOf(now).filter((i) => kind.test(i.id))).toEqual([]);
  return { was, now, did: r.did.map((d) => d.fix.says), shapes: r.plan.reshape ?? [] };
}
const steps = (c: Case) => c.made.m.steps.map((s) => `${s.title}: ${s.text}`);
const buys = (c: Case) => c.made.m.extras.map((x) => x.name);

describe("the steps and the drawing give one size for a hole", () => {
  it.each([
    ["gardenseat", 8, 9],
    ["stall", 12, 13],
    ["trestle", 10, 11],
  ])(
    "%s: no step still says to drill %i mm",
    async (name, bolt, hole) => {
      const { now } = await pressed(name, /^fit-/),
        said = steps(now).join("\n");
      // A hole the bolt's own size won't take the bolt.
      expect(said).not.toMatch(new RegExp(`\\bdrill (?:the )?${bolt} mm`, "i"));
      expect(said).toMatch(new RegExp(`\\bdrill ${hole} mm holes`, "i"));
    },
    240000,
  );
  it("swing: a step that gave no size gets one", async () => {
    const { now } = await pressed("swing", /^fit-/);
    expect(steps(now).find((s) => /drill right through all three/.test(s))).toMatch(/Use a 13 mm drill bit for the M12 bolts/);
  }, 240000);
});

describe("the drill bits it asks for", () => {
  it("reach right through, and are on the list if they're not in a usual set", async () => {
    const swing = await pressed("swing", /^fit-/);
    // Two legs and the beam between them, clamped together.
    const deep = Number(/drill (\d+) mm deep/.exec(buys(swing.now).join("\n"))?.[1]);
    expect(deep).toBeGreaterThan(200);
    const seat = await pressed("gardenseat", /^fit-/);
    expect(buys(seat.now).join("\n")).not.toMatch(/long drill bit/i);
  }, 240000);
  it("come in half millimetres for a hole drilled by hand", async () => {
    const { shapes } = await pressed("slotply", /^fit-/);
    for (const x of shapes) if (x.do === "hole") expect((x.mm * 2) % 1).toBe(0);
  }, 240000);
});

it("a barrel nut gets a hole from the side that meets its bolt's", async () => {
  const { now, shapes } = await pressed("slotply", /^fit-/),
    { items } = now.made.m,
    cross = shapes.find((x) => x.do === "cross");
  expect(cross).toMatchObject({ do: "cross", mm: 10 });
  for (const [i, x] of items.entries()) {
    if (x.type !== "rail") continue;
    // It lay in solid wood before. Now none of it does.
    expect(barrelsIn(now.made, i, (cross as { by: string }).by)).toEqual([]);
  }
  expect(steps(now).join("\n")).toMatch(/10 mm hole .*from the side for each barrel nut/);
}, 240000);

describe("a bearing in wood", () => {
  it("is set in epoxy, for retaining compound never goes hard there", async () => {
    const { now } = await pressed("desktoy", /^fit-bearing/),
      said = steps(now).join("\n");
    expect(said).toMatch(/epoxy round the inside of the hole/);
    expect(`${said}\n${buys(now)}`).not.toMatch(/retaining compound/i);
  }, 120000);
  it("isn't held just because a step says retaining compound", () => {
    const c = caseOf(planFor("desktoy"));
    c.made.m.steps.push({ title: "Fit the bearings", text: "Wipe retaining compound round the bearing 608 and push it into the lower arm and upper arm." });
    expect(fits(c.made).filter((f) => !f.ok && /^fit-bearing/.test(f.id)).length).toBeGreaterThan(0);
  }, 120000);
});

it("a lid is taped once there's a lid", async () => {
  const { now } = await pressed("scope", /^fit-lid/),
    all = now.made.m.steps,
    tape = all.findIndex((s) => /cloth tape/.test(s.text)),
    lid = all.findIndex((s) => s.items?.includes("lid"));
  expect(lid).toBeGreaterThan(-1);
  expect(tape).toBeGreaterThanOrEqual(lid);
}, 120000);

it("a servo can be got into the room that's cut for it", async () => {
  const fit: Plan = { ...find("air", "heli"), reshape: [{ do: "thick", on: "servo-block", mm: 1, side: "out" }] },
    { was, now, shapes } = await pressed(fit, /^same-servo/),
    { items } = now.made.m,
    room = shapes.find((x) => x.do === "room" && /servo/.test(x.by)) as { on: string; by: string };
  // A round hole the size of its boss would be no good: the servo goes in sideways.
  expect(shapes.some((x) => x.do === "hole" && /servo/.test(x.by))).toBe(false);
  const i = items.findIndex((x) => x.type === room.on);
  for (const [n, x] of items.entries()) if (x.type === room.by && x.link === items[i].link) expect(wayIn(k, now.made, i, n).free).toBe(true);
  const left = (c: Case) => solidOf(k, c.made.m.items[i].bits[0].s).volume();
  expect(left(now)).toBeGreaterThan(left(was) * 0.95);
}, 240000);

it("a mended print doesn't need a heap of supports it never did", async () => {
  const fit: Plan = { ...find("air", "heli"), reshape: [{ do: "thick", on: "canopy", mm: 1, side: "in" }] },
    { was, now } = await pressed(fit, /^same-canopy/),
    props = (c: Case) => {
      const n = c.made.m.items.findIndex((x) => x.type === "canopy");
      return printed(e, c.made.shapes[n][0], asked(c.made.m.items[n].note)).prop;
    };
  // It went from 12 cm³ to 99 when it tipped over to lie another way.
  expect(props(now)).toBeLessThan(props(was) * 1.5 + 5000);
}, 240000);

it("a coach bolt's round head gets a flat on a sloping leg, and not only its washer", async () => {
  const { was, now, shapes } = await pressed("trestle", /^fit-/),
    seat = shapes.find((x) => x.do === "seat") as { on: string; by: string },
    { items } = was.made.m;
  // Two bolts a leg. One leg of each pair takes the heads and the other the nuts, and both slope.
  for (const [i, x] of items.entries()) if (x.type === seat.on) expect(seatsIn(was.made, i, seat.by).length, `leg ${i}`).toBe(2);
  for (const [i, x] of now.made.m.items.entries()) if (x.type === seat.on) expect(seatsIn(now.made, i, seat.by)).toEqual([]);
}, 240000);

it("says to file down to a size nobody could cut to", async () => {
  const { now } = await pressed("campstove", /^fit-/);
  // 0.2 mm off a tin lid is out of reach for a pair of snips.
  expect(steps(now).join("\n")).toMatch(/Cut it a little big, then file or sand it down until it just goes in/);
}, 120000);

it("leaves some wood beside a recess for a bolt's head", async () => {
  const { now, shapes } = await pressed("cart", /./);
  for (const x of shapes) {
    if (x.do !== "flush") continue;
    for (const [i, it] of now.made.m.items.entries()) {
      if (it.type !== x.on) continue;
      const sheet = papersOf(now.made, { kernel: k, engine: e })
          .drawings()
          .find((d) => d.id === `part-${it.type}`)!
          .draw().svg,
        { lo, hi } = now.made.bulk[i],
        narrow = Math.min(...[0, 1, 2].map((q) => hi[q] - lo[q]));
      // The king bolt's was 35 mm across in a beam 38 mm wide.
      const wide = [...sheet.matchAll(/⌀([\d.]+)/g)].map((m) => Number(m[1]));
      expect(Math.max(...wide)).toBeLessThanOrEqual(narrow - 5);
    }
  }
}, 240000);

it("ends one sentence in a part's note before it starts the next", () => {
  expect(reprint("The holes in its top let the screwdriver through", 6, 1)).toBe("The holes in its top let the screwdriver through. Print it with 6 walls, solid.");
});

it("screws all the hooks on if some of them were, and doesn't swap the screws for glue", async () => {
  const idea = {
      name: "coat stand",
      thing: "coat stand",
      ask: "a coat stand",
      works: "",
      way: "stand",
      of: "wood",
      where: "floor",
      W: [300, 300, 1900],
      parts: [{ name: "base" }, { name: "post", on: "base", side: "top" }, { name: "hook", count: 6, on: "post", side: "all four sides" }],
    },
    was = caseOf({ ...plain(SCRATCH), ask: "a coat stand", made: idea as unknown as Plan["made"] }),
    fixes = (c: Case) => c.made.m.items.filter((x) => /hook/i.test(x.name)).map((x) => x.fix);
  expect(new Set(fixes(was)).size, "some are screwed on and some aren't held").toBe(2);
  const r = await autofix(was, { only: issuesOf(was).map((i) => i.key) }),
    now = caseOf(r.plan);
  expect(r.left).toEqual([]);
  expect(fixes(now)).toHaveLength(6);
  for (const f of fixes(now)) expect(f).toMatch(/screws/);
  expect(buys(now).join("\n")).not.toMatch(/epoxy/i);
}, 120000);

it("draws a hole the size it's reamed to", async () => {
  const { now } = await pressed("house/door", /^fit-shaft/),
    sheet = papersOf(now.made, { kernel: k, engine: e })
      .drawings()
      .find((d) => d.id === "part-clutch-plate")!
      .draw().svg;
  expect(steps(now).join("\n")).toMatch(/turn an 8 mm hand reamer through the clutch hub/);
  // It said 8.2, and nobody can ream that down to 8.
  expect(sheet).not.toContain("⌀8.2");
  expect(sheet).toContain("⌀8 ");
  // A usual set of bits goes from 7.5 to 8.
  expect(buys(now).join("\n")).toMatch(/Metal drill bit, 7\.8 mm/);
}, 120000);

it("gives the room for knees it says most people want, and not only enough to hide the note", async () => {
  // The usual table has the room from the start, so this one is a little lower.
  const usual = planFor("house/table");
  expect(issuesOf(caseOf(usual)).map((i) => i.name)).toEqual([]);
  const was = caseOf({ ...usual, tune: { ...usual.tune, "body.tall": 630 } }),
    note = issuesOf(was).find((i) => /Tight for knees/.test(i.name))!,
    wants = Number(/want (\d+) mm or more/.exec(note.says)![1]),
    r = await autofix(was, { only: [note.key] });
  expect(r.left).toEqual([]);
  // It stopped at 581 mm, with "most people want 600 mm or more" still true.
  expect(r.made.m.facts.find((f) => f.id === "knees")!.value).toBeGreaterThanOrEqual(wants);
}, 240000);

it("calls the converter it adds by its own name in the list of wires", async () => {
  const p = find("rob", "vac-b"),
    was = caseOf({ ...p, tune: { ...p.tune, minutes: 1440 } }),
    r = await autofix(was, { only: issuesOf(was).flatMap((i) => (i.id.startsWith("volts:") ? [i.key] : [])), wall: 200000 }),
    added = r.made.m.comps.find((x) => !was.made.m.comps.some((y) => y.ref === x.ref))!,
    guide = papersOf(r.made, { kernel: k, engine: e }).guide().md,
    row = guide.split("\n").find((l) => l.startsWith(`| ${added.ref}, `))!;
  expect(added.value).toMatch(/11 V 2 A step-down converter/);
  // It said "U4, 5 V 5 A step-down converter", so somebody would have wired a 12 V fan to the 5 V one.
  expect(row).toContain("11 V 2 A step-down converter");
  // Nobody sells one set to 11 V, so somebody has to be told to set it, before the fan's on it.
  expect(buys({ ...was, made: r.made }).join("\n")).toMatch(/11 V 2 A step-down converter, adjustable board/);
  expect(steps({ ...was, made: r.made }).join("\n")).toMatch(/turn the little screw on it until a multimeter reads 11 V/);
}, 240000);

it("never leaves a printed post held with wood glue, which doesn't stick to it", async () => {
  const idea = {
      name: "bird feeder",
      thing: "bird feeder",
      ask: "a bird feeder",
      works: "",
      way: "hanging",
      of: "wood",
      where: "hung",
      W: [250, 250, 300],
      bears: { kg: 1, says: "seed" },
      parts: [{ name: "tray" }, { name: "roof", on: "post", side: "top" }, { name: "post", count: 4, on: "tray", side: "top" }, { name: "rope", on: "roof", side: "top" }],
    },
    was = caseOf({ ...plain(SCRATCH), ask: "a bird feeder", made: idea as unknown as Plan["made"] }),
    r = await autofix(was, { only: issuesOf(was).map((i) => i.key) }),
    now = caseOf(r.plan),
    posts = now.made.m.items.filter((x) => /^post/i.test(x.name));
  expect(r.left).toEqual([]);
  expect(posts.map((x) => x.how)).toEqual(["print", "print", "print", "print"]);
  // The tray hangs from these. The step said "spread wood glue on both faces", and PETG lets go of that.
  for (const x of posts) expect(x.fix).toMatch(/epoxy/);
  expect(buys(now).join("\n")).toMatch(/epoxy/i);
  expect(steps(now).join("\n")).toMatch(/Fit the four posts.{0,200}epoxy/s);
}, 120000);

it("gives a bigger fuse the wire to go with it, so the fuse always goes before the wire gets hot", () => {
  const p = { ...plain(SCRATCH), name: "hov-b", ask: "a robot", sort: "robot", way: "air cushion", tune: { "body.long": 420, "body.wide": 300, "cushion.speed": 4 } } as Plan,
    was = caseOf(p),
    fitted = (value: string) => caseOf({ ...p, adjust: [{ do: "wire", change: { do: `set F1 ${value}` } }] });
  expect(was.made.m.wiring!.awg).toBe(16);
  // 16 gauge carries 22 A.
  expect(fitted("20 A").made.m.wiring!.awg).toBe(16);
  const now = fitted("30 A");
  expect(now.made.m.wiring!.awg).toBe(14);
  expect(buys(now).join("\n")).toMatch(/wire, 14 gauge/);
  expect(steps(now).join("\n")).toMatch(/Use 14 gauge wire from the battery/);
}, 120000);
