// What somebody types about the pieces of a design made from scratch. Plain sentences are done by code at once, and anything with a doubt in it is left whole for the model.
import { describe, expect, it } from "vitest";
import { hear, spelled } from "../src/bench/studio/hear";
import { ideaOf, piecesOf } from "../src/bench/studio/pieces";
import type { Plan } from "../src/bench/studio/plan";
import { SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";

const plan = (made: Idea): Plan => ({ v: 1, ask: made.ask, name: made.name, blurb: "", sort: "thing", way: SCRATCH, extras: [], works: made.works, tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, made, brief: { musts: [], goals: [], loose: [] }, log: [] }) as unknown as Plan;
const COAT = plan({ name: "Coat stand", ask: "a coat stand", thing: "coat stand", works: "Hooks round a post hold coats.", way: "stand", of: "wood", W: [450, 450, 1700], where: "floor", parts: [{ name: "base" }, { name: "post", on: "base", side: "top" }, { name: "hook", count: 6, on: "post", side: "all four sides" }, { name: "finial", on: "post", side: "top" }] });
const BENCH = plan({ name: "Custom wooden bench", ask: "a bench for the hall", thing: "custom wooden bench", works: "", way: "table", of: "wood", W: [300, 900, 450], where: "floor", parts: [{ name: "leg", count: 4 }, { name: "side rail", count: 2, on: "leg", side: "between" }, { name: "end rail", count: 2, on: "leg", side: "between" }, { name: "top board", count: 2, on: "leg", side: "top" }] });
const id = (p: Plan, name: string) => [...piecesOf(p).values()].find((s) => s.name.toLowerCase() === name)!.id, at = (p: Plan, name: string) => [...piecesOf(p).values()].find((s) => s.name.toLowerCase() === name);
const did = (p: Plan, words: string, about?: string) => { const t = hear(p, words, about); expect(t, `"${words}" wasn't understood`).not.toBeNull(); return t!; }, thin = (p: Plan, name: string) => Math.min(...at(p, name)!.size), vol = (p: Plan, name: string) => at(p, name)!.size.reduce((a, v) => a * v, 1);

describe("a real part", () => {
  it("turns a piece into a catalogue part the person named, and puts one in when no piece is named", () => {
    const finial = id(COAT, "finial"),
      said = did(COAT, "use the Breadboard-friendly SPDT Slide Switch (part adafruit-805)", finial);
    expect(said.plan).not.toBe(COAT);
    expect(ideaOf(said.plan).parts.find((x) => x.id === finial)?.part).toBe("adafruit-805");
    expect(at(said.plan, "finial")!.shape).toBe("bought");
    const added = did(COAT, "Use the Breadboard-friendly SPDT Slide Switch (part adafruit-805)");
    expect(ideaOf(added.plan).parts.some((x) => x.part === "adafruit-805")).toBe(true);
    expect(hear(COAT, "use the thing that does the thing")).toBeNull();
  });
  it("hears a standard mechanical part by its name and id", () => {
    const finial = id(COAT, "finial"),
      said = did(COAT, "use the ISO 4762 socket head cap screw, M3 x 12 (part iso4762_socket_head_cap_screw_m3x12)", finial);
    expect(ideaOf(said.plan).parts.find((x) => x.id === finial)?.part).toBe("iso4762_socket_head_cap_screw_m3x12");
    expect(at(said.plan, "finial")!.shape).toBe("bought");
    const added = did(COAT, "Use the DIN 125 flat washer, M3 (part din125_flat_washer_m3)");
    expect(ideaOf(added.plan).parts.some((x) => x.part === "din125_flat_washer_m3")).toBe(true);
  });
});

describe("a size", () => {
  it("goes the way the word says", () => {
    for (const w of ["make the hooks thicker", "the hooks are too thin", "thicker hooks please", "could you make the hooks a bit thicker?"]) expect(thin(did(COAT, w).plan, "hook"), w).toBeGreaterThan(thin(COAT, "hook"));
    for (const w of ["make the hooks thinner", "half as thick hooks", "the hooks are too thick", "make the hooks no thicker than 5 mm"]) expect(thin(did(COAT, w).plan, "hook"), w).toBeLessThan(thin(COAT, "hook"));
    expect(vol(did(COAT, "the hooks are too small").plan, "hook")).toBeGreaterThan(1.5 * vol(COAT, "hook")); expect(vol(did(COAT, "make the base much smaller").plan, "base")).toBeLessThan(vol(COAT, "base") * 0.8);
  });
  it("is exactly what's asked for, in any unit", () => {
    for (const [w, v] of [["make the post 80 mm thick", 80], ["the post should be 8 cm thick", 80], ["make the thickness of the post 3 inches", 76.2], ["make the post 10 mm thicker", thin(COAT, "post") + 10], ["make the post twice as thick", 2 * thin(COAT, "post")]] as [string, number][]) expect(Math.abs(thin(did(COAT, w).plan, "post") - v), w).toBeLessThan(0.03 * v);
    expect(at(did(COAT, "make the base 600 mm wide and 700 mm deep").plan, "base")!.size.slice(0, 2)).toEqual([700, 600]);
  });
  it("asks which way when a number doesn't say, and does nothing", () => { const t = did(COAT, "make the hooks 30 mm"); expect(t.plan).toBe(COAT); expect(t.says).toMatch(/^30 mm which way\? Say .*wide.* or .*\.$/); });
  it("takes the next thickness a shop sells", () => { const t = did(COAT, "make the base thinner"); expect(thin(COAT, "base")).toBe(44); expect(thin(t.plan, "base")).toBe(34); const b = did(BENCH, "make the top boards 18 mm thick").plan, u = did(b, "make the top boards thinner"); expect(u.says).toBe("Wood isn't sold thinner than 18 mm. Plywood is."); expect(u.plan).toBe(b); });
  it("of the whole thing is a setting", () => {
    expect(ideaOf(did(COAT, "make it 2 m tall").plan).W[2]).toBe(2000); expect(did(COAT, "make it 2 m tall").plan.tune).toEqual({ tall: 2000 }); expect(did(BENCH, "make the bench longer").plan.tune.wide).toBeGreaterThan(900); expect(did(COAT, "make the whole thing bigger", id(COAT, "hook")).plan.tune.tall).toBeGreaterThan(1700);
    // Past where the setting goes, it's written into the idea.
    const t = did(COAT, "make it 6 m tall"); expect(ideaOf(t.plan).W[2]).toBe(6000); expect(t.plan.tune).toEqual({});
  });
  it("of a piece as tall as the whole thing changes the whole thing, and says so", () => { const t = did(COAT, "make the post 2 m tall"); expect(Math.abs(at(t.plan, "post")!.size[2] - 2000)).toBeLessThan(60); expect(t.says).toMatch(/For that the whole thing went to [\d,]+ mm tall\.$/); });
});
describe("the rest of what's said plainly", () => {
  it("counts", () => {
    for (const [w, n, about] of [["8 hooks", 8], ["add two more hooks", 8], ["one hook fewer", 5], ["eight of them", 8, "hook"], ["another one", 7, "hook"], ["put 4 hooks on it", 4], ["twice as many hooks", 12], ["just one hook", 1]] as [string, number, string?][]) expect(at(did(COAT, w, about && id(COAT, about)).plan, "hook")!.n, w).toBe(n);
    // It's kept in the idea, so a setting that said otherwise goes.
    const set = { ...COAT, tune: { [`n-${id(COAT, "hook")}`]: 4 }, locked: [`n-${id(COAT, "hook")}`] }, t = did(set, "8 hooks"); expect(at(set, "hook")!.n).toBe(4); expect(at(t.plan, "hook")!.n).toBe(8); expect(t.plan.locked).toEqual([]);
  });
  it("materials", () => { for (const [w, name, of] of [["steel post", "post", "steel"], ["make the post out of oak", "post", "hardwood"], ["swap the steel hooks for brass ones", "hook", "brass"], ["make the base clear plastic", "base", "clear plastic"]]) expect(at(did(COAT, w).plan, name)!.of, w).toBe(of); expect(ideaOf(did(COAT, "make it all out of oak").plan).of).toBe("hardwood"); });
  it("out, one or several, and what was said in the same breath", () => {
    for (const w of ["take the hooks out", "remove the hooks", "no hooks", "I don't want the hooks", "get rid of the hooks please"]) expect(at(did(COAT, w).plan, "hook"), w).toBeUndefined(); const t = did(COAT, "take out the hooks and the finial, and make the post thicker"); expect([...piecesOf(t.plan).values()].map((s) => s.name.toLowerCase()).filter((x) => /hook|finial/.test(x))).toEqual([]); expect(thin(t.plan, "post")).toBeGreaterThan(thin(COAT, "post"));
    expect(t.plan.log.map((e) => [e.who, e.what, e.pick])).toEqual([["you", "Hook", "Taken out"], ["you", "Finial", "Taken out"], ["you", "Post", expect.stringMatching(/mm thick/)]]); expect(t.plan.log[0].because).toBe('You said "take out the hooks and the finial, and make the post thicker"');
  });
  it("in, and where", () => { const t = did(BENCH, "add a shelf under the top boards"), s = at(t.plan, "shelf")!; expect(s.n).toBe(1); expect(s.hi[2]).toBeLessThan(at(t.plan, "top board")!.lo[2] + 1); expect(t.says).toMatch(/^Put in a shelf/); });
  it("somewhere else", () => { const t = did(COAT, "put the hooks on the base"); expect(at(t.plan, "hook")!.on).toEqual([id(COAT, "base")]); expect(t.says).toMatch(/^The 6 hooks sit on the base now\./); });
  it("about both when a name fits two and it's plural, and asks when it isn't", () => { expect(did(BENCH, "make the rail thicker")).toMatchObject({ plan: BENCH, says: "Which one: the 2 side rails or the 2 end rails?" }); const t = did(BENCH, "steel rails"); expect([at(t.plan, "side rail")!.of, at(t.plan, "end rail")!.of]).toEqual(["steel", "steel"]); });
  it("about the piece that's picked, unless another is named", () => { const h = id(COAT, "hook"); expect(at(did(COAT, "make it brass", h).plan, "hook")!.of).toBe("brass"); const t = did(COAT, "make the post thicker", h); expect(at(t.plan, "hook")!.size.map(Math.round)).toEqual(at(COAT, "hook")!.size.map(Math.round)); expect(thin(t.plan, "post")).toBeGreaterThan(thin(COAT, "post")); });
});
describe("what isn't plain", () => {
  it.each(["make it nicer", "make the hooks red", "don't make the hooks thicker", "don't touch the hooks", "make the hooks thicker or longer", "make the hooks stronger than the post", "make the top of the post thicker", "is it strong enough?", "why are the hooks steel", "make it look like a tree", "turn it into a hat stand with an umbrella holder", "add something to hold umbrellas", "make it cheaper", "make it hold more coats", "call it Perch", "hooks on both sides", "make the hooks thicker and add lights that glow"])("is left for the model: %s", (w) => { expect(hear(COAT, w)).toBeNull(); });
  it("goes on with the name of the piece that's picked", () => { const h = id(COAT, "hook"); expect(spelled(COAT, "make it red", h)).toBe("make the hook red"); expect(spelled(COAT, "sharper", h)).toBe("sharper. It's about the hook."); expect(spelled(COAT, "make the hook red", h)).toBe("make the hook red"); expect(spelled(COAT, "make it red")).toBe("make it red"); });
  it("changes nothing when it's understood and can't be done, and says why", () => { for (const [w, says] of [["make the hooks glass", /^The 6 hooks can't be glass\.$/], ["move the hooks 50 mm up", /^Pieces go to a place/], ["make the post at least 1 m tall", /already\.$/]] as [string, RegExp][]) { const t = did(COAT, w); expect(t.plan, w).toBe(COAT); expect(t.says).toMatch(says); } });
  it("never touches a design that isn't made piece by piece", () => { expect(hear({ ...COAT, way: "bookcase", made: undefined } as Plan, "make it thicker")).toBeNull(); });
});
