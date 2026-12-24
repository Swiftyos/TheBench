// Doors, lids, drawers, wall fixings and brackets, each hung on a plain box in many sizes and materials: nothing shares space with anything, and everything that opens goes all the way without hitting something. PICS=folder draws each one shut and open. ONLY=regex.
import { mkdirSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered, travels } from "../src/bench/lab/clash";
import { assemble } from "../src/bench/machine/model";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import type { Engine } from "../src/bench/sim/engine";
import { bracket, door, drawer, lid, onWall } from "../src/bench/things/any/doors";
import { Table, type Idea, type Vec } from "../src/bench/things/any/way";
import { design } from "../src/bench/things/free";
import { tidy, type Of, type Said } from "../src/bench/things/pieces";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }); const { PICS, ONLY } = process.env; if (PICS) mkdirSync(PICS, { recursive: true });
type Try = { name: string; W: Vec; of: Of; parts: Partial<Said>[]; set: (t: Table) => void; more?: Partial<Idea>; /** How many joints it should have. */ joints?: number };
const piece = (name: string, o: Partial<Said> = {}): Partial<Said> => ({ name, guess: true, ...o }), put0 = (t: Table, i = 0) => { const p = t.pieces[i], z = t.size(p); t.put(p, { at: [0, 0, z[2] / 2], size: z, on: [] }); return p; };
function make(x: Try, open = 0) {
  const w = tidy(x.parts.map((p): Said => ({ shape: "board", of: x.of, wide: x.W[1], deep: x.W[0], tall: x.W[2], ...p } as Said))), idea: Idea = { name: x.name, ask: x.name, thing: x.name, works: "", way: "case", of: x.of, W: x.W, where: "desk", parts: [], ...x.more };
  const { m, l } = design({ ...w, set: (again) => { const t = new Table(idea, w.pieces.map((p) => ({ ...p, size: [...p.size] as Vec })), again); x.set(t); return t.done(); } }, { color: "#e9e2cc", accent: "#ff501d", label: "" }, { name: x.name }); if (open) for (const j of m.links) if (j.joint === "hinge" || j.joint === "slide") j.q = j.lo + (j.hi - j.lo) * open; return { m, l, b: assemble(k, e, m) };
}
const S = (deep: number, wide: number, tall: number): Vec => [deep, wide, tall];
const DOORS: Try[] = ([["cabinet", S(300, 450, 700), "wood"], ["tall cupboard", S(400, 500, 1800), "plywood"], ["toy house", S(120, 160, 200), "cardboard"], ["printed box", S(50, 80, 110), "printed plastic"], ["steel locker", S(450, 350, 900), "steel"], ["tiny box", S(20, 25, 30), "wood"]] as [string, Vec, Of][]).map(([name, W, of]) => ({ name: `door on a ${name}`, W, of, joints: 1, parts: [piece("body", { shape: "box" }), piece("door", { on: "body", side: "front" })], set: (t) => { const b = put0(t); door(t, { door: t.pieces[1], to: b }); } }));
const MORE: Try[] = [
  { name: "two doors with handles", W: S(350, 900, 750), of: "wood", joints: 2, parts: [piece("body", { shape: "box" }), piece("doors", { count: 2, on: "body", side: "front" }), piece("handles", { count: 2, on: "doors", side: "front", shape: "handle", of: "steel", deep: 25, wide: 12, tall: 120 })], set: (t) => { const b = put0(t); door(t, { door: t.pieces[1], to: b }); } },
  { name: "door set in its opening", W: S(250, 400, 600), of: "wood", joints: 1, parts: [piece("body", { shape: "tray", deep: 400, wide: 400, tall: 600 }), piece("door", { on: "body", side: "front" })], set: (t) => { const p = t.pieces[0]; t.turnInto(p, "box"); t.put(p, { at: [0, 0, 300], size: [250, 400, 600], on: [] }); door(t, { door: t.pieces[1], to: p, at: [131, 0, 300], size: [12, 300, 480] }); } },
  { name: "flap that drops", W: S(200, 500, 300), of: "plywood", joints: 1, parts: [piece("body", { shape: "box" }), piece("flap", { on: "body", side: "front" })], set: (t) => { const b = put0(t); door(t, { door: t.pieces[1], to: b, edge: "bottom" }); } },
  { name: "hatch that lifts", W: S(200, 500, 300), of: "plywood", joints: 1, parts: [piece("body", { shape: "box" }), piece("hatch", { on: "body", side: "front" })], set: (t) => { const b = put0(t); door(t, { door: t.pieces[1], to: b, edge: "top" }); } },
  { name: "side door", W: S(150, 160, 260), of: "wood", joints: 1, parts: [piece("body", { shape: "box" }), piece("clean-out door", { on: "body", side: "left" })], set: (t) => { const b = put0(t); door(t, { door: t.pieces[1], to: b, on: "left", edge: "back" }); } },
];
const LIDS: Try[] = ([["blanket chest", S(480, 1000, 450), "wood"], ["trinket box", S(90, 140, 70), "wood"], ["shoe box", S(200, 320, 120), "cardboard"], ["big steel trunk", S(450, 800, 400), "steel"], ["printed box", S(60, 90, 40), "printed plastic"]] as [string, Vec, Of][]).flatMap(([name, W, of]) => (["back", "none"] as const).map((hinge): Try => ({ name: `${name}, ${hinge === "none" ? "lid lifts off" : "hinged lid"}`, W, of, joints: hinge === "none" ? 0 : 1, parts: [piece("body", { shape: "box" }), piece("lid", { on: "body", side: "top" })], set: (t) => { const b = put0(t); lid(t, { lid: t.pieces[1], box: b, hinge }); } })));
const ROUND: Try[] = [["jar", S(90, 90, 120), "clay", "cup"], ["biscuit tin", S(200, 200, 90), "wood", "bowl"], ["pipe pot", S(60, 60, 150), "PVC pipe", "tube"]].map(([name, W, of, shape]) => ({ name: `round lid on a ${name}`, W: W as Vec, of: of as Of, joints: 0, parts: [piece("body", { shape: shape as Said["shape"] }), piece("lid", { on: "body", side: "top" })], set: (t) => { const b = put0(t); lid(t, { lid: t.pieces[1], box: b }); } }));
const REST: Try[] = [
  ...([[S(450, 500, 160), 1], [S(450, 500, 480), 3], [S(120, 600, 80), 4], [S(100, 120, 60), 1]] as [Vec, number][]).map(([W, n]): Try => ({ name: `${n} drawer${n > 1 ? "s" : ""} in ${W.join(" by ")}`, W, of: "wood", joints: n, parts: [piece("side", { count: 2, on: "", side: "ground" }), piece("drawer", { count: n, on: "side", side: "between" })], set: (t) => { const [a, p] = t.pieces, T = 18; t.put(a, ...[1, -1].map((s) => ({ at: [0, s * (W[1] / 2 - T / 2), W[2] / 2] as Vec, size: [W[0], T, W[2]] as Vec, on: [] }))); const shelf = t.add({ name: "Bottom", shape: "board", does: "", why: "to stand them on" }); t.put(shelf, { at: [0, 0, 3], size: [W[0], W[1] - 2 * T, 6], on: [a] }); drawer(t, { drawer: p, on: [a], inside: { lo: [-W[0] / 2 + 6, -W[1] / 2 + T, 6], hi: [W[0] / 2, W[1] / 2 - T, W[2]] } }); } })),
  ...([[S(12, 300, 200), 0], [S(300, 800, 700), 40], [S(20, 90, 60), 0]] as [Vec, number][]).map(([W, kg]): Try => ({ name: `on a wall, ${W.join(" by ")}`, W, of: "wood", parts: [piece("board", { shape: W[0] > 100 ? "box" : "board" })], set: (t) => { const p = put0(t); onWall(t, { piece: p, kg }); } })),
  ...([[S(250, 900, 18), 25, "wood"], [S(120, 300, 9), 3, "plywood"], [S(300, 1800, 27), 60, "wood"], [S(150, 500, 6), 4, "glass"]] as [Vec, number, Of][]).map(([W, kg, of]): Try => ({ name: `shelf on brackets, ${W.join(" by ")} ${of}`, W, of, parts: [piece("shelf")], set: (t) => { const p = t.pieces[0]; t.put(p, { at: [0, 0, 500], size: W, on: [] }); bracket(t, { shelf: p, kg }); } })),
];
describe("things that open", () => {
  for (const x of [...DOORS, ...MORE, ...LIDS, ...ROUND, ...REST].filter((q) => !ONLY || new RegExp(ONLY, "i").test(q.name))) it(x.name, () => {
    const { m, l, b } = make(x), names = (h: { a: number; b: number }) => `${m.items[h.a].name} and ${m.items[h.b].name}`; if (PICS) { const f = `${PICS}/${x.name.replace(/[^a-z0-9]+/gi, "-")}`; writeFileSync(`${f}-0.png`, png(shoot(b, { from: FROM.corner, w: 420, h: 420 } as Parameters<typeof shoot>[1]))); if (l.motions.length) writeFileSync(`${f}-1.png`, png(shoot(make(x, 0.8).b, { from: FROM.corner, w: 420, h: 420 } as Parameters<typeof shoot>[1]))); console.log(`${x.name}: ${m.items.map((i) => i.name).filter((n, i, a) => a.indexOf(n) === i).join(", ")} | ${l.fixed.join("; ")}`); }
    expect(crowded(k, b).filter((c) => c.mm3 > 6).map((c) => `${names(c)} share ${Math.round(c.mm3)} mm³`)).toEqual([]); expect(shattered(k, b).map((s) => m.items[s.i].name)).toEqual([]); if (x.joints !== undefined) expect(l.motions.length).toBe(x.joints);
    const { still, joints } = travels(k, b); expect(still.map((h) => `${names(h)} share ${Math.round(h.mm3)} mm³ shut`)).toEqual([]); expect(joints.flatMap((j) => j.hits.map((h) => `${j.name}: ${names(h)} at ${m.links[j.joint].joint === "hinge" ? `${Math.round((h.q * 180) / Math.PI)}°` : `${Math.round(h.q * 1000)} mm`}`))).toEqual([]);
  }, 120000);
});
