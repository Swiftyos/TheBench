// Opening or changing a big design never stops the page. What can't be cut in a moment is cut by the worker, and the page puts the design together from what it's handed. Here the real worker runs in a module world of its own, so nothing is shared by accident.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import type { Made, Plan } from "../src/bench/studio/plan";

const bytes = readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url)), old = { Worker: (globalThis as any).Worker, addEventListener: globalThis.addEventListener, postMessage: globalThis.postMessage };
/** What went between the page and the worker, both ways. */
const sent: any[] = [], got: any[] = [];
/** The real worker.ts behind the few lines of a Worker that the page touches. Everything that crosses is copied, as it would be. */
class Real { onmessage?: (m: { data: unknown }) => void; onerror?: unknown; private up: Promise<(m: { data: unknown }) => void>;
  constructor() { this.up = (async () => { vi.resetModules(); vi.doMock("manifold-3d/manifold.wasm?url", () => ({ default: undefined })); vi.doMock("../src/bench/sim/engine.wasm?url", () => ({ default: bytes })); let hear!: (m: { data: unknown }) => void; (globalThis as any).addEventListener = (_: string, f: typeof hear) => { hear = f; }; (globalThis as any).postMessage = (m: unknown) => { const data = structuredClone(m); got.push(data); this.onmessage?.({ data }); }; await import("../src/bench/studio/worker"); return hear; })(); }
  postMessage(m: unknown) { const data = structuredClone(m); sent.push(data); void this.up.then((f) => f({ data })); }
  terminate() {} }
/** Everything that makes up a design, for comparing two of them. */
const sum = (b: Made) => ({ kg: b.kg, parts: b.m.items.map((i) => i.key), shapes: b.shapes.map((l) => l.map((s) => [s.positions.length, s.triangles.length, s.positions.reduce((a, x, i) => (a * 31 + Math.round(x * 1e4) * ((i % 7) + 1)) % 1e9, 7)])) });

describe("cutting away from the page", () => {
  let plans: Record<string, Plan>, page: { k: Kernel; e: Engine; tryBuild: typeof import("../src/bench/ui/built").tryBuild; studio: InstanceType<typeof import("../src/bench/studio/client").Studio>; solid: typeof import("../src/bench/machine/solid") };
  beforeAll(async () => {
    (globalThis as any).Worker = Real; const { loadKernel } = await import("../src/bench/geometry"), { Engine } = await import("../src/bench/sim/engine"), { READY } = await import("../src/bench/ready"), { tryBuild } = await import("../src/bench/ui/built"), { Studio } = await import("../src/bench/studio/client"), solid = await import("../src/bench/machine/solid");
    plans = Object.fromEntries(READY.filter((r) => "way" in r.plan).map((r) => [(r.plan as Plan).way, r.plan as Plan])); page = { k: await loadKernel(), e: await Engine.load(bytes), tryBuild, studio: new Studio(2), solid };
  }, 120000);
  afterAll(() => { page.studio.quit(); Object.assign(globalThis, old); vi.doUnmock("manifold-3d/manifold.wasm?url"); vi.doUnmock("../src/bench/sim/engine.wasm?url"); });
  for (const way of ["fly", "four legs"]) it(`hands over everything a design that goes by "${way}" needs`, async () => {
    const plan = plans[way] ?? Object.values(plans).find((p) => p.sort === "aircraft")!, { k, e, tryBuild, studio, solid } = page; expect(plan).toBeTruthy();
    expect(tryBuild(k, e, plan, 0)).toBeNull(); expect(solid.patience.until).toBe(Infinity); expect(solid.heard.by).toBeNull();
    await studio.cut(plan, new AbortController().signal); const by = new Map(), d = tryBuild(k, e, plan, 0, by); expect(d).not.toBeNull(); expect(by.size).toBeGreaterThan(5);
    // The same as if it had been cut here from the start, in a third world that has never seen it.
    vi.resetModules(); vi.doUnmock("../src/bench/sim/engine.wasm?url"); const { loadKernel } = await import("../src/bench/geometry"), { Engine } = await import("../src/bench/sim/engine"), { build } = await import("../src/bench/studio/plan"); expect(sum(d!.b)).toEqual(sum(build(await loadKernel(), await Engine.load(bytes), plan)));
  }, 240000);
  it("sends each shape to a worker once, and only what's new comes back", async () => {
    const plan = plans["four legs"], { k, e, tryBuild, studio } = page, by = new Map(), d = tryBuild(k, e, plan, 0, by); expect(d).not.toBeNull(); studio.knows(plan, by); const at = sent.length, back = got.length;
    await studio.cut({ ...plan, name: "Other" }, new AbortController().signal); expect(sent[at].cut).toBeUndefined(); /* it came from there */ expect(got.slice(back).every((m) => !m.cut)).toBe(true);
    // Unless the page has lost some, when it's given the lot.
    await studio.cut(plan, new AbortController().signal, true); expect(got.at(-1).cut.length).toBe(by.size);
  }, 240000);
});
