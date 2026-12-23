// Drawing sheets computed from the same solids that are printed. Numbers come from the layout, never from the picture.
import { bom } from "./engine";
import { section, type Build, type Kernel, type Layout } from "./geometry";
import { explode, ghosts, type Ghost } from "./ghosts";
import { FRONT, look, project, RIGHT, TOP, view, type Box2, type Look, type View } from "./lines";
import { cornerOf, type Op, type PieceName, type Tree } from "./shape";
import { CENTRE, frame, mm, SCALES, scaleName, Sheet, THIN, TITLE, WIDE, type Map2, type Point } from "./sheet";
import { history, slug, type Spec } from "./spec";

export type Drawing = { id: string; number: string; title: string; svg: string; about: string; words: Sheet["words"]; lines: Sheet["lines"]; framed: number };
export type Item = { no: number; name: string; qty: number; from: "print" | "buy"; shows?: Ghost["id"] };
/** One numbering for the balloons, the parts list and the design book. */
export function items(spec: Spec, grams: number): Item[] {
  const printed: Item[] = ([["body", "Case body"], ["panel", "Front panel"], ...(spec.form === "rover" ? [["skid", "Skid"]] : [])] as [PieceName, string][]).map(([shows, name], i) => ({ no: i + 1, name, qty: 1, from: "print", shows }));
  return [...printed, ...bom(spec, grams).filter((r) => !/filament/.test(r.item)).map((r, i): Item => ({ no: printed.length + i + 1, name: r.item, qty: r.qty, from: "buy", shows: r.shows }))];
}

const fits = (w: number, h: number, room: [number, number], extra: [number, number]) => SCALES.find((s) => w * s + extra[0] <= room[0] && h * s + extra[1] <= room[1]) ?? 0.2;
const size = (b: Box2) => [b.x1 - b.x0, b.y1 - b.y0] as const;

/** Holes and pockets listed straight from the shape. X and Y run from the lower-left corner of the panel face, Z up from the back. */
export type Feature = { ref: number; what: string; x: number; y: number; z: number; size: string; note: string; op: Op };
export function features(tree: Tree, L: Pick<Layout, "w" | "h">, drop = 0): Feature[] {
  return [...tree.cuts, ...tree.grown].filter((c) => c.tag && c.k !== "ink").map((c, i) => {
    const at = c.k === "box" || c.k === "rod" ? c.at : [0, 0, 0], note = c.note ?? "through", wall = /(left|right|front) wall/.exec(note)?.[1];
    // A hole through a wall is listed where it crosses the wall, not where the cutter starts.
    const x = c.k === "rod" && c.axis === "x" ? c.at[0] + c.len / 2 : at[0], y = c.k === "rod" && c.axis === "y" ? L.h / 2 : at[1];
    const s = c.k === "rod" ? `⌀${mm(c.r * 2)}` : c.k === "box" ? (wall === "front" ? `${mm(c.size[0])} × ${mm(c.size[2])}` : wall ? `${mm(c.size[1])} × ${mm(c.size[2])}` : `${mm(c.size[0])} × ${mm(c.size[1])}`) : "";
    return { ref: i + 1, what: c.tag!, x: x + L.w / 2, y: y + L.h / 2 - drop, z: at[2], size: s, note, op: c };
  });
}
/** Openings a bought part must pass through may come out large but never small. */
const OPENING = "+0.4 / 0", GENERAL = "ISO 2768-c", PRINT = "PLA, material extrusion (MEX)";

type Info = { date: string };
export function blueprints(kernel: Kernel, spec: Spec, build: Build, info: Info): Drawing[] {
  const L = build.layout, code = slug(spec.name).toUpperCase().slice(0, 12).replace(/-$/, ""), rover = L.axleY != null, drop = -L.tan * L.d;
  const tree = (n: PieceName) => build.pieces.find((p) => p.name === n)!;
  const all = ghosts(spec, build);
  const done: Drawing[] = [];
  const sheet = (scale: number | null, sub: string, type: string, material = PRINT) => {
    const s = new Sheet(), number = `${code}-${String(done.length + 1).padStart(3, "0")}`;
    frame(s, { title: spec.name, sub, type, number, scale: scale ? scaleName(scale) : "-", sheet: `${done.length + 1}/#`, date: info.date, history: history(spec, info.date), material, tolerances: GENERAL });
    return { s, finish: (id: string, about: string) => { done.push({ id, number, title: sub, about, svg: s.svg(`${spec.name}: ${sub}`), words: s.words, lines: s.lines, framed: s.framed }); } };
  };
  const notes = (s: Sheet, x: number, y: number, width: number, list: string[]) => { s.text(x, y, "NOTES", 3.5); y += 6; list.forEach((n, i) => { s.text(x, y, `${i + 1}.`); y = s.para(x + 6, y, n, width - 6) + 0.8; }); return y; };
  const PROPOSED = "Tolerances are proposed. No part has been printed or measured to prove them.";
  const MODEL = (n: string) => `Shape not dimensioned here: take it from the 3D model print/${n}.stl.`;

  // ---- 1 general arrangement ----
  {
    const meshes = all.map((g) => g.mesh), dep = L.d + L.panel;
    const [front, right, top] = [FRONT, RIGHT, TOP].map((v) => look(meshes, v));
    const [fw, fh] = size(front.box), [sw] = size(right.box), [, th] = size(top.box), gap = 24;
    const scale = fits(fw + sw, fh + th, [206, 268], [gap + 26, gap + 22]), { s, finish } = sheet(scale, "General arrangement", "Assembly drawing", "See parts list");
    const spare = (206 - (fw + sw) * scale - gap - 26) / 2, cx = 42 + Math.max(0, spare) + (fw * scale) / 2, base = 268 - (fh * scale) / 2 - Math.max(0, 244 - (fh + th) * scale - gap) / 3;
    const rx = cx + ((fw + sw) * scale) / 2 + gap, ty = base - ((fh + th) * scale) / 2 - gap;
    const f = s.view(front, cx, base, scale), r = s.view(right, rx, base, scale), t = s.view(top, cx, ty, scale), low = f(0, front.box.y0)[1];
    // Overall sizes repeat what the part drawings fix, so they are given in brackets, for reference only.
    s.dimH(f(-L.w / 2, drop - L.h / 2), f(L.w / 2, drop - L.h / 2), low + 9, `(${mm(L.w)})`);
    s.dimV(f(-L.w / 2, drop - L.h / 2), f(-L.w / 2, drop + L.h / 2), f(front.box.x0, 0)[0] - 8, `(${mm(L.h)})`);
    s.dimH(r(-dep, drop - L.h / 2), r(0, -L.h / 2), low + 9, `(${mm(dep)})`);
    if (rover) s.dimH(t(front.box.x0, top.box.y1), t(front.box.x1, top.box.y1), t(0, top.box.y1)[1] - 6, `(${mm(front.box.x1 - front.box.x0)})`);
    const iso = look(meshes, isometric(spec)), [iw, ih] = size(iso.box), k = SCALES.find((q) => iw * q < 150 && ih * q < 140) ?? 0.2;
    s.view(iso, 326, 112, k); if (k !== scale) s.text(326, 112 + (ih * k) / 2 + 9, `Isometric view (${scaleName(k)})`, 3.5, { at: "middle" });
    notes(s, 236, 206, 168, [`Printed mass about ${Math.round(build.grams)} g if solid. Bought parts are drawn to nominal size.`, ...(L.tan ? ["The case leans back 15° in use, on its sloping underside."] : [])]);
    finish("arrangement", "The finished thing from three sides, plus a picture.");
  }

  // ---- 2 assembly ----
  {
    const { s, finish } = sheet(null, "Exploded assembly and parts list", "Assembly drawing", "See parts list");
    const list = items(spec, build.grams), apart = explode(all, L), v = isometric(spec), l = look(apart.map((g) => g.mesh), v, { cells: 1400 }), [w, h] = size(l.box), k = Math.min(168 / w, 250 / h);
    const map = s.view(l, 125, 148, k);
    const spots = list.flatMap((i) => { const n = i.shows ? apart.findIndex((q) => q.id === i.shows) : -1; const p = n < 0 ? null : anchor(apart[n].mesh, v, l, n); return p ? [{ no: i.no, p: map(...p) }] : []; });
    const put: { no: number; p: Point; to: Point }[] = [];
    for (const side of [-1, 1]) {
      const mine = spots.filter((q) => (q.p[0] >= 125 ? 1 : -1) === side).sort((a, b) => a.p[1] - b.p[1]), x = side < 0 ? 28 : 219;
      let y = 14; const ys = mine.map((q) => (y = Math.max(y + 13, q.p[1])));
      const over = Math.max(0, (ys.at(-1) ?? 0) - 278); ys.forEach((_, i) => (ys[i] -= over)); for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - 13);
      put.push(...mine.map((q, i) => ({ ...q, to: [x, ys[i]] as Point })));
    }
    uncross(put);
    for (const q of put) { const d = Math.hypot(q.to[0] - q.p[0], q.to[1] - q.p[1]), u = [(q.to[0] - q.p[0]) / d, (q.to[1] - q.p[1]) / d]; s.line(q.p[0], q.p[1], q.to[0] - u[0] * 5, q.to[1] - u[1] * 5).circle(q.p[0], q.p[1], 0.6, 0, "#000").circle(...q.to, 5).text(q.to[0], q.to[1] + 2.5, q.no, 5, { at: "middle" }); }
    const drawn = new Set(put.map((q) => q.no)), row = Math.min(5, 186 / (list.length + 1));
    s.table(TITLE.x, TITLE.y, ["Item", "Qty", "Description", "Supply"], list.map((i) => [i.no, i.qty, i.name + (drawn.has(i.no) ? "" : " *"), i.from === "print" ? "Print" : "Buy"]), { up: true, width: 180, row });
    s.text(TITLE.x, TITLE.y - row * (list.length + 1) - 2.5, "* not shown. View not to scale.");
    finish("exploded", "Every part, numbered, in the order it goes together.");
  }

  // ---- 3 body ----
  {
    const body = tree("body"), at = L.posts[1][0], cut = section(kernel, body.tree, at), feats = features(body.tree, L, drop);
    const v = [look([body.shape], view([-1, 0, 0], [0, 1, 0])), look([body.shape], FRONT), look([body.shape], RIGHT), look([cut.shape], RIGHT)], over = rover ? look([body.shape], TOP) : null;
    const widths = v.map((l) => size(l.box)[0]), h = size(v[1].box)[1], th = over ? size(over.box)[1] : 0, gaps = [30, 26, 34];
    const scale = fits(widths.reduce((a, b) => a + b, 0), h + th, [372, 225], [104, over ? 78 : 68]), { s, finish } = sheet(scale, "Case body", "Part drawing");
    let x = 36 + Math.max(0, (372 - 90 - widths.reduce((a, b) => a + b, 0) * scale) / 3); const cy = (over ? 40 + th * scale + 20 : 48) + (h * scale) / 2;
    const maps = v.map((l, i): Map2 => { const c = x + (widths[i] * scale) / 2; x += widths[i] * scale + (gaps[i] ?? 0); return s.view(l, c, cy, scale); }), [lw, f, rw, a] = maps;
    const topY = f(0, v[1].box.y1)[1], low = f(0, v[1].box.y0)[1];
    const tm = over ? s.view(over, f(0, 0)[0], topY - 20 - (th * scale) / 2, scale) : null;
    s.add(`<defs><pattern id="hatch-${code}" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2" stroke="#000" stroke-width="${THIN * 1.4}"/></pattern></defs>`);
    s.add(`<path fill-rule="evenodd" fill="url(#hatch-${code})" d="${cut.face.map((ring) => "M" + ring.map(([z, y]) => a(-z, y).map((n) => n.toFixed(2)).join(" ")).join("L") + "Z").join("")}"/>`);
    s.text(a((v[3].box.x0 + v[3].box.x1) / 2, 0)[0], a(0, v[3].box.y1)[1] - 15, "D-D", 5, { at: "middle" });
    // Cutting plane: narrow chain line, wide ends, arrows the way you look.
    const [ax] = f(at, 0); s.line(ax, topY - 9, ax, low + 6, THIN, CENTRE);
    for (const [y0, y1] of [[topY - 9, topY - 3], [low + 6, low + 1]]) { s.line(ax, y0, ax, y1, WIDE).line(ax, y0, ax + 8, y0).arrow(ax, y0, -1, 0, 3.5).text(ax + 5.5, y0 < low ? y0 - 1.5 : y0 + 6.5, "D", 5, { at: "middle" }); }
    s.dimH(f(-L.w / 2, drop - L.h / 2), f(L.w / 2, drop - L.h / 2), low + 16, mm(L.w)); s.dimV(f(-L.w / 2, drop - L.h / 2), f(-L.w / 2, drop + L.h / 2), f(-L.w / 2, 0)[0] - 16, mm(L.h));
    const [p, q, , u] = L.posts;
    s.dimH(f(p[0], p[1] + drop), f(q[0], q[1] + drop), low + 8, mm(q[0] - p[0]), true); s.dimV(f(p[0], p[1] + drop), f(L.posts[2][0], L.posts[2][1] + drop), f(-L.w / 2, 0)[0] - 7, mm(u[1] - q[1]), true);
    s.dimH(a(-L.d, drop - L.h / 2), a(0, -L.h / 2), low + 8, mm(L.d)); s.dimH(a(-L.wall, L.h / 2), a(0, L.h / 2), a(0, v[3].box.y1)[1] - 6, mm(L.wall));
    const wy = drop + L.h / 2; s.dimV(a(-L.d, wy - L.wall), a(-L.d, wy), a(-L.d, 0)[0] - 7, mm(L.wall));
    if (L.tan) s.dimA(rw(-L.d, wy), 18, 0, -15, "15°");
    const c = cornerOf(L.w, L.h, spec.look.corner), n = c * (1 - Math.SQRT1_2), [rx, ry] = f(-L.w / 2 + n, drop + L.h / 2 - n);
    s.leader([rx, ry], [rx - 7, topY - 8], `4× R${mm(c)}`);
    const dA = a(-L.d, drop - L.h * 0.2); s.datum(dA[0], dA[1], -1, 0, "A", 3);
    for (const g of feats) {
      const m = /left wall/.test(g.note) ? lw : /right wall/.test(g.note) ? rw : /front wall/.test(g.note) ? tm : f; if (!m) continue;
      const at2 = m === f ? f(g.x - L.w / 2, g.y + drop - L.h / 2) : m === tm ? m(g.x - L.w / 2, -g.z) : m((m === rw ? -1 : 1) * g.z, g.y + drop - L.h / 2), rr = g.op.k === "rod" ? g.op.r * scale : 2;
      if (g.op.k === "rod") s.mark(at2[0], at2[1], rr); s.refer(at2[0], at2[1], g.op.k === "rod" ? rr : 0.8, String(g.ref));
    }
    // The table and notes share this sheet when there is room, and get their own when there isn't.
    const tall = (feats.length + 1) * 5, own = low + 24 + tall > 283 || low + 26 + 62 > TITLE.y;
    const list = (s: Sheet, y: number, fy: number) => {
      const end = s.table(26, y, ["No.", "Feature", "Size", "X", "Y", "Z", "Note"], feats.map((g) => [g.ref, g.what, g.size, mm(g.x), mm(g.y), mm(g.z), g.note])), fx = Math.max(end.x + 8, TITLE.x);
      s.text(fx, fy, "4× ⌀2.6, no. 1 to 4", 3.5).position(fx, fy + 2, "⌀0.6 CZ", ["A"]);
      notes(s, fx, fy + 18, 404 - fx, ["X and Y from the lower-left corner of the open front face, Z up from the back. Boxed sizes are theoretically exact.", `Inside corners R${mm(Math.max(1, spec.look.corner - L.wall))}. All walls ${mm(L.wall)}.`, "Print on its back, 0.2 mm layers, 3 walls, no supports.", MODEL("body"), PROPOSED]);
    };
    if (own) {
      s.text(26, 280, "Numbered features and notes are on the next sheet."); finish("body", "The case from every useful side, with a cut through one end.");
      const next = sheet(null, "Case body, numbered features", "Part drawing"); list(next.s, 26, 32); next.finish("features", "Every hole and post in the case, with its size and place.");
    } else { list(s, Math.max(low + 24, 224 - tall), Math.max(low + 26, 150)); finish("body", "Every hole and post in the case, with a cut through one side."); }
  }

  // ---- 4 panel ----
  {
    const p = tree("panel"), feats = features(p.tree, L), front = look([p.shape], FRONT), side = look([p.shape], RIGHT);
    // Notes go bottom left, or under the table when a tall panel needs that corner.
    const row = Math.min(5, 150 / (feats.length + 1)), aside = 25 + row * (feats.length + 1) + 14 + 74 < TITLE.y, limit = aside ? 262 : 204;
    // A view as deep as the title block has to stay to its left, with its side view and datum A.
    const clear = (k: number) => { const h = L.h * k, mid = Math.min(Math.max(44 + h / 2, 130), limit + 24 - h / 2); return mid + h / 2 < TITLE.y - 6 || 50 + L.w * k + 22 + (L.panel * k) / 2 + 14 < TITLE.x; };
    const most = fits(L.w + L.panel, L.h, [250, limit], [70, 44]), scale = SCALES.find((k) => k <= most && clear(k)) ?? 0.2, { s, finish } = sheet(scale, "Front panel", "Part drawing");
    const cx = 50 + Math.max(0, (188 - 30 - L.w * scale) / 2) + (L.w * scale) / 2, cy = Math.min(Math.max(44 + (L.h * scale) / 2, 130), limit + 24 - (L.h * scale) / 2), f = s.view(front, cx, cy, scale), r = s.view(side, cx + (L.w * scale) / 2 + 22, cy, scale), low = f(0, -L.h / 2)[1];
    s.dimH(f(-L.w / 2, -L.h / 2), f(L.w / 2, -L.h / 2), low + 18, mm(L.w)); s.dimV(f(-L.w / 2, -L.h / 2), f(-L.w / 2, L.h / 2), f(-L.w / 2, 0)[0] - 16, mm(L.h));
    s.dimH(r(-L.panel, L.h / 2), r(0, L.h / 2), r(0, L.h / 2)[1] - 7, mm(L.panel));
    const c = cornerOf(L.w, L.h, spec.look.corner), k = c * (1 - Math.SQRT1_2), [rx, ry] = f(L.w / 2 - k, L.h / 2 - k);
    s.leader([rx, ry], [rx + 5, ry - 11], `4× R${mm(c)}`);
    s.datum(r(0, -L.h * 0.3)[0], r(0, -L.h * 0.3)[1], 1, 0, "A", 3); s.datum(f(L.w * 0.28, 0)[0], low, 0, 1, "B", 3); s.datum(f(-L.w / 2, 0)[0], f(0, L.h * 0.3)[1], -1, 0, "C", 3);
    for (const q of feats) if (q.op.k === "rod") s.keep.push({ x0: f(q.x - L.w / 2 - q.op.r, 0)[0], x1: f(q.x - L.w / 2 + q.op.r, 0)[0], y0: f(0, q.y - L.h / 2 + q.op.r)[1], y1: f(0, q.y - L.h / 2 - q.op.r)[1] });
    for (const q of feats) { const [px, py] = f(q.x - L.w / 2, q.y - L.h / 2), rr = (q.op.k === "rod" ? q.op.r : 0.4) * scale; if (q.op.k === "rod") s.mark(px, py, rr); s.refer(px, py, rr, String(q.ref)); }
    const ink = p.tree.cuts.some((q) => q.k === "ink");
    const T = s.table(410, 25, ["No.", "For", "Size", "Tolerance", "X", "Y"], feats.map((q) => [q.ref, q.what, q.size, /screw/i.test(q.what) ? "general" : OPENING, mm(q.x), mm(q.y)]), { row, exact: [4, 5], right: true });
    s.text(T.x0, T.y + 6.8, "All holes", 3.5).position(T.x0 + 20, T.y + 2, "⌀0.5", ["A", "B", "C"]);
    const low2 = low + 26 > 232; notes(s, low2 ? T.x0 : 26, low2 ? T.y + 18 : 236, low2 ? 404 - T.x0 : 196, ["X from datum C, Y from datum B. Boxed columns are theoretically exact.", ...(ink ? [`Lettering "${spec.look.label}" cut 0.7 deep. Shape from the 3D model.`] : []), "Print face down, 0.2 mm layers, 3 walls, no supports. Print the 0.8 mm fit test first.", "panel.dxf is this outline at 1:1. The 3D model is print/panel.stl.", PROPOSED]);
    finish("panel", "Every hole in the panel, measured from two edges.");
  }

  // ---- 5 skid ----
  if (rover) {
    const p = tree("skid"), side = look([p.shape], view([0, -1, 0], [0, 0, 1])), under = look([p.shape], view([0, 0, 1], [0, 1, 0])), tall = side.box.y1, ball = p.tree.also[1], { s, finish } = sheet(2, "Skid", "Part drawing");
    const a = s.view(side, 110, 170, 2), u = s.view(under, 110, 100, 2);
    s.mark(...u(0, 0), 18).line(a(0, 0)[0], a(0, tall)[1] - 5, a(0, 0)[0], a(0, 0)[1] + 4, THIN, CENTRE);
    s.dimH(a(-9, 0), a(9, 0), a(0, 0)[1] + 11, "⌀18"); s.dimV(a(-4, tall), a(-9, 0), a(-9, 0)[0] - 10, mm(tall)); s.dimV(a(9, 0), a(9, 2.4), a(9, 0)[0] + 10, "2.4");
    if (ball.k === "ball") s.leader(a(ball.r * 0.7, ball.at[2] + ball.r * 0.7), [a(ball.r, 0)[0] + 14, a(0, tall)[1] - 8], `SR${mm(ball.r)}`);
    notes(s, 26, 236, 196, [`Glue under the back edge on the centre line, middle 14 mm in. At ${mm(tall)} tall it holds the case level on 43 mm wheels.`, "Print flat side down, 0.2 mm layers, 3 walls, no supports.", MODEL("skid"), PROPOSED]);
    finish("skid", "The small foot that holds the back end up.");
  }
  return done.map((d) => ({ ...d, svg: d.svg.replace("/#<", `/${done.length}<`) }));
}
/** True isometric: the three axes look equally long. */
const isometric = (spec: Spec): View => (spec.form === "rover" ? view([1, 1, 1], [0, 0, 1]) : view([1, 1, 1], [0, 1, 0]));
/** A friendlier angle for sketches and pictures. */
export const isoFor = (spec: Spec): View => (spec.form === "rover" ? view([0.75, 0.8, 0.72], [0, 0, 1]) : view([0.62, 0.5 + (spec.form === "desk" ? 0.12 : 0), 1], [0, 1, 0]));

/** Swaps balloon places until no two leaders cross. Each swap shortens the total, so it ends. */
function uncross(list: { p: Point; to: Point }[]) {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let again = true, n = 0; again && n < 200; n++) {
    again = false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (side(a.p, a.to, b.p) !== side(a.p, a.to, b.to) && side(b.p, b.to, a.p) !== side(b.p, b.to, a.to)) { [a.to, b.to] = [b.to, a.to]; again = true; }
    }
  }
}

/** The middle of the biggest patch of this part that is really in view, or null if it is all hidden. */
export function anchor(m: Ghost["mesh"], v: View, l: Look, index: number): Point | null {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < m.positions.length; i += 3) { const [x, y] = project(v, [m.positions[i], m.positions[i + 1], m.positions[i + 2]]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const N = 26, mine: Point[] = [], other: Point[] = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p: Point = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N]; (l.at(...p)?.mesh === index ? mine : other).push(p); }
  let best: Point | null = null, room = -1;
  for (const p of mine) { let d = Math.min(p[0] - x0, x1 - p[0], p[1] - y0, y1 - p[1]) + 1; for (const q of other) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); if (d > room) { room = d; best = p; } }
  return best;
}

/** The panel outline and holes as a 1:1 DXF (R12, mm), origin at the lower-left corner. */
export function panelDxf(tree: Tree): string {
  if (tree.base.k !== "slab") throw new Error("Not a plate");
  const { w, h, r } = tree.base, c = cornerOf(w, h, r), out: (string | number)[] = [0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 4, 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES"];
  const line = (a: number, b: number, d: number, e: number, layer: string) => out.push(0, "LINE", 8, layer, 10, a, 20, b, 11, d, 21, e);
  line(c, 0, w - c, 0, "OUTLINE"); line(w, c, w, h - c, "OUTLINE"); line(w - c, h, c, h, "OUTLINE"); line(0, h - c, 0, c, "OUTLINE");
  for (const [x, y, a] of [[w - c, c, 270], [w - c, h - c, 0], [c, h - c, 90], [c, c, 180]]) out.push(0, "ARC", 8, "OUTLINE", 10, x, 20, y, 40, c, 50, a, 51, a + 90);
  for (const o of tree.cuts) {
    if (o.k === "rod") out.push(0, "CIRCLE", 8, "HOLES", 10, o.at[0] + w / 2, 20, o.at[1] + h / 2, 40, o.r);
    if (o.k === "box") { const [x, y] = [o.at[0] + w / 2, o.at[1] + h / 2], [a, b] = [o.size[0] / 2, o.size[1] / 2]; line(x - a, y - b, x + a, y - b, "HOLES"); line(x + a, y - b, x + a, y + b, "HOLES"); line(x + a, y + b, x - a, y + b, "HOLES"); line(x - a, y + b, x - a, y - b, "HOLES"); }
    if (o.k === "ink") for (const ring of o.rings) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; line(p[0] + w / 2, p[1] + h / 2, q[0] + w / 2, q[1] + h / 2, "ENGRAVE"); });
  }
  out.push(0, "ENDSEC", 0, "EOF");
  return out.join("\n") + "\n";
}
