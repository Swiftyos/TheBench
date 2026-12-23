// The material library: is every number there with a page behind it, inside the range its family can have, and does everything built on it only ever name real materials?
// Set PAGES to a list of addresses somebody really opened (JSON, keyed by address) to have every link held against it.
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { GROUPS, IDS, MATERIALS, SOURCES, RULES, TOOLS, HAZARDS, dollars, find, groups, isMaterial, left, material, own, rows, shelf, short, source, sourcesOf, type GroupId, type MaterialId, type Num, type Prop } from "../src/bench/materials";
import { MAINS, nuOf } from "../src/bench/materials/main";
import { limits, type Strong } from "../src/bench/materials/rules";
import { fits, inBench, sample, standIn, type Need } from "../src/bench/materials/pick";
import { choose, water } from "../src/bench/materials/choose";
import { family } from "../src/bench/materials/jobs";
import { READY } from "../src/bench/materials/ready";
import { asked, real, reals, shopping, type Given, type Real } from "../src/bench/materials/real";
import { OF, SHAPES, type Of, type Shape } from "../src/bench/things/pieces";
import { MOST, askMaterial, readMaterial, shortlist } from "../src/bench/materials/ask";
import { needsFor } from "../src/bench/materials/needs";
import { SHED, canMake, flip, loadTools, storeTools, toolCost } from "../src/bench/materials/workshop";
import { START, TOOL_IDS, type ToolId } from "../src/bench/materials/tools";
import { basket, stock } from "../src/bench/materials/buy";
import { holes, nailHolds, screwHolds } from "../src/bench/materials/holes";
import { JOBS, usual } from "../src/bench/materials/usual";
import { swatch } from "../src/bench/materials/swatch";
import { STUFF } from "../src/bench/machine/stuff";
import { THINGS } from "../src/bench/things"; import { settle } from "../src/bench/machine/family"; import { assemble, type Built } from "../src/bench/machine/model"; import { tools } from "./machineKit";

/** Not quite one of the family, so they get their own ranges. */
const ODD: { [K in MaterialId]?: { rho?: [number, number]; e?: [number, number] } } = { pvcfoam: { rho: [450, 800] /* blown full of bubbles */ }, shockcord: { e: [0.0003, 0.01] /* mostly rubber */ }, sheeted: { e: [0.2, 3] /* foam with balsa skins */ }, wadding: { rho: [5, 60] /* mostly air */ }, yarn: { e: [0.000005, 0.01] /* knitted: its loops straighten long before the wool stretches */ } };
const ALL = IDS.map((id) => MATERIALS[id]), STRONG = ["gives", "pulled", "bent", "squeezed"] as const, FOOD = ["bread", "mixture", "food"];
/** What a family can be at all, from textbooks and not from our own table: [least, most]. A number outside is a slip of the unit or the decimal point. Density kg/m³, stiffness GPa, strength MPa, heat °C. */
const SANE: Record<GroupId, { rho: [number, number]; e: [number, number]; strong: [number, number]; hot: [number, number] }> = {
  print: { rho: [300, 1500], e: [0.005, 12], strong: [3, 160], hot: [33, 220] }, timber: { rho: [90, 1050], e: [2, 22], strong: [8, 160], hot: [40, 120] }, board: { rho: [100, 1300], e: [0.002, 14], strong: [0.2, 110], hot: [40, 130] },
  metal: { rho: [2600, 8100], e: [65, 215], strong: [60, 3200], hot: [60, 900] }, softmetal: { rho: [4400, 11400], e: [14, 135], strong: [8, 1100], hot: [40, 450] }, plastic: { rho: [850, 2350], e: [0.15, 30], strong: [8, 520], hot: [40, 270] },
  fibre: { rho: [400, 8050], e: [0.001, 250], strong: [5, 3500], hot: [40, 260] }, foam: { rho: [8, 400], e: [0.00001, 0.2], strong: [0.001, 8], hot: [40, 130] }, rubber: { rho: [500, 1600], e: [0.0001, 0.1], strong: [0.3, 40], hot: [40, 260] },
  cloth: { rho: [40, 1500], e: [0.0005, 25], strong: [0.3, 1200], hot: [40, 220] }, leather: { rho: [100, 1500], e: [0.0005, 15], strong: [0.3, 1100], hot: [40, 200] }, paper: { rho: [60, 1400], e: [0.05, 14], strong: [0.3, 130], hot: [40, 200] },
  clay: { rho: [400, 2700], e: [0.4, 85], strong: [0.2, 180], hot: [40, 1700] }, stone: { rho: [1300, 3000], e: [5, 80], strong: [1, 260], hot: [40, 600] }, cast: { rho: [800, 1500], e: [0.005, 6], strong: [0.2, 100], hot: [30, 260] },
};

describe("every entry", () => {
  it("covers what the Bench builds with, food and dough aside", () => { expect(Object.keys(STUFF).filter((id) => !isMaterial(id))).toEqual(FOOD); expect(IDS.length).toBeGreaterThanOrEqual(120); expect(groups.flatMap((g) => g.list).length).toBe(IDS.length); expect(new Set(ALL.map((m) => m.name)).size).toBe(IDS.length); });
  it.each(IDS)("%s has a grade, a size, a way to work it, a joint and its dangers", (id) => {
    const m = MATERIALS[id]; for (const k of ["name", "what", "grade", "words"] as const) expect(m[k]?.trim(), k).toBeTruthy(); expect([m.uk, m.eu, m.us].some(Boolean), "what shops call it").toBe(true);
    expect(m.sizes.length, "sizes").toBeGreaterThan(0); expect(m.ways.length, "ways").toBeGreaterThan(0); expect(m.joins.length, "joins").toBeGreaterThan(0); expect(m.danger.length + m.hazards.length, "safety").toBeGreaterThan(0); expect(m.outdoors[1] && m.food[1], "outdoors and food").toBeTruthy();
    for (const h of m.hazards) expect(HAZARDS[h], h).toBeDefined(); for (const w of m.ways) for (const any of w.need) for (const t of any) expect(TOOLS[t], t).toBeDefined();
  });
  it.each(IDS)("%s says where its four main numbers come from, or that there isn't one", (id) => {
    const m = MATERIALS[id], strong = STRONG.filter((k) => m[k]);
    for (const k of ["rho", "e", "hot"] as const) { const r = m[k]; if (!r) expect(m.gaps.includes(k) || !!m.num[k]?.length, `${k} is missing and nothing says so`).toBe(true); else { expect(Number.isFinite(r[0])).toBe(true); if (r[1] === "n") expect(r[3], `${k} is ours, so it says why`).toBeTruthy(); else if (r[1] !== "w") expect(source(r[2])?.url, k).toMatch(/^https?:\/\//); } }
    if (!strong.length) expect(m.gaps.some((g) => (STRONG as readonly string[]).includes(g)) || m.limit.day === null || !!m.day, "no strength and nothing says so").toBe(true);
    for (const k of strong) { const r = m[k]!; if (r[1] === "n") expect(r[3], `${k} is ours, so it says why`).toBeTruthy(); else if (r[1] !== "w") expect(source(r[2])?.url, k).toMatch(/^https?:\/\//); }
  });
  it.each(IDS)("%s has numbers its family can have", (id) => {
    const m = MATERIALS[id], S = { ...SANE[m.in], ...ODD[id] }, inside = (what: string, v: number | undefined, [lo, hi]: [number, number]) => { if (v !== undefined) { expect(v, `${what} ${v}`).toBeGreaterThanOrEqual(lo); expect(v, `${what} ${v}`).toBeLessThanOrEqual(hi); } };
    inside("density", m.rho[0], S.rho); inside("stiffness", m.e?.[0], S.e); for (const k of STRONG) inside(k, m[k]?.[0], S.strong); inside("heat", m.hot?.[0], S.hot); inside("sideways", nuOf(m), [0, 0.49]); if (m.cost) inside("dollars a kilo", m.cost[0], [0.02, 1500]);
    if (m.gives && m.pulled) expect(m.gives[0], "it gives before it breaks").toBeLessThanOrEqual(m.pulled[0]);
  });
});

describe("working limits", () => {
  it("follow the family's rule, or say why not", () => {
    for (const m of ALL) { const s: Strong = Object.fromEntries(STRONG.flatMap((k) => (m[k] ? [[k, m[k]![0]]] : []))), r = RULES[m.rule], day = r.day(s), long = r.long(s);
      if (m.day) expect.soft(m.day[3], `${m.id} has its own limit, so it says how`).toBeTruthy(); else if (Number.isFinite(day)) expect.soft(m.limit.day! / day, `${m.id} by day`).toBeCloseTo(1, 2); else expect.soft(m.limit.day, `${m.id} has nothing to go on`).toBeNull();
      if (m.long) expect.soft(m.long[3], `${m.id} has its own standing limit, so it says how`).toBeTruthy(); else if (Number.isFinite(long) && long > 0 && m.limit.long !== m.limit.day) expect.soft(m.limit.long! / long, `${m.id} for good`).toBeCloseTo(1, 2);
      const breaks = Math.min(...STRONG.flatMap((k) => (m[k] ? [m[k]![0]] : []))); if (m.limit.day !== null && Number.isFinite(breaks) && m.rule !== "squash") expect.soft(m.limit.day, `${m.id} may carry less than breaks it`).toBeLessThan(breaks); if (m.limit.day !== null && m.limit.long !== null && m.rule !== "spring") expect.soft(m.limit.long, `${m.id} carries no more for good than for a day`).toBeLessThanOrEqual(m.limit.day);
    }
    for (const [id, r] of Object.entries(RULES)) { expect(r.says.length, id).toBeGreaterThan(30); if (r.sure === "ours") expect(r.says, `${id} is our own rule and says so`).toMatch(/our choice|we use|Worked out by us|No printed|It sags in time/); else expect(r.from.length, id).toBeGreaterThan(0); }
  });
  it("match sums done by hand from the printed strengths", () => {
    const at = (id: MaterialId) => MATERIALS[id].limit; // the printed strengths: S235 gives at 235 MPa and breaks at 360, 6082-T6 at 240 and 290, C16 bends at 16, birch ply at 33.2 the weaker way, PLA pulls at 39
    expect(at("steel").day).toBeCloseTo(235 / 1.67, 0); expect(at("al").day).toBeCloseTo(Math.min(240 / 1.67, 290 / 2), 0); expect(at("ply").day! / ((33.2 * 0.8) / 1.2 / 1.5)).toBeCloseTo(1, 2); expect(at("softwood").day! / ((16 * 0.65) / 1.3 / 1.5)).toBeCloseTo(1, 2); expect(at("pla")).toEqual({ day: 16, long: 1.3 }); expect(at("petg")).toEqual({ day: 14, long: 3.4 });
    expect(limits({ rule: "glass", bent: [45, "l", ""] as never }).day).toBeCloseTo((45 * 0.45 * 0.8) / 1.8 / 1.5, 1); expect(limits({ rule: "none" })).toEqual({ day: null, long: null });
  });
  it("shrink as it warms, and never grow", () => { for (const id of IDS) { let was = 1; expect.soft(left(id, 20), id).toBe(1); for (let c = 20; c <= 700; c += 10) { const now = left(id, c); expect(now, `${id} at ${c}`).toBeLessThanOrEqual(was + 1e-9); expect(now).toBeGreaterThanOrEqual(0); was = now; } } expect(left("pla", 54)).toBeCloseTo(0.2, 2); expect(left("pla", 60)).toBe(0); expect(left("steel", 300)).toBeCloseTo(0.52, 2); for (const id of ["oak", "ply"] as const) expect([30, 45, 60, 70].map((c) => left(id, c)), "wood in the warm, from the handbook's table").toEqual([1, 0.8, 0.7, 0]); });
  it("give the Bench the same row it always had, in SI", () => {
    for (const id of Object.keys(STUFF).filter(isMaterial)) { const s = short(id); for (const k of ["name", "color", "how"] as const) expect(s[k], `${id} ${k}`).toBeTruthy(); for (const k of ["rho", "e", "nu", "ok", "hot", "cost"] as const) expect(Number.isFinite(s[k]), `${id} ${k}`).toBe(true); expect(s.how, id).toBe(STUFF[id as keyof typeof STUFF].how); expect(s.ok, id).toBeGreaterThan(100); expect(s.e, id).toBeGreaterThan(1000); if (s.steady !== undefined) expect(s.steady, id).toBeLessThanOrEqual(s.ok); }
    for (const id of ["soywax", "greycard"] as const) expect(() => short(id), `${id} has no figure, so nothing is made up`).toThrow(/^Nobody prints/);
  });
  it("load a shelf the way a textbook does", () => { const m = MATERIALS.oak, r = shelf(m, { span: 800, deep: 250, thick: 20, kg: 20 }), own = 0.8 * 0.25 * 0.02 * m.rho[0], F = (20 + own) * 9.81; expect(r.mpa).toBeCloseTo((F * 800) / 8 / ((250 * 400) / 6), 6); expect(r.sag).toBeCloseTo((5 * F * 800 ** 3) / (384 * m.e![0] * 1000 * ((250 * 8000) / 12)), 6); expect(r.used).toBeCloseTo(r.mpa / m.limit.day!, 6); });
});

describe("links", () => {
  const used = new Set<string>(); const all: [string, Num][] = ALL.flatMap((m) => Object.values(m.num).flatMap((l) => l.map((r): [string, Num] => [m.id, r])));
  it("go to a page, once each, and every number that isn't ours has one", () => {
    for (const m of ALL) sourcesOf(m).forEach((s) => used.add(s)); for (const x of Object.values(READY)) for (const s of x.sizes) used.add(s[5]); const urls = Object.values(SOURCES).map(([, u]) => u); expect(new Set(urls).size, "the same page twice").toBe(urls.length);
    for (const [id, [title, url]] of Object.entries(SOURCES)) { expect.soft(title.trim(), id).toBeTruthy(); expect.soft(title, `${id} is named by its address`).not.toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/); expect.soft(url, id).toMatch(/^https?:\/\/[^/ ]+\/[^ ]+/); expect.soft(url, id).not.toMatch(/\/\/(www\.)?(example\.(com|org)|localhost|google\.[a-z.]+\/search|bing\.com|duckduckgo)/); } // a bare front page is what a remembered link looks like
    for (const [id, r] of all) if (!["w", "n"].includes(r[1])) expect.soft(r[2] && r[2] in SOURCES, `${id} ${r[0]} ${r[3] ?? ""}`).toBeTruthy(); for (const m of ALL) for (const s of m.sizes) if (s.price !== undefined) expect.soft(s.from && s.month && s.buys && s.cur, `${m.id} ${s.size}`).toBeTruthy();
  });
  it("stand behind every figure in a way of working, and a tool's second page is one we have", () => { // no page, no figure: what's left is plain advice
    for (const m of ALL) { const l = sourcesOf(m); for (const w of m.ways) { const says = [w.with, ...Object.values(w.set ?? {}), w.exact, w.small, w.bend, w.wrong].filter(Boolean).join(" "); if (/\d/.test(says)) expect.soft([w.from, ...(w.also ?? [])].some((s) => s && l.includes(s)), `${m.id} ${w.name ?? w.way}: ${says.slice(0, 90)}`).toBe(true); for (const s of w.also ?? []) expect.soft(s in SOURCES, `${m.id} ${w.way}`).toBe(true); } }
    for (const [id, x] of Object.entries(TOOLS) as [string, { from: string; also?: string }][]) for (const s of [x.from, x.also]) if (s !== undefined) expect.soft(s in SOURCES, id).toBe(true);
  });
  it("on a card take in its dangers' pages too", () => { for (const m of ALL) { const l = sourcesOf(m); for (const h of m.hazards) for (const s of HAZARDS[h].from) expect.soft(l.includes(s), `${m.id} ${h}`).toBe(true); } });
  it("in our own words are pages we have", () => { for (const m of ALL) for (const [, k] of own(m).join(" ").matchAll(/\{([^}]*)\}/g)) expect.soft(k in SOURCES, `${m.id} {${k}}`).toBe(true); });
  it.skipIf(!process.env.PAGES || !existsSync(process.env.PAGES))("were all opened by somebody", () => { const plain = (u: string) => decodeURI(u.split("#")[0]).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").toLowerCase(), read = new Set(Object.keys(JSON.parse(readFileSync(process.env.PAGES!, "utf8"))).map(plain)); expect(Object.values(SOURCES).map(([, u]) => u).filter((u) => !read.has(plain(u)))).toEqual([]); });
});

describe("finding one", () => {
  it("knows what people call things", () => { const first = (w: string) => find(w).slice(0, 4).map((m) => m.id); for (const [say, want] of [["perspex", "acrylic"], ["birch plywood", "ply"], ["mdf", "mdf"], ["2x4", "c24"], ["bungee", "shockcord"], ["carbon fibre", "carbon"], ["stainless", "stainless"], ["PLA", "pla"], ["plexiglass", "acrylic"], ["brown paper", "kraftpaper"]] as const) expect.soft(first(say), say).toContain(want); expect(find("zzxqv")).toEqual([]); });
  it("knows what common things are made of", () => { for (const [, l] of JOBS) for (const id of l.split(" ")) expect.soft(isMaterial(id), id).toBe(true); const top = (w: string) => find(w)[0]?.id; for (const [say, want] of [["bird box", "cedar"], ["a chopping board", "maple"], ["raised bed", "softwood"], ["oak table", "oak"], ["box section", "boxsteel"], ["spring steel", "springsteel"], ["bag strap", "webbing"], ["o-ring", "nitrilerubber"], ["soap", "soap"], ["mirror", "mirror"]] as const) expect.soft(top(say), say).toBe(want);
    expect(usual("a strap for a heavy bag")).toEqual(usual("strap")); expect(usual("the wing of a glider")[0]).toBe("balsa"); expect(usual("something nobody has made")).toEqual([]); for (const m of find("see through")) expect(m.in, m.id).not.toBe("print"); });
  it("puts what such a thing is usually made of first, but only if it can do the job", () => { expect(shortlist("a hook", { load: 20, always: true, outdoors: true })[0].id).toBe("steel"); const hot = shortlist("a bracket", { heat: 100, load: 15 }).map((f) => f.id); expect(hot).toContain("steel"); expect(hot).not.toContain("al"); expect(hot).not.toContain("petg"); });
  it("knows what they want it to do", () => { const clear = find("see through"); expect(clear.length).toBeGreaterThan(4); expect(clear.every((m) => m.clear)).toBe(true); for (const m of find("floats")) expect(m.rho[0]).toBeLessThan(1000); });
  const cases: [string, Need, (id: MaterialId) => boolean][] = [["outdoors", { outdoors: true, load: 2 }, (id) => MATERIALS[id].outdoors[0] !== "no" && MATERIALS[id].limit.day! >= 2], ["clear", { clear: true }, (id) => !!MATERIALS[id].clear], ["hot", { heat: 120, load: 5 }, (id) => (MATERIALS[id].hot?.[0] ?? 0) >= 120 && MATERIALS[id].limit.day! * left(id, 120) >= 5], ["past where wood and aluminium stop", { heat: 85, load: 2 }, (id) => (MATERIALS[id].hot?.[0] ?? 0) >= 85], ["food", { food: true }, (id) => MATERIALS[id].food[0] !== "no"], ["printed", { process: "print" }, (id) => MATERIALS[id].ways.some((w) => w.way === "print")], ["for good", { load: 3, always: true }, (id) => MATERIALS[id].limit.long! >= 3]];
  it.each(cases)("only offers what can do the job: %s", (_n, need, ok) => { const l = fits(need); expect(l.length).toBeGreaterThan(1); for (const f of l) { expect(ok(f.id), f.id).toBe(true); expect(f.why, f.id).toMatch(/\S{2}/); expect(f.why, f.id).not.toMatch(/undefined|NaN|null|Infinity/); } expect(l.map((f) => f.score)).toEqual([...l.map((f) => f.score)].sort((a, b) => b - a)); });
  it("won't hang a shelf on PLA in a warm room", () => { expect(fits({ load: 1, always: true, heat: 30, process: "print" }).some((f) => f.id === "pla")).toBe(false); expect(sample(MATERIALS.pla, true).kg!).toBeLessThan(sample(MATERIALS.pla).kg! / 8); });
});

describe("the question for a small model", () => {
  it("can only be answered with a real one, from at most eight", () => {
    const need: Need = { outdoors: true, load: 1 }, what = "a hook for a plant pot", q = askMaterial(what, need)!, ids = shortlist(what, need).map((f) => f.id), text = JSON.stringify(q.schema), offered = [...text.matchAll(/"([a-z0-9]+)"/g)].map((m) => m[1]).filter(isMaterial);
    expect(ids.length).toBeLessThanOrEqual(MOST); expect(ids.length).toBeGreaterThan(1); expect(new Set(offered)).toEqual(new Set(ids)); const lines = q.messages[0].content.split("\n").filter((l: string) => l.startsWith("- ")).map((l: string) => l.replace(/^- \w+: /, "")); expect(new Set(lines).size, "no two read alike").toBe(ids.length); for (const f of shortlist(what, need)) expect(f.why, f.id).toMatch(/\.$/);
    expect(readMaterial({ pick: "unobtainium" }, what, need)).toBe(ids[0]); expect(readMaterial({ pick: ids[1] }, what, need)).toBe(ids[1]); expect(ids.every(inBench) || ids.every(isMaterial)).toBe(true);
  });
  it("isn't asked when code has already settled it", () => { expect(askMaterial("a window for a kiln", { clear: true, heat: 1500 })).toBeNull(); });
});

describe("a workshop", () => {
  it("is kept, and starts with hand tools, a drill and a printer", () => { let kept: string | null = null; const store = { getItem: () => kept, setItem: (_k: string, v: string) => { kept = v; } }; expect(new Set(loadTools(store))).toEqual(new Set(START)); expect(START).toContain("drill"); expect(START).toContain("printer"); const more = flip(START, "jigsaw"); expect(storeTools(more, store)).toBe(true); expect(loadTools(store)).toContain("jigsaw"); kept = "{broken"; expect(new Set(loadTools(store))).toEqual(new Set(START)); expect(SHED).toMatch(/^palware\.bench/); });
  it("answers yes, buy or borrow, or send it out", () => { expect(canMake("pla", "print", START).can).toBe("yes"); expect(canMake("pla", "print", START.filter((t) => t !== "printer")).can).not.toBe("yes"); expect(["buy", "send"]).toContain(canMake("steel", "weld", START).can); expect(canMake("steel", "print", START).can).toBe("no"); for (const id of IDS) for (const p of ["print", "cut", "saw", "turn", "weld", "sew", "fold", "cast", "shape", "knit"] as const) { const c = canMake(id, p, START); expect(c.why, `${id} ${p}`).toMatch(/\.$/); expect(c.why, `${id} ${p}`).not.toMatch(/undefined|NaN/); expect(Number.isFinite(c.cost)).toBe(true); } });
  it("prices every tool", () => { expect(TOOL_IDS.length).toBeGreaterThanOrEqual(60); for (const t of TOOL_IDS) { expect(toolCost(t), t).toBeGreaterThan(0.5); expect(TOOLS[t].from in SOURCES, t).toBe(true); expect(TOOLS[t].does, t).toBeTruthy(); } });
});

describe("shopping", () => {
  it("buys whole pieces, not kilos", () => {
    const b = basket({ boards: [{ mat: "ply", t: 12, L: 1200, W: 600 }, { mat: "ply", t: 12, L: 1200, W: 600 }, { mat: "ply", t: 12, L: 1200, W: 500 }], sticks: [{ mat: "pine", section: "38 × 89 mm", cuts: [{ long: 2000 }, { long: 2000 }, { long: 900 }] }] });
    const ply = b.list.find((l) => l.mat === "ply")!, stud = b.list.find((l) => l.mat === "pine")!; expect(ply.sure).toBe("shop"); expect(ply.n * ply.each).toBeCloseTo(ply.cost, 6); expect(stud.n, "three cuts that can't share a 2.4 m length").toBe(3); expect(b.total).toBeCloseTo(b.list.reduce((s, l) => s + l.cost, 0), 6); expect(stock("ply", 12).length).toBeGreaterThan(0); expect(dollars(100, "GBP")).toBeCloseTo(127.86, 2);
  });
});

it("says how many spools or bags a design takes", () => { const n = (mat: string, how: string, kg: number) => needsFor({ m: { items: [{ type: "part", name: "Part", how, mat }], extras: [], comps: [], packs: [] }, bulk: [{ kg }] } as unknown as Pick<Built, "m" | "bulk">).stock[0]; expect(n("petg", "print", 1.2).packs).toBe(2); expect(n("petg", "print", 0.9).packs).toBe(1); expect(n("petg", "print", 0.95).packs, "a tenth goes on waste").toBe(2); expect(n("ply", "cut", 9).packs, "sheets aren't counted by weight").toBeUndefined(); expect(n("concrete", "cast", 100).packs).toBe(6); });
  it("doesn't sell bags of mix for blocks that come ready made", () => { const s = needsFor({ m: { items: [{ type: "block", name: "Concrete block", how: "cast", mat: "concrete" }, { type: "base", name: "Base", how: "cast", mat: "concrete" }], extras: [], comps: [], packs: [] }, bulk: [{ kg: 2000 }, { kg: 100 }] } as unknown as Pick<Built, "m" | "bulk">).stock[0]; expect(s.packs).toBe(6); expect(s.blocks).toBe(true); expect(s.kg).toBe(2100); });

describe("holes, bolts and rivets", () => {
  const cells = (id: MaterialId, table: string) => holes(MATERIALS[id]).find((t) => t.id === table)?.rows.map((r) => r.cells) ?? [], mm = (c: string) => Number.parseFloat(c);
  it("match the Wood Handbook's own sums", () => { // specific gravity 0.42, dry: 1,910 N for a 4 mm screw and 440 N for a 2.87 mm nail, 25 mm deep
    expect(screwHolds(0.42 * 1120, 4, 25)).toBeCloseTo(1909.5, 0); expect(nailHolds(0.42 * 1120, 2.87, 25) / 444).toBeCloseTo(1, 2); });
  it("have a page behind every row, and as many answers as headings", () => { for (const m of ALL) for (const t of holes(m)) { expect.soft(t.rows.length, `${m.id} ${t.id}`).toBeGreaterThan(0); for (const r of t.rows) { expect.soft(r.cells.length, `${m.id} ${t.id}`).toBe(t.head.length); expect.soft(r.cells[0].length, `${m.id} ${t.id}`).toBeGreaterThan(0); expect.soft([...r.from, ...t.from].length, `${m.id} ${t.id}`).toBeGreaterThan(0); for (const s of [...r.from, ...t.from]) expect.soft(s in SOURCES, `${m.id} ${s}`).toBe(true); } } });
  it("fit the screw and the thread", () => { for (const [screw, soft, hard, through] of cells("pine", "screwpilot").map((r) => r.map(mm))) { expect(soft).toBeLessThan(hard); expect(hard).toBeLessThan(screw); expect(through).toBeGreaterThan(screw); } for (const [size, pitch, drill] of cells("steel", "tapdrill").map((r) => [Number(r[0].slice(1)), mm(r[1]), mm(r[2])])) expect(Math.abs(size - pitch - drill)).toBeLessThan(0.1); });
  it("offer only what that material can take", () => {
    expect(cells("tinplate", "solder").some((r) => /silver/.test(r[0]))).toBe(false); expect(cells("silversteel", "solder").every((r) => /silver/.test(r[0]))).toBe(true); // silver solder strips the tin
    expect(cells("coppertube", "solder").some((r) => /tin-lead/.test(r[0]))).toBe(false); expect(cells("pewter", "solder")).toEqual([]); // no lead in drinking water, and nothing that melts the pot
    expect(cells("steel", "bolttorque").length).toBe(7); expect(cells("al", "bolttorque")).toEqual([]); for (const m of ALL) if (["foam", "rubber", "stone", "clay", "paper"].includes(m.in)) expect(holes(m), m.id).toEqual([]); });
});

// ---- a material for one piece ----
type Piece = Parameters<typeof choose>[0]; const piece = (does: string, shape: Shape, size: Piece["size"], more: Partial<Piece> = {}): Piece => ({ does, shape, size, tools: START, ...more }), PLAIN = /^[A-Z0-9][^!?—]*\.$/, one = (t: string) => t.replace(/(\d)\.(\d)/g, "$1$2").split(". ").length === 1;
/** What people who make things would accept first for it. There's no one right answer, so it's a list. */
const EVERYDAY: [Piece, string][] = [
  [piece("shelf: holds books up", "board", [800, 200, 18], { load: 25, always: true }), "pine c24 ply softply oak beech ash tulipwood douglas larch"], [piece("leg: holds the table up", "rod", [40, 40, 700], { load: 40 }), "pine c24 oak beech ash maple softwood boxsteel"], [piece("seat: you sit on it", "board", [350, 350, 25]), "ply oak pine beech ash"],
  [piece("window: lets you see inside", "board", [300, 3, 200]), "acrylic acrylicx poly petgsheet glass"], [piece("lantern pane: the candle shines through it", "board", [100, 3, 150], { hot: 105, seeThrough: true }), "glass toughglass"], [piece("side of the bird box", "board", [15, 150, 250], { outside: true }), "larch cedar oak marineply ply"],
  [piece("garden table leg", "block", [70, 70, 700], { outside: true, load: 30 }), "softwood larch oak cedar"], [piece("cup: holds coffee", "cup", [80, 80, 100], { hot: 85, food: true }), "clay porcelain earthenware"], [piece("chopping board", "board", [350, 250, 20], { food: true, wet: true }), "beech oak maple hdpe"], [piece("plant pot", "cup", [150, 150, 150], { wet: true }), "petg clay earthenware concrete"],
  [piece("fire box: holds the burning wood", "box", [300, 300, 400]), "steel firebrick insulbrick"], [piece("heat sink: gets rid of heat", "block", [60, 60, 20], { hot: 70 }), "al copper al1050"], [piece("axle: carries the wheel", "rod", [120, 8, 8], { load: 5 }), "steel silversteel stainless"], [piece("gear: turns the drum", "disc", [60, 60, 8]), "pom pa6bar petg pa nylon"],
  [piece("foot pad: stops it slipping", "disc", [25, 25, 5], { soft: true }), "rubber tpu neoprene nitrilerubber siliconesheet naturalrubber"], [piece("gasket: keeps the water in", "ring", [60, 60, 3], { soft: true, wet: true }), "rubber nitrilerubber neoprene siliconesheet naturalrubber"], [piece("strap: goes over the shoulder", "cord", [900, 30, 2], { load: 8 }), "webbing leather"], [piece("rope: holds the swing up", "cord", [12, 12, 2500], { load: 100, outside: true }), "nylonrope pesrope paracord"],
  [piece("cushion for the chair", "cushion", [400, 400, 50]), "sofafoam pefoam wadding"], [piece("spring: pushes the pin back up", "spring", [8, 8, 30]), "pianowire springsteel"], [piece("knife blade: cuts bread", "board", [200, 2, 30]), "springsteel silversteel"], [piece("wing: lifts the glider", "board", [900, 150, 12]), "balsa xps eppblock sheeted foamcard"],
  [piece("lamp shade: diffuses the light", "tube", [200, 200, 220]), "paper card cotton linen washipaper petfilm"], [piece("birthday card", "sheet", [150, 1, 210]), "card paper kraftpaper"], [piece("mask: worn on the face", "dome", [180, 100, 240]), "mache felt leather eva card"], [piece("ball for a dog", "ball", [65, 65, 65]), "tpu tpusoft silicone naturalrubber"], [piece("hook: hang a coat on it", "hook", [20, 50, 80], { load: 5 }), "steel al stainless petg"],
];
/** Any size a shape could have, always the same ones for the same seed. */
function dealer(seed: number) {
  const next = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, from = <T,>(l: readonly T[]) => l[Math.floor(next() * l.length)], about = (lo: number, hi: number) => Math.round(lo * (hi / lo) ** next());
  const size = (s: Shape): [number, number, number] => { const a = about(20, 900), b = about(Math.max(5, a / 5), a), t = Math.max(1, about(1, 40)); switch (s) { case "board": case "tray": case "frame": return s === "tray" ? [a, b, about(10, 80)] : from([[a, b, t], [a, t, b], [t, a, b]] as [number, number, number][]); case "rod": case "tube": { const d = about(3, 60); return from([[d, d, a], [a, d, d], [d, a, d]] as [number, number, number][]); } case "cord": { const d = about(1, 14); return [d, d, Math.max(50, a * 3)]; } case "sheet": return [a, b, 1]; case "disc": case "wheel": case "ring": return [a, a, t]; case "ball": return [a, a, a]; default: return [a, b, about(15, 500)]; } };
  return { next, from, about, size };
}
const MADE = (Object.keys(SHAPES) as Shape[]).filter((s) => !["hole", "slot", "bought"].includes(s)), WORDS = (Object.keys(OF) as Of[]).filter((w) => OF[w]);
describe("choosing for one piece", () => {
  it.each(EVERYDAY)("picks what a maker would", (p, ok) => { const c = choose(p); expect(ok.split(" "), `${p.does}: ${c.best.map((b) => b.id).join(", ")}`).toContain(c.best[0]?.id); });
  it("never treats a bird box against rot, or sells a felt cup", () => { expect(choose(piece("side of the bird box", "board", [15, 150, 250], { outside: true })).best.map((b) => b.id)).not.toContain("softwood"); for (const b of choose(piece("cup: holds coffee", "cup", [80, 80, 100], { hot: 85, food: true })).best) expect(["cloth", "leather", "paper"]).not.toContain(b.m.in); });
  it("keeps to what was asked, whatever is asked", () => {
    const d = dealer(7); for (let i = 0; i < 260; i++) {
      const shape = d.from(MADE), size = d.size(shape), p = piece(d.from(["shelf", "side", "cover", "leg", "bracket", "holder: keeps it in place", "arm", "panel", "part"]), shape, size, { ...(d.next() < 0.5 ? { load: d.about(1, 60) } : {}), ...(d.next() < 0.3 ? { outside: true } : {}), ...(d.next() < 0.2 ? { wet: true } : {}), ...(d.next() < 0.2 ? { hot: d.about(40, 400) } : {}), ...(d.next() < 0.15 ? { food: true } : {}), ...(d.next() < 0.15 ? { seeThrough: true } : {}), ...(d.next() < 0.3 ? { budget: d.about(2, 80) } : {}), ...(d.next() < 0.4 ? { of: d.from(WORDS) } : {}) }), was = JSON.stringify(p), c = choose(p), who = `${shape} ${size.join("×")} ${JSON.stringify({ ...p, tools: 0 })}`;
      expect(JSON.stringify(p), who).toBe(was); expect(choose(p), who).toEqual(c); expect(c.best.length, who).toBeLessThanOrEqual(3); expect(new Set(c.best.map((b) => b.id)).size, who).toBe(c.best.length); if (!c.best.length) expect.soft(c.none, who).toMatch(PLAIN);
      for (const b of c.best) {
        const at = `${who}: ${b.id}`; expect.soft(b.why, at).toMatch(PLAIN); expect.soft(b.why, at).not.toMatch(/undefined|NaN|\bnull\b/); expect.soft(one(b.why), `${at}: ${b.why}`).toBe(true); if (b.over) expect.soft(b.over.why, at).toMatch(PLAIN); expect.soft(b.thick, at).toBeGreaterThan(0); expect.soft(b.kg, at).toBeGreaterThan(0); expect.soft(["yes", "buy", "send"], at).toContain(b.can.can);
        if (p.load !== undefined && b.used !== null) expect.soft(b.used, at).toBeLessThanOrEqual(1); if (p.outside) expect.soft(b.m.outdoors[0], at).not.toBe("no"); if (p.food) expect.soft(b.m.food[0], at).not.toBe("no"); if (p.wet) expect.soft(water(b.m), at).not.toBe("no"); if (p.seeThrough) expect.soft(b.m.clear, at).toBe(true); if (p.budget !== undefined && b.cost !== null) expect.soft(b.cost, at).toBeLessThanOrEqual(p.budget * 1.0001); if (p.of) expect.soft(family(p.of)!.ids, at).toContain(b.id);
      }
    }
  }, 60_000);
});
describe("a real material for a piece of a design", () => {
  const given = (name: string, does: string, shape: Shape, of: Of, size: [deep: number, wide: number, tall: number], n = 1): Given => ({ name, does, shape, of, size, moves: "fixed", n }), cents = (r: Real | undefined | null) => r?.buy?.cost ?? Infinity;
  it("keeps the word: wood is some wood, whatever would do better", () => {
    const d = dealer(11); for (const of of WORDS) for (const shape of MADE) { const [w, dp, t] = d.size(shape), g = given(d.from(["side", "base", "arm", "cover", "bit"]), "", shape, of, [dp, w, t], d.from([1, 1, 2, 4])), was = JSON.stringify(g), r = real(g)!, who = `${of} ${shape} ${dp}×${w}×${t}: ${r?.id}`; expect(r, who).toBeTruthy(); expect(JSON.stringify(g)).toBe(was); expect(real({ ...g }), who).toBe(r);
      expect.soft(family(of)!.ids, who).toContain(r.id); expect.soft(Object.hasOwn(STUFF, r.mat), who).toBe(true); expect.soft(r.kg, who).toBeGreaterThan(0); expect.soft(r.thick, who).toBeGreaterThan(0); expect.soft(r.why, who).toMatch(PLAIN); if (r.but) expect.soft(r.but, who).toMatch(PLAIN); for (const t of r.mind) expect.soft(t, who).toMatch(/[.!]$/); if (r.can.can !== "no") { expect.soft(r.cut, who).toBeTruthy(); if (r.cost !== null) expect.soft(r.buy, who).toBeTruthy(); }
      for (const x of [r, r.instead]) if (x?.buy) { expect.soft(x.buy.cost, who).toBeGreaterThan(0); expect.soft(x.buy.cost, who).toBeCloseTo(x.buy.n * x.buy.each, 6); if (x.buy.from) expect.soft(x.buy.from in SOURCES, who).toBe(true); } if (r.instead) { expect.soft(!!r.instead.ready || !!r.instead.shape || !family(of)!.ids.includes(r.instead.id), `${who} instead ${r.instead.id}`).toBe(true); expect.soft(r.instead.instead, who).toBeUndefined(); } }
  }, 60_000);
  it("buys a sheet for a lampshade, not a block of steel", () => { const r = real(given("shade", "throws the light down", "cone", "steel", [173, 173, 120]))!; expect(r.mat).toBe("steel"); expect(Math.min(cents(r), cents(r.instead))).toBeLessThan(30); expect(r.thick).toBeLessThan(2); expect(r.cut).toMatch(/^sheet /); });
  it("knows what can't be made at home, and what a shop sells instead", () => { for (const [shape, of, size, name] of [["dome", "steel", [200, 200, 90], /steel bowl/], ["ball", "glass", [200, 200, 200], /globe/], ["bowl", "clay", [160, 160, 70], /stoneware bowl/i], ["wheel", "rubber", [38, 200, 200], /wheel/i]] as const) { const r = real(given("body", "", shape, of, [...size]))!; expect(r.instead?.ready, `${of} ${shape}`).toBeDefined(); expect(r.instead!.name).toMatch(name); expect(r.instead!.buy!.from in SOURCES).toBe(true); expect(cents(r.instead)).toBeGreaterThan(1); } });
  it("bends a hoop from a strip, and leaves a bearing solid", () => { for (const [name, does, of, size] of [["hoop", "holds the planks tight", "steel", [283, 283, 9]], ["rim", "wraps around the top edge", "aluminium", [126, 131, 8]], ["catch ring", "soaks up drops as they fall", "brass", [154, 154, 22]], ["neck band", "goes around the neck", "steel", [126, 124, 40]]] as const) { const r = real(given(name, does, "ring", of, [...size]))!; expect(r.shape, name).toBe("tube"); expect(r.thick, name).toBeLessThanOrEqual(3); expect(r.cut, name).toMatch(/bent to shape$/); expect(cents(r), name).toBeLessThan(10); expect(r.but, name).toBeUndefined(); } expect(real(given("bushing", "guides the shaft, which slides through it", "ring", "steel", [60, 60, 13]))!.shape).toBeUndefined(); });
  it("folds a box from card, saws a wooden cup square, and finds a tin", () => {
    const face = real(given("face plate", "makes the spooky grin", "board", "cardboard", [54, 314, 202]))!; expect(face.shape).toBe("box"); expect(face.but).toMatch(/folded up as a box/); expect(face.thick).toBeLessThan(10); const cup = real(given("body", "holds it all", "cup", "wood", [238, 238, 420]))!; expect(cup.instead?.shape).toBe("tray"); expect(cup.instead!.can.can).toBe("yes"); expect(family("wood")!.ids).toContain(cup.instead!.id);
    const tin = real(given("tin body", "carries the heat", "cup", "steel", [90, 90, 150]))!; expect(tin.instead?.name).toMatch(/tin with a lid/i); expect(tin.instead!.mat).toBe("steel"); expect(cents(tin.instead)).toBeLessThan(15); expect(["cottoncord", "rope", "cotton", "yarn"]).toContain(real(given("wick", "draws up the wax", "cord", "rope", [3, 3, 120]))!.id); });
  it("knows house brick, though the designer's own list may not", () => { const wall = real(given("wall", "holds the grill up", "block", "brick" as Of, [215, 900, 650]))!; expect(wall.mat).toBe("brick"); expect(wall.buy!.what).toMatch(/^7\d bricks/); expect(real(given("fire pit", "holds the fire", "box", "brick" as Of, [600, 800, 700]))!.id).toBe("firebrick"); });
  it("prints a whole design in one plastic", () => { const list = [given("case", "holds the electronics", "box", "printed plastic", [165, 195, 81]), given("post", "holds the top up", "rod", "printed plastic", [12, 12, 81]), given("base", "sits on the desk", "board", "wood", [200, 200, 18])], ids = (l: (Real | null)[]) => new Set(l.filter((x) => x?.m.in === "print").map((x) => x!.id)); expect(ids(list.map((p) => real(p))).size, "one at a time").toBe(2); expect(ids(reals(list.map((p) => [p]))).size, "all at once").toBe(1); expect(reals(list.map((p) => [p]))[2]).toBe(real(list[2])); });
  it("takes the load it's given, and says so when it has to be thicker", () => { const thin = real(given("shelf", "holds the books up", "board", "wood", [200, 1600, 12]), { kg: 60, always: true })!; expect(thin.thick).toBeGreaterThan(24); expect(thin.but).toMatch(/make it/); expect(thin.used!).toBeLessThanOrEqual(1); const same = real(given("shelf", "holds the books up", "board", "wood", [200, 600, 18]), { kg: 15 })!; expect(same.but).toBeUndefined(); });
  it("has nothing to say about holes, soil and motors", () => { expect(real(given("hole", "", "hole", "wood", [8, 8, 8]))).toBeNull(); expect(real(given("soil", "", "block", "soil", [80, 80, 80]))).toBeNull(); expect(real(given("motor", "", "bought", "electronics", [30, 30, 30]))).toBeNull(); expect(real({ ...given("phone", "", "board", "glass", [8, 70, 150]), own: true })).toBeNull(); });
  it("turns the sizes round: theirs runs front to back first", () => { expect(asked(given("a", "", "board", "wood", [200, 800, 18])).size).toEqual([800, 200, 18]); });
  it("shares sheets, bars and packs across a design", () => {
    const side = (n: number) => real(given("side", "", "board", "plywood", [300, 400, 12], n))!, few = shopping([side(1), side(2), null]), many = shopping([side(6), side(6)]); expect(few.list.length).toBe(1); expect(few.total, "three offcuts").toBeCloseTo(cents(side(3)), 6); expect(many.list.length).toBe(1); expect(many.list[0].n, "twelve sides out of one sheet").toBe(1); expect(many.total).toBeCloseTo(cents(side(6)), 6);
    const wheels = shopping([2, 2].map((n, i) => { const r = real(given(`wheel ${i}`, "", "wheel", "rubber", [38, 200, 200], n))!; return r.instead ?? r; })); expect(wheels.list.length).toBe(1); expect(wheels.list[0].what).toMatch(/^4 wheels with/); expect(wheels.total).toBeCloseTo(4 * wheels.list[0].each, 9); });
  it("buys the last bit as an offcut, not as another whole sheet", () => { const t = MATERIALS.ply.sizes.find((x) => x.mm && x.mm[0] > 2000 && x.price && x.mm[2] === 18)!, [L, W] = t.mm!, boards = [{ mat: "ply", t: 18, L: L / 2, W: W - 5 }, { mat: "ply", t: 18, L: L / 2, W: W - 5 }, { mat: "ply", t: 18, L: 300, W: 300 }], whole = basket({ boards }).list[0], bits = basket({ boards }, true).list[0]; expect(whole.n).toBe(2); expect(bits.what).toMatch(/^One .*, and an offcut a sixth that size$/); expect(bits.cost).toBeCloseTo((whole.each * 7) / 6, 6); expect(bits).not.toHaveProperty("end"); expect(whole).not.toHaveProperty("end"); });
  it("draws a material that has no row of its own as something weaker, or hardly stronger", () => { for (const id of IDS) { const to = standIn(id); if (!to) continue; expect(Object.hasOwn(STUFF, to), id).toBe(true); if (to === id || MATERIALS[id].in === "foam") continue; const own = (() => { try { return short(id).ok; } catch { return null; } })(); if (own) expect.soft(STUFF[to].ok / own, `${id} drawn as ${to}`).toBeLessThanOrEqual(1.25); } });
  it("has a page, a price and a size behind everything ready made", () => { for (const [k, x] of Object.entries(READY)) { expect(isMaterial(x.of), k).toBe(true); expect(x.sizes.length, k).toBeGreaterThan(0); for (const s of x.shapes) expect(MADE, k).toContain(s); for (const [across, tall, price, n, kg, from] of x.sizes) { expect(from in SOURCES, k).toBe(true); for (const v of [across, tall, price, n]) expect(v, k).toBeGreaterThan(0); expect(kg, k).toBeGreaterThanOrEqual(0); } } });
  it("agrees with the table the Bench builds from", () => { for (const id of Object.keys(STUFF).filter(isMaterial)) expect(STUFF[id as keyof typeof STUFF], id).toEqual(short(id)); });
});

describe("what can hurt you", () => {
  const says = (tools: ToolId[], extra?: string) => needsFor({ m: { items: ["Shelf", "Back"].map((name) => ({ type: "panel", name, how: "cut", mat: "ply" })), extras: extra ? [{ name: extra, qty: 1, price: 1, why: "" }] : [], comps: [], packs: [] }, bulk: [{ kg: 2 }, { kg: 2 }] } as unknown as Pick<Built, "m" | "bulk">, tools).steps.flatMap((s) => s.watch.map((w) => w.id));
  it("a powered saw's blade, but not a hand saw's", () => { for (const id of ["circularsaw", "tablesaw", "jigsaw"] as const) expect(says([id]), id).toContain("sawblade"); expect(says(["handsaw"])).not.toContain("sawblade"); });
  it("the mains, when something in the design plugs into the wall", () => { for (const x of ["12 V 5.0 A plug-in supply, 60 W, sealed and approved", "Electric hotplate, 1 kW", "Hanging cord set, ready wired, E27, with switch and plug"]) expect(says(START.slice(), x), x).toContain("mains"); for (const x of [undefined, "Dowel plug, 10 mm", "Wall screws, 4 × 40 mm, with plugs", "USB lead, 1.5 m"]) expect(says(START.slice(), x), x).not.toContain("mains"); });
});

describe("a finished design", () => {
  let k: any, e: any; beforeAll(async () => { ({ k, e } = await tools()); });
  const made = (id: string): Built => { const t = THINGS.find((x) => x.id === id)!, r = t.ready[0], m = t.build(settle(t, r.set), r.look!, e); m.name = t.name; return assemble(k, e, m); };
  it.each(["stand", "planter", "bag", "wax"])("%s gets its tools, settings, small things and safety gear, step by step", (id) => {
    const n = needsFor(made(id)), text = JSON.stringify(n); expect(n.steps.length).toBeGreaterThan(0); expect(n.stock.length).toBeGreaterThan(0); expect(text).not.toMatch(/undefined|NaN|"price":null/); for (const s of n.steps) { expect(s.name).toBeTruthy(); for (const t of [...s.tools, ...s.wear]) { expect(TOOLS[t.id], t.id).toBeDefined(); expect(t.have).toBe(START.includes(t.id)); } for (const x of s.settings) expect(isMaterial(x.id)).toBe(true); } for (const v of Object.values(n.cost)) expect(v).toBeGreaterThanOrEqual(0);
  });
});

it("draws every swatch", () => { for (const id of IDS) { const px = swatch(id, 24, 24); expect(px.length, id).toBe(24 * 24 * 4); let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2]; expect(sum, id).toBeGreaterThan(0); } });
it("says never or don't in every warning, so none can be read as advice", () => { for (const m of ALL) for (const t of m.never) expect.soft(t, m.id).toMatch(/^(Never|Don't) /); for (const z of Object.values(HAZARDS)) expect.soft(z.never).toMatch(/^(Never|Don't|Do not|No )/); });
it("is written in plain words", () => {
  const odd = /undefined|NaN|\bnull\b|\[object|—|!(?=\s|$)|\p{Extended_Pictographic}/u, says: [string, string][] = ALL.flatMap((m) => [m.name, m.what, m.grade, m.small ?? "", m.outdoors[1], m.food[1], ...m.joins, ...m.wont, ...m.finish, ...m.danger, ...m.never, ...m.sizes.flatMap((s) => [s.form, s.size, s.buys ?? ""]), ...m.ways.flatMap((w) => [w.with, w.wrong ?? "", w.exact ?? "", ...Object.values(w.set ?? {})])].map((t): [string, string] => [m.id, t]));
  for (const [id, t] of says) expect.soft(odd.exec(t.replace(/[°™®©]/g, "")) === null, `${id}: ${t.slice(0, 120)}`).toBe(true); expect(rows(material("pla")!, "rho" as Prop)[0][0]).toBe(1240); expect(MAINS.pla.name).toBe("PLA"); expect(Object.keys(GROUPS).length).toBe(15);
});
