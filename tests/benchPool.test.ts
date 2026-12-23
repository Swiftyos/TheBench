// The page's pool of background workers. One that can't be loaded or breaks down is let go, and whatever comes next gets a fresh one instead of waiting for it.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Studio } from "../src/bench/studio/client";
import type { Work } from "../src/bench/studio/work";

type Fate = "works" | "missing" | "breaks" | "stuck"; let fates: Fate[] = [], made = 0, ended = 0, heard: any[] = []; const real = (globalThis as any).Worker;
class Stub { onmessage?: (m: { data: unknown }) => void; onerror?: (x: { message?: string }) => void; private fate = fates.shift() ?? "works"; private gone = false; constructor() { made++; if (this.fate === "missing") setTimeout(() => !this.gone && this.onerror?.({}), 1); }
  postMessage(m: { id: number; work?: Work }) { heard.push(m); if (this.gone || this.fate === "missing" || this.fate === "stuck" || !m.work) return; setTimeout(() => { if (this.gone) return; if (this.fate === "breaks") this.onerror?.({ message: "out of memory" }); else this.onmessage?.({ data: { id: m.id, done: { answered: m.id } } }); }, 1); }
  terminate() { this.gone = true; ended++; } }
const job = (s: Studio) => s.run<any>({ do: "better", plan: { look: {} } as any }), soon = <T,>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("still waiting")), 400))]);

describe("the pool of workers", () => {
  beforeEach(() => { (globalThis as any).Worker = Stub; fates = []; heard = []; made = ended = 0; }); afterAll(() => { (globalThis as any).Worker = real; });
  it("answers a job", async () => { expect((await soon(job(new Studio(2)))).answered).toBe(1); expect(made).toBe(1); });
  it("says so when a worker can't be loaded, and gives the next job a new one", async () => {
    fates = ["missing"]; const s = new Studio(2); await expect(soon(job(s))).rejects.toThrow("couldn't load"); expect((await soon(job(s))).answered).toBe(2); expect([made, ended]).toEqual([2, 1]);
  });
  it("doesn't give a job to one that failed before it had any", async () => {
    fates = ["missing"]; const s = new Studio(1); s.warm(); await new Promise((r) => setTimeout(r, 20)); expect((await soon(job(s))).answered).toBe(1); expect(made).toBe(2);
  });
  it("lets go of one that broke down, and whoever was queueing behind it carries on", async () => {
    fates = ["breaks"]; const s = new Studio(1), first = job(s), second = job(s); await expect(soon(first)).rejects.toThrow("out of memory"); expect((await soon(second)).answered).toBe(2); expect([made, ended]).toEqual([2, 1]);
  });
  const plan = (name: string) => ({ name, look: {} }) as any, cuts = () => heard.filter((m) => m.work.do === "shapes").map((m) => m.work.plan.name);
  it("cuts one design at a time, and after that only the newest", async () => {
    const s = new Studio(1), c = [0, 1, 2].map(() => new AbortController()), first = s.cut(plan("a"), c[0].signal), second = s.cut(plan("b"), c[1].signal); second.catch(() => {}); c[1].abort(); const third = s.cut(plan("c"), c[2].signal);
    await soon(first); await expect(soon(second)).rejects.toThrow("Stopped"); await soon(third); expect(cuts()).toEqual(["a", "c"]); expect(made).toBe(1);
  });
  it("goes on cutting while every other worker is busy", async () => { fates = ["stuck"]; const s = new Studio(1); void job(s).catch(() => {}); await soon(s.cut(plan("a"), new AbortController().signal)); expect(cuts()).toEqual(["a"]); expect(made).toBe(2); });
  it("says so by name when there's nobody to cut, so the page can do it", async () => { fates = ["missing"]; const s = new Studio(1); await expect(soon(s.cut(plan("a"), new AbortController().signal))).rejects.toMatchObject({ name: "Lost" }); await soon(s.cut(plan("a"), new AbortController().signal)); expect(made).toBe(2); });
  it("sends what the page's design is made of along with the next job, once", async () => {
    const s = new Studio(1), shape = { positions: new Float32Array(3), triangles: new Uint32Array(3) }; s.knows(plan("a"), new Map([["x", shape], ["y", shape]])); await soon(job(s)); await soon(job(s)); s.knows(plan("b"), new Map([["y", shape], ["z", shape]])); await soon(job(s));
    expect(heard.map((m) => m.cut?.map(([k]: [string]) => k))).toEqual([["x", "y"], undefined, ["z"]]);
  });
});
