import { describe, expect, it } from "vitest";
import { absent, danger, design, extractJson, fromReply, guess, misfits, missed, tidy, removal, STARTERS } from "../src/bench/design";
import { check } from "../src/bench/engine";
import { firmware } from "../src/bench/firmware";
import { sendToPico } from "../src/bench/pico";
import { sanitize } from "../src/bench/spec";
import { LocalModelClient } from "../src/lib/localModel";

describe("bench drafts", () => {
  it("reads JSON out of a chatty reply", () => {
    expect(extractJson('<think>{"a":0}</think>Sure! ```json\n{"a":"}{","b":[1,],}\n``` ok')).toEqual({ a: "}{", b: [1] });
    expect(extractJson("no idea")).toBeNull();
  });
  it("drafts something useful with no model", () => {
    const plant = guess("Water my basil when the soil drops below 25%");
    expect(plant.parts).toEqual(expect.arrayContaining(["soil", "pump"]));
    expect(plant.rules).toContainEqual(expect.objectContaining({ if: "soil.moisture", at: 25, do: "pump.dose" }));
    expect(guess("a rover").rules.map((r) => r.do)).toEqual(["wheels.forward", "wheels.turn"]);
    for (const ask of ["", "???", "a thing"]) expect(guess(ask).parts.length).toBeGreaterThan(1);
  });
  it("removes a named part without a model, and leaves anything subtler alone", () => {
    const now = STARTERS[3].spec;
    expect(removal("get rid of the buzzer", now)?.parts).toEqual(["distance", "servo"]);
    for (const ask of ["remove the lights", "remove the buzzer and add a screen", "drop it to 20 cm", "make it red"]) expect(removal(ask, now), ask).toBeNull();
  });
  it("notices what a model left out, and asks once more", async () => {
    const ask = "blue when it's under 18 degrees and red over 26 degrees";
    const rule = (op: string, at: number, act: string) => ({ if: "climate.temperature", op, at, do: act, to: 100 });
    const bad = JSON.stringify({ name: "A", rules: [rule("below", 18, "lamp.glow"), rule("above", 26, "lights.red")] });
    const good = JSON.stringify({ name: "A", rules: [rule("below", 18, "lights.blue"), rule("above", 26, "lights.red")] });
    const fake = (...replies: string[]) => ({ ready: true, modelName: "tiny", stream: async () => replies.shift() }) as unknown as LocalModelClient;
    expect(missed(ask, fromReply(bad)!)).toEqual(["blue"]);
    const fixed = await design(fake(bad, good), ask);
    expect([fixed.spec!.rules[0].do, fixed.note]).toEqual(["lights.blue", undefined]);
    expect((await design(fake(bad, bad), ask)).note).toContain("You said blue");
    expect(missed("make the light blue instead of green", fromReply(good)!)).toEqual([]);
  });
  it("refuses danger before any model sees it, and admits what it can't make", async () => {
    const never = { ready: true, modelName: "tiny", stream: async () => { throw Error("asked the model"); } } as unknown as LocalModelClient;
    for (const ask of ["a microwave", "a pacemaker", "a lamp on 240v", "a toaster"]) { const d = await design(never, ask); expect([d.reach, d.spec], ask).toEqual(["no", undefined]); }
    for (const ask of ["a microwave timer", "an environment monitor", "a kettle reminder", "a model rocket", "a fire piston", "a dragon that lights up", "fireball sweets", "a gin infusion with berries", "herbal infusion", "a magic mushroom night light", "a poison gas detector", "grow oyster mushrooms", "a rum cake", "the windlass from the Second Opium War", "a UV index meter", "a UVC webcam stand", "a UV-C sensor", "flower pot cookies", "a pot holder", "hash browns", "a weed puller", "a teapot cosy", "a poison ivy costume", "a poison dart frog plush", "a rat poison station that the dog can't open", "a poison bottle prop", "chocolate brownies in a pot", "a pot rack"]) expect(danger(ask), ask).toBeUndefined();
    for (const ask of ["a fireball shooter for my magic act", "simple rocket fuel from sugar", "a glove that shoots flames", "an arc lamp", "magic mushrooms", "cannabis brownies", "opium poppies", "castor beans ricin", "chloroform", "moonshine", "distil my own vodka", "an infusion pump", "a UV-C sterilisation cabinet", "a germicidal lamp for my mask box", "pot brownies", "weed gummies", "hash brownies for a party", "rat poison", "home-made rat poison", "make some poison", "poison for the neighbour's cat"]) expect(danger(ask), ask).toBeTruthy();
    const says = (o: object) => ({ ready: true, modelName: "tiny", stream: async () => JSON.stringify(o) }) as unknown as LocalModelClient;
    expect(await design(says({ reach: "no", missing: "propellers", rules: [] }), "a drone")).toMatchObject({ reach: "no", note: expect.stringContaining("propellers") });
    const part = await design(says({ reach: "part", missing: "a speaker", name: "R", rules: [{ if: "knob.level", op: "above", at: 0, do: "lights.blue", to: 90, follow: true }] }), "a radio");
    expect([part.reach, part.spec?.gap]).toEqual(["part", "a speaker"]);
  });
  it("spots parts that don't belong", () => {
    const soil = fromReply(JSON.stringify({ name: "x", rules: [{ if: "soil.moisture", op: "above", at: 60, do: "buzzer.beep", to: 900 }] }))!;
    expect(misfits("a humidity alarm for my guitar case", soil)).toHaveLength(1);
    expect(misfits("an alarm for my plant's soil", soil)).toEqual([]);
  });
  it("drops what nobody asked for", () => {
    const r = (o: object) => fromReply(JSON.stringify({ name: "x", ...o }))!;
    const parking = r({ rules: [{ if: "always", do: "wheels.forward", to: 60 }, { if: "distance.cm", op: "below", at: 20, do: "lights.red", to: 90 }] });
    expect(tidy("a parking sensor for the garage", parking)).toMatchObject({ parts: ["distance", "lights"], form: "box" });
    const bell = r({ rules: [{ if: "button.pressed", op: "above", and: { if: "light.level", op: "below", at: 25 }, do: "buzzer.beep", to: 900 }] });
    expect(tidy("a doorbell", bell).rules[0].and).toBeUndefined();
    expect(tidy("a doorbell that only works in the dark", bell).rules[0].and).toBeDefined();
    expect([absent("a mirror that shows the weather"), absent("a rain barrel gauge"), absent("feeds twice a day")]).toEqual([expect.stringContaining("forecast"), undefined, expect.stringContaining("clock")]);
  });
  it("never throws in a light, a sound or a screen nobody mentioned", () => {
    const extra = sanitize({ name: "Fridge", form: "box", parts: ["light", "buzzer", "lights", "screen"], screen: "light.level", rules: [{ if: "light.level", op: "above", at: 25, do: "buzzer.beep", to: 2000 }, { if: "light.level", op: "above", at: 25, do: "lights.red", to: 100 }] });
    const plain = tidy("a fridge door alarm that beeps when light gets in", extra); expect(plain.parts).toEqual(["light", "buzzer"]); expect(plain.rules.map((r) => r.do)).toEqual(["buzzer.beep"]); expect(plain.screen).toBeUndefined();
    expect(tidy("an alarm that beeps and flashes a light when the fridge is open", extra).parts.sort()).toEqual(["buzzer", "light", "lights"]);
    // When they leave it open, whatever the model chose stays.
    expect(tidy("something that tells me the fridge is open", extra).rules).toHaveLength(2);
  });
  it("says when no model was used", async () => {
    expect(await design(new LocalModelClient(), "a doorbell")).toMatchObject({ by: "keywords", note: expect.stringContaining("keywords") });
  });
  it("ships starters with no blocking problems", () => {
    for (const s of STARTERS) expect(check(s.spec).filter((c) => c.level === "stop"), s.spec.name).toEqual([]);
  });
});

describe("sending to a Pico", () => {
  function fakePico(fail = false) {
    let out!: ReadableStreamDefaultController<Uint8Array>, buf = "", raw = false, hex = "";
    const say = (t: string) => out.enqueue(new TextEncoder().encode(t)), log: string[] = [];
    const port = {
      open: async () => {}, close: async () => { log.push("closed"); },
      readable: new ReadableStream<Uint8Array>({ start(c) { out = c; } }),
      writable: new WritableStream<Uint8Array>({ write(b) {
        for (const c of new TextDecoder().decode(b)) {
          if (c === "\x01") { raw = true; buf = ""; say("raw REPL; CTRL-B to exit\r\n>"); }
          else if (c === "\x02") raw = false;
          else if (c === "\x04" && raw) { hex += /unhexlify\('([0-9a-f]+)'/.exec(buf)?.[1] ?? ""; log.push(buf); buf = ""; say(fail ? "OK\x04OSError: 28\r\n\x04>" : "OK1\x04\x04>"); }
          else if (c === "\x04") log.push("restart");
          else buf += c;
        }
      } }),
    };
    return { port, log, file: () => Buffer.from(hex, "hex").toString() };
  }
  it("copies the whole program, then restarts it", async () => {
    const pico = fakePico(), code = firmware(STARTERS[1].spec) + "# é";
    await sendToPico(pico.port, code);
    expect(pico.file()).toBe(code);
    expect(pico.log.slice(-2)).toEqual(["restart", "closed"]);
  });
  it("reports a full Pico and lets go of the port", async () => {
    const pico = fakePico(true);
    await expect(sendToPico(pico.port, "x")).rejects.toThrow("OSError: 28");
    expect(pico.log.at(-1)).toBe("closed");
  });
});

it("tells soil from air, and furniture you own from furniture you want", () => {
  const air = sanitize({ rules: [{ if: "climate.humidity", op: "above", at: 50, do: "screen.alert" }] });
  expect(misfits("a gadget that shows how wet my lawn is", air).join()).toContain("use soil.moisture"); expect(misfits("a box that beeps when my bathroom is damp", air).join()).not.toContain("use soil.moisture");
  expect(absent("a warning light for when my wine cupboard gets too warm")).toBeUndefined(); expect(absent("a wardrobe with lights")).toContain("furniture");
});
