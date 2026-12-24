// A box with something that turns on the outside of it: a handle on its side, a dial on its top, a wheel on its front. The motor and whatever else the axle carries are inside.
import { aboard, still } from "./aboard";
import { along, axle, axleFor, crank, wheelOn, type Along } from "./moves";
import { wallOf } from "../pieces";
import type { Piece, Table, Vec } from "./way";

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v)), low = (p: Piece) => p.name.toLowerCase();
export const BOX = /\b(?:box|case|casing|housing|enclosure|body|cabinet|shell)$/i;
/** Rides on the axle inside. */
const ON_IT = /\b(?:coil|magnet|generator|dynamo|drum|cam|gear|cog|pulley|flywheel|cylinder|roller|burr|worm)s?$/i, FLAT = /\b(?:dial|platform|platter|turn ?table|disc|plate|tray)s?$/i;

/** `main` is what turns where you can see it. Without one it's only the crank. */
export function onBox(t: Table, box: Piece, main: Piece | undefined, says: string): void {
  const W = t.W, first = (r: string) => t.all(r)[0], turner = first("crank"), motor = first("motor"), a: Along = !main ? 1 : FLAT.test(main.name) || t.word(main)?.side === "top" ? 2 : 0, hand = turner ? clamp(0.2 * W[main ? 0 : 1], 16, 50) : 0, ht = main ? clamp(0.045 * Math.min(W[1], a ? W[0] : W[2]), 3, 40) : 0, ahead = main ? ht + 3 : 0;
  // The box gives up some of its size to what sticks out of it.
  const s = t.fit(box, [0.98 * W[0] - (a === 0 ? ahead : 0) - (main && a === 0 ? hand : 0), 0.98 * W[1] - (main && a === 0 ? 0 : hand), 0.98 * W[2] - (a === 2 ? ahead : 0)]), c: Vec = [a === 0 ? (hand - ahead) / 2 : 0, main && a === 0 ? 0 : hand / 2, s[2] / 2]; if (box.guess && !["box", "cup", "tube"].includes(box.shape)) t.turnInto(box, "box", ["cloth", "felt", "foam", "rubber", "rope"].includes(box.of) ? "wood" : box.of); box.role = "foot"; t.put(box, { at: c, size: s, on: [] }); /* A stand behind it leans it back, and isn't what the axle runs in. */ for (const p of t.all("post")) { delete p.role; const w_ = t.word(p)?.side; if (t.host(p) === box && w_ && ["front", "back", "left", "right", "underneath"].includes(w_)) p.side = w_; }
  const w = wallOf(box.of, s), half = s[a] / 2, D = main ? 0.8 * Math.min(s[1], a ? s[0] : s[2]) : 0, run = axleFor(t, { push: 15, gap: 0.4 * s[a], over: !turner, piece: first("axle"), most: Math.max(5, 0.05 * Math.max(...s)) }), M: Vec = [40, 40, 52].map((v) => v * Math.min(1, (0.7 * Math.min(...s.filter((_, i) => i !== a))) / 40, (0.7 * (s[a] - 2 * w)) / 52)) as Vec;
  if (motor && main) { t.put(motor, { at: along(c, a, half - w - M[2] / 2), size: M, ...(a === 0 ? { tip: 90 } : {}), on: [box] }); motor.held = { fix: "screwed to the inside of the wall", how: "Put two screws through the wall into the holes round its shaft, so the shaft sticks straight out." }; }
  // By hand the axle goes right through, with the handle at the other end: behind a wheel, or on the right when that's all there is.
  const alone = !main, from = turner && !(main && a === 2) ? -half - 10 : motor && main ? half - w - 0.3 : -half + w + 1, to = alone ? 0.86 * half : half + 1.5 + ht + 1.5, both = turner || !motor, ax = axle(t, { ...run, ball: undefined }, { at: c, along: a, from, to, in: [...(alone ? [] : [{ p: box, at: half - w / 2 }]), ...(both && a !== 2 ? [{ p: box, at: -half + w / 2 }] : [])], turns: turner ? `Turn the ${low(turner)}` : says, piece: first("axle"), name: motor && main ? "Motor shaft" : "Axle" });
  if (main) wheelOn(t, main, ax.p, { at: along(c, a, half + 1.5 + ht / 2), along: a, d: t.fit(main, [D, D, D])[1], wide: ht });
  if (turner && !(main && a === 2)) crank(t, ax.p, { at: along(c, a, -half), along: a, side: -1, d: run.d, most: s[2] / 2 - 8, piece: turner });
  // A crank with a dial on top turns it from the side, by a second axle.
  else if (turner) { const b = axle(t, { ...run, ball: undefined }, { at: c, along: 1, from: -s[1] / 2 - 10, to: 0, in: [{ p: box, at: -s[1] / 2 + w / 2 }], turns: `Turn the ${low(turner)}`, name: "Crank axle" }); crank(t, b.p, { at: along(c, 1, -s[1] / 2), along: 1, side: -1, d: run.d, most: s[2] / 2 - 8, piece: turner }); const m = t.motions.find((q) => q.id === ax.id); if (m && b.id) m.by = { id: b.id, ratio: 1 }; t.say("Two bevel gears inside, one on each axle, take the turning round the corner"); }
  // What the axle carries inside is threaded onto it in a row. The rest of what hung on the works goes in the box, or on its front when somebody has to see it or press it.
  const works = new Set<Piece | undefined>([turner, motor, ax.p, main, ...t.all("bearing")]), from_ = (p: Piece, n = 0): boolean => { const h = t.host(p); return !!h && h !== box && n < 9 && (works.has(h) || (!t.placed(h) && from_(h, n + 1)) || threaded.includes(h)); }, threaded: Piece[] = [], room = motor && main ? 0 : 2 * half - 2 * w, loose = t.pieces.filter((p) => p.n && !t.placed(p) && p !== box);
  for (const p of loose) if (ON_IT.test(p.name) && from_(p) && threaded.length < 4 && room > 20) threaded.push(p); const across = 0.5 * Math.min(...s.filter((_, i) => i !== a)), each = Math.min((0.5 * room) / Math.max(1, threaded.length), 0.5 * across); threaded.forEach((p, i) => { wheelOn(t, p, ax.p, { at: along(c, a, (i + 0.5 - threaded.length / 2) * each * 1.15), along: a, d: across, wide: each }); });
  if (main) aboard(t, { with: [main], at: along(c, a, half + 1.5 + ht / 2), along: a, d: D, wide: ht, still: [box], fast: !!motor });
  for (const p of loose) if (!t.placed(p) && (from_(p) || works.has(t.host(p)) || threaded.includes(t.host(p)!))) { p.on = t.pieces.indexOf(box); const seen = still(p) && !/\b(?:battery|driver|power \w+|board|circuit \w+|controller|motor|cable|cord|wiring|connector)s?\b/i.test(p.name); p.side = seen ? (a === 0 && main ? "top" : "front") : "inside"; if (seen) p.spot = "near the top"; }
}
