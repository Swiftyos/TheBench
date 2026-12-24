// How each piece of a design made from scratch gets made. It goes by the piece's shape, whatever it was drawn with: flat is sawn, round is turned, bent comes from a strip, and what curves every way is printed, carved, cast or built up.
import type { Shape } from "../../geometry";
import type { Item, Machine, Stock } from "../model";
import type { V2 } from "../solid";
import { STUFF, type Mat } from "../stuff";
import { metal } from "./coat";
import { bandOf, gistOf, hoopOf, plugOf, sliceOf, stripOf } from "./gist";
import { boundsOf } from "./outline";
import { mm } from "./page";
import { bought, cornersOf, framed, gaugeOf, layered, spinnable, STACKED } from "./part";
import { boxOf } from "./read";
import { lower } from "./scene";
import { inOne, isTimber } from "./shop";

export type Id = "" | "cutout" | "blank" | "skin" | "rod" | "turned" | "ball" | "frame" | "boards" | "layers" | "carved" | "bent" | "cast" | "clay" | "stack";
export type Way = { id: Id; /** Said after its size in the list of its step. */ more?: string; /** Its size, where the design's own words don't suit its shape. */ size?: string; /** How it's made, where the material alone would say something else. */ how?: Item["how"]; mat?: Mat; /** How long a frame's short sides are if its corners are mitred. */ other?: string };
const TIMBER = /^(pine|softwood|cedar|oak|walnut|bamboo|cork|balsa)$/, BOARD = /^(ply|mdf)$/, CARD = /^(cardboard|card)$/, METALS: Partial<Record<Mat, string>> = { steel: "steel", stainless: "stainless steel", al: "aluminium" }, called = (mat: Mat) => METALS[mat] ?? lower(STUFF[mat].name).replace(/ .*/, ""), near = (v: number) => mm(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)), last = <T>(l: T[]) => l[l.length - 1];
/** Boards this thick can be bought. Anything thicker that isn't a post is glued up. */
const THICKEST = 45, PLANK = 20, /** One layer of corrugated cardboard. */ PLY = 5;
/** How many boards on top of each other make something this thick, and how thick each one is. Nothing if it comes in one piece, as a post does. Plywood and MDF are only ever sheet, and then it's what the cutting plan buys. `over` is what gets carved or turned away. */
const layersOf = (mat: Mat, thick: number, wide: number, got?: Stock, over = 0): { n: number; t: number } | null => { const q = bought({ got }, thick); if (q.n > 1) return q; const sheet = BOARD.test(mat) || (!!got && !isTimber(got.id)), t = thick + over; if (thick <= THICKEST || (!sheet && inOne(wide + over, t))) return null; const n = (sheet && layered(mat, t)?.n) || Math.ceil(t / PLANK); return { n, t: t / n }; };
/** Nothing but straight sides, and not many of them. */
const straight = (l: V2[]) => { const c = cornersOf(l); return c.length > 2 && c.length <= 8 && c.every((q) => q.next === "line" && !(q.r && q.r > 1)); };

export function wayOf(i: Item, s: Shape, /** What the design picked for it. */ got?: Stock): Way {
  const g = gistOf(s), mat = i.mat!, [k, , l] = [0, 1, 2].sort((p, q) => g.size[p] - g.size[q]), [c, b, a] = [...g.size].sort((p, q) => p - q), about = [0, 1, 2].filter((n) => g.round[n] > 0.9).sort((p, q) => g.even[q] - g.even[p])[0] ?? -1, L = g.size[about] ?? 0, d = about < 0 ? 0 : (g.size[(about + 1) % 3] + g.size[(about + 2) % 3]) / 2, flat = g.even[k] > 0.8 && c < b * 0.6, round = `⌀${near(d)} × ${near(L)} mm`, wood = TIMBER.test(mat) || BOARD.test(mat), all = a * b * c;
  if (mat === "clay" && !/\bbricks?\b|\btiles?\b/i.test(i.name)) {
    const ring = hoopOf(g); if (ring) return { id: "clay", more: `a coil ⌀${near(ring.d)} mm rolled ${Math.round(ring.long)} mm long and bent round` }; const wall = near(Math.max(3, Math.round(g.wall)));
    if (g.vol < 0.5 * all) return about >= 0 ? { id: "clay", more: `thrown on a wheel, or built up in coils, with walls ${wall} mm thick` } : { id: "clay", more: `built up from slabs rolled ${wall} mm thick` }; return flat ? { id: "clay", more: `cut from a slab rolled ${near(c)} mm thick` } : { id: "clay", more: c > 18 ? "modelled by hand and hollowed out from underneath, to walls of about 10 mm" : "modelled by hand" };
  }
  if (mat === "card" && flat && c > 2 && c <= STACKED) return { id: "", more: "cut from corrugated cardboard", mat: "cardboard", how: "cut" };
  if (CARD.test(mat) && flat && c > STACKED) { const n = Math.max(2, Math.round(c / PLY)); return { id: "stack", more: `${n} layers`, mat: "cardboard", how: "cut" }; }
  if (!wood && !metal(mat)) return { id: "" };
  if (about >= 0 && a - c < a * 0.03) return { id: "ball", size: `⌀${near(a)} mm`, how: "turn" };
  if (about >= 0) {
    // A band on its edge is strip, bent round until its ends meet.
    const even = g.even[about] > 0.985, band = metal(mat) ? bandOf(g) : null; if (band) return { id: "bent", more: `from a strip ${near(band.w)} × ${near(bought({ got }, band.t).t)} mm, ${Math.ceil(band.long)} mm long, until its ends meet${band.flare > 0.5 ? `, with one edge hammered out until it's ${near(band.flare)} mm wider across` : ""}` };
    if (even) { if (wood && L <= THICKEST && L < d * 0.8) return { id: "cutout", more: "a round" }; if (L > d * 0.3 && (!wood || d <= 50)) return { id: "rod", size: i.size && /^[Ø⌀]/.test(i.size) ? i.size : round }; if (L > d * 8) return { id: "" }; if (metal(mat)) return c <= 12 ? { id: "cutout", more: "a round" } : { id: "blank" }; }
    const ring = metal(mat) ? hoopOf(g) : null; if (ring && ring.d <= 12) return { id: "bent", more: `from ⌀${near(ring.d)} mm ${ring.d > 4 ? "rod" : "wire"} ${Math.ceil(ring.long)} mm long` };
    // As thin as sheet all over, such as a lamp shade or a bowl. Nobody turns that out of a solid bar.
    if (metal(mat) && g.vol < 0.12 * all && g.wall < spinnable(mat)) { const plug = plugOf(s); return { id: "skin", more: `a shell of ${mm(gaugeOf(g.wall))} mm sheet${plug ? `, solid for the last ${plug} mm at one end` : ""}` }; }
    if (wood && flat && about === k && g.even[k] > 0.88 && L <= THICKEST) return { id: "cutout", more: "a round, its edges eased afterwards" }; const from = (v: number) => Math.ceil(v + 4), glued = (thick: number, over: number) => (layersOf(mat, thick, d, got, over) ? ", glued up from boards" : ""); return { id: "turned", size: round, how: "turn", more: L >= d * 0.6 ? `from ${metal(mat) ? "round bar" : `a length ${from(d)} × ${from(d)} mm${glued(d, 4)}`}` : `from a round ⌀${from(d)} mm ${metal(mat) ? `blank ${Math.ceil(L + 2)} mm thick` : `cut out of a ${L > THICKEST ? "block" : "board"} ${Math.ceil(L + 2)} mm thick${glued(L, 2)}`}` };
  }
  const mid = sliceOf(s, k, boxOf(s).lo[k] + c * 0.45), strips = wood && c <= 60 && c < b * 0.4 ? framed(mid, c) : null; if (strips) return { id: "frame", more: `two strips ${near(strips.cuts[0].long)} mm long and two ${near(strips.cuts[1].long)}, ${[...new Set(strips.cuts.map((q) => near(q.w)))].join(" and ")} mm wide`, how: "saw", other: near(strips.cuts[1].long + 2 * strips.cuts[0].w) };
  if (wood && flat && c <= THICKEST) { const up = layersOf(mat, c, b, got); if (up) return { id: "layers", more: `${up.n} layers of ${near(up.t)} mm` }; }
  if (flat && c <= (metal(mat) ? 12 : THICKEST)) return !mid.length || straight(mid[0]) ? { id: "" } : { id: "cutout" };
  if (metal(mat)) {
    // Rod bent in one plane is as thick as the whole thing, and its skin says it's round.
    const rod = g.vol / ((Math.PI / 4) * c * c), bent = stripOf(g); if (c <= 14 && Math.abs(2 * g.wall - c) < c * 0.15 && rod > Math.max(a * 1.1, c * 4)) return { id: "bent", more: `from ⌀${near(c)} mm ${c > 4 ? "rod" : "wire"} ${Math.ceil(rod)} mm long` }; if (bent && bent.t <= 12) return { id: "bent", more: `from a strip ${near(bent.w)} × ${near(bent.t)} mm, ${Math.ceil(bent.long)} mm long` }; if (g.even[l] > 0.95 && a > b * 1.5) return { id: "" }; return g.vol > 0.12 * all && i.how !== "weld" ? { id: "cast" } : { id: "" };
  }
  if (g.even[l] > 0.95 && a > b * 2.5 && b <= 150) return { id: "" }; if (g.vol < 0.35 * all) return { id: "boards" };
  // Layers are stacked the way that gives them all one outline: a wedge is cut from the side.
  const pile = [0, 1, 2].filter((n) => g.even[n] > 0.88 && g.size[n] < c * 2).sort((p, q) => g.size[p] - g.size[q])[0], even = Math.max(...g.even) > 0.88, up = layersOf(mat, pile === undefined ? c : g.size[pile], b, got, even ? 0 : 5); return even ? (up ? { id: "layers", more: `${up.n} layers of ${near(up.t)} mm` } : { id: "" }) : { id: "carved", more: up ? `from a block glued up in ${up.n} layers of ${near(up.t)} mm` : `from a block ${[a, b, c].map((v) => Math.ceil(v + 5)).join(" × ")} mm` };
}

/** What a shop has instead, for the small round things nobody needs a lathe for. */
const READY = /\b(knob|finial|foot|feet|bead|button|ball|bun|handle|pull|peg|wheel|cap|bobbin|spool|egg|acorn|weight|ferrule|collar|pin)s?\b/i;
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${last(l)}` : l[0] ?? "");
type Kind = { it: Item; n: number; w: Way };
/** A step for each way of making. `was` is what the design says about working its material, and it still goes for anything with straight sides. */
const DO: Record<Exclude<Id, "">, (l: Kind[], mat: Mat) => { title: string; text: string; tools?: string[] }> = {
  cutout: (l, mat) => ({ title: metal(mat) ? `Cut out the shaped ${called(mat)}` : "Cut out the shaped pieces", text: metal(mat) ? "Send the DXF files in the cut folder to a laser cutting service: small parts cost a few dollars each. By hand, print cut/templates.pdf at 100%, stick each outline on the sheet, saw round it with a fine blade and file back to the line." : `Print cut/templates.pdf at 100%, tape its pages together and stick each outline on its board. Saw round it on the waste side of the line with a jigsaw or a coping saw, starting any opening from a drilled hole, then sand back to the line.${l.some((q) => q.w.more?.startsWith("a round")) ? " A hole saw cuts a small round in one go." : ""} The DXF files in the cut folder do the same on a laser or a router.`, tools: metal(mat) ? ["Files"] : ["Jigsaw or coping saw", "Drill and bits"] }),
  blank: (l) => ({ title: `Order the ${and(l.map((q) => plural(q)))}`, text: `${l.length > 1 || l[0].n > 1 ? "They're" : "It's"} too thick to saw round by hand. Whoever sells the metal cuts a round blank to size. File its sharp edges off when it comes, and drill the holes its drawing shows.`, tools: ["Files"] }),
  skin: (l) => ({ title: `Get the ${and(l.map((q) => plural(q)))}`, text: `${l.length > 1 || l[0].n > 1 ? "Each is" : "It's"} one thin skin, round all the way along. Have it spun from sheet by somebody with a metal lathe, or buy a ready-made one about this size, such as a bowl, a tin or a lamp shade, and cut the openings in it.${l.some((q) => / solid for /.test(q.w.more ?? "")) ? " Nobody can spin a solid end: turn that from round bar and fix it in with epoxy." : ""}` }),
  rod: (_l, mat) => ({ title: metal(mat) ? `Cut the ${called(mat)} rod` : "Cut the dowels", text: metal(mat) ? "Buy round bar this thick, cut it with a hacksaw and file the ends square." : "Buy dowel this thick. Saw it to length and sand the ends." }),
  turned: (l, mat) => { const small = l.filter((q) => READY.test(q.it.name) && Math.max(...(q.w.size?.match(/[\d.]+/g) ?? ["999"]).map(Number)) <= 90); return { title: `Turn the ${l.length > 3 ? "round pieces" : and(l.map((q) => plural(q)))}`, text: `${l.length > 1 || l[0].n > 1 ? "Each is" : "It's"} round all the way along, so it's a job for a lathe. ${metal(mat) ? "" : "Plane the corners off a square length before you start. "}Take the widths from its drawing, and check them with callipers as you go.${metal(mat) && l.some((q) => Number(/^⌀([\d.]+)/.exec(q.w.size ?? "")?.[1] ?? 0) > 120) ? " Metal that wide won't go in a small lathe: ask a machine shop, or buy a ready-made one about this size." : ""}${small.length ? ` No lathe? ${small.length < l.length ? `The ${and(small.map((q) => plural(q)))} can` : l.length > 1 ? "They can" : "It can"} be bought ready made, about this size.` : ""}` }; },
  ball: (l) => ({ title: `Get the ${and(l.map((q) => plural(q)))}`, text: "Balls are sold by how wide they are, drilled or whole. That's quicker and rounder than making one." }),
  frame: (l) => ({ title: `Make up the ${and(l.map((q) => plural(q)))}`, text: `Saw the ends square, and check that each pair is the same length. The short strips go between the long ones: glue the ends, pull the corners tight with a strap or tape, and pin or dowel them once they've dried. Both diagonals should measure the same. For mitred corners, cut the short strips ${l.length > 1 ? "as long as the frame is wide" : `${l[0].w.other} mm long`} instead, and saw every end at 45°.`, tools: ["Mitre box", "Strap or strong tape", "Clamps"] }),
  boards: (l) => ({ title: `Make up the ${and(l.map((q) => plural(q)))} from boards`, text: "Nobody cuts that out of one lump. Saw the boards on its drawing, glue their edges, and clamp or pin them until they've dried.", tools: ["Clamps"] }),
  layers: (l) => ({ title: `Glue up the ${and(l.map((q) => plural(q)))}`, text: "That's thicker than the board to buy, so it's built up. Cut every layer to the outline on its drawing, spread wood glue over the whole face, and clamp the stack between two flat boards overnight. Then plane or sand the edges level.", tools: ["Clamps"] }),
  carved: (l) => ({ title: `Carve the ${and(l.map((q) => plural(q)))}`, text: "It curves every way, so it starts as a block. Draw the front view on one face and the side view on the next, from the drawing, saw off what lies outside both, then carve and sand down to the lines.", tools: ["Carving knife or gouges", "Rasp"] }),
  bent: (l, mat) => ({ title: `Bend the ${and(l.map((q) => plural(q)))}`, text: `Cut the ${called(mat)} to length first and file the ends. Draw the shape full size on a board from its drawing, and bend it cold round something of the right size held in a vice, checking it against the drawing as you go.${l.some((q) => /\b(chain|link)s?\b/i.test(q.it.name)) ? " Or buy chain with links this size, by the metre." : ""}`, tools: ["Vice", "Hammer"] }),
  cast: (l, mat) => ({ title: `Get the ${and(l.map((q) => plural(q)))} cast`, text: `It curves every way, so it can't be sawn or bent. A jewellery or art foundry casts it in ${called(mat)} from a 3D print of the model, which cad/make-step.py makes. If it only has to look the part, print it and paint it.` }),
  clay: () => ({ title: "Shape the clay", text: "Make everything a tenth bigger than the sizes here: that's how much it shrinks. While it's leather hard, scratch both faces of every joint, wet them with slip and press them together. Dry it for a week under loose plastic, then have it fired.", tools: ["Rolling pin and two sticks", "Clay knife and sponge", "Somebody with a kiln"] }),
  stack: () => ({ title: "Build up the thick pieces", text: `Glue ${PLY} mm corrugated cardboard in layers, with the ridges of each one crossing the last, and press them flat under books overnight. Then print cut/templates.pdf at 100%, stick the outlines on and cut round them with a new blade, a few passes each.`, tools: ["Craft knife", "Cutting mat and steel ruler", "Craft glue"] }),
};
const ODD: Record<string, string> = { foot: "feet", tooth: "teeth", shelf: "shelves", leaf: "leaves", half: "halves", loaf: "loaves", knife: "knives", person: "people" };
const plural = ({ it, n }: Kind) => { const t = lower(it.name).replace(/,.*$/, ""); if (n < 2) return t; const w = /[a-z]+$/i.exec(t)?.[0] ?? ""; return ODD[w] ? t.slice(0, -w.length) + ODD[w] : /(?:s|x|ch|sh)$/i.test(t) ? (/[^s]s$/.test(t) ? t : `${t}es`) : /[^aeiou]y$/i.test(t) ? `${t.slice(0, -1)}ies` : `${t}s`; };
const listed = (l: Kind[]) => `${l.slice(0, 12).map(({ it, n, w }) => `${n > 1 ? `${n} × ` : ""}${lower(it.name)}${w.size ?? it.size ? `, ${w.size ?? it.size}` : ""}${w.more ? `, ${w.more}` : ""}`).join("; ")}${l.length > 12 ? `; and ${l.length - 12} more on the drawings` : ""}`;
/** The design writes one step for each material: "From oak: 2 × side, 542 × 400 × 18 mm; … . Mark each length…". This writes one for each way of making. */
const MAKING = /^(From [^:]{2,40}|In PLA): (.+?)\. ([A-Z][\s\S]*)$/;
export function madeSteps(steps: Machine["steps"], items: Item[], ways: Map<string, Way>, stock?: Machine["stock"]): { steps: Machine["steps"]; tools: string[] } | null {
  /** Under the name it has in the shop. */
  const from = (l: Kind[], was: string) => { const all = [...new Set(l.map(({ it }) => (it.piece ? stock?.[it.piece]?.name : undefined)))]; return all.some((n) => !n) ? was : `${/^In /.test(was) ? "In" : "From"} ${and(all.map((n) => (/^In /.test(was) ? n! : lower(n!))))}`; };
  const tools: string[] = []; let changed = false; const out = steps.flatMap((q) => {
    const m = MAKING.exec(q.text), kinds = new Map<string, Kind>(); if (!m || !q.items?.length) return [q]; for (const t of q.items) for (const it of items) if (it.type === t && it.piece && it.how !== "buy") { const had = kinds.get(t); if (had) had.n += it.count ?? 1; else kinds.set(t, { it, n: it.count ?? 1, w: ways.get(t) ?? { id: "" } }); } const all = [...kinds.values()]; if (!all.length || all.every((x) => !x.w.id && !x.w.size && !x.w.more)) { const now = all.length ? from(all, m[1]) : m[1]; if (now === m[1]) return [q]; changed = true; return [{ ...q, text: `${now}: ${m[2]}. ${m[3]}` }]; } changed = true;
    const by = new Map<Id, Kind[]>(); for (const x of all) by.set(x.w.id, [...(by.get(x.w.id) ?? []), x]);
    return [...by].map(([id, l]) => { const mat = l[0].it.mat!; if (!id) return { ...q, text: `${from(l, m[1])}: ${listed(l)}. ${m[3]}`, items: l.map((x) => x.it.type) }; const d = DO[id](l, mat); tools.push(...(d.tools ?? [])); return { title: d.title, text: `${id === "stack" ? "From corrugated cardboard" : from(l, `From ${lower(STUFF[mat].name)}`)}: ${listed(l)}. ${d.text}`, items: l.map((x) => x.it.type) }; });
  }); return changed ? { steps: out, tools } : null;
}
/** Bounds of an outline, as wide and high. */
export const spanOf = (l: V2[]) => { const b = boundsOf(l); return { w: b.x1 - b.x0, h: b.y1 - b.y0 }; };
