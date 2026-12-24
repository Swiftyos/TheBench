// Concept sketches: the real geometry, redrawn as if by hand with a pen and a marker.
import { COLORS, type Spec } from "./spec";
import { PART, type PartId } from "./catalogue";
import type { Concept } from "./concepts";
import { anchor, isoFor } from "./blueprints";
import { ghosts, type Ghost } from "./ghosts";
import { look, strokes } from "./lines";
import { esc } from "./sheet";

const n1 = (v: number) => Math.round(v * 10) / 10;
/** Wobble that depends only on where the pen is, so lines that meet still meet and a redraw is identical. */
const wave = (x: number, y: number, s: number) => Math.sin(x * 0.045 + s) * 0.9 + Math.sin(y * 0.061 + s * 2.3) * 0.8 + Math.sin((x + y) * 0.021 + s * 0.7) * 1.1;
const shake = (x: number, y: number, s: number): [number, number] => [x + wave(x, y, s), y + wave(y, x, s + 4)];
const pen = (points: [number, number][], s: number) => points.map(([x, y], i) => { const [a, b] = shake(x, y, s); return `${i ? "L" : "M"}${n1(a)} ${n1(b)}`; }).join("");
/** Long straight runs need points in the middle, or they come out ruler-straight. */
const soften = (p: [number, number][]) => p.flatMap((a, i): [number, number][] => { const b = p[i + 1]; if (!b) return [a]; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14); return Array.from({ length: n }, (_, k): [number, number] => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });

export const SKETCH = { w: 960, h: 640 };
export type Placed = { s: string; x0: number; x1: number; y0: number; y1: number };
export function sketch(c: Pick<Concept, "spec" | "build" | "name" | "bet" | "risk" | "id">, before?: Spec): { svg: string; notes: Placed[] } {
  const { spec, build } = c, list: Ghost[] = ghosts(spec, build).filter((g) => g.id !== "pico" && g.id !== "battery"), l = look(list.map((g) => g.mesh), isoFor(spec), { cells: 700 });
  const { w: W, h: H } = SKETCH, room = { x: 250, y: 118, w: 460, h: 420 };
  const k = Math.min(room.w / (l.box.x1 - l.box.x0), room.h / (l.box.y1 - l.box.y0)), ox = room.x + room.w / 2 - ((l.box.x0 + l.box.x1) / 2) * k, oy = room.y + room.h / 2 + ((l.box.y0 + l.box.y1) / 2) * k;
  const X = (x: number) => ox + x * k, Y = (y: number) => oy - y * k, out: string[] = [], notes: Placed[] = [];
  const paint = (g: Ghost) => (g.id === "body" || g.id === "panel" || g.id === "skid" ? spec.look.color : g.id === "wheels" ? COLORS.grey : spec.look.accent);

  // Marker: slanted strokes laid across the page, broken wherever the surface or its light changes.
  const strokesOf = new Map<string, string[]>(), step = 7;
  const run = (colour: string, wide: number, x: number, y0: number, y1: number) => { const key = `${colour}|${wide}`; strokesOf.set(key, [...(strokesOf.get(key) ?? []), pen(soften([[x + (y0 - 320) * -0.35, y0], [x + (y1 - 320) * -0.35, y1]]), 1.7)]); };
  for (let x = room.x - 160; x < room.x + room.w + 160; x += step) {
    let key = "", from = 0;
    for (let y = room.y - 10; y <= room.y + room.h + 12; y += 3) {
      const px = x + (y - 320) * -0.35, hit = l.at((px - ox) / k, (oy - y) / k);
      const tone = !hit ? "" : `${paint(list[hit.mesh])}|${hit.light > 0.62 ? 0 : hit.light > 0.3 ? 1 : 2}`;
      if (tone === key) continue;
      if (key) { const [colour, dark] = key.split("|"); if (y - from > 4) { run(colour, step + 2, x, from, y); if (dark !== "0" && (dark === "2" || Math.round(x / step) % 2 === 0)) run("shade", 2, x, from, y); } }
      key = tone; from = y;
    }
  }
  for (const [key, d] of strokesOf) { const [colour, wide] = key.split("|"); out.push(`<path d="${d.join("")}" fill="none" stroke="${colour === "shade" ? "#141411" : esc(colour)}" stroke-width="${wide}" stroke-linecap="round" opacity="${colour === "shade" ? 0.28 : 0.62}"/>`); }
  // Pen, twice, never quite in the same place.
  const lines = strokes(l.seen).map((p) => soften(p.map(([x, y]): [number, number] => [X(x), Y(y)])));
  for (const [s, wide] of [[0, 2.1], [2.6, 1]]) out.push(`<path d="${lines.filter((p) => p.length > 1).map((p) => pen(p, s)).join("")}" fill="none" stroke="#141411" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" opacity="${wide > 2 ? 0.95 : 0.55}"/>`);

  // Notes, in the margins, pointing at what they are about.
  const wideOf = (s: string, h: number) => s.length * h * 0.5;
  const say = (x: number, y: number, s: string, h: number, end = false, colour = "#141411") => { out.push(`<text x="${n1(x)}" y="${n1(y)}" font-size="${h}" text-anchor="${end ? "end" : "start"}" fill="${colour}">${esc(s)}</text>`); const w = wideOf(s, h); notes.push({ s, x0: end ? x - w : x, x1: end ? x : x + w, y0: y - h * 0.75, y1: y + h * 0.2 }); };
  const fold = (s: string, h: number, max: number) => { const rows: string[] = []; let row = ""; for (const w of s.split(" ")) { if (row && wideOf(row + " " + w, h) > max) { rows.push(row); row = w; } else row = row ? row + " " + w : w; } return [...rows, row]; };
  say(36, 58, `${c.id}. ${c.name}`, 38);
  fold(c.bet, 21, 860).forEach((s, i) => say(38, 90 + i * 25, s, 21));
  type Tip = { id: PartId; x: number; y: number };
  const tips: Tip[] = [], fresh = before ? new Set(spec.parts.filter((p) => !before.parts.includes(p))) : new Set<PartId>();
  list.forEach((g, index) => {
    if (!Object.hasOwn(PART, g.id) || tips.some((t) => t.id === g.id)) return;
    const mid = anchor(g.mesh, isoFor(spec), l, index);
    if (mid) tips.push({ id: g.id as PartId, x: X(mid[0]), y: Y(mid[1]) });
  });
  const middle = W / 2, sides = [tips.filter((t) => t.x < middle), tips.filter((t) => t.x >= middle)];
  // Keep the margins even, and at most four notes in each.
  while (sides[0].length > sides[1].length + 1) sides[1].push(sides[0].sort((a, b) => a.x - b.x).pop()!);
  while (sides[1].length > sides[0].length + 1) sides[0].push(sides[1].sort((a, b) => b.x - a.x).pop()!);
  sides.forEach((side, right) => {
    const mine = side.sort((a, b) => a.y - b.y).slice(0, 5), gap = 78, span = (mine.length - 1) * gap, mean = mine.reduce((n, t) => n + t.y, 0) / (mine.length || 1), top = Math.max(165, Math.min(500 - span, mean - span / 2));
    mine.forEach((t, i) => {
      const y = top + i * gap, x = right ? 738 : 222, isNew = fresh.has(t.id), rows = fold(PART[t.id].name + (isNew ? " (new)" : ""), 22, 185);
      rows.forEach((s, j) => say(x, y + j * 23, s, 22, !right, isNew ? "#c22a10" : "#141411"));
      const sx = right ? x - 8 : x + 8, bend: [number, number] = [(sx + t.x) / 2, Math.min(y, t.y) - 14], [ex, ey] = [t.x, t.y], a = Math.atan2(ey - bend[1], ex - bend[0]);
      out.push(`<path d="M${n1(sx)} ${n1(y - 7)}Q${n1(bend[0])} ${n1(bend[1])} ${n1(ex)} ${n1(ey)}M${n1(ex - 12 * Math.cos(a - 0.45))} ${n1(ey - 12 * Math.sin(a - 0.45))}L${n1(ex)} ${n1(ey)}L${n1(ex - 12 * Math.cos(a + 0.45))} ${n1(ey - 12 * Math.sin(a + 0.45))}" fill="none" stroke="#141411" stroke-width="1.6" stroke-linecap="round"/>`);
    });
  });
  const L = build.layout;
  say(38, 588, `about ${Math.round(L.w)} × ${Math.round(L.h)} × ${Math.round(L.d + L.panel)} mm`, 21);
  const tails = spec.parts.filter((id) => PART[id].cable).map((id) => PART[id].name.toLowerCase());
  if (tails.length) say(922, 588, `${tails.join(" and ")} on a cable`, 21, true);
  if (c.id !== "C1") fold(`But: ${c.risk[0].toLowerCase()}${c.risk.slice(1)}`, 21, 860).forEach((s, i) => say(38, 615 + i * 24, s, 21, false, "#8c1f08"));
  return { notes, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Concept sketch ${c.id}: ${c.name}`)}" font-family="hand,Kalam,'Bradley Hand',cursive"><rect width="${W}" height="${H}" fill="#fffdf5"/>${out.join("")}</svg>` };
}
