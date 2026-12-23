// The material library: is every number there with a page behind it, inside the range its family can have, and does everything built on it only ever name real materials?
// Set PAGES to a list of addresses somebody really opened (JSON, keyed by address) to have every link held against it.
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { GROUPS, IDS, MATERIALS, SOURCES, RULES, TOOLS, HAZARDS, dollars, find, groups, isMaterial, left, material, own, rows, shelf, short, source, sourcesOf, type GroupId, type MaterialId, type Num, type Prop } from "../src/bench/materials";
import { MAINS, nuOf } from "../src/bench/materials/main";
import { limits, type Strong } from "../src/bench/materials/rules";
import { fits, inBench, sample, type Need } from "../src/bench/materials/pick";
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
const ODD: { [K in MaterialId]?: { rho?: [number, number]; e?: [number, number] } } = { pvcfoam: { rho: [450, 800] /* blown full of bubbles */ }, shockcord: { e: [0.0003, 0.01] /* mostly rubber */ }, sheeted: { e: [0.2, 3] /* foam with balsa skins */ }, wadding: { rho: [5, 60] /* mostly air */ } };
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
    for (const m of ALL) sourcesOf(m).forEach((s) => used.add(s)); const urls = Object.values(SOURCES).map(([, u]) => u); expect(new Set(urls).size, "the same page twice").toBe(urls.length);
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
