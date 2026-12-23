// A small PDF writer for pages that have to come out of a printer at their true size. Millimetres, y up from the bottom left corner, and nothing that needs a library.
import { zlibSync } from "fflate";

export type At = readonly [number, number];
/** Thousandths of the letter size, for the characters from space to tilde, in Helvetica and Helvetica Bold. Every PDF reader has both. */
const PLAIN = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ").map(Number);
const BOLD = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584".split(" ").map(Number);
/** Characters beyond plain English that the built-in lettering has, by the byte that stands for each. */
const MORE: Record<string, number> = { "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "–": 150, "—": 151 }, INSTEAD: Record<string, string> = { "⌀": "Ø", "−": "-", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8", "Ω": "ohm", "≤": "<=", "≥": ">=" }, WIDE: Record<number, number> = { 133: 1000, 145: 222, 146: 222, 147: 333, 148: 333, 150: 556, 151: 1000, 160: 278, 176: 400, 188: 834, 189: 834, 190: 834, 215: 584, 216: 778 };
const bytes = (s: string) => [...s].map((c) => INSTEAD[c] ?? c).join("").split("").map((c) => MORE[c] ?? (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
/** How wide some words come out, mm. */
export const wideAs = (s: string, size: number, bold = false) => (bytes(s).reduce((a, c) => a + (c >= 32 && c < 127 ? (bold ? BOLD : PLAIN)[c - 32] : (WIDE[c] ?? 556)), 0) * size) / 1000;
export const wrapped = (s: string, size: number, room: number, bold = false) => s.split(" ").reduce<string[]>((l, w) => { if (l.length && wideAs(`${l.at(-1)} ${w}`, size, bold) <= room) l[l.length - 1] += ` ${w}`; else l.push(w); return l; }, []);
const n = (v: number) => String(Math.round(v * 1000) / 1000 + 0), safe = (s: string) => bytes(s).map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c < 127 && c > 31 ? String.fromCharCode(c) : `\\${c.toString(8).padStart(3, "0")}`)).join("");
export type Style = { w?: number; dash?: number[]; /** 0 is black and 1 is white. */ grey?: number; fill?: number; shut?: boolean };
/** One page being drawn. */
export class Leaf {
  private readonly out: string[] = []; constructor(readonly w = 210, readonly h = 297) {}
  line(l: readonly At[], o: Style = {}) { if (l.length < 2) return this; const { w = 0.25, dash = [], grey = 0, fill, shut } = o; this.out.push(`${n(w)} w [${dash.map(n).join(" ")}] 0 d ${n(grey)} G${fill === undefined ? "" : ` ${n(fill)} g`}`, l.map((p, i) => `${n(p[0])} ${n(p[1])} ${i ? "l" : "m"}`).join(" ") + (shut ? " h" : ""), fill === undefined ? "S" : w ? "B" : "f"); return this; }
  rect(x: number, y: number, w: number, h: number, o: Style = {}) { return this.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { ...o, shut: true }); }
  ring(x: number, y: number, r: number, o: Style = {}) { return this.line(Array.from({ length: 48 }, (_, i): At => [x + r * Math.cos((i * Math.PI) / 24), y + r * Math.sin((i * Math.PI) / 24)]), { ...o, shut: true }); }
  /** `size` is the letter size in mm: 4.2 is 12 point. `back` clears the paper behind it. */
  text(x: number, y: number, s: string, size = 3.5, o: { at?: "start" | "middle" | "end"; bold?: boolean; turn?: number; grey?: number; back?: boolean } = {}) {
    const wide = wideAs(s, size, o.bold), a = ((o.turn ?? 0) * Math.PI) / 180, c = Math.cos(a), t = Math.sin(a), off = o.at === "middle" ? -wide / 2 : o.at === "end" ? -wide : 0, X = x + c * off, Y = y + t * off; if (o.back) { const p = (u: number, v: number): At => [X + c * u - t * v, Y + t * u + c * v]; this.line([p(-0.8, -size * 0.28), p(wide + 0.8, -size * 0.28), p(wide + 0.8, size * 0.82), p(-0.8, size * 0.82)], { w: 0, fill: 1, shut: true }); }
    this.out.push(`BT ${n(o.grey ?? 0)} g /${o.bold ? "B" : "R"} ${n(size)} Tf ${n(c)} ${n(t)} ${n(-t)} ${n(c)} ${n(X)} ${n(Y)} Tm (${safe(s)}) Tj ET`); return this;
  }
  para(x: number, y: number, s: string, room: number, size = 3.5, o: { bold?: boolean; step?: number } = {}) { for (const l of wrapped(s, size, room, o.bold)) { this.text(x, y, l, size, o); y -= size * (o.step ?? 1.35); } return y; }
  arrow(x: number, y: number, dx: number, dy: number, size = 4) { const l = Math.hypot(dx, dy) || 1, u = dx / l, v = dy / l; return this.line([[x, y], [x - u * size - v * size * 0.3, y - v * size + u * size * 0.3], [x - u * size + v * size * 0.3, y - v * size - u * size * 0.3]], { w: 0, fill: 0, shut: true }); }
  /** Draws something with everything outside a box left off. */
  within(x: number, y: number, w: number, h: number, draw: () => unknown) { this.out.push(`q ${n(x)} ${n(y)} ${n(w)} ${n(h)} re W n`); draw(); this.out.push("Q"); return this; }
  get body() { return `2.834645669 0 0 2.834645669 0 0 cm 1 j 1 J\n${this.out.join("\n")}\n`; }
}
const latin = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
/** The file. It asks the reader not to shrink the pages to fit. */
export function pdf(leaves: Leaf[], title: string): Uint8Array {
  const parts: Uint8Array[] = [], at: number[] = []; let size = 0; const put = (...l: (string | Uint8Array)[]) => { for (const x of l) { const b = typeof x === "string" ? latin(x) : x; parts.push(b); size += b.length; } }, obj = (no: number, ...l: (string | Uint8Array)[]) => { at[no] = size; put(`${no} 0 obj\n`, ...l, "\nendobj\n"); }, first = 6, pt = (v: number) => n(v * 2.834645669);
  put("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"); obj(1, "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None /PickTrayByPDFSize true >> >>"); obj(2, `<< /Type /Pages /Count ${leaves.length} /Kids [${leaves.map((_, i) => `${first + i * 2} 0 R`).join(" ")}] >>`);
  for (const [no, face] of [[3, "Helvetica"], [4, "Helvetica-Bold"]] as const) obj(no, `<< /Type /Font /Subtype /Type1 /BaseFont /${face} /Encoding /WinAnsiEncoding >>`); obj(5, `<< /Title (${safe(title)}) /Producer (Bench) >>`);
  leaves.forEach((l, i) => { const z = zlibSync(latin(l.body), { level: 9 }); obj(first + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(l.w)} ${pt(l.h)}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${first + i * 2 + 1} 0 R >>`); obj(first + i * 2 + 1, `<< /Length ${z.length} /Filter /FlateDecode >>\nstream\n`, z, "\nendstream"); });
  const table = size, count = first + leaves.length * 2; put(`xref\n0 ${count}\n0000000000 65535 f \n`, ...Array.from({ length: count - 1 }, (_, i) => `${String(at[i + 1]).padStart(10, "0")} 00000 n \n`), `trailer\n<< /Size ${count} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const out = new Uint8Array(size); let k = 0; for (const p of parts) { out.set(p, k); k += p.length; } return out;
}
