import { describe, expect, it } from "vitest";
import { search, searching, type Found, type Goal, type Job, type Outcome, type Var, type X } from "../src/bench/machine/search";

// Problems with published answers. Limits are written as shares, the way the bench gives them. Where the numbers come from:
// pressure vessel, cantilever: https://ar5iv.labs.arxiv.org/html/1403.7793. Spring, three-bar truss: https://arxiv.org/pdf/2407.02113. Rosenbrock, Jones, Hartmann, bean: https://mdobook.github.io.
type Known = { vars: Var[]; goals: Goal[]; limits?: string[]; f(x: number[]): Outcome; best: number; at: number[] };
const n = (id: string, min = 0, max = 1, step?: number): Var => ({ id, min, max, step }), less: Goal[] = [{ id: "f", better: "less" }], sum = (v: number[]) => v.reduce((a, b) => a + b, 0), median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const H = { a: [1, 1.2, 3, 3.2], A: [[3, 10, 30], [0.1, 10, 35], [3, 10, 30], [0.1, 10, 35]], P: [[0.3689, 0.117, 0.2673], [0.4699, 0.4387, 0.747], [0.1091, 0.8732, 0.5547], [0.03815, 0.5743, 0.8828]] };
const known: Record<string, Known> = {
  vessel: { vars: [n("shell", 0.0625, 6.1875, 0.0625), n("head", 0.0625, 6.1875, 0.0625), n("r", 10, 200), n("l", 10, 200)], goals: less, limits: ["shell", "head", "volume", "length"], best: 6059.714335, at: [0.8125, 0.4375, 42.0984456, 176.6365958], f: ([s, h, r, l]) => ({ goals: [0.6224 * s * r * l + 1.7781 * h * r * r + 3.1661 * s * s * l + 19.84 * s * s * r], limits: [(0.0193 * r) / s - 1, (0.00954 * r) / h - 1, 1 - (Math.PI * r * r * l + (4 * Math.PI * r ** 3) / 3) / 1296000, l / 240 - 1] }) },
  cantilever: { vars: [1, 2, 3, 4, 5].map((i) => n(`x${i}`, 0.01, 100)), goals: less, limits: ["droop"], best: 1.339956, at: [6.016, 5.3092, 4.4943, 3.5015, 2.1527], f: (x) => ({ goals: [0.0624 * sum(x)], limits: [sum([61, 37, 19, 7, 1].map((c, i) => c / x[i] ** 3)) - 1] }) },
  spring: { vars: [n("wire", 0.05, 1), n("coil", 0.25, 1.3), n("turns", 2, 15)], goals: less, limits: ["travel", "shear", "surge", "size"], best: 0.01266522, at: [0.05169, 0.35673, 11.2885], f: ([d, D, N]) => ({ goals: [(2 + N) * d * d * D], limits: [1 - (D ** 3 * N) / (71785 * d ** 4), (4 * D * D - d * D) / (12566 * (D * d ** 3 - d ** 4)) + 1 / (5108 * d * d) - 1, 1 - (140.45 * d) / (D * D * N), (d + D) / 1.5 - 1] }) },
  truss: { vars: [n("outer"), n("middle")], goals: less, limits: ["s1", "s2", "s3"], best: 263.8958, at: [0.78868, 0.40825], f: ([a, b]) => { const q = Math.SQRT2 * a * a + 2 * a * b; return { goals: [100 * (2 * Math.SQRT2 * a + b)], limits: [(Math.SQRT2 * a + b) / q - 1, b / q - 1, 1 / (a + Math.SQRT2 * b) - 1] }; } },
  jones: { vars: [n("x", -2, 4), n("y", -2, 4)], goals: less, best: -13.532, at: [2.6732, -0.6759], f: ([x, y]) => ({ goals: [x ** 4 + y ** 4 - 4 * x ** 3 - 3 * y ** 3 + 2 * x * x + 2 * x * y], limits: [] }) },
  hartmann: { vars: [n("x"), n("y"), n("z")], goals: less, best: -3.86278, at: [0.1148, 0.55566, 0.85254], f: (x) => ({ goals: [-sum(H.a.map((a, i) => a * Math.exp(-sum(x.map((v, j) => H.A[i][j] * (v - H.P[i][j]) ** 2)))))], limits: [] }) },
  bean: { vars: [n("x", -3, 3), n("y", -3, 3)], goals: less, best: 0.09194, at: [1.21314, 0.82414], f: ([x, y]) => ({ goals: [(1 - x) ** 2 + (1 - y) ** 2 + 0.5 * (2 * y - x * x) ** 2], limits: [] }) },
  rosenbrock: { vars: [n("x", -2, 2), n("y", -2, 2)], goals: less, best: 0, at: [1, 1], f: ([x, y]) => ({ goals: [(1 - x) ** 2 + 100 * (y - x * x) ** 2], limits: [] }) },
};
const job = (p: Known, budget: number, seed = 1): Job => ({ vars: p.vars, goals: p.goals, limits: p.limits, budget, seed, try: (x) => p.f(p.vars.map((v) => x[v.id] as number)) });
/** Percent off the published best, or 100 times the plain difference where the best is 0. */
const off = (p: Known, f: Found) => (f.ok ? (100 * (f.best[0].goals[0] - p.best)) / (Math.abs(p.best) || 1) : Infinity), offs = (p: Known, budget: number, seeds: number) => Array.from({ length: seeds }, (_, s) => off(p, search(job(p, budget, s + 1))));
const SLOW = 60_000;

describe("known answers", () => {
  it("has the formulas right: each published design comes to its published value", () => { for (const [name, p] of Object.entries(known)) { const r = p.f(p.at)!; expect(Math.abs(r.goals[0] - p.best) / (Math.abs(p.best) || 1), name).toBeLessThan(1e-4); for (const v of r.limits) expect(v, name).toBeLessThan(1e-3); } });
  // The 150 tries an impatient person on a laptop will get.
  for (const name of ["vessel", "cantilever", "spring", "truss", "jones", "hartmann", "bean", "rosenbrock"]) it(`${name}: within 1% in 150 tries, and never better than possible`, () => { const v = offs(known[name], 150, 3); expect(median(v), v.join(" ")).toBeLessThan(1); expect(Math.max(...v), v.join(" ")).toBeLessThan(2); expect(Math.min(...v)).toBeGreaterThan(-0.01); }, SLOW);
  it("earns its keep: at 60 tries it beats random sampling with 600", () => {
    for (const name of ["vessel", "cantilever"]) { const p = known[name], ours = median(offs(p, 60, 3)), chance = median([1, 2, 3].map((s) => { let a = s * 99991; const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647; let best = Infinity; for (let i = 0; i < 600; i++) { const r = p.f(p.vars.map((v) => { const q = v as { min: number; max: number; step?: number }, t = q.min + rnd() * (q.max - q.min); return q.step ? Math.round(t / q.step) * q.step : t; }))!; if (r.limits.every((v) => v <= 0)) best = Math.min(best, r.goals[0]); } return (100 * (best - p.best)) / p.best; })); expect(ours, name).toBeLessThan(2); expect(chance, name).toBeGreaterThan(5 * Math.max(ours, 1)); }
  }, SLOW);
  it("handles twelve variables: a cantilever of twelve boxes, whose best can be worked out by hand", () => {
    const c = Array.from({ length: 12 }, (_, i) => (12 - i) ** 3 - (11 - i) ** 3), best = 0.0624 * sum(c.map((v) => v ** 0.25)) ** (4 / 3), p: Known = { vars: c.map((_, i) => n(`x${i}`, 0.01, 100)), goals: less, limits: ["droop"], best, at: [], f: (x) => ({ goals: [0.0624 * sum(x)], limits: [sum(c.map((v, i) => v / x[i] ** 3)) - 1] }) };
    expect(off(p, search(job(p, 150)))).toBeLessThan(2); expect(off(p, search(job(p, 400)))).toBeLessThan(0.5);
  }, SLOW);
});

describe("two goals", () => {
  // ZDT1: the best that can be done is f2 = 1 - sqrt(f1), all other variables at 0. Cover: whichever design on that curve you'd want, how much worse in either goal is the nearest one found?
  it("covers a known front closely and evenly", () => {
    const vars = Array.from({ length: 6 }, (_, i) => n(`x${i}`)), f = search({ vars, goals: [{ id: "f1", better: "less" }, { id: "f2", better: "less" }], budget: 150, try: (x) => { const v = vars.map((q) => x[q.id] as number), g = 1 + (9 * sum(v.slice(1))) / 5; return { goals: [v[0], g * (1 - Math.sqrt(v[0] / g))], limits: [] }; } });
    const miss = f.front.map((t) => t.goals[1] - (1 - Math.sqrt(t.goals[0]))), on = f.front.filter((_, i) => miss[i] < 0.02).map((t) => t.goals).sort((a, b) => a[0] - b[0]), cover = Math.max(...Array.from({ length: 1001 }, (_, i) => (i / 1000) ** 2).map((u) => Math.min(...f.front.map((t) => Math.max(t.goals[0] - u, t.goals[1] - (1 - Math.sqrt(u)))))));
    expect(Math.min(...miss)).toBeGreaterThan(-1e-6); expect(median(miss)).toBeLessThan(0.01); expect(on.length).toBeGreaterThan(30); expect(cover).toBeLessThan(0.02); expect(on[0][0]).toBeLessThan(0.02); expect(on.at(-1)![0]).toBeGreaterThan(0.95);
    expect(f.best[0].why).toContain("all"); expect(f.best.map((b) => b.why).flat()).toEqual(expect.arrayContaining(["f1", "f2"])); expect(new Set(f.best.map((b) => JSON.stringify(b.x))).size).toBe(f.best.length);
    for (const a of f.front) for (const b of f.front) expect(b.goals[0] < a.goals[0] && b.goals[1] < a.goals[1]).toBe(false);
  }, SLOW);
  // Two bars holding a load. For a height y the volume times the stress is 400/y + 100y, so 400 at y = 2 is as good as it gets while the bars are free to grow. (At 150 tries the usual design on the front is a little over 2% off.)
  it("finds the two-bar truss trade-off in 400 tries: volume times stress within 2% of 400", () => {
    const f = search({ vars: [n("a", 1e-4, 0.01), n("b", 1e-4, 0.01), n("y", 1, 3)], goals: [{ id: "volume", better: "less" }, { id: "stress", better: "less" }], limits: ["stress"], budget: 400, try: (x) => { const [a, b, y] = [x.a, x.b, x.y] as number[], s = Math.max((20 * Math.hypot(4, y)) / (y * a), (80 * Math.hypot(1, y)) / (y * b)); return { goals: [a * Math.hypot(4, y) + b * Math.hypot(1, y), s], limits: [s / 1e5 - 1] }; } });
    const v = f.front.filter((t) => t.goals[1] > 9000).map((t) => (t.goals[0] * t.goals[1]) / 400 - 1); expect(v.length).toBeGreaterThan(20); expect(Math.min(...v)).toBeGreaterThan(-1e-6); expect(median(v)).toBeLessThan(0.02);
  }, SLOW);
});

// A made-up drone (round numbers, not real parts): three choices, three stepped numbers, five limits, and some mixes that can't be built.
const CELLS: Record<string, number> = { "3S": 3, "4S": 4, "6S": 6 }, MOTOR: Record<string, [g: number, most: number, turns: number]> = { small: [14, 480, 1], medium: [32, 1250, 0.8], large: [58, 2100, 0.55] }, STUFF: Record<string, [g: number, strong: number, cost: number]> = { carbon: [1.6, 600, 60], nylon: [1.15, 48, 12], wood: [0.62, 35, 6] };
const craft = { vars: [n("prop", 5, 12, 0.5), n("rotors", 4, 8, 2), { id: "pack", pick: Object.keys(CELLS) }, { id: "motor", pick: Object.keys(MOTOR) }, n("mah", 500, 6000, 250), n("arm", 3, 16, 1), { id: "stuff", pick: Object.keys(STUFF) }] satisfies Var[], limits: ["minutes", "lift", "stress", "cost"] };
const build = (minutes: number, lightest: number) => (x: X): Outcome => {
  const d = +x.prop * 25.4, N = +x.rotors, s = CELLS[x.pack], [mg, most, turns] = MOTOR[x.motor], [rho, strong, price] = STUFF[x.stuff]; if ((x.motor === "small" && d > 180) || (x.motor === "large" && d < 150)) return null;
  const arm = d * (N > 4 ? 1.15 : 0.8), kg = (150 + N * (mg + 8 + (d / 25.4) * 1.1 + (arm * +x.arm * 14 * rho) / 1000) + (s * +x.mah * 27) / 1000) / 1000, T = (kg * 9.81) / N, A = Math.PI * (d / 2000) ** 2, W = (N * T ** 1.5) / Math.sqrt(2 * 1.225 * A) / (0.5 + 0.12 * turns), time = ((+x.mah / 1000) * s * 3.7 * 0.8 * 60) / W;
  return { goals: [kg, time], limits: [1 - time / minutes, 1 - (N * most * s) / 4 / (2 * kg * 1000), (6 * 2 * T * arm) / (14 * (+x.arm) ** 2) / strong * 4 - 1, (N * mg * 0.6 + price + +x.mah * s * 0.005 + 40) / 260 - 1, ...(lightest ? [kg / lightest - 1] : [])] };
};
const steps = (v: Var): (number | string)[] => ("pick" in v ? v.pick : Array.from({ length: Math.round((v.max - v.min) / v.step!) + 1 }, (_, i) => v.min + i * v.step!)), every = craft.vars.reduce<X[]>((all, v) => all.flatMap((x) => steps(v).map((q) => ({ ...x, [v.id]: q }))), [{}]);

describe("choices and steps together, checked against trying every design", () => {
  it("one goal: lightest that flies 45 minutes", () => {
    const f = build(45, 0), all = every.map(f).filter((r) => r?.limits.every((v) => v <= 0)).map((r) => r!.goals[0]), best = Math.min(...all); expect(every.length).toBeGreaterThan(100_000); expect(all.length / every.length).toBeLessThan(0.02);
    const v = [1, 2, 3].map((seed) => 100 * (search({ ...craft, goals: [{ id: "kg", better: "less" }], try: f, budget: 150, seed }).best[0].goals[0] / best - 1)); expect(Math.min(...v)).toBeGreaterThan(-1e-9); expect(median(v), v.join(" ")).toBeLessThan(1); expect(Math.max(...v), v.join(" ")).toBeLessThan(2);
  }, SLOW);
  it("no answer: names the limits that clash, and how far each has to ease on its own", () => {
    // 50 minutes and under 0.55 kg can't both be had. The true amounts, from trying every design: minutes 19% less, or weight 24.6% more.
    const f = build(50, 0.55), limits = [...craft.limits, "weight"], all = every.map(f).filter((r) => r !== null); expect(all.some((r) => r.limits.every((v) => v <= 0))).toBe(false);
    const least = limits.map((_, k) => Math.min(...all.filter((r) => r.limits.every((v, q) => q === k || v <= 0)).map((r) => r.limits[k]).concat(Infinity)));
    for (const seed of [1, 2]) {
      const r = search({ ...craft, limits, goals: [{ id: "kg", better: "less" }], try: f, budget: 150, seed }); expect(r.ok).toBe(0); expect(r.front).toEqual([]); expect(r.best[0].ok).toBe(false); expect(r.best[0].why).toContain("closest");
      const alone = r.blockers.filter((b) => b.alone); expect(alone.map((b) => b.limit).sort()).toEqual(limits.filter((_, k) => least[k] < Infinity).sort()); for (const b of alone) { const truth = least[limits.indexOf(b.limit)]; expect(b.share).toBeGreaterThan(truth - 1e-9); expect(b.share, b.limit).toBeLessThan(truth + 0.05); expect(r.best.some((t) => t.why!.includes(b.limit) && t.limits.filter((v) => v > 0).length === 1)).toBe(true); }
    }
  }, SLOW);
});

describe("what it says about the search", () => {
  const line: Job = { vars: [n("a"), n("b"), n("c"), n("idle")], goals: less, budget: 60, try: (x) => ({ goals: [10 * +x.a - 5 * +x.b + (+x.c - 0.4) ** 2 + 20], limits: [] }) };
  // The variance of 10a is 100/12, of 5b 25/12 and of (c - 0.4)^2 0.0089, which makes 79.9%, 20.0% and 0.1%.
  it("matters: gives each variable its true share", () => { const m = Object.fromEntries(search(line).matters.map((q) => [q.id, q.share])); expect(m.a).toBeCloseTo(0.799, 1); expect(m.b).toBeCloseTo(0.2, 1); expect(m.c).toBeLessThan(0.02); expect(m.idle).toBeLessThan(0.02); expect(sum(Object.values(m))).toBeCloseTo(1, 9); });
  it("stuck: names the ends that hold it back, and not a variable that does nothing", () => { for (const seed of [1, 2, 3]) expect(search({ ...line, seed }).stuck).toEqual([{ id: "a", at: "min" }, { id: "b", at: "max" }]); }, SLOW);
  it("stuck: keeps quiet when a design sits on an end only by luck", () => { for (const seed of [1, 2, 3]) expect(search({ vars: [n("x"), n("y")], goals: [{ id: "f", better: "more" }], limits: ["both"], budget: 60, seed, try: (x) => ({ goals: [+x.x + +x.y], limits: [+x.x + +x.y - 1] }) }).stuck).toEqual([]); }, SLOW);
  it("blockers: says when limits have to ease together", () => { const r = search({ vars: [n("x"), n("y")], goals: less, limits: ["p", "q", "fine"], budget: 60, try: (x) => ({ goals: [+x.x], limits: [1 - +x.x / 2, 1 - +x.y / 3, +x.x - 5] }) }); expect(r.blockers.map((b) => [b.limit, b.alone, b.missed])).toEqual([["q", false, 60], ["p", false, 60]]); expect(r.blockers[0].share).toBeCloseTo(2 / 3, 2); expect(r.blockers[1].share).toBeCloseTo(0.5, 2); });
  it("one goal: the runners-up are nearly as good and really differ", () => { const f = search({ vars: [n("x"), { id: "way", pick: ["one", "two", "three"] }], goals: less, budget: 60, try: (x) => ({ goals: [(+x.x - 0.5) ** 2 + { one: 1, two: 1.05, three: 3 }[x.way as string]!], limits: [] }) }); expect(f.best[0].x.way).toBe("one"); expect(f.best.map((b) => b.x.way)).toContain("two"); expect(f.best.every((b) => b.goals[0] <= 1.11)).toBe(true); expect(f.best.length).toBeLessThanOrEqual(4); });
});

describe("good manners", () => {
  // The real drone builder does this: asking for 16, 18 or 20 minutes can all end up with the same battery.
  it("lists a machine once, however many settings lead to it", () => { const f = search({ vars: [n("minutes", 4, 35, 1), { id: "paint", pick: ["red", "blue"] }, n("arm", 1, 20, 1)], goals: [{ id: "kg", better: "less" }, { id: "lift", better: "more" }], budget: 150, try: (x) => ({ goals: [Math.ceil(+x.minutes / 5) + 0.01 * +x.arm, Math.floor(+x.arm / 4)], limits: [] }) }), seen = f.front.map((t) => t.goals.join()); expect(new Set(seen).size).toBe(seen.length); expect(f.front.length).toBe(6); expect(new Set(f.best.map((t) => t.goals.join())).size).toBe(f.best.length); }, SLOW);
  const spy = (j: Job) => { const calls: X[] = []; return { calls, job: { ...j, try: (x: X) => { calls.push(x); return j.try(x); } } }; }, mixed: Job = { ...craft, goals: [{ id: "kg", better: "less" }, { id: "minutes", better: "more" }], try: build(20, 0), budget: 120, seed: 4 };
  it("keeps to the budget, never builds a design twice, and only hands over values that are allowed", () => { const s = spy(mixed), f = search(s.job); expect(s.calls.length).toBe(120); expect(f.tried).toBe(120); expect(new Set(s.calls.map((x) => JSON.stringify(x))).size).toBe(120); for (const x of s.calls) for (const v of craft.vars) expect(steps(v)).toContain(x[v.id]); expect(f.front.every((t) => t.ok && t.over === 0)).toBe(true); expect(f.unbuilt).toBeGreaterThan(0); }, SLOW);
  it("gives the same answer for the same seed, and another for another", () => { const a = search(mixed); expect(search(mixed)).toEqual(a); expect(search({ ...mixed, seed: 5 })).not.toEqual(a); }, SLOW);
  it("tries the given designs first, tidied into range", () => { const s = spy({ vars: [n("a", 0, 10, 1), n("b"), { id: "c", pick: ["x", "y"] }], goals: less, budget: 20, start: [{ a: 99, b: 0.25, c: "y" }, { a: 3.4 }, { a: 99, b: 0.25, c: "y" }], try: (x) => ({ goals: [+x.a], limits: [] }) }); search(s.job); expect(s.calls[0]).toEqual({ a: 10, b: 0.25, c: "y" }); expect(s.calls[1]).toEqual({ a: 3, b: 0.5, c: "x" }); expect(s.calls.length).toBe(20); });
  it("tries every design when there are few enough", () => { const s = spy({ vars: [n("a", 1, 5, 1), { id: "c", pick: ["x", "y", "z"] }], goals: less, budget: 60, try: (x) => ({ goals: [+x.a + "zxy".indexOf(x.c as string)], limits: [] }) }), f = search(s.job); expect(s.calls.length).toBe(15); expect(f.best[0].x).toEqual({ a: 1, c: "z" }); });
  it("goes for the likeliest first when it has time to try them all", () => { for (const seed of [1, 2]) { const s = spy({ vars: [n("a", 1, 20, 1), n("b", 1, 10, 1)], goals: less, budget: 250, seed, try: (x) => ({ goals: [(+x.a - 13) ** 2 + (+x.b - 6) ** 2], limits: [] }) }); search(s.job); expect(new Set(s.calls.map((x) => JSON.stringify(x))).size).toBe(200); expect(s.calls.length).toBe(200); expect(s.calls.findIndex((x) => x.a === 13 && x.b === 6)).toBeLessThan(60); } }, SLOW);
  it("reports as it goes and can be stopped early without losing the best", () => { const run = searching(mixed); let last = 0, r = run.next(); while (!r.done && r.value.tried < 40) { expect(r.value.tried).toBe(++last); expect(r.value.note.length).toBeGreaterThan(5); r = run.next(); } const best = !r.done && r.value.best, end = run.next(true); expect(end.done).toBe(true); expect((end.value as Found).tried).toBe(40); expect((end.value as Found).best[0].x).toEqual((best as { x: X }).x); });
  it("copes with one variable, a fixed one, no limits and no goals", () => { const f = search({ vars: [n("a", -3, 5), n("still", 2, 2), { id: "only", pick: ["this"] }], goals: less, budget: 60, try: (x) => ({ goals: [(+x.a - 1.234) ** 2], limits: [] }) }); expect(f.best[0].x.a).toBeCloseTo(1.234, 3); expect(f.best[0].x.still).toBe(2); const any = search({ vars: [n("a"), n("b")], goals: [], limits: ["spot"], budget: 60, try: (x) => ({ goals: [], limits: [Math.hypot(+x.a - 0.5, +x.b - 0.5) - 0.1] }) }); expect(any.ok).toBeGreaterThan(0); expect(any.best[0].ok).toBe(true); });
  it("carries on when designs can't be built, even most of them", () => { const small: Job = { vars: [n("a"), n("b"), n("c")], goals: less, budget: 300, try: (x) => (Math.hypot(+x.a - 0.7, +x.b - 0.7, +x.c - 0.3) < 0.2 ? { goals: [+x.a], limits: [] } : null) }, f = search(small); expect(f.unbuilt).toBeGreaterThan(100); expect(f.best[0].goals[0]).toBeLessThan(0.51); const none = search({ ...small, budget: 60, try: () => { throw new Error("No such motor."); } }); expect(none).toMatchObject({ best: [], front: [], blockers: [], tried: 60, ok: 0, unbuilt: 60, trouble: "No such motor." }); }, SLOW);
  it("says so when a variable has nothing to choose from", () => { expect(() => search({ vars: [{ id: "motor", pick: [] }], goals: less, budget: 60, try: () => null })).toThrow("motor has nothing to choose from."); });
});
