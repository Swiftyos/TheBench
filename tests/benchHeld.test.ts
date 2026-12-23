// Is everything held by something? Small machines with one thing wrong each, then a real robot with parts pulled off it on purpose, then the guardrail, which has to stop a design for any of it.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { held, holds, TOUCH } from "../src/bench/lab/held";
import { loose, whole } from "../src/bench/lab/whole";
import { said } from "../src/bench/machine/blocks/interview";
import { assemble, type Bit, type Built, Maker } from "../src/bench/machine/model";
import { box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import type { Engine, Vec } from "../src/bench/sim/engine";
import { off, strong, trial, worst } from "../src/bench/studio/checks";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const shop = (type: string, s: Solid, more: object = {}) => ({ type, name: type, kg: 0.01, price: 1, bits: [{ s, c: "#333333" }] as Bit[], ...more }) as Parameters<Maker["buy"]>[1], PLAY = { places: ["bench"], start: () => ({ at: [0, 0, 0] }), dt: 0.001, every: 5, sticks: [], skills: [], hint: "", self: [], brain: () => ({ tick() {} }) };
const small = (draw: (m: Maker, body: number) => void, o: { fasten?: boolean; play?: object } = {}): Made => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", { ...PLAY, ...o.play } as never); draw(m, m.link("body")); m.m.fasten = o.fasten; return assemble(k, e, m.m) as Made; }, deck = (m: Maker, on: number) => m.made(on, "deck", "Deck", box(120, 90, 6), "petg"), type = (b: Built, i: number) => b.m.items[i].type;

describe("parts that touch nothing", () => {
  const board = (gap: number, fix?: string) => small((m, on) => { deck(m, on); m.buy(on, shop("board", box(40, 20, 4), fix ? { fix } : {}), [0, 0, 5 + gap]); });
  it("measures how far off the nearest thing is", () => {
    for (const g of [0, 0.3, TOUCH - 0.05]) expect(held(k, board(g)).loose, `${g} mm`).toEqual([]); for (const g of [0.8, 3, 7.5]) { const b = board(g), [l, ...more] = held(k, b).loose; expect(more).toEqual([]); expect(l.gap).toBeCloseTo(g, 2); expect([type(b, l.items[0]), type(b, l.near)]).toEqual(["board", "deck"]); } expect(held(k, board(40)).loose[0]).toMatchObject({ gap: Infinity, near: -1 });
  });
  it("lets glue and tape fill a gap, and things that stand or hang do so", () => { expect(held(k, board(1.2, "foam tape on the deck")).loose).toEqual([]); expect(held(k, board(1.8, "foam tape on the deck")).loose, "tape 1.8 mm thick").toHaveLength(1); expect(held(k, board(9, "it stands on the deck")).loose).toEqual([]); });
  it("follows a chain of parts, and names the lot that's loose", () => {
    const b = small((m, on) => { deck(m, on); for (const [n, z] of [["a", 5], ["b", 9], ["c", 13]] as const) m.buy(on, shop(n, box(20, 20, 4)), [0, 0, z]); }); expect(held(k, b).loose).toEqual([]);
    const c = small((m, on) => { deck(m, on); for (const [n, z] of [["a", 5], ["b", 14], ["c", 18]] as const) m.buy(on, shop(n, box(20, 20, 4)), [0, 0, z]); }), [l] = held(k, c).loose; expect(l.items.map((i) => type(c, i)).sort()).toEqual(["b", "c"]); expect(l.gap).toBeCloseTo(5, 2);
  });
  it("lets a belt be carried by wheels on joints of their own, but not by nothing", () => {
    const belt = (r: number) => small((m, on) => { deck(m, on); for (const x of [-60, 60]) { const l = m.link(`pulley${x}`, { on, joint: "hinge", axis: [0, 1, 0], at: [x, 0, 40] }); m.made(l, "pulley", "Pulley", rod(12, 10, "y"), "petg"); } m.buy(on, shop("belt-gt2", cut(box(120 + 2 * r + 3, 6, 2 * r + 3, [0, 0, 40], r), box(120 + 2 * r, 8, 2 * r, [0, 0, 40], r)))); }); expect(held(k, belt(12.2)).loose).toEqual([]); expect(held(k, belt(16)).loose).toHaveLength(1);
  });
  it("wants something for a wheel to turn on", () => {
    const wheel = (gap: number, joint: "hinge" | "free" = "hinge") => small((m, on) => { deck(m, on); const l = m.link("wheel-fl", { on, joint, axis: [0, 1, 0], at: [0, 45 + gap + 5, 0] }); m.made(l, "wheel", "Wheel", rod(20, 10, "y"), "petg"); }); expect(held(k, wheel(0.4)).bare).toEqual([]); const [j, ...more] = held(k, wheel(5)).bare; expect(more).toEqual([]); expect(j.gap).toBeCloseTo(5, 2); expect(held(k, wheel(5, "free")).bare, "a ball that rolls about on its own").toEqual([]);
    const rows = holds(k, wheel(5)); expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ ok: false }); expect(rows[0].says).toMatch(/^Nothing carries the front left wheel\. The closest two parts, the \w+ and the \w+, are 5\.0 mm apart\. It needs a shaft, a pin or a rail between them\.$/);
  });
  it("says which part, what's wrong and what to do", () => {
    const [near] = holds(k, board(3)), [far] = holds(k, board(40)), [fine] = holds(k, board(0)); expect(near.says).toBe("The board hangs in the air, 3.0 mm from the deck. Move it up against that, or put a bracket between them."); expect(far.says).toMatch(/^Nothing holds the board: there's nothing within 12 mm of it\./); expect(fine).toMatchObject({ ok: true, says: "All 2 parts touch something that holds them, and every joint has something to turn or slide on." });
  });
});

describe("the three rows everybody sees", () => {
  const NAMES = ["Parts in the same place", "Every part in one piece", "Everything is held by something"], bad = (b: Built) => whole(b, k).filter((f) => !f.ok);
  it("pass a sound machine, one row each", () => { const l = whole(small((m, on) => { deck(m, on); m.made(on, "post", "Post", box(30, 30, 40), "petg", { at: [0, 0, 23] }); }, { fasten: true }), k); expect(l.map((f) => f.name)).toEqual(NAMES); expect(l.every((f) => f.ok && f.margin >= 1)).toBe(true); });
  it("say nothing about how things are held where the pass hasn't run", () => { const b = small((m, on) => { deck(m, on); m.buy(on, shop("board", box(40, 20, 4)), [0, 0, 60]); }); expect(loose(b)).toBeUndefined(); expect(whole(b, k).map((f) => f.name)).toEqual(NAMES.slice(0, 2)); });
  it("find each fault, and only that one", () => {
    const crowd = small((m, on) => { deck(m, on); m.made(on, "post", "Post", box(30, 30, 40), "petg", { at: [0, 0, 21.5] }); }, { fasten: true }), bits = small((m, on) => { m.made(on, "deck", "Deck", join(box(120, 90, 6), box(10, 10, 6, [80, 0, 0])), "petg"); }, { fasten: true }), slack = small((m, on) => { deck(m, on); m.buy(on, shop("brick", box(40, 40, 40), { name: "Brick", kg: 1 }), [0, 0, 24]); }, { fasten: true });
    expect(bad(crowd).map((f) => [f.name, f.id])).toEqual([[NAMES[0], "same-deck-x-post"]]); expect(bad(crowd)[0].says).toMatch(/^The deck and the post are drawn about 1\.\d mm into each other\. Move one of them, or cut one to go round the other\.$/);
    expect(bad(bits).map((f) => [f.name, f.id])).toEqual([[NAMES[1], "bits-deck"]]); expect(bad(bits)[0].says).toBe("The deck is drawn as two separate pieces. The loose one is 600 mm³. It would come off the printer in bits. Join them up, or take the loose one away.");
    expect(bad(slack).map((f) => [f.name, f.id])).toEqual([[NAMES[2], "slack-brick"]]); expect(bad(slack)[0].says).toMatch(/^Nothing holds the brick: /); for (const b of [crowd, bits, slack]) expect(bad(b).every((f) => f.margin < 1)).toBe(true);
  });
});

describe("a real robot with things pulled off it", () => {
  const JOBS = JSON.parse(readFileSync(new URL("./jobs/kit.json", import.meta.url), "utf8")) as { name: string; ask?: string }[], robot = (rough: boolean): Made => { const j = JOBS.find((x) => x.name === "rover")!, told = said(j.ask ?? ""); return build(k, e, { v: 1, blurb: "", works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [], extras: told.extras, sort: told.sort, way: told.way, ...j } as unknown as Plan, rough ? { kg: 0, price: 0 } : undefined); };
  it("is sound as it comes, rough or in full, and says so in the same rows", () => { for (const rough of [true, false]) { const b = robot(rough); expect(whole(b, k).filter((f) => !f.ok).map((f) => f.says), rough ? "rough" : "in full").toEqual([]); expect(whole(b, k)).toHaveLength(3); } }, 60000);
  it("misses each board that's lifted off its seat, and each that's pushed into a wall", () => {
    const boards = (b: Built) => b.m.items.flatMap((x, i) => (x.how === "buy" && !x.own && /^(pi|esp32|pico|tb6612|buck|imu|bno|mpu|fuse|switchboard)/.test(x.type) ? [i] : [])), list = boards(robot(true)); expect(list.length).toBeGreaterThan(2);
    for (const i of list) { const b = robot(true), was = [...b.m.items[i].at] as Vec, t = b.m.items[i].type; b.m.items[i].at = [was[0], was[1], was[2] + 400]; expect(loose(b)!.map((s) => type(b, s.i)), `${t}, 400 mm up`).toContain(t); }
    const b = robot(true), i = list[0], wall = b.m.items.findIndex((x) => x.type === "body"); b.m.items[i].at = [...b.m.items[wall].at]; b.m.items[i].at[2] = b.bulk[wall].lo[2] + b.m.items[wall].at[2]; const says = whole(b, k).filter((f) => f.name === "Parts in the same place" && !f.ok).map((f) => f.id); expect(says.some((s) => s.includes(type(b, i))), `${type(b, i)} in the floor of the body: ${says.join(", ")}`).toBe(true);
  }, 60000);
  it("notices when its screws are taken out", () => { const b = robot(false), n = b.m.items.length; expect(b.m.slack).toEqual([]); b.m.items.forEach((x) => { if (x.how === "buy" && !x.own && /^(tb6612|pi|esp32)/.test(x.type)) { x.at = [x.at[0], x.at[1], x.at[2] + 60]; x.fix = undefined; } }); expect(whole(b, k).filter((f) => !f.ok && f.name === "Everything is held by something").length).toBeGreaterThan(0); expect(b.m.items).toHaveLength(n); }, 60000);
});

describe("the guardrail", () => {
  it("stops a design for each of the three, and passes one without", () => {
    const good = strong(e, small((m, on) => { deck(m, on); m.made(on, "post", "Post", box(30, 30, 40), "petg", { at: [0, 0, 23] }); }, { fasten: true })); expect(worst(good)).toBe("ok"); expect(off(good)).toBe(0); expect(good.filter((c) => /^(same|bits|slack)$/.test(c.id)).map((c) => c.group)).toEqual(["rules", "rules", "rules"]);
    for (const [id, draw] of [["same-", (m, on) => { deck(m, on); m.made(on, "post", "Post", box(30, 30, 40), "petg", { at: [0, 0, 21.5] }); }], ["bits-", (m, on) => { m.made(on, "deck", "Deck", join(box(120, 90, 6), box(10, 10, 6, [80, 0, 0])), "petg"); }], ["slack-", (m, on) => { deck(m, on); m.buy(on, shop("brick", box(40, 40, 40), { kg: 1 }), [0, 0, 24]); }]] as [string, (m: Maker, on: number) => void][]) { const l = strong(e, small(draw, { fasten: true })), [c, ...more] = l.filter((x) => x.state === "stop"); expect(more, id).toEqual([]); expect(c.id.startsWith(id), c.id).toBe(true); expect(c.group).toBe("strength"); expect(worst(l)).toBe("stop"); expect(off(l)).toBeGreaterThan(0.4); expect(strong(e, small(draw, { fasten: true }), false).some((x) => x.id.startsWith(id)), "not while it's only trying things out").toBe(false); }
  });
  it("stops one whose parts hit each other on the job, and says when", () => {
    const swing = (far: number) => small((m, on) => { deck(m, on); const a = m.link("arm", { on, joint: "hinge", axis: [0, 0, 1], at: [0, 0, 10], lo: -3, hi: 3 }); m.made(a, "lever", "Lever", box(60, 6, 6, [30, 0, 0]), "petg"); m.made(on, "post", "Post", rod(4, 20, "z", [0, 45, 8]), "petg"); m.drive("arm", a, { max: 2, kp: 4, kd: 0.2 }); }, { play: { self: [["wait", 3]], skills: [], brain: (s: { w: { t: number }; drive(n: string, v: number): void }) => ({ tick() { s.drive("arm", Math.min(far, s.w.t)); } }) } });
    const bad = trial(e, swing(2), { seconds: 3 }).check, fine = trial(e, swing(1), { seconds: 3 }).check; expect(fine.state, fine.says).not.toBe("stop"); expect(bad.state, bad.says).toBe("stop"); expect(bad.says).toMatch(/lever and the post|post and the lever/); expect(bad.at).toBeGreaterThan(0.8); expect(bad.at).toBeLessThan(2.6);
  });
});
