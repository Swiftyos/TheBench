// The design screen itself, run without a browser: a page made of plain objects, workers that answer what a test tells them to, and the real cards, buttons and settings. It's about what the page does by itself, and what it says when something fails.
import { act, createElement as h, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { READY } from "../src/bench/ready";
import { Engine } from "../src/bench/sim/engine";
import { change } from "../src/bench/studio/change";
import type { Check } from "../src/bench/studio/checks";
import { piecesOf, sizePiece } from "../src/bench/studio/pieces";
import { build, knobs, turn, type Made, type Plan } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";

/** What the view was told, and which part is under the pointer. */
const seen = vi.hoisted(() => ({ told: [] as [string, ...unknown[]][], hit: null as string | null }));
vi.mock("../src/bench/machine/view", async (real) => ({ ...(await real<object>()), MachineView: class { constructor() { return new Proxy({}, { get: (_, k) => (k === "close" || k === "camera" ? undefined : (...a: unknown[]) => { seen.told.push([String(k), ...a]); return k === "hitAt" ? seen.hit && { key: seen.hit } : k === "sawOpen" ? [] : undefined; }) }); } } }));

// ---- a page with no browser ----
type Way = Record<string, (x: object) => void>;
/** One thing on the page: a box, a button or a bit of text. */
class Bit {
  parentNode: Bit | null = null; childNodes: Bit[] = []; attrs = new Map<string, string>(); style = { setProperty() {} }; ownerDocument!: object; namespaceURI = "http://www.w3.org/1999/xhtml"; scrollWidth = 0; clientWidth = 0; offsetLeft = 0;
  constructor(readonly nodeType: number, readonly nodeName: string, public nodeValue = "") {}
  get tagName() { return this.nodeName; } get firstChild(): Bit | null { return this.childNodes[0] ?? null; } get lastChild(): Bit | null { return this.childNodes.at(-1) ?? null; } get children() { return this.childNodes.filter((x) => x.nodeType === 1); } get options() { return this.querySelectorAll("option"); }
  get nextSibling() { const l = this.parentNode?.childNodes ?? []; return l[l.indexOf(this) + 1] ?? null; }
  get textContent(): string { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((x) => x.textContent).join(""); } set textContent(t: string) { this.childNodes = t ? [Object.assign(new Bit(3, "#text", t), { parentNode: this })] : []; }
  get data() { return this.nodeValue; } set data(t: string) { this.nodeValue = t; }
  insertBefore(x: Bit, at: Bit | null) { x.parentNode?.removeChild(x); this.childNodes.splice(at ? this.childNodes.indexOf(at) : this.childNodes.length, 0, x); x.parentNode = this; return x; } appendChild(x: Bit) { return this.insertBefore(x, null); }
  removeChild(x: Bit) { this.childNodes = this.childNodes.filter((y) => y !== x); x.parentNode = null; return x; }
  setAttribute(k: string, v: unknown) { this.attrs.set(k, String(v)); } removeAttribute(k: string) { this.attrs.delete(k); } getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  addEventListener() {} removeEventListener() {} scrollTo() {} scrollIntoView() {} focus() {} getContext() { return null; } getBoundingClientRect() { return { left: 0, top: 0, width: 900, height: 600 }; }
  contains(x: Bit | null): boolean { return !!x && (x === this || this.contains(x.parentNode)); }
  get all(): Bit[] { return this.childNodes.flatMap((x) => [x, ...x.all]); } querySelectorAll(tag: string) { return this.all.filter((x) => x.nodeName === tag.toUpperCase()); }
  /** What React was told to do when somebody touches it. */ get on() { const k = Object.keys(this).find((x) => x.startsWith("__reactProps$")); return (k ? (this as unknown as Record<string, Way>)[k] : {}) as Way; }
}
/** Everybody's clock runs ten times as fast here, the page's and the tests'. */ const clock = globalThis.setTimeout, sleep = (ms: number) => new Promise((go) => setTimeout(go, ms)), touch = { preventDefault() {}, stopPropagation() {}, buttons: 0, clientX: 5, clientY: 5 };
let k: Kernel, e: Engine, stool: Plan, body: Bit, close = () => {};
beforeAll(async () => {
  k = await loadKernel(); e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); stool = knownPlan(((await import("../src/bench/draw/things.json")).default as { id: string; name: string; works: string; prog: string }[]).find((x) => x.id === "stool")!);
  const doc = Object.assign(new Bit(9, "#document"), { createElement: (t: string) => own(new Bit(1, t.toUpperCase())), createElementNS: (_: string, t: string) => own(new Bit(1, t)), createTextNode: (t: string) => own(new Bit(3, "#text", t)), activeElement: null as unknown, defaultView: globalThis, querySelector: () => null }), own = (x: Bit) => Object.assign(x, { ownerDocument: doc }), kept = new Map<string, string>(); body = own(new Bit(1, "BODY")); doc.activeElement = body;
  for (const [name, v] of Object.entries({ setTimeout: (f: () => void, ms = 0) => clock(f, ms / 10), window: globalThis, document: doc, HTMLIFrameElement: class {}, innerWidth: 1400, innerHeight: 900, IS_REACT_ACT_ENVIRONMENT: true, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), requestAnimationFrame: (f: () => void) => setTimeout(f, 16), cancelAnimationFrame: clearTimeout, ResizeObserver: class { observe() {} disconnect() {} }, localStorage: { getItem: (n: string) => kept.get(n) ?? null, setItem: (n: string, t: string) => void kept.set(n, t), removeItem: (n: string) => void kept.delete(n) } })) vi.stubGlobal(name, v);
}, 60000);
afterEach(() => { close(); close = () => {}; });
const named = (x: Bit) => x.getAttribute("aria-label") ?? x.textContent, buttons = () => body.querySelectorAll("button"), page = () => body.textContent;
const until = async (what: string, f: () => unknown, ms = 9000) => { for (const end = Date.now() + ms; !f(); ) { if (Date.now() > end) throw new Error(`Never came to this: ${what}. The page says: ${page()}`); await act(() => sleep(20)); } }, wait = (ms: number) => act(() => sleep(ms));
const press = async (name: string | RegExp) => { const b = buttons().find((x) => (typeof name === "string" ? named(x) === name : name.test(named(x)))); if (!b) throw new Error(`There's no button "${name}" among ${buttons().map(named).join(" | ")}`); await act(async () => b.on.onClick(touch)); };
const show = async (x: ReactNode) => { const { createRoot } = await import("react-dom/client"), box = (body.ownerDocument as { createElement: (t: string) => Bit }).createElement("div"); body.appendChild(box); const root = createRoot(box as never), put = (y: ReactNode) => act(async () => root.render(y)); close = () => { act(() => root.unmount()); body.removeChild(box); }; await put(x); return put; };

// ---- the screen, with workers that answer as they're told ----
type Job = { do: string; plan: Plan; words?: string; want?: unknown; only?: true; id?: string }; type Told = { on?: (x: object) => void; signal?: AbortSignal };
const bad = (id: string, name: string, says: string, more: Partial<Check> = {}): Check => ({ id, group: "strength", name, state: "stop", says, over: 0.4, ...more }), fine: Check = { id: "works", group: "works", name: "It works", state: "ok", says: "It did what it's for.", over: 0 };
const result = (checks: Check[]) => ({ checks: [...checks, fine], ms: [], state: checks.length ? "stop" : "ok", off: 0 }), done = (o: Told, plan: Plan, checks: Check[]) => { o.on?.({ kind: "done", plan, ...result(checks) }); return { plan }; };
async function screen(plan: Plan, who: "bench" | "both" | "me", answers: Record<string, (w: Job, o: Told) => unknown>) {
  const [{ MachineSpace }, { hand }, { UndoSpot }] = await Promise.all([import("../src/bench/ui/Machine"), import("../src/bench/ui/pilot"), import("../src/bench/ui/bits")]), jobs: Job[] = [], bar = body.appendChild((body.ownerDocument as { createElement: (t: string) => Bit }).createElement("nav")); hand(who); seen.told.length = 0; let last: Plan = plan;
  const studio = { knows() {}, cut: async () => { throw Object.assign(new Error("No worker"), { name: "Lost" }); }, run: (w: Job, o: Told = {}) => { if (answers[w.do] || !/^(?:study|whole|part|reins|picture|papers)$/.test(w.do)) jobs.push(w); return new Promise((ok, no) => { o.signal?.addEventListener("abort", () => no(new DOMException("Stopped", "AbortError"))); if (answers[w.do]) void Promise.resolve().then(() => answers[w.do](w, o)).then((x) => x !== undefined && ok(x), no); }); } };
  const { useState } = await import("react"), noop = () => {}, Page = () => { const [note, say] = useState(null); return h(UndoSpot.Provider, { value: bar as never }, h(MachineSpace, { id: "t", plan, kernel: k, e, studio, mind: { name: "a script", ask: async () => ({}) }, mode: "design", go: noop, stuff: noop, keep: (p: Plan) => { last = p; }, setup: noop, link: () => "", note, say, failed: noop, bigger: async () => answers.bigger?.({} as Job, {}) } as never)); };
  await show(h(Page)); const shut = close; close = () => { shut(); body.removeChild(bar); };
  const did = () => jobs.map((j) => j.do).filter((x) => x !== "part"), n = (x: string) => did().filter((y) => y === x).length;
  return { jobs, did, n, plan: () => last,
    /** Until nothing more has begun by itself for a good while, counted in turns so that a slow machine gets as many. */ calm: async () => { await until("a check", () => n("check") > 0); for (let was = jobs.length, still = 0; still < 25; still++) { await wait(50); if (was !== jobs.length) { was = jobs.length; still = 0; } } },
    card: () => body.querySelectorAll("section").map((x) => x.textContent).join(" "), title: () => body.querySelectorAll("h2").map((x) => x.textContent).join(" "), note: () => body.all.filter((x) => /^u-note/.test(x.getAttribute("class") ?? "") && x.getAttribute("role") === "status").map((x) => x.textContent).join(" "),
    say: async (words: string) => { const input = body.querySelectorAll("input").find((x) => x.getAttribute("maxLength") === "1000" || /different/.test(x.getAttribute("aria-label") ?? ""))!; await act(async () => input.on.onChange({ target: { value: words } })); await act(async () => body.querySelectorAll("form")[0].on.onSubmit(touch)); },
    pick: async (key: string | null) => { seen.hit = key; const v = body.all.find((x) => x.getAttribute("class") === "u-view")!; await act(async () => { v.on.onPointerDown(touch); v.on.onPointerUp(touch); }); } };
}
const ready = (id: string) => structuredClone(READY.find((r) => r.id === `ready:${id}`)!.plan) as Plan, drone = () => ready("drone"), ARM = bad("strength-arm", "Arm strength", "The arm would snap in a hard landing."), HOT = bad("motor-heat", "Motor heat", "The motors would get too hot.");
let flier: Made; const keyOf = (type: RegExp) => { flier ??= build(k, e, drone()); return flier.m.items.find((i) => type.test(i.type) && i.how !== "buy")!.key; };
/** The fixer's answer: this changed, and these were put right. */
const cured = (key: string, to: string | number, name = "Arm strength") => (w: Job) => ({ mended: { plan: turn(w.plan, { [key]: to }), had: 1, gone: 1, tried: 1, did: [{ name, says: `${key} ${to}` }], left: [] } }), beaten = (w: Job) => ({ mended: { plan: null, had: 1, gone: 0, tried: 3, did: [], left: (w as { only?: { name: string }[] }).only?.map((x) => ({ name: x.name, says: "It would snap.", near: [] })) ?? [] } });
const undo = () => press(/^Undo$/), chip = (set: { key: string; to: unknown }) => () => ({ part: { keys: [set.key], main: [set.key], can: [{ id: "it", name: "In another shape", set }] } });
/** A worker that changes the plan the way `next` does, and finds this wrong with it. */
const turned = (key: string, to: string | number, checks: Check[], who: "bench" | "you" = "bench") => (w: Job, o: Told) => done(o, { ...turn(w.plan, { [key]: to }), log: [...w.plan.log, { who, what: "Fix", pick: `${key} ${to}`, because: "It helps" }] }, checks);

describe("with the Bench deciding", () => {
  it("leaves a design alone that was failing before somebody asked for a colour", async () => {
    const s = await screen(drone(), "bench", { check: () => result([ARM]), fix: cured("minutes", 20) }); await s.calm(); expect(s.did()).toEqual(["check"]); await s.say("Make it blue"); await s.calm();
    expect(s.plan().look.color).not.toBe(drone().look.color); expect(s.n("fix")).toBe(0); expect(s.title()).toContain("Arm strength");
  }, 30000);
  it("changes nothing after Stop, and says so the first time", async () => {
    const s = await screen(drone(), "bench", { check: () => result([ARM]), change: () => undefined, fix: () => undefined }); await s.calm(); await s.say("Carry more"); await until("the change", () => s.n("change")); await press("Stop"); await s.calm();
    expect(s.note()).toContain("Stopped. Nothing changed."); expect(s.n("fix")).toBe(0); expect(s.title()).toContain("Arm strength");
  }, 30000);
  it("keeps the reason on show when it can't do what was asked", async () => {
    const s = await screen(drone(), "bench", { check: () => result([ARM]), change: async (_, o) => { await sleep(300); o.on?.({ kind: "refused", says: "I couldn't tell which part of it that's about." }); return { plan: null }; }, fix: () => undefined }); await s.calm(); await s.say("Frobnicate it"); await s.calm();
    expect(s.note()).toContain("I couldn't tell which part of it that's about."); expect(s.n("fix")).toBe(0);
  }, 30000);
  it("doesn't put back a fix of its own that somebody has undone", async () => {
    const s = await screen(drone(), "bench", { check: (w) => result(w.plan.tune.minutes === 20 ? [] : [ARM]), fix: cured("minutes", 20) }); await s.calm(); await press("Fix it"); await until("a fix", () => s.plan().tune.minutes === 20); await s.calm(); await undo(); await s.calm(); expect(s.plan().tune.minutes).not.toBe(20);
    await s.say("Make it blue"); await s.calm(); expect(s.n("fix")).toBe(1); expect(s.plan().tune.minutes).not.toBe(20);
  }, 30000);
  it("puts right once what a change of theirs broke, with a way back", async () => {
    const s = await screen(drone(), "bench", { check: (w) => result(w.plan.tune.frame !== "guarded" ? [] : w.plan.tune.minutes === 20 ? [HOT] : [ARM]), part: chip({ key: "frame", to: "guarded" }), fix: cured("minutes", 20) }); await s.calm(); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await s.calm();
    /* It looks at what it did, and doesn't go round again for what turned up then. */ expect(s.did()).toEqual(["check", "check", "fix", "check"]); expect((s.jobs.find((j) => j.do === "fix") as { only?: unknown }).only).toEqual([{ on: "card", id: "strength-arm", name: "Arm strength" }]); expect(s.plan().tune).toMatchObject({ frame: "guarded", minutes: 20 }); expect(s.plan().log.at(-1)).toMatchObject({ who: "bench", what: "Fixed" }); expect(s.title()).toContain("Motor heat"); expect(s.note()).toMatch(/^Fixed\. What changed: minutes 20\. ?Undo/);
  }, 30000);
  it("doesn't look again for what a change has looked for already, and Undo takes back what they asked for", async () => {
    const s = await screen(drone(), "bench", { check: () => result([]), change: turned("minutes", 40, [HOT], "you"), fix: cured("minutes", 40) }); await s.calm(); await s.say("It has to weigh under 100 g"); await s.calm();
    expect(s.did()).toEqual(["check", "change"]); expect(s.title()).toContain("Motor heat"); expect(s.note()).toContain("Fix: minutes 40"); await undo(); await s.calm(); expect(s.plan().tune.minutes).not.toBe(40);
  }, 30000);
  it("checks what was changed a moment before, when the next thing asked for comes to nothing", async () => {
    const s = await screen(drone(), "both", { check: (w) => (w.plan.tune.frame !== "guarded" ? result([]) : /* It's still at it when they ask. */ s.n("change") ? result([ARM]) : undefined), part: chip({ key: "frame", to: "guarded" }), change: (_, o) => { o.on?.({ kind: "refused", says: "It can't do that." }); return { plan: null }; } }); await s.calm(); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await s.say("Frobnicate it"); await s.calm(); await s.pick(null); await wait(100);
    expect(s.note()).toContain("It can't do that."); expect(s.title()).toContain("Arm strength");
  }, 30000);
  it("puts right what a change broke even when nobody had looked before it, and leaves alone what was wrong already", async () => {
    /* The first look at it never comes back, because they change it first. */ const hasty = async (was: Check[]) => { let first = true; const s = await screen(drone(), "bench", { check: (w) => { if (first) { first = false; return undefined; } return result(w.plan.tune.frame === "guarded" && (was.length || w.plan.tune.minutes !== 20) ? [ARM] : was); }, part: chip({ key: "frame", to: "guarded" }), fix: cured("minutes", 20) }); await until("the first look", () => s.n("check")); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await s.calm(); return s; };
    const s = await hasty([]); expect(s.n("fix")).toBe(1); expect(s.plan().tune).toMatchObject({ frame: "guarded", minutes: 20 }); close();
    const t = await hasty([ARM]); expect(t.n("fix")).toBe(0); expect(t.card()).toContain("arm strength");
  }, 40000);
});

describe("what the slower tests find after a change", () => {
  /** A drone whose balance is only out with guards on, or was out all along. */ const swing = { id: "shake", name: "Shaking", value: 2, limit: 1, unit: "mm", better: "less", ok: false, margin: 0.5, says: "The arms shake.", how: "" }, whirled = async (who: "bench" | "both", before: boolean) => {
    let at = ""; const s = await screen(drone(), who, { check: () => result([]), part: chip({ key: "frame", to: "guarded" }), study: (w) => { at ||= (w as unknown as { study: string }).study; return { findings: (w as unknown as { study: string }).study === at && w.plan.tune.minutes !== 20 && (before || w.plan.tune.frame === "guarded") ? [swing] : [] }; }, fix: (w) => ((w as { only?: unknown }).only ? cured("minutes", 20, "Shaking")(w) : beaten(w)) });
    await s.calm(); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await s.calm(); return { s, asked: (s.jobs.filter((j) => j.do === "fix") as { only?: { on: string; id: string; name: string }[] }[]).flatMap((j) => (j.only ? [j.only] : [])), at };
  };
  it("is put right by itself when the Bench decides, once", async () => { const { s, asked, at } = await whirled("bench", false); expect(asked).toEqual([[{ on: at, id: "shake", name: "Shaking" }]]); expect(s.plan().tune).toMatchObject({ frame: "guarded", minutes: 20 }); expect(s.note()).toContain("What changed: minutes 20"); }, 60000);
  it("is left alone when it was wrong already", async () => { const { s, asked } = await whirled("bench", true); expect(asked).toEqual([]); expect(s.plan().tune.minutes).not.toBe(20); }, 60000);
  it("waits for a press when both decide", async () => { const { s, asked } = await whirled("both", false); expect(asked).toEqual([]); expect(s.plan().tune.minutes).not.toBe(20); await s.pick(null); await wait(100); expect(s.card()).toContain("arms shake"); }, 60000);
});

describe("a check that was cut off", () => {
  const stopped = async (who: "both" | "me", more: Parameters<typeof screen>[2], cut: (s: Awaited<ReturnType<typeof screen>>) => Promise<void>) => {
    let held = true; const s = await screen(drone(), who, { check: (w) => (w.plan.tune.minutes !== 30 ? result([]) : held ? undefined : result([ARM])), part: chip({ key: "minutes", to: 30 }), ...more }); await s.calm(); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await until("a look at the change", () => s.n("check") === 2); held = false; await cut(s); await s.calm(); await s.pick(null); await wait(100); return s;
  };
  it("is done after all when a part can't be grown", async () => { const s = await stopped("me", { grow: () => ({ grown: [] }) }, () => press("Grow this part")); expect(s.did()).toEqual(["check", "check", "grow", "check"]); expect(s.note()).toContain("None of its parts can be shaped"); expect(s.title()).toContain("Arm strength"); }, 30000);
  it("is done after all when growing a part is stopped", async () => { const s = await stopped("me", { grow: () => undefined }, async (x) => { await press("Grow this part"); await until("growing", () => x.n("grow")); await press("Stop"); }); expect(s.did()).toEqual(["check", "check", "grow", "check"]); expect(s.title()).toContain("Arm strength"); }, 30000);
  it("is done after all when a bigger model won't load", async () => {
    let tried = false; const s = await screen(drone(), "both", { check: () => (tried ? result([ARM]) : undefined), change: (_, o) => { o.on?.({ kind: "refused", says: "It can't do that.", offer: { model: "big", says: "A bigger one could." } }); return { plan: null }; }, bigger: () => { tried = true; throw new Error("There's no room for it."); } });
    await until("a first look", () => s.n("check")); await s.say("Frobnicate it"); await until("another look", () => s.n("check") === 2); await press(/^Load/); await s.calm(); expect(s.did()).toEqual(["check", "change", "check", "check"]); expect(s.note()).toContain("couldn't be loaded"); expect(s.title()).toContain("Arm strength");
  }, 30000);
  it("isn't tried over and over when it can't run at all", async () => { const s = await screen(drone(), "both", { check: () => { throw new Error("The background worker couldn't load."); } }); await s.calm(); expect(s.did()).toEqual(["check"]); expect(s.note()).toContain("The checks couldn't run."); await press("Try again"); await s.calm(); expect(s.did()).toEqual(["check", "check"]); }, 30000);
});

describe("what fails while a part is picked", () => {
  it("shows itself when the change has just broken it", async () => {
    const s = await screen(drone(), "both", { check: (w) => result(w.plan.tune.frame === "guarded" ? [ARM] : []), part: chip({ key: "frame", to: "guarded" }) }); await s.calm(); await s.pick(keyOf(/^arm-front/)); await until("what it can do", () => page().includes("In another shape")); expect(s.title()).toContain("Front arm"); await press("In another shape"); await s.calm();
    expect(s.title()).toContain("Arm strength"); expect(s.card()).toContain("snap in a hard landing"); expect(s.title()).not.toContain("Front arm");
  }, 30000);
  it("leaves the part's card open when it was failing already, and says so there", async () => {
    const s = await screen(drone(), "both", { check: () => result([ARM]), part: chip({ key: "frame", to: "guarded" }) }); await s.calm(); await s.pick(keyOf(/^tub/)); await until("what it can do", () => page().includes("In another shape")); expect(s.card()).toContain("arm strength"); await press("In another shape"); await s.calm();
    expect(s.title()).toContain("Body"); expect(s.card()).toContain("arm strength"); await press("Show me"); expect(s.title()).toContain("Arm strength");
  }, 30000);
  it("says on the part's card that the change is being checked, when nothing was wrong before it", async () => {
    let held = false; const s = await screen(drone(), "both", { check: () => (held ? undefined : result([])), part: chip({ key: "frame", to: "guarded" }) }); await s.calm(); await s.pick(keyOf(/^tub/)); await until("what it can do", () => page().includes("In another shape")); expect(s.card()).not.toContain("Checking it"); held = true; await press("In another shape"); await until("a look at the change", () => s.n("check") === 2); expect(s.title()).toContain("Body"); expect(s.card()).toContain("Checking it");
  }, 30000);
  it("puts what's new before what was wrong already", async () => {
    const s = await screen(drone(), "bench", { check: (w) => result(w.plan.tune.frame === "guarded" ? [ARM, HOT] : [ARM]), part: chip({ key: "frame", to: "guarded" }), fix: beaten }); await s.calm(); await s.pick(keyOf(/^tub/)); await until("what it can do", () => page().includes("In another shape")); await press("In another shape"); await s.calm();
    expect(s.title()).toContain("Motor heat"); /* It tries for the new one only, and leaves the other to them. */ expect((s.jobs.filter((j) => j.do === "fix") as { only?: { id: string }[] }[]).map((j) => j.only?.map((x) => x.id))).toEqual([["motor-heat"]]);
  }, 30000);
  it("keeps the card after words about a part when nothing new is wrong", async () => {
    const s = await screen(drone(), "both", { check: () => result([ARM]), part: chip({ key: "frame", to: "guarded" }), change: turned("minutes", 20, [ARM], "you") }); await s.calm(); await s.pick(keyOf(/^tub/)); await s.say("Make it thicker"); await s.calm(); expect(s.title()).toContain("Body"); expect(s.card()).toContain("arm strength");
  }, 30000);

  const weak = (piece: string) => { const id = `hold-${piece}`, name = `${piece.charAt(0).toUpperCase()}${piece.slice(1)} strength`, says = `The ${piece} would snap.`; return bad(id, name, says, { finding: { id, name, piece, value: 2, limit: 1, unit: "mm", better: "less", ok: false, margin: 0.5, says, how: "" } }); }, LEG = weak("leg"), TIPS = bad("tips", "Balance", "It tips over."), thin = (p: Plan) => sizePiece(p, "leg", 0.8).plan, legs = (p: Plan) => piecesOf(p).get("leg")!.size.join(), at = (piece: string) => build(k, e, stool).m.items.find((i) => i.piece === piece)!.key;
  const mended = (w: Job) => ({ cures: [{ says: "Make the leg thicker", did: "The leg is thicker now.", log: { what: "Leg", pick: "Thicker" }, plan: { ...w.plan, tune: { ...w.plan.tune, mended: 1 } }, costs: [] }] });
  it("gets put right in a design made from scratch, whichever piece is picked", async () => {
    const was = legs(stool), s = await screen(stool, "bench", { check: (w) => result(legs(w.plan) === was || w.plan.tune.mended ? [] : [LEG]), hear: (w) => ({ turned: { says: "The leg is thinner.", plan: { ...thin(w.plan), log: [...w.plan.log, { who: "you", what: "Leg", pick: "Thinner", because: "You said so" }] } } }), cure: mended }); await s.calm(); await s.pick(at("seat")); expect(s.title()).toContain("Seat");
    await s.say("make the leg thinner"); await s.calm(); expect(s.n("cure")).toBe(1); expect(s.plan().tune.mended).toBe(1); expect(s.note()).toContain("The leg is thicker now.");
  }, 30000);
  it("gets put right after a piece is taken out by hand too", async () => {
    const s = await screen(stool, "bench", { check: (w) => result(piecesOf(w.plan).has("rung") || w.plan.tune.mended ? [] : [LEG]), cure: mended }); await s.calm(); await s.pick(at("rung")); await press("Take it out"); await s.calm(); expect(s.plan().tune.mended).toBe(1);
  }, 30000);
  it("shows the fault that a piece's card named, and not the piece's own again", async () => {
    for (const [other, name] of [[weak("seat"), "Seat strength"], [TIPS, "Balance"]] as const) { const s = await screen(stool, "both", { check: () => result([LEG, other]) }); await s.calm(); await s.pick(at("leg")); expect(s.card()).toContain("Leg strength: the leg would snap."); expect(s.card()).toContain(`Something else fails too: ${name.toLowerCase()}.`); await press("Show me"); expect(s.title()).toBe(name); expect(s.card()).toContain(other.says); close(); close = () => {}; }
  }, 30000);
});

describe("with me deciding", () => {
  it("says so with the change, and starts nothing after it", async () => {
    const s = await screen(drone(), "me", { check: () => result([]), change: turned("minutes", 40, [HOT], "you") }); await s.calm(); await s.say("It has to weigh under 100 g"); await s.calm(); expect(s.jobs.find((j) => j.do === "change")!.only).toBe(true); expect(s.did()).toEqual(["check", "change"]); expect(s.title()).toContain("Motor heat"); expect(buttons().map(named)).toContain("Fix it");
    close(); const t = await screen(drone(), "both", { check: () => result([]), change: turned("minutes", 40, [], "you") }); await t.calm(); await t.say("It has to weigh under 100 g"); await t.calm(); expect(t.jobs.find((j) => j.do === "change")!.only).toBeUndefined();
  }, 30000);
});

/** Words, all the way through the studio, with a model that never has an answer. */
async function heard(p: Plan, words: string, only: true | undefined = true) {
  const was = new Map(knobs(p).map((x) => [x.key, x.now])), g = change({ kernel: k, e, improve: false, mind: { name: "a script", ask: async () => ({}) }, only } as never, p, words); let r = await g.next(), state = "", no = ""; for (; !r.done; r = await g.next()) if (r.value.kind === "done") state = r.value.state; else if (r.value.kind === "refused") no = r.value.says; if (!r.value) return { no, state, plan: null as never, prints: undefined, moved: [], log: [] };
  return { no, state, plan: r.value!, prints: r.value!.prints, moved: knobs(r.value!).filter((x) => was.has(x.key) && was.get(x.key) !== x.now).map((x) => x.key), log: r.value!.log.slice(p.log.length) };
}
describe("words with me deciding", () => {
  /** How many of each part it's built with. */ const parts = (p: Plan, name: RegExp) => build(k, e, p).m.items.filter((i) => name.test(i.name)).length, wardrobe = (ask: string, extras: Plan["extras"]): Plan => ({ ...drone(), ask, name: "It", blurb: "", works: "", sort: "furniture", way: "cabinet", extras, tune: {}, locked: [], log: [] });
  /** What the Bench says moved along, and what really did. */ const along = (a: Awaited<ReturnType<typeof heard>>, asked: string[]) => { const names = knobs(a.plan).filter((x) => a.moved.includes(x.key) && !asked.includes(x.key)).map((x) => x.name); expect(a.log.filter((x) => x.who === "bench" && x.what !== "Kind of drone").map((x) => x.what).sort()).toEqual(names.sort()); /* The kind of drone it says is the one it is. */ for (const x of a.log.filter((y) => y.what === "Kind of drone")) expect(x.pick).toContain(`${knobs(a.plan).find((y) => y.key === "prop")!.now} inch propellers`); return names; };
  it("change nothing more to make it pass, and say so when it fails", async () => {
    const a = await heard(ready("insulated-bottle"), "It has to weigh under 100 g"); expect(a.state).toBe("stop"); expect(a.moved).toEqual([]); expect(a.log.map((x) => x.who)).toEqual(["you"]);
    /* A limit on its weight asks for another frame. */ const z = await heard(drone(), "It has to weigh under 150 g"); expect(z.state).toBe("stop"); expect(z.moved).toContain("limit"); expect(z.moved).not.toContain("camera"); expect(along(z, ["limit"])).toContain("Frame");
  }, 30000);
  it("really put a part on or take it off", async () => {
    const w = wardrobe("a wardrobe", ["doors", "rail"]), a = await heard(w, "add a drawer"); expect(parts(w, /drawer/i)).toBe(0); expect(parts(a.plan, /drawer/i)).toBeGreaterThan(0); along(a, []);
    const z = await heard(w, "take the doors off"); expect(parts(w, /door/i)).toBeGreaterThan(0); expect(parts(z.plan, /door/i)).toBe(0); along(z, []);
  }, 30000);
  it("leave everything else as it was when a part goes on or comes off", async () => {
    const size = (p: Plan) => { const b = build(k, e, p); return b.hi.map((v, i) => Math.round(v - b.lo[i])); };
    /* The usual cupboard with doors is lower and deeper than the usual bookshelf. Nobody asked for that. */ const shelf = wardrobe("a bookshelf", ["shelves"]), s = await heard(shelf, "add doors"); expect(parts(s.plan, /door/i)).toBeGreaterThan(0); /* How many doors is the doors' own setting. */ expect(along(s, [])).toEqual(["Doors"]); const [a, b] = [size(shelf), size(s.plan)]; expect(b[2]).toBe(a[2]); expect(Math.abs(b[1] - a[1])).toBeLessThan(5);
    const d = await heard(drone(), "take the camera off"); expect(d.moved.filter((x) => !["camera", "eye"].includes(x))).toEqual([]); expect(d.log.filter((x) => x.who === "bench" && !/camera/i.test(x.what))).toEqual([]);
  }, 30000);
  it("aren't said to be done when this one doesn't come like that", async () => {
    for (const only of [true, undefined] as const) for (const n of [5, 7, 12]) { const r = await heard(drone(), `${n} inch propellers`, only); expect(r.plan, String(n)).toBeNull(); expect(r.no).toMatch(/^Propeller size can only be 6 inch or 9 inch on this one, and it's 6 inch now\.$/); }
    /* What can be done beside it still is. */ const r = await heard(drone(), "make it black with 7 inch propellers"); expect(r.plan).not.toBeNull(); expect(r.moved).toEqual([]); expect(r.log.map((x) => x.what)).toContain("Left off"); expect(r.log.some((x) => x.who === "you" && x.what === "Propeller size")).toBe(false);
  }, 30000);
  it("get what they ask for, and hear which settings went along with it", async () => {
    const a = await heard(drone(), "use an fpv camera"), now = (p: Plan, key: string) => knobs(p).find((x) => x.key === key)!.now; expect(now(a.plan, "eye")).toBe("fpv"); expect(along(a, ["eye"])).toContain("Frame");
    const z = await heard(drone(), "carry 1 kg"); expect(now(z.plan, "payload")).toBe(1000); expect(along(z, ["payload"])).toContain("Frame");
    /* The frame was the Bench's own choice, so bigger propellers may have another. */ const f = await heard({ ...drone(), extras: [], tune: { eye: "fpv", frame: "flat-plate", prop: "5" }, locked: [] }, "15 inch propellers"); expect(now(f.plan, "prop")).toBe("16"); expect(along(f, ["prop"])).toContain("Frame");
  }, 30000);
  it("hear it when what they ask for doesn't go with what they've set", async () => {
    const a = await heard({ ...turn(drone(), { frame: "folding" }), locked: [...drone().locked, "frame"] }, "15 inch propellers"); /* Nothing changes, and they're told what it can be. */ expect(a.plan).toBeNull(); expect(a.no).toBe("Propeller size can only be 6 inch or 9 inch on this one, and it's 6 inch now.");
  }, 30000);
  it("don't thicken a printed part that nobody asked about", async () => { const a = await heard({ ...ready("robot-dog"), prints: undefined }, "Call it Rex"); expect(a.prints).toBeUndefined(); expect(a.log.map((x) => x.what)).toEqual(["Name"]); }, 30000);
});

describe("looking at all of it at once", () => {
  async function looking(from: Plan) {
    const [{ LensCard, LensDock, useLenses }] = await Promise.all([import("../src/bench/ui/Lenses")]), asked: { lens: string; case: string }[] = [], studio = { run: (w: { ask: { lens: string; case: string } }) => { asked.push(w.ask); return new Promise(() => {}); } }, study = { list: [], results: {}, due: [], open() {} }, mark = { current: null };
    const Page = ({ plan, b }: { plan: Plan; b: Made }) => { const l = useLenses({ plan, b, e, studio, study, on: true, pilot: "both" } as never); return h("main", null, h(LensDock, { l, mark, pilot: "both" }), l.at !== "all" && h(LensCard, { l, b, s: study, pilot: "both", show() {} } as never)); };
    const put = await show(h(Page, { plan: from, b: build(k, e, from) })); return { asked, turn: (plan: Plan) => put(h(Page, { plan, b: build(k, e, plan) })), at: () => named(buttons().find((x) => x.getAttribute("aria-current") === "true")!), pressed: () => buttons().filter((x) => x.getAttribute("aria-pressed") === "true").map(named) };
  }
  it("goes back to the whole of it when the design has nothing of that kind any more", async () => { const s = await looking(drone()); await press("Heat"); expect(s.at()).toBe("Heat"); expect(page()).toContain("Setting it up"); await s.turn(stool); expect(s.at()).toBe("Overview"); expect(page()).not.toContain("Setting it up"); }, 30000);
  it("marks the load that's really on show once a push of their own has gone", async () => {
    const s = await looking(drone()); await press("Stress"); await press("Your own push"); expect(s.pressed()).toContain("Your own push"); await until("their push", () => s.asked.at(-1)?.case === "push"); await s.turn(turn(drone(), { frame: "guarded" })); await wait(50); expect(s.at()).toBe("Stress"); expect(s.asked.at(-1)!.case).not.toBe("push"); expect(s.pressed()).not.toContain("Your own push"); expect(s.pressed()).toHaveLength(1);
  }, 30000);
});

describe("the rest of the screen", () => {
  it("offers to take the battery out again once taking it apart has put it back", async () => {
    const s = await screen(drone(), "both", { check: () => result([]) }); await s.calm(); await press("Take the battery out"); expect(buttons().map(named)).toContain("Put the battery back");
    await press("Take apart"); const slider = body.querySelectorAll("input").find((x) => x.getAttribute("aria-label") === "How far apart its parts are")!; await act(async () => slider.on.onChange({ target: { value: "0.5" } })); expect(buttons().map(named)).toContain("Take the battery out");
    /* While it's apart, everything goes together first, as the picture does. */ await press("Take the battery out"); expect(buttons().map(named)).toContain("Put the battery back"); expect(slider.getAttribute("value") ?? (slider as unknown as { value: string }).value).toBe("0");
  }, 30000);
  it("keeps Guided once it's pressed, and says what goes on without it", async () => {
    const [{ Trust }, { chosen, trusted }] = await Promise.all([import("../src/bench/ui/Trust"), import("../src/bench/studio/trust")]), p = { model: "LFM3-1.7B", baseUrl: "http://127.0.0.1:9931/v1" }, pen = { model: "Qwen4-35B-A3B", name: "Qwen4 35B", sees: true }; await show(h(Trust, { p: p as never, changed() {} })); expect(page()).toContain("that one draws"); await press("Guided"); expect(page()).not.toContain("that one draws"); expect(chosen(p.model)).toBe("guided"); expect(trusted(p as never, { baseUrl: p.baseUrl, now: pen }).now).toBeUndefined();
  }, 30000);
  it("tries again with everything they asked for", async () => {
    const s = await screen(drone(), "both", { check: () => result([]), better: () => { throw new Error("The background worker couldn't load."); } }); await s.calm(); await press("Look for better versions"); await until("the choices", () => buttons().some((x) => named(x) === "Lighter")); await press("Lighter"); await press("Look for them"); await until("the trouble", () => s.note().includes("Try again")); await press("Try again"); await until("another go", () => s.n("better") === 2);
    const [a, z] = s.jobs.filter((j) => j.do === "better"); expect(a.want).toBeTruthy(); expect(z.want).toEqual(a.want);
  }, 30000);
});
