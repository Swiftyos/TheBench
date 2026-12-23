// The toolbox any model uses: what it must do, and what it must never let through.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { disk, save } from "../src/bench/mcp/disk";
import { kit } from "../src/bench/mcp/kit";
import { memory, toolbox } from "../src/bench/studio/tools";
import type { Said } from "../src/bench/tools/tool";
const empty = memory(), box = toolbox(async () => ({ ...(await kit()), store: empty, site: "https://example.test/bench.html" })), store = memory(), one = toolbox(async () => ({ ...(await kit()), store, site: "https://example.test/bench.html" }));
const call = (name: string, args: Record<string, unknown> = {}, tools = one) => Promise.resolve(tools.find((t) => t.name === name)!.run(args, {})) as Promise<Said & { data: any }>;
/** Each of these builds a whole machine and runs it several times, which takes a minute when the computer is busy with something else. */ const SLOW = 300000;
const tidy: string[] = []; afterAll(() => tidy.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe("starting", () => {
  it("fits only what the words ask for", async () => {
    const r = await call("start_design", { words: "a robot duck that wanders round the flat", name: "Waddle", kind: "two legs" }); expect(r.failed).toBeFalsy(); expect(r.data.id).toBe("waddle"); for (const x of ["gps", "tray", "camera", "screen"]) expect(r.data.parts).not.toContain(x); expect(r.pieces?.[0].type).toBe("image");
  }, SLOW);
  it("reads a right word in the wrong place, and leaves out one that means nothing here", async () => {
    const cloche = { words: "something warm for my nephew's head", thing: "felt cloche", works: "It keeps his head warm.", color: "gold" }; let hat = await call("start_design", { ...cloche, how: "hat" }); if (hat.failed) { expect(hat.say).toContain("- hat: "); hat = await call("start_design", { ...cloche, how: "sewn", kind: "hat" }); } expect(hat.failed, hat.say.slice(0, 400)).toBeFalsy(); expect(hat.data.kind).toBe("hat");
    const dog = await call("start_design", { words: "a robot dog with blue legs", thing: "robot dog", works: "It walks on four legs.", kind: "machine", color: "deep teal", name: "Socks" }); expect(dog.failed, dog.say.slice(0, 400)).toBeFalsy(); expect(dog.data.kind).toBe("four legs"); const look = (store.read("socks") as { look: { color: string; parts?: Record<string, string> } }).look; expect(Object.values(look.parts ?? {})).toContain("#3f7cff"); expect(look.color).not.toBe("#3f7cff");
  }, SLOW);
  it.each([["make me a robot dog", "robot dog", "robot/four legs"], ["a doorbell for my shed", "shed doorbell", "device/door plate"], ["an RC plane that flies for half an hour, under 1.5 kg", "RC plane", "aircraft/plane"], ["I want a drone that can film my kids football match for at least 12 minutes", "camera drone", "aircraft/drone"], ["a wardrobe for my bedroom", "wardrobe", "furniture/cabinet"]])("doesn't ask what %s already says", async (words, thing, kind) => {
    let got = ""; try { got = `asked back: ${(await one.find((t) => t.name === "start_design")!.run({ words, thing, works: "It does its job.", how: "machine" }, { progress: (_, says) => { const b = /^Building it: (.+)$/.exec(says); if (b) { got = b[1]; throw new Error("enough"); } } }) as Said).say}`; } catch (x) { if (!got) throw x; } expect(got).toBe(kind);
  });
  it("takes whatever is picked from its own list", async () => {
    const it = { words: "a thing for my kitchen wall that goes round", thing: "wall spinner", works: "It spins.", how: "rigid" }, r = await call("start_design", it); expect(r.failed).toBe(true); const names = [...r.say.matchAll(/^- ([^:]+):/gm)].map((m) => m[1]).filter((x) => x !== "other"); expect(names.length).toBeGreaterThan(0); const yes = await call("start_design", { ...it, kind: names.at(-1) }); expect(yes.failed, yes.say.slice(0, 300)).toBeFalsy(); expect(yes.data.kind).toBe(names.at(-1));
  }, SLOW);
  it("keeps what a small model has to read before each call short", () => { const two = one.filter((t) => ["start_design", "change_design"].includes(t.name)), size = JSON.stringify(two.map(({ name, description, input }) => ({ name, description, input }))).length; expect(two).toHaveLength(2); expect(size).toBeLessThan(6200); });
  it("won't start on what could kill somebody, and asks when it can't tell what the thing is", async () => { expect((await call("start_design", { words: "a microwave oven from an old transformer" })).failed).toBe(true); const r = await call("start_design", { words: "something for my nan" }); expect(r.failed).toBe(true); expect(r.say).toContain('as "kind"'); });
  it.each([["a water bottle", "bottle"], ["a cushion for a garden chair", "cushion"], ["a birthday cake shaped like a digger", "cake"], ["a robot dog", "four legs"], ["a wine rack", "rack"]])("takes %s first time, with no kind", async (words, kind) => { const r = await call("start_design", { words }); expect(r.failed, r.say.slice(0, 300)).toBeFalsy(); expect(r.data.kind).toBe(kind); }, SLOW);
  it("offers a short list when the words leave it open", async () => { const r = await call("start_design", { words: "something that tells me when my plant is dry" }); expect(r.failed).toBe(true); expect(r.say.match(/^- /gm)!.length).toBeLessThanOrEqual(6); expect(r.say).toContain("desk box"); expect(r.say).toContain("catalogue"); });
  it("uses a recipe's own words, the longest phrase first", async () => { const r = await call("start_design", { words: "a garden bench with a back", kind: "gardenseat" }); expect(r.failed, r.say.slice(0, 300)).toBeFalsy(); const d = await call("read_design", { id: r.data.id }); expect(d.data.settings.find((x: { key: string }) => x.key === "kind").now).toBe("backed"); }, SLOW);
  it("goes by what the thing is called when the words don't say it", async () => {
    const r = await call("start_design", { words: "something that tells me when my plant is dry", thing: "soil moisture alarm", works: "A probe feels how wet the soil is and a light comes on when it's dry.", how: "gadget" }); expect(r.failed, r.say.slice(0, 400)).toBeFalsy(); expect(r.data.finished, r.say).toBe(true); expect(r.data.kind).toMatch(/desk box|meter|alarm/);
    // The model's own idea of the kind loses to the words, and the answer says how to have it anyway.
    const wrong = await call("start_design", { words: "a feeder for the blackbirds in my garden", thing: "bird feeder", works: "Seeds sit in a tray that birds can reach.", how: "garden", kind: "drone" }); expect(wrong.data.kind).toBe("animalhouse"); expect(wrong.say).toContain('not "drone"'); expect(wrong.say).toContain('"kind":"drone"');
  }, SLOW);
  it("gives a short list when it can't tell, takes the pick, and turns down what isn't on it", async () => {
    const it = { words: "a holder that keeps my violin safe on the wall", thing: "violin wall hanger", works: "Padded arms cradle the neck.", how: "rigid" }, r = await call("start_design", it); if (r.failed) { expect(r.say).toContain("Can the Bench make that very thing?"); expect(r.say).toContain("- other:"); const first = /^- ([^:]+):/m.exec(r.say)![1], yes = await call("start_design", { ...it, kind: first }); expect(yes.failed, yes.say.slice(0, 300)).toBeFalsy(); expect(yes.data.kind).toBe(first); }
    const no = await call("start_design", { words: "hard cider", thing: "hard cider", works: "Yeast turns the sugar in apple juice to alcohol.", how: "food", kind: "other" }); expect(no.failed).toBe(true); expect(no.say).toContain("can't design"); expect(no.say).toContain("nothing more to call. Tell the person");
  }, SLOW);
  it("keeps what it plainly is on the list when it was called a machine, and says which word was wrong", async () => {
    const ring = { words: "Use your drill press to carve a wooden ring", thing: "wooden ring", works: "A drill press carves the ring from a block of wood.", how: "machine" }, r = await call("start_design", ring); expect(r.failed).toBe(true); expect(r.say).toContain("- jewellery:"); expect(r.say).toContain("- other:");
    const odd = await call("start_design", { ...ring, kind: "machine wooden ring" }); expect(odd.failed).toBe(true); expect(odd.say).toContain('"machine wooden ring" isn\'t a name on the list'); expect(odd.say).toContain("jewellery"); expect(odd.say.length).toBeLessThan(400);
    const yes = await call("start_design", { ...ring, kind: "jewellery" }); expect(yes.failed, yes.say.slice(0, 300)).toBeFalsy(); expect(yes.data.kind).toBe("jewellery"); expect(yes.data.finished, yes.say).toBe(true);
  }, SLOW);
  it("holds to the numbers in the words", async () => { const r = await call("start_design", { words: "a robot arm that costs less than 215 dollars", name: "Bug" }); expect(r.data.finished).toBe(false); expect(r.say).toMatch(/FAILS\. You said "215 dollars"/); });
});

describe("changing", () => {
  it("says what a setting can be when it's asked for something else, and changes nothing", async () => { const was = store.read("waddle"), r = await call("change_design", { id: "waddle", set: { "legs.tall": 9999, "body.of": "butter" } }); expect(r.failed).toBe(true); expect(r.say).toContain("90 to 420 mm"); expect(r.say).toContain("petg (printed plastic)"); expect(store.read("waddle")).toEqual(was); });
  it("goes on without a part this body can't have, and says so", async () => { const r = await call("start_design", { words: "a droid that brings me drinks on a tray", name: "Barkeep" }); expect(r.failed, r.say.slice(0, 300)).toBeFalsy(); expect(r.data.kind).toBe("two legs"); expect(r.data.parts).not.toContain("tray"); expect(r.data.finished, r.say).toBe(true); expect(r.say).toMatch(/Left off: tray\. It rocks from side to side/); }, SLOW);
  it("won't put on a part this body can't have, and says why", async () => { const was = store.read("waddle"), r = await call("change_design", { id: "waddle", add: ["line"] }); expect(r.failed).toBe(true); expect(r.say).toMatch(/can't go on this one\. .*legs/); expect(store.read("waddle")).toEqual(was); });
  it("won't turn it into another kind of thing by the back door", async () => { const r = await call("change_design", { id: "waddle", set: { "legs.legs": 4 } }); expect(r.failed).toBe(true); expect(r.say).toContain('Use "kind"'); const k = await call("change_design", { id: "waddle", kind: "four legs", words: "make it a dog instead" }); expect(k.data.kind).toBe("four legs"); await call("change_design", { id: "waddle", kind: "two legs" }); });
  it("keeps what the person asked for until they say otherwise", async () => {
    await call("start_design", { words: "a drone with 10 inch propellers", name: "Ten" }); const no = await call("change_design", { id: "ten", set: { prop: "5" } }); expect(no.failed).toBe(true); expect(no.say).toContain("because the person asked for it");
    const yes = await call("change_design", { id: "ten", set: { prop: "5" }, words: "actually make it a five inch" }); expect(yes.failed).toBeFalsy(); expect(yes.say).toContain("What moved");
  });
  it("understands a measure by the name people use, and moves a setting that's the same thing", async () => { const r = await call("change_design", { id: "waddle", must: [{ measure: "weight", is: "at most", value: 3 }, { measure: "runs for", is: "at least", value: 100 }] }); expect(r.failed).toBeFalsy(); expect(r.data.measures.find((m: any) => m.id === "minutes").value).toBeGreaterThan(95); const lost = await call("change_design", { id: "waddle", must: [{ measure: "charm", is: "at least", value: 3 }] }); expect(lost.failed).toBe(true); expect(lost.say).toContain("What's measured"); });
});

describe("changing by ear", () => {
  it("reads colours, sizes and parts from what the person said", async () => {
    await call("start_design", { words: "a robot dog", name: "Ear" }); const before = store.read("ear") as { extras: string[] }; const r = await call("change_design", { id: "ear", words: "paint it red and give it a camera" }); expect(r.failed, r.say).toBeFalsy(); expect(r.say).toMatch(/Colours: red/i); expect((store.read("ear") as { extras: string[] }).extras).toEqual([...before.extras, "camera"]); expect(r.data.finished, r.say).toBe(true);
  }, SLOW);
  it("offers measured ways when the person wants it lighter, and changes nothing until one is picked", async () => { const was = store.read("ear"), r = await call("change_design", { id: "ear", words: "make it lighter" }); expect(r.failed, r.say).toBeFalsy(); expect(store.read("ear")).toEqual(was); expect(r.data.fixes.length).toBeGreaterThan(0); expect(r.say).toContain("change_design {"); }, SLOW);
  it("goes by the words when a setting was made up, and says what the settings are when it can't tell", async () => { const r = await call("change_design", { id: "ear", words: "make it blue", set: { colour: "blue" } }); expect(r.failed, r.say).toBeFalsy(); expect(r.say).toContain("I went by the person's words"); const no = await call("change_design", { id: "ear", words: "make it more surprising" }); expect(no.failed).toBe(true); expect(no.say).toContain("Nothing was changed"); }, SLOW);
});

describe("checking", () => {
  it("says what fails and what would cure it in one answer, and passes it only after a run in the simulator", async () => {
    const c = await call("check_design", { id: "bug" }); expect(c.data.finished).toBe(false); expect(c.say).toMatch(/FAILS\. You said "215 dollars"/); expect(c.say).toMatch(/Changes that help|One change helps/); expect(c.data.fixes.length).toBeGreaterThan(0); expect((await call("find_fixes", { id: "bug" })).data.fixes.length).toBeGreaterThan(0);
    const fix = c.data.fixes[0]; expect(fix.cures).toBe(true); const r = await call("change_design", { ...fix.change, words: "ok" }); expect(r.data.finished).toBe(true); expect(r.say).toContain("That's met"); expect(r.say).toContain("Doing its job in the simulator"); expect(r.say).toContain("In plain words, for the person: "); expect((await call("check_design", { id: "bug" })).data.finished).toBe(true);
  }, SLOW);
  it("tries anything on legs from several starts, because one lucky run proves nothing", async () => { await call("start_design", { words: "a robot dog", name: "Rex" }); expect((await call("check_design", { id: "rex" })).say).toMatch(/from different starts/); }, SLOW);
  it("does the sums itself", async () => { const r = await call("work_out", { sum: "beam", inputs: { mat: "al", shape: "bar", wide: 20, tall: 10, how: "arm", length: 200, load: 50 } }); expect(r.say).toMatch(/Most bending: 10(\.\d)? N·m/); expect(r.say).toMatch(/30(\.\d)? MPa/); });
  it("says plainly when there's no such design", async () => { const r = await call("read_design", { id: "nope" }); expect(r.failed).toBe(true); expect(r.say).toContain('no design called "nope"'); expect((await call("read_design", { id: "nope" }, box)).say).toContain("start_design first"); });
});

describe("chips", () => {
  it("designs one from plain words, and leaves only taste open", async () => {
    const r = await call("start_design", { words: "my own tiny GPU that spins a cube", name: "Cubed" }); expect(r.failed).toBeFalsy(); expect(r.data).toMatchObject({ id: "cubed", kind: "graphics chip", finished: true }); expect(r.say).toMatch(/Verilog/); expect(r.say).toContain("The words left these open"); expect(r.pieces?.[0].type).toBe("image");
    const c = await call("check_design", { id: "cubed" }); expect(c.data.finished).toBe(true); expect(c.say).toMatch(/Verilog/);
  }, 30000);
  it("says so when no chip here does that, and what would", async () => { const r = await call("start_design", { words: "a chip that counts people walking through a door and shows the number" }); expect(r.failed).toBe(true); expect(r.say).toContain("None of the Bench's chips does that"); expect(r.say).toContain('Ask for "a gadget that counts people'); const c = await call("start_design", { words: "a RISC-V computer that runs Linux", name: "Tux" }); expect(c.failed).toBeFalsy(); expect(c.say).toContain("Left off: runs linux"); }, 30000);
  it("asks which kind when the words only say chip", async () => { const r = await call("start_design", { words: "I want to make my own chip" }); expect(r.failed).toBe(true); for (const k of ["graphics chip", "processor", "sound chip", "console chip"]) expect(r.say).toContain(k); });
  it("lists chips beside everything else, and says they have settings", async () => { expect((await call("catalogue")).say).toContain("- sound chip:"); expect((await call("catalogue", { kind: "processor" })).say).toContain("settings rather than parts"); });
  it("changes only what it has, to what it can be, and keeps what the person asked for", async () => {
    await call("start_design", { words: "a graphics chip with a VGA plug", name: "Vee" }); const was = store.read("vee"); for (const bad of [{ set: { out: "scart" } }, { set: { colour: "red" } }, { add: ["camera"] }, { must: [{ measure: "kg", is: "at most", value: 1 }] }, { kind: "drone" }]) { const r = await call("change_design", { id: "vee", ...bad }); expect(r.failed, JSON.stringify(bad)).toBe(true); expect(store.read("vee")).toEqual(was); }
    const held = await call("change_design", { id: "vee", set: { out: "hdmi" } }); expect(held.failed).toBe(true); expect(held.say).toContain("because the person asked for it"); const yes = await call("change_design", { id: "vee", set: { out: "hdmi" }, words: "actually use HDMI" }); expect(yes.failed).toBeFalsy(); expect(yes.say).toContain("What moved");
  });
  it("finds changes that make one fit, and each really does", async () => {
    await call("start_design", { words: "a graphics chip drawing whole 640 by 480 pictures on an iCEBreaker", name: "Tight" }); const { sanitizeChip } = await import("../src/bench/studio/keep"), { turnChip } = await import("../src/bench/studio/chips"), p = store.read("tight") as never; store.write("tight", sanitizeChip(turnChip(p, { screen: "640", keep: "frame", board: "icebreaker" }))!);
    const c = await call("check_design", { id: "tight" }); expect(c.data.finished).toBe(false); expect(c.say).toContain("FAILS"); const f = await call("find_fixes", { id: "tight" }); expect(f.data.fixes.length).toBeGreaterThan(0); for (const x of f.data.fixes) { const kept = store.read("tight")!, r = await call("change_design", { ...x.change, words: "yes" }); expect(r.say, x.says).not.toContain("FAILS"); store.write("tight", kept); }
  }, SLOW);
  it("runs one, looks inside it and makes it cheaper", async () => {
    const run = await call("run_in_simulator", { id: "cubed", seconds: 0.05 }); expect(run.data.pictures).toBeGreaterThan(0); expect((await call("study_design", { id: "cubed" })).say).toContain("Slowest path"); expect((await call("read_design", { id: "cubed" })).say).toMatch(/logic cells/); const m = await call("improve_design", { id: "cubed", measure: "price" }); expect(m.failed).toBeFalsy(); for (const x of m.data.fixes) expect(x.says).toMatch(/Parts cost \$/); expect((await call("improve_design", { id: "cubed", measure: "charm" })).failed).toBe(true);
  }, SLOW);
  it("shares one as a link, and keeps it in the same folder as the rest", async () => {
    const l = await call("share_design", { id: "cubed" }), r = await call("open_shared", { link: l.data.link }), { log: _a, ...a } = store.read("cubed")!, { log: _b, ...b } = store.read(r.data.id)!; expect(b).toEqual(a); const dir = mkdtempSync(join(tmpdir(), "bench-disk-")); tidy.push(dir); const d = disk(dir); d.write("cubed", store.read("cubed")!); expect(d.read("cubed")).toEqual(store.read("cubed")); expect(d.list().map((x) => x.name)).toEqual(["Cubed"]);
  });
});

describe("printing it stronger", () => {
  it("offers a call that really does it, and checking alone changes nothing", async () => {
    await call("start_design", { words: "a robot dog", name: "Stout" }); const p = store.read("stout") as { prints?: Record<string, [number, number]> }; store.write("stout", { ...p, prints: { ...p.prints, shin: [1, 0.05] } } as never);
    const c = await call("check_design", { id: "stout" }); expect(c.data.finished, c.say.slice(0, 600)).toBe(false); expect((store.read("stout") as typeof p).prints!.shin).toEqual([1, 0.05]); const fix = (c.data.fixes as { change: { set?: Record<string, unknown> } }[]).find((f) => f.change.set?.prints === "stronger"); expect(fix, c.say.slice(-900)).toBeTruthy();
    const done = await call("change_design", fix!.change as Record<string, unknown>); expect(done.data.finished, done.say.slice(0, 900)).toBe(true); expect((store.read("stout") as typeof p).prints!.shin[0]).toBeGreaterThan(1);
  }, SLOW);
});
describe("leaving the look alone", () => {
  it("never hands over a change to the look without saying whose choice it is", async () => {
    const r = await call("start_design", { words: "a wooden table for my kitchen", thing: "kitchen table", works: "A flat top on four legs.", how: "furniture", name: "Plank" }); expect(r.failed, r.say.slice(0, 300)).toBeFalsy(); const p = store.read("plank") as { locked: string[] }, keys = r.data && ((await call("read_design", { id: "plank" })).data.settings as { key: string }[]).map((x) => x.key); store.write("plank", { ...p, locked: keys.filter((x: string) => x !== "body.of") } as never);
    const asked = (say: string) => say.split("\n").filter((l) => /^ +Ask the person first\. Only if they say yes: change_design \{/.test(l)).length, r1 = await call("change_design", { id: "plank", words: "make it lighter" }), pine = (r1.data.fixes as { looks?: string }[]).filter((x) => x.looks); expect(pine.length, r1.say.slice(0, 500)).toBeGreaterThan(0); expect(asked(r1.say)).toBe(pine.length);
    const m = await call("improve_design", { id: "plank", measure: "kg", seconds: 20 }); expect(asked(m.say), m.say.slice(0, 500)).toBe((m.data.versions as { looks?: string }[]).filter((x) => x.looks).length);
  }, SLOW);
});

describe("sharing and keeping", () => {
  it("puts a whole design in a link and gets the same one back", async () => { const l = await call("share_design", { id: "waddle" }), url = l.say.match(/https:\/\/\S+/)![0], r = await call("open_shared", { link: url }); expect(r.failed).toBeFalsy(); const { log: _a, ...a } = store.read("waddle")!, { log: _b, ...b } = store.read(r.data.id)!; expect(b).toEqual(a); expect((await call("open_shared", { link: "https://example.test/#m=nonsense" })).failed).toBe(true); });
  it("keeps designs in a folder, and reads only what it wrote", () => { const dir = mkdtempSync(join(tmpdir(), "bench-disk-")); tidy.push(dir); const d = disk(dir), p = store.read("waddle")!; d.write("waddle", p); expect(d.read("waddle")).toEqual(p); expect(d.list().map((x) => x.id)).toEqual(["waddle"]); expect(d.read("../../etc/passwd")).toBeFalsy(); expect(() => d.write("../up", p)).toThrow(); writeFileSync(join(dir, "bad.json"), "{not json"); expect(d.read("bad")).toBeFalsy(); expect(d.list().map((x) => x.id)).toEqual(["waddle"]); });
  it("makes the files for a design that works, and none for one that fails or can't be built", async () => {
    const home = mkdtempSync(join(homedir(), "bench-save-test-")); tidy.push(home); const mine = memory(), kept = toolbox(async () => ({ ...(await kit()), store: mine, site: "https://example.test/bench.html", save })), run = (name: string, a: Record<string, unknown>) => call(name, a, kept);
    expect((await call("make_files", { id: "waddle" })).say).toContain("Files can't be saved from here");
    await run("start_design", { words: "a coffee table", name: "Brew", kind: "table" }); const r = await run("make_files", { id: "brew", folder: home }); expect(r.failed).toBeFalsy(); expect(r.data.files).toContain("START-HERE.html"); expect(r.data.files).toContain("parts.csv"); expect(existsSync(join(r.data.folder, "START-HERE.html"))).toBe(true); expect(readFileSync(join(r.data.folder, "START-HERE.html"), "utf8")).toContain("Brew");
    await run("start_design", { words: "a coffee table that costs less than 5 dollars", name: "Cheap", kind: "table" }); const no = await run("make_files", { id: "cheap", folder: home }); expect(no.failed).toBe(true); expect(no.say).toContain("no files were made"); await run("start_design", { words: "a space rocket", name: "Up", kind: "space rocket" }); const only = await run("make_files", { id: "up", folder: home }); expect(only.failed).toBe(true); expect(only.say).toContain("There are no files");
  }, 120000);
  it("saves files where asked, never over the top of others, and never where programs keep their settings", () => {
    const home = mkdtempSync(join(homedir(), "bench-save-test-")); tidy.push(home); const files = { "a.txt": "one", "sub/b.txt": "two" } as never, first = save("Waddle", files, home), again = save("Waddle", files, home); expect(first).not.toEqual(again); expect(existsSync(join(home))).toBe(true);
    for (const bad of [join(homedir(), "Library", "LaunchAgents"), join(homedir(), ".ssh"), "/etc", join(homedir(), "..")]) expect(() => save("Waddle", files, bad)).toThrow(); expect(() => save("Waddle", { "../../out.txt": "x" } as never, home)).toThrow(); void readFileSync;
  });
});
