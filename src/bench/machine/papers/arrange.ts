// The sheets that show the whole machine: general arrangement, exploded view with the parts list, and one sheet for each step of putting it together.
import { add, type Vec } from "../../sim/engine";
import type { Shape } from "../../geometry";
import { restPoint, type Item } from "../model";
import { explode } from "./explode";
import { clip, figure, label, mm, type Box2, NEIGHBOUR, open, Page, SCALES, SPACE, THIN, TITLE, wide, type Drawing, type Head, type Point, type Setup } from "./page";
import { doesOf, FRONT, ISO, itself, project, SIDE, sizes, tallOf, TOP, wideOf, type Part, type Scene, type View } from "./scene";
import { see, type Body, type Picture } from "./see";
import { scatter } from "./touch";

/** Smallest outline worth printing, and how close two lines may run, in millimetres of paper. */
const LEAST = 0.7, NEAR = 0.3;
export const pictorial = (s: Scene): View => { void s; return ISO; };
const shown = (n: number) => { const k = Math.abs(n) >= 100 ? 1 : Math.abs(n) >= 10 ? 10 : 100; return Math.round(n * k) / k; };

export function arrangement(s: Scene, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">): Drawing {
  const { b } = s, { m } = b, all = s.bodies, { round } = itself(s), [L, W, H] = round.hi.map((v, k) => v - round.lo[k]), gap = 22, own = (id: number) => !!m.items[id].own, extra = sizes(s), com = b.com.map((v) => v * 1000) as Vec;
  // Sizes and weight are the machine's own. A rider or a wall is drawn round it to show the fit.
  const { lo, hi, kg, loaded, swamped } = itself(s), weight = (kg: number) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${shown(kg)} kg`), whole = (v: View): Box2 => { const p = project(v, lo), q = project(v, hi); return { x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1]) }; };
  const near = (v: number) => mm(Math.abs(v) < 1000 ? Math.abs(v) : Math.round(Math.abs(v))), figures: [string, string][] = [["Mass", weight(kg)], ...(loaded ? [["Mass with everything drawn", weight(b.kg)] as [string, string]] : []), ...(swamped ? [] : [[loaded ? "Centre of mass of all that" : "Centre of mass", `${near(hi[0] - com[0])} ${com[0] > hi[0] ? "ahead of" : "from"} the front, ${near(com[2] - lo[2])} ${com[2] < lo[2] ? "below it" : "up"}`] as [string, string]]), ...extra.map((z): [string, string] => [z.what, `${mm(z.value)} mm`]), ...m.facts.map((f): [string, string] => [label(f.label), figure(f.value, f.unit, shown)])], deep = 5 * (figures.length + 1);
  // Biggest standard scale at which the three views fit with room left for a picture.
  const fits = (k: number) => { const w = (W + L) * k + gap, t = (L + H) * k + gap, low = 24 + t; return 46 + w < 398 && (46 + w < 226 ? low + 20 < 280 : low + 20 < 222) && (46 + W * k + 20 + 130 < 404 || low + 100 < 222); }, k = SCALES.find(fits) ?? 0.001, /* Only ever flown in the simulator, so it has no parts list to point to. */ study = !!m.only;
  const [front, side, top] = [FRONT, SIDE, TOP].map((v) => see(all, v, { least: LEAST / k, cross: s.cross() })), { s: p, done } = open(set, { ...h, id: "arrangement", ...(study ? { title: "Three views", type: "Study drawing", material: "Not settled", tolerances: "None: not for making", about: "All of it from three sides, with a picture and the main sizes." } : { title: "General arrangement", type: "Assembly drawing", about: "All of it from three sides, with a picture, the main sizes and a number for each part you can see." }), scale: k });
  const fw = Math.max(wideOf(front.box), wideOf(top.box)) * k, fh = tallOf(front.box) * k, sw = wideOf(side.box) * k, th = tallOf(top.box) * k, tall = th + gap + fh + 26, floor = 46 + fw + gap + sw > 226 ? 222 : tall + deep < 250 ? 280 - deep : 282, y0 = Math.max(26, 18 + (floor - 18 - tall) / 2 + 8), fx = 46 + fw / 2, fy = y0 + th + gap + fh / 2, sx = 46 + fw + gap + sw / 2, look = { near: NEAR, neighbour: own };
  const F = p.show(front, fx, fy, k, look), S = p.show(side, sx, fy, k, look), T = p.show(top, fx, y0 + th / 2, k, look), on = { front: [F, FRONT, front], side: [S, SIDE, side], top: [T, TOP, top] } as const;
  // Discs the rotors sweep, and the balance point.
  for (const r of m.rotors) { const at = restPoint(b, r.link, r.at), c = T(...project(TOP, at)), rr = r.prop.d * 500 * k; if (Math.abs(r.axis[2]) > 0.7 && rr > 1) { p.add(`<circle cx="${c[0].toFixed(2)}" cy="${c[1].toFixed(2)}" r="${rr.toFixed(2)}" fill="none" stroke="#000" stroke-width="${THIN}" stroke-dasharray="${NEIGHBOUR}"/>`); p.take({ x0: c[0] - rr, x1: c[0] + rr, y0: c[1] - rr, y1: c[1] + rr }); } }
  if (!swamped) for (const [map, v] of [on.side, on.top]) p.mass(...map(...project(v, com)));
  // Overall sizes sit furthest out, the ones that matter for how it stands or flies sit inside them.
  const sized = (name: keyof typeof on, way: "h" | "v") => extra.filter((q) => q.on === name && q.way === way).map((z) => ({ a: on[name][0](...project(on[name][1], z.a)), b: on[name][0](...project(on[name][1], z.b)), s: `(${mm(z.value)})` }));
  for (const name of ["front", "side"] as const) { const [map, v, l] = on[name], low = map(0, l.box.y0)[1], inner = sized(name, "h"), w = whole(v); p.stack("h", [...inner, { a: map(w.x0, w.y0), b: map(w.x1, w.y0), s: `(${mm(wideOf(w))})` }], low + 9, 8); p.take({ x0: map(l.box.x0, 0)[0], x1: map(l.box.x1, 0)[0], y0: low, y1: low + 12 + 8 * inner.length }); }
  { const w = whole(FRONT); p.stack("v", [{ a: F(w.x0, w.y0), b: F(w.x0, w.y1), s: `(${mm(tallOf(w))})` }], F(front.box.x0, 0)[0] - 9, -8); }
  p.stack("h", sized("top", "h"), T(0, top.box.y1)[1] - 7, -8); p.stack("v", sized("top", "v"), T(top.box.x0, 0)[0] - 8, -8);
  // The main figures go in the corner, then the picture gets the biggest space left, with balloons for the parts that show best.
  // As wide as its longest line where there's room.
  const lines = figures.map(([a, c]) => [a, c]), full = Page.size(["Main figures", ""], lines).w; for (const w of [full, 130, 100, 84]) { if (w > full) continue; const at = p.clear(w, deep, [26, 284 - deep]); if (!at) continue; const right = Math.min(Math.max(...lines.map((r) => wide(r[1], 2.5))), w * 0.62); p.table(at[0], at[1], ["Main figures", ""], lines.map(([a, c]) => [clip(a, 2.5, w - right - 5.5), clip(c, 2.5, right + 0.1)]), { width: w, flex: 0 }); p.take({ x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + deep }); break; }
  picture(p, s, all, pictorial(s), [300, 24], { most: study ? 0 : 14, label: "Pictorial view, not to scale", least: 0.7 });
  p.jot([...(study ? ["A study, to look at and to fly in the simulator. Not for making.", "Sizes come from the sums, in millimetres."] : ["Sizes in brackets follow from the parts and are for reference.", "Bought parts are drawn to nominal size."]), ...(swamped ? [] : [`The quartered disc marks the centre of mass${loaded ? " of everything drawn" : ""}.`]), ...(study ? [] : ["Item numbers are those of the parts list."]), ...(m.rotors.some((r) => Math.abs(r.axis[2]) > 0.7) ? ["Chain circles are the discs the propellers sweep."] : []), ...([front, side, top].some((l) => l.seen.some((x) => own(x.id))) ? ["Things drawn with a chain line are already yours. They are there to show the fit."] : [])], [236, 200]);
  return done();
}
/** Steps of a fifth or so, for pictures nobody measures. */
const EASY = [4, 3.2, 2.5, 2, 1.6, 1.25, 1, 0.8, 0.63, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.125, 0.1, 0.08, 0.063, 0.05, 0.04, 0.032, 0.025, 0.02, 0.016, 0.0125, 0.01];
/** A picture in the biggest clear space, with a numbered balloon for each kind of part in view. */
function picture(p: Page, s: Scene, bodies: Body[], v: View, from: Point, o: { most: number; label: string; heavy?: (id: number) => boolean; only?: Set<number>; room?: typeof SPACE; /** Parts have been moved, so they no longer run into each other. */ apart?: boolean; /** Smallest patch worth a number, mm of paper. Keeps out things glimpsed through a slot. */ least?: number; /** The lines, if they've been worked out before. */ look?: Picture }) {
  const l = o.look ?? see(bodies, v, { least: 0.5, cross: o.apart ? undefined : s.cross() }), w = wideOf(l.box), t = tallOf(l.box), spots = l.spots(), best = new Map<number, { no: number; at: Point; room: number }>(); for (const [id, q] of spots) { const part = s.of[id]; if (!part || (o.only && !o.only.has(part.no))) continue; const had = best.get(part.no); if (!had || q.room > had.room) best.set(part.no, { no: part.no, at: [q.x, q.y], room: q.room }); }
  const list = [...best.values()].sort((a, c) => c.room - a.room).slice(0, o.most), r = list.length > 28 ? 4 : 5, side = Math.ceil(list.length / 2) * (r * 2 + (r < 5 ? 1.1 : 1.6)), spot = p.biggest(EASY.map((k) => ({ w: w * k + (r + 5) * 4 - 2, h: Math.max(t * k, side) + 11, k })), from, o.room); if (!spot) return null;
  const at = p.settle({ x0: spot.at[0], y0: spot.at[1], x1: spot.at[0] + spot.w, y1: spot.at[1] + spot.h }, o.room), cx = at[0] + spot.w / 2, low = at[1] + spot.h - 9, map = p.show(l, cx, (at[1] + low) / 2, spot.k, { near: NEAR, neighbour: (id) => !!s.b.m.items[id].own, heavy: o.heavy }), area = p.frameOf(l, map), said = list.filter((q) => q.room * spot.k > (o.least ?? 0.12));
  p.balloons(said.map((q) => ({ no: q.no, p: map(...q.at) })), area, { y0: at[1], y1: low, r }); p.text(cx, at[1] + spot.h - 2, o.label, 3.5, { at: "middle" }); p.take({ x0: at[0], y0: at[1], x1: at[0] + spot.w, y1: at[1] + spot.h });
  return { map, look: l, said: new Set(said.map((q) => q.no)) };
}
/** How each kind of thing is come by, in the parts list. */
const HOW: Record<Item["how"], string> = { buy: "Buy", print: "Print", cut: "Cut", saw: "Saw", turn: "Turn", weld: "Weld", sew: "Sew", fold: "Fold", knit: "Knit", cast: "Cast", shape: "Shape", cook: "Cook" };
/** Which sheet shows how to make a part, if there is one. */
export type Where = (no: number) => number | undefined;
/** Rows of the parts list, bottom up as ISO 7573 has it. */
/** The parts list, ready to draw `width` across. What a piece is for gets a column of its own if the design says and the names and sizes leave room. */
function listed(s: Scene, parts: Part[], where: Where, width: number, name: number, size: number, shown?: Set<number>): { head: string[]; rows: unknown[][] } {
  const called = (q: Part) => q.name + (shown && q.items.length && !shown.has(q.no) ? " *" : ""), sized = (q: Part) => (q.row ? [q.row.mat, q.row.size].filter(Boolean).join(", ") || "-" : (q.extra?.why ?? "-")), most = (f: (q: Part) => string) => Math.min(52, Math.max(...parts.map((q) => wide(f(q), 2.5)))) + 0.1, does = parts.map((q) => doesOf(s, q)), room = does.some(Boolean) ? width - 54 - most(called) - most(sized) : 0, told = room > 26; if (told) { name = most(called); size = most(sized); }
  return { head: ["Item", "Qty", "Description", ...(told ? ["What it does"] : []), "Material and size", "Supply", "Sheet"], rows: parts.map((q, i) => [q.no, q.qty, clip(called(q), 2.5, name), ...(told ? [clip(does[i] || "-", 2.5, room)] : []), clip(sized(q), 2.5, size), q.from ? `From ${q.from}` : q.row ? HOW[q.row.how] : "Buy", where(q.no) ?? "-"]) };
}
/** Parts list rows that fit above the title block beside a picture. More than that, and the list gets sheets of its own. */
export const BESIDE = 34;
/** How many times its own size a machine may get when it's pulled apart. */
const MUCH = 2.6;
export function exploded(s: Scene, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">, where: Where = () => undefined, again?: { strip: number; bodies: Body[]; look: Picture }): Drawing {
  const long = s.parts.length > BESIDE, mine = s.bodies.filter((x) => !s.b.m.items[x.id].own), bodies = again?.bodies ?? spreadOut(s, mine, pictorial(s), long ? 1.4 : 0.72), { s: p, done } = open(set, { ...h, id: "exploded", ...pulled(s), type: "Assembly drawing" });
  // A tall list would run over the centring mark on the right, so it stops short of it.
  const row = Math.min(5, 200 / (s.parts.length + 1)), top = TITLE.y - row * (s.parts.length + 1), across = top < 156 ? 174 : 180; if (!long) p.take({ x0: TITLE.x, x1: 410, y0: top - 8, y1: TITLE.y });
  const drawn = picture(p, s, bodies, pictorial(s), [24, 14], { most: 40, label: "Not to scale", apart: true, look: again?.look, room: { ...SPACE, y1: SPACE.y1 - (again?.strip ?? 0) } }), said = new Set(drawn?.said), lost = s.parts.filter((q) => q.items.length && !said.has(q.no)), found = aside(p, s, lost); for (const n of found) said.add(n);
  // Nowhere left for the parts the picture hides, so it's drawn again with a strip kept free below it.
  if (lost.length && !found.length && drawn && !again) return exploded(s, set, h, where, { strip: Math.ceil(lost.length / 6) * 19 + 10, bodies, look: drawn.look });
  if (!long) { const t = listed(s, s.parts, where, across, 72, 58, said); p.table(TITLE.x, TITLE.y, t.head, t.rows, { up: true, width: across, row, flex: 2 }); if (s.parts.some((q) => q.items.length && !said.has(q.no))) p.text(TITLE.x, top - 2.5, "* out of sight in this view."); }
  return done();
}
/** One of a set that's modelled as a single part, such as a scatter of bolts. Anything else comes back as it was. */
const oneOf = (s: Shape): Shape => scatter(s)?.reduce((a, q) => (q.triangles.length > a.triangles.length ? q : a)) ?? s;
/** Parts the main picture hides, each on its own beside its number. Returns the numbers it found room for. */
function aside(p: Page, s: Scene, parts: Part[]): number[] {
  if (!parts.length) return []; const title = "Out of sight in the main view. Each one here has its own scale.", n = parts.length, spot = p.biggest([1, 0.85, 0.7, 0.58].flatMap((k) => parts.map((_, i) => ({ k, cols: i + 1, w: Math.max((i + 1) * 40 * k, wide(title, 2.5)), h: Math.ceil(n / (i + 1)) * 22 * k + 6 })).sort((a, b) => Math.abs(Math.log(a.w / a.h / 2)) - Math.abs(Math.log(b.w / b.h / 2)))), [TITLE.x + 2, 26]); if (!spot) return [];
  const { k, cols, at } = spot, w = 40 * k, h = 22 * k; p.text(at[0], at[1] + 3, title); parts.forEach((q, i) => { const own = s.bodies[q.items[0]], body = { ...own, s: oneOf(own.s) }, l = see([body], ISO, { least: 0 }), x = at[0] + (i % cols) * w, y = at[1] + 6 + Math.floor(i / cols) * h, z = Math.min((w - 15) / wideOf(l.box), (h - 4) / tallOf(l.box)), map = p.show(l, x + 11 + (w - 13) / 2, y + h / 2, z, { near: NEAR }), dot = l.spots().get(body.id), c: Point = [x + 4.5, y + h / 2]; if (dot) { const e = map(dot.x, dot.y), d = Math.hypot(e[0] - c[0], e[1] - c[1]); p.line(...e, c[0] + ((e[0] - c[0]) / d) * 4, c[1] + ((e[1] - c[1]) / d) * 4).circle(...e, 0.6, 0, "#000"); } p.circle(...c, 4, THIN, "#fff").text(c[0], c[1] + 1.75, q.no, 3.5, { at: "middle" }); });
  p.take({ x0: at[0], y0: at[1], x1: at[0] + spot.w, y1: at[1] + spot.h }); return parts.map((q) => q.no);
}
/** What the second sheet is called. One part by itself can't be pulled apart. */
export const pulled = (s: Scene): { title: string; about: string } => (s.b.m.items.filter((i) => !i.own).length < 2 ? { title: "Parts list", about: "What it's made of, and everything else to buy." } : { title: s.parts.length > BESIDE ? "Exploded view" : "Exploded view and parts list", about: "Every part pulled apart in the order it goes together, with its number." });
/** Pulls the parts as far apart as the space allows without making the picture much smaller. `ratio` is how wide the space is for its height. */
export function spreadOut(s: Scene, mine: Body[], v: View, ratio: number): Body[] {
  const plan = explode(s), flat = mine.map((x): Box2 => { const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }, p = x.s.positions, { R } = x; for (let i = 0; i < p.length; i += 3) { const q = project(v, add(x.at, [R[0] * p[i] + R[1] * p[i + 1] + R[2] * p[i + 2], R[3] * p[i] + R[4] * p[i + 1] + R[5] * p[i + 2], R[6] * p[i] + R[7] * p[i + 1] + R[8] * p[i + 2]])); b.x0 = Math.min(b.x0, q[0]); b.x1 = Math.max(b.x1, q[0]); b.y0 = Math.min(b.y0, q[1]); b.y1 = Math.max(b.y1, q[1]); } return b; });
  const at = (tall: number, share = 1) => { const away = plan(tall); return mine.map((x) => ({ ...x, at: add(x.at, away[x.id].map((v) => v * share) as Vec) })); }, size = (l: Body[]) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; l.forEach((x, i) => { const d = project(v, [x.at[0] - mine[i].at[0], x.at[1] - mine[i].at[1], x.at[2] - mine[i].at[2]]); x0 = Math.min(x0, flat[i].x0 + d[0]); x1 = Math.max(x1, flat[i].x1 + d[0]); y0 = Math.min(y0, flat[i].y0 + d[1]); y1 = Math.max(y1, flat[i].y1 + d[1]); }); return Math.max(x1 - x0, (y1 - y0) * ratio); };
  // Boards that have to clear long screws can end up so far off that nothing can be made out. Then everything goes a shorter way, and the screws stay partly in.
  const whole = size(mine), far = size(at(1)), share = [1, 0.8, 0.64, 0.5, 0.4].find((k) => size(at(1, k)) < whole * MUCH) ?? 0.4; if (far > whole * MUCH) return at(1, share);
  const first = at(1), room = size(first); let best = first; for (const t of [1.5, 2, 2.6, 3.4]) { const l = at(t); if (size(l) > room * 1.06) break; best = l; } return best;
}
/** The parts list on its own sheets, for machines with a lot in them. The left half of the sheet holds more rows than the right, which stops at the title block. */
const LEFT = 49, RIGHT = 37;
export const listSheets = (s: Scene) => (s.parts.length > BESIDE ? Math.ceil(s.parts.length / (LEFT + RIGHT)) : 0);
export function partsList(s: Scene, set: Setup, heads: Omit<Head, "id" | "title" | "type" | "about">[], where: Where = () => undefined): Drawing[] {
  return heads.map((h, i) => { const { s: p, done } = open(set, { ...h, id: `list-${i + 1}`, title: heads.length > 1 ? `Parts list, ${i + 1} of ${heads.length}` : "Parts list", type: "Parts list", about: "Every part, how many, what it's made of and how to come by it.", flat: true }), mine = s.parts.slice(i * (LEFT + RIGHT), (i + 1) * (LEFT + RIGHT)); [[mine.slice(0, LEFT), 27, 196], [mine.slice(LEFT), 230, 173]].forEach(([l, x, w]) => { if ((l as Part[]).length) { const t = listed(s, l as Part[], where, w as number, (w as number) - 104, 58); p.table(x as number, 26, t.head, t.rows, { width: w as number, flex: 2 }); } }); return done(); });
}
export { restPoint, SPACE, TITLE };
export type { Picture };
