// An A3 drawing sheet in real millimetres, laid out to ISO practice:
// sheet, frame, grid and centring marks ISO 5457 · title block fields ISO 7200 · scales ISO 5455 · lettering heights ISO 3098
// line types ISO 128-2 · dimensions ISO 129-1 · part references ISO 6433 · parts list ISO 7573.
import { ISO_CAP, ISO_FONT, ISO_WIDTHS } from "./isofont";
import { strokes, type Box2, type Look, type Seg } from "./lines";

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n2 = (v: number) => String(Math.round(v * 100) / 100 + 0);
export const mm = (v: number) => String(Math.round(v * 10) / 10 + 0);
const INK = "#000";
/** Two line widths, 2:1, plus the 0.7 frame. */
export const WIDE = 0.35, THIN = 0.18;
/** Line types from ISO 128-2, as dash lengths for a 0.18 line. */
export const HIDDEN = "2.16 0.54", CENTRE = "4.32 0.54 0.09 0.54";
export const SCALES = [2, 1, 0.5, 0.2] as const;
export const scaleName = (s: number) => (s >= 1 ? `${s}:1` : `1:${Math.round(1 / s)}`);
export type Point = [number, number];
export type Map2 = (x: number, y: number) => Point;
/** What the drawing space offers: 20 mm binding edge on the left, 10 mm elsewhere. */
export const SPACE = { x0: 20, y0: 10, x1: 410, y1: 287 }, TITLE = { x: 230, y: 227 };

const letters = (s: string) => s.replace(/−/g, "-").replace(/…/g, "...");
/** Real width of lettering whose capitals are `h` tall. */
export const wide = (s: string, h: number) => [...letters(s)].reduce((n, c) => n + (ISO_WIDTHS[c] ?? 0.5), 0) * (h / ISO_CAP);
export function clip(s: string, h: number, max: number) { if (wide(s, h) <= max) return s; while (s && wide(s + "...", h) > max) s = s.slice(0, -1); return s.trimEnd() + "..."; }
export function wrap(s: string, h: number, max: number): string[] {
  const out: string[] = [];
  for (const word of s.split(" ")) { if (out.length && wide(out.at(-1) + " " + word, h) <= max) out[out.length - 1] += " " + word; else out.push(word); }
  return out;
}
const hit = (a: Box2, b: Box2) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
type Say = { at?: "start" | "middle" | "end"; turn?: boolean; back?: boolean };

export class Sheet {
  private out: string[] = [];
  /** Where every piece of lettering sits, so nothing is written on top of anything else. Tests read it. */
  readonly words: (Box2 & { s: string })[] = [];
  /** Areas lettering should keep out of, such as holes. */
  readonly keep: Box2[] = [];
  /** Lettering before this index belongs to the frame and title block. */
  framed = 0;
  /** Page boxes of every line drawn after the frame, for the same reason. */
  readonly lines: Box2[] = [];
  protected saw(x1: number, y1: number, x2: number, y2: number) { if (this.framed) this.lines.push({ x0: Math.min(x1, x2), x1: Math.max(x1, x2), y0: Math.min(y1, y2), y1: Math.max(y1, y2) }); }
  constructor(readonly w = 420, readonly h = 297) {}
  add(s: string) { this.out.push(s); return this; }
  line(x1: number, y1: number, x2: number, y2: number, width = THIN, dash = "") { this.saw(x1, y1, x2, y2); return this.add(`<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${INK}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`); }
  rect(x: number, y: number, w: number, h: number, width = THIN, fill = "none") { this.saw(x, y, x + w, y + h); return this.add(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`); }
  circle(x: number, y: number, r: number, width = THIN, fill = "none") { this.saw(x - r, y - r, x + r, y + r); return this.add(`<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`); }
  /** `h` is the height of a capital letter: 2.5, 3.5, 5 or 7 mm. `y` is the baseline. */
  text(x: number, y: number, s: unknown, h = 2.5, o: Say = {}) {
    const str = letters(String(s)), w = wide(str, h), a = o.at === "middle" ? -w / 2 : o.at === "end" ? -w : 0;
    const box: Box2 = o.turn ? { x0: x - h, x1: x, y0: y - w - a, y1: y - a } : { x0: x + a, x1: x + a + w, y0: y - h, y1: y };
    if (str.trim()) this.words.push({ ...box, s: str });
    if (o.back) this.add(`<rect x="${n2(box.x0 - 0.4)}" y="${n2(box.y0 - 0.4)}" width="${n2(box.x1 - box.x0 + 0.8)}" height="${n2(box.y1 - box.y0 + 0.8)}" fill="#fff"/>`);
    return this.add(`<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(h / ISO_CAP)}" font-family="osifont,ISOCPEUR,sans-serif" fill="${INK}"${o.at && o.at !== "start" ? ` text-anchor="${o.at}"` : ""}${o.turn ? ` transform="rotate(-90 ${n2(x)} ${n2(y)})"` : ""}>${esc(str)}</text>`);
  }
  para(x: number, y: number, s: string, width: number, h = 2.5) { for (const l of wrap(s, h, width)) { this.text(x, y, l, h); y += h * 1.7; } return y; }
  segs(list: Seg[], map: Map2, width: number, dash = "") {
    if (!list.length) return this;
    for (const p of strokes(list)) { const q = p.map(([x, y]) => map(x, y)); q.slice(1).forEach((b, i) => this.saw(q[i][0], q[i][1], b[0], b[1])); }
    const d = strokes(list).map((p) => "M" + p.map(([x, y]) => map(x, y).map(n2).join(" ")).join("L")).join("");
    return this.add(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
  }
  /** Draws a view centred on (cx, cy) and returns the page position of any model point in it. */
  view(l: Look, cx: number, cy: number, scale: number): Map2 {
    const mx = (l.box.x0 + l.box.x1) / 2, my = (l.box.y0 + l.box.y1) / 2, map: Map2 = (x, y) => [cx + (x - mx) * scale, cy - (y - my) * scale];
    this.segs(l.hidden, map, THIN, HIDDEN).segs(l.seen, map, WIDE);
    return map;
  }
  arrow(x: number, y: number, dx: number, dy: number, size = 2.5) { const k = size * 0.18; return this.add(`<path d="M${n2(x)} ${n2(y)}L${n2(x - dx * size - dy * k)} ${n2(y - dy * size + dx * k)}L${n2(x - dx * size + dy * k)} ${n2(y - dy * size - dx * k)}Z" fill="${INK}"/>`); }
  private boxed(x: number, y: number, s: string, h: number, turn = false) { const w = wide(s, h) + 1.6; return turn ? this.rect(x - h - 0.8, y - w / 2, h + 1.6, w) : this.rect(x - w / 2, y - h - 0.8, w, h + 1.6); }
  /** Horizontal dimension at page height `y`. `exact` boxes the number: a theoretically exact dimension. */
  dimH(a: Point, b: Point, y: number, label: string, exact = false) {
    if (a[0] > b[0]) [a, b] = [b, a];
    for (const p of [a, b]) { const s = Math.sign(y - p[1]) || 1; this.line(p[0], p[1] + s * 0.8, p[0], y + s * 1.5); }
    const gap = b[0] - a[0], w = wide(label, 3.5), out = gap < 8;
    if (out) { this.line(a[0] - 6, y, b[0] + (gap < w + 2 ? w + 4.5 : 6), y).arrow(a[0], y, 1, 0).arrow(b[0], y, -1, 0); }
    else this.line(a[0], y, b[0], y).arrow(a[0], y, -1, 0).arrow(b[0], y, 1, 0);
    const x = gap < w + 2 ? b[0] + 3.5 + w / 2 : (a[0] + b[0]) / 2, up = exact ? 1.8 : 1;
    if (exact) this.boxed(x, y - up, label, 3.5);
    return this.text(x, y - up, label, 3.5, { at: "middle" });
  }
  dimV(a: Point, b: Point, x: number, label: string, exact = false) {
    if (a[1] > b[1]) [a, b] = [b, a];
    for (const p of [a, b]) { const s = Math.sign(x - p[0]) || 1; this.line(p[0] + s * 0.8, p[1], x + s * 1.5, p[1]); }
    const gap = b[1] - a[1], w = wide(label, 3.5), out = gap < 8;
    if (out) this.line(x, a[1] - (gap < w + 2 ? w + 4.5 : 6), x, b[1] + 6).arrow(x, a[1], 0, 1).arrow(x, b[1], 0, -1);
    else this.line(x, a[1], x, b[1]).arrow(x, a[1], 0, -1).arrow(x, b[1], 0, 1);
    const y = gap < w + 2 ? a[1] - 3.5 - w / 2 : (a[1] + b[1]) / 2, left = exact ? 1.8 : 1;
    if (exact) this.boxed(x - left, y, label, 3.5, true);
    return this.text(x - left, y, label, 3.5, { at: "middle", turn: true });
  }
  /** Angle at `c` between page directions `a0` and `a1`, in degrees, clockwise from the right. */
  dimA(c: Point, r: number, a0: number, a1: number, label: string) {
    const at = (a: number, q = r): Point => [c[0] + Math.cos((a * Math.PI) / 180) * q, c[1] + Math.sin((a * Math.PI) / 180) * q], [p, q] = [at(a0), at(a1)];
    this.line(...c, ...at(a0, r + 2)).add(`<path d="M${p.map(n2).join(" ")}A${r} ${r} 0 0 ${a1 > a0 ? 1 : 0} ${q.map(n2).join(" ")}" fill="none" stroke="${INK}" stroke-width="${THIN}"/>`);
    const mid = at((a0 + a1) / 2, r + 1.5), right = mid[0] >= c[0];
    return this.text(mid[0] + (right ? 0.5 : -0.5), mid[1] + 1.4, label, 3.5, { at: right ? "start" : "end" });
  }
  leader(from: Point, to: Point, label: string, end: "arrow" | "dot" = "arrow") {
    const right = to[0] >= from[0], n = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, w = wide(label, 3.5);
    this.line(...from, ...to).line(to[0], to[1], to[0] + (right ? w + 2 : -w - 2), to[1]);
    if (end === "arrow") this.arrow(from[0], from[1], (from[0] - to[0]) / n, (from[1] - to[1]) / n); else this.circle(from[0], from[1], 0.5, 0, INK);
    return this.text(to[0] + (right ? 1 : -1), to[1] - 1, label, 3.5, { at: right ? "start" : "end" });
  }
  /** Centre lines through a round feature, carried a little past its edge. */
  mark(x: number, y: number, r: number) { const e = r + 1.6; return r < 3 ? this.line(x - e, y, x + e, y).line(x, y - e, x, y + e) : this.line(x - e, y, x + e, y, THIN, CENTRE).line(x, y - e, x, y + e, THIN, CENTRE); }
  /** Writes a short reference in the nearest clear spot around a feature, with a leader if it has to move away. */
  refer(x: number, y: number, r: number, s: string, h = 2.5) {
    const w = wide(s, h);
    for (const far of [0.9, 2.5, 5, 8, 12, 17, 23, 30]) for (const deg of [-45, -135, 45, 135, 0, 180, -90, 90, -20, -160, 20, 160, -70, -110, 70, 110]) {
      const a = (deg * Math.PI) / 180, px = x + Math.cos(a) * (r + far), py = y + Math.sin(a) * (r + far);
      const left = Math.cos(a) < -0.3, mid = Math.abs(Math.cos(a)) <= 0.3, x0 = mid ? px - w / 2 : left ? px - w : px, y1 = py + (Math.sin(a) > 0.3 ? h : Math.sin(a) < -0.3 ? 0 : h / 2);
      const box: Box2 = { x0: x0 - 0.6, x1: x0 + w + 0.6, y0: y1 - h - 0.6, y1: y1 + 0.6 };
      if ([...this.words, ...this.keep].some((b) => hit(b, box)) || box.x0 < SPACE.x0 || box.x1 > SPACE.x1 || box.y0 < SPACE.y0 || box.y1 > SPACE.y1) continue;
      if (far > 2) this.line(x + Math.cos(a) * r, y + Math.sin(a) * r, px, py);
      return this.text(x0, y1, s, h, { back: true });
    }
    return this.text(x + r, y - r, s, h, { back: true });
  }
  /** Feature control frame: position within a round zone, then its datums. */
  position(x: number, y: number, zone: string, datums: string[]) {
    const H = 7; let cx = x;
    const cell = (w: number, s: string) => { this.rect(cx, y, w, H); if (s) this.text(cx + w / 2, y + 5.25, s, 3.5, { at: "middle" }); cx += w; };
    cell(H, ""); this.circle(x + H / 2, y + H / 2, 1.5).line(x + 1, y + H / 2, x + H - 1, y + H / 2).line(x + H / 2, y + 1, x + H / 2, y + H - 1);
    cell(wide(zone, 3.5) + 3, zone); for (const d of datums) cell(H, d);
    return cx;
  }
  /** Datum feature letter on a surface. `dx, dy` points away from the material. */
  datum(x: number, y: number, dx: number, dy: number, letter: string, far = 5) {
    const k = 1.5; this.add(`<path d="M${n2(x + dy * k)} ${n2(y - dx * k)}L${n2(x - dy * k)} ${n2(y + dx * k)}L${n2(x + dx * 2.4)} ${n2(y + dy * 2.4)}Z" fill="${INK}"/>`);
    const ex = x + dx * far, ey = y + dy * far, cx = ex + dx * 3, cy = ey + dy * 3;
    return this.line(x, y, ex, ey).rect(cx - 3, cy - 3, 6, 6, THIN, "#fff").text(cx, cy + 1.75, letter, 3.5, { at: "middle" });
  }
  /** Columns size themselves to their contents. `up` grows it upwards from `y`, with the heading at the bottom. Returns the far edge. */
  table(x: number, y: number, head: string[], rows: unknown[][], o: { up?: boolean; width?: number; row?: number; exact?: number[]; flex?: number; right?: boolean } = {}) {
    const h = 2.5, H = o.row ?? 5, cells = rows.map((r) => r.map(String));
    const w = head.map((t, i) => Math.max(wide(t, h) + (o.exact?.includes(i) ? 2 : 0), ...cells.map((r) => wide(r[i], h))) + 3), sum = () => w.reduce((a, b) => a + b, 0);
    if (o.width) w[o.flex ?? w.indexOf(Math.max(...w))] += o.width - sum();
    const total = sum(); if (o.right) x -= total;
    const row = (r: string[], k: number, top = false) => {
      const y0 = o.up ? y - H * (k + 1) : y + H * k; let cx = x;
      r.forEach((c, i) => { this.text(cx + 1.5, y0 + H / 2 + h / 2, clip(c, h, w[i] - 2.4), h); if (top && o.exact?.includes(i)) this.rect(cx + 0.6, y0 + 0.5, wide(c, h) + 1.8, H - 1); cx += w[i]; });
      this.line(x, o.up ? y0 : y0 + H, x + total, o.up ? y0 : y0 + H, top ? WIDE : THIN);
    };
    row(head, 0, true); cells.forEach((r, i) => row(r, i + 1));
    const all = H * (rows.length + 1), y0 = o.up ? y - all : y; let cx = x;
    for (const q of w.slice(0, -1)) { cx += q; this.line(cx, y0, cx, y0 + all); }
    this.rect(x, y0, total, all, WIDE);
    return { x0: x, x: x + total, y: o.up ? y0 : y0 + all };
  }
  svg(label: string, embed = false) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}mm" height="${this.h}mm" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(label)}">${embed ? `<style>${FONT_CSS}</style>` : ""}<rect width="${this.w}" height="${this.h}" fill="#fff"/>${this.out.join("")}</svg>`; }
}
export const FONT_CSS = `@font-face{font-family:osifont;src:url(data:font/woff;base64,${ISO_FONT})}`;
/** A sheet saved on its own must carry its lettering with it. */
export const standalone = (svg: string) => svg.replace(/(<svg[^>]*>)/, `$1<style>${FONT_CSS}</style>`);

export type Title = { title: string; sub: string; number: string; sheet: string; scale: string; date: string; type: string; material: string; tolerances: string;
  history: { rev: string; on: string; what: string }[];
  /** Diagrams have no units, texture or projection. */
  flat?: boolean };
export function frame(s: Sheet, t: Title) {
  const { x0, y0, x1, y1 } = SPACE, cx = 210, cy = 148.5;
  s.rect(x0, y0, x1 - x0, y1 - y0, 0.7).rect(15, 5, 400, 287, WIDE);
  for (const [a, b, c, d] of [[cx, 5, cx, 15], [cx, 292, cx, 282], [15, cy, 25, cy], [415, cy, 405, cy]]) s.line(a, b, c, d, 0.7);
  for (let i = -3; i <= 3; i++) if (i) { s.line(cx + i * 50, 5, cx + i * 50, 10, WIDE).line(cx + i * 50, 287, cx + i * 50, 292, WIDE); }
  for (let i = -2; i <= 2; i++) if (i) { s.line(15, cy + i * 50, 20, cy + i * 50, WIDE).line(410, cy + i * 50, 415, cy + i * 50, WIDE); }
  for (let i = 0; i < 8; i++) { const x = cx - 175 + i * 50; s.text(x, 9.2, i + 1, 3.5, { at: "middle" }); s.text(x, 291.2, i + 1, 3.5, { at: "middle" }); }
  "ABCDEF".split("").forEach((l, i) => { const y = cy - 125 + i * 50 + 1.75; s.text(17.5, y, l, 3.5, { at: "middle" }); s.text(412.5, y, l, 3.5, { at: "middle" }); });
  for (const [x, y, a, b] of [[0, 0, 1, 1], [420, 0, -1, 1], [420, 297, -1, -1], [0, 297, 1, -1]]) s.add(`<path d="M${x} ${y}h${a * 10}v${b * 5}h${-a * 5}v${b * 5}h${-a * 5}z" fill="#000"/>`);

  const { x, y } = TITLE;
  s.rect(x, y, 180, 60, 0.7, "#fff");
  const cell = (a: number, b: number, w: number, h: number, name: string, value: string, big = 3.5) => { s.rect(x + a, y + b, w, h, WIDE).text(x + a + 1, y + b + 3, name, 1.8); if (value) s.text(x + a + 1.5, y + b + h - 2, clip(value, big, w - 3), big); };
  cell(0, 0, 62, 12, "Material and process", t.material, 2.5); cell(62, 0, 62, 12, "General tolerances (proposed)", t.tolerances, 2.5); cell(124, 0, 22, 12, "Scale", t.scale); cell(146, 0, 34, 12, "Projection", "");
  // Third angle: the view from the left is drawn on the left.
  const px = x + 155, py = y + 7.4;
  if (!t.flat) s.circle(px, py, 3.2, WIDE).circle(px, py, 1.7, WIDE).add(`<path d="M${px + 7} ${py - 1.7}L${px + 16} ${py - 3.2}V${py + 3.2}L${px + 7} ${py + 1.7}Z" fill="none" stroke="#000" stroke-width="${WIDE}"/>`).line(px - 4.6, py, px + 4.6, py, THIN, CENTRE).line(px, py - 4.2, px, py + 4.2).line(px + 5.5, py, px + 17.5, py, THIN, CENTRE);
  s.rect(x, y + 12, 80, 24, WIDE).text(x + 1, y + 15, "Title, supplementary title", 1.8).text(x + 2, y + 24, clip(t.title, 5, 76), 5).text(x + 2, y + 32, clip(t.sub, 3.5, 76), 3.5);
  cell(80, 12, 60, 12, "Created by", "Protoran Bench, by computer", 2.5); cell(80, 24, 60, 12, "Approved by", "Nobody yet"); cell(140, 12, 40, 12, "Legal owner", "Not stated", 2.5); cell(140, 24, 40, 12, "Units", t.flat ? "-" : "mm");
  cell(0, 36, 80, 12, "Document type", t.type); cell(0, 48, 80, 12, "Document status", "DRAFT. Not released", 3.5);
  cell(80, 36, 60, 12, "Drawing number", t.number); cell(140, 36, 40, 12, "Surface texture", t.flat ? "-" : "As printed", 2.5);
  cell(80, 48, 20, 12, "Language", "en"); cell(100, 48, 40, 12, "Date of issue", t.date); cell(140, 48, 20, 12, "Revision", t.history.at(-1)!.rev); cell(160, 48, 20, 12, "Sheet", t.sheet);
  // Revision history, top right.
  s.table(300, 10, ["Rev.", "Change", "Date", "Approved"], t.history.slice(-2).map((h) => [h.rev, clip(h.what, 2.5, 54), h.on, "-"]), { width: 110, flex: 1 });
  s.framed = s.words.length;
}
