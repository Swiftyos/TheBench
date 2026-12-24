// What goes along on something that turns. Several of the same go round the middle evenly, different ones sit opposite each other, and long ones stand in holes, slanted when it goes fast. One by itself goes in the middle, or gets a weight opposite. What has no part in the turning goes on what stands still.
import { kindOf } from "./kinds";
import { laid, pointing, RAD, type Along } from "./moves";
import { stockUp, weigh, type Piece, type Seat, type Table, type Vec } from "./way";
import { wallOf } from "../pieces";
import { join, plate, put, type Solid, type V2 } from "../../machine/solid";
import type { Bitty } from "../forms";

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v)), low = (p: Piece) => p.name.toLowerCase(), LIMP = new Set(["cloth", "felt", "foam", "rubber", "paper", "card", "leather", "rope", "electronics"]);
/** Has a wire or a button on it: it belongs where a hand can reach it and nothing turns past it. */
const WIRED = /\b(?:switch(?:es)?|contact|button|battery(?: (?:holder|pack|box|case))?|display|screen|control \w+|controller|(?:circuit|control|arduino|bread|driver) ?board|sensor|detector|encoder|plug|socket|speaker|power (?:supply|pack|bank)|driver|connector|meter|gauge|timer)s?$/i;
/** Carries the rest, hangs it up or has words on it. */
const CARRIES = /\b(?:cable|cord|wiring|flex|motor|sign|label|name ?plate|instructions|foot|feet|legs?|bracket|housing|enclosure|hook|chain|(?:line|rope|cord|string|yarn) guide)s?$/i;
const LAMP = /\b(?:bulb|lamp|lantern|(?:spot|flood|night|garden)? ?light)$/i, STUCK = /\b(?:tube|vial|sample(?: \w+)?|cuvette|bottle|jar|candle|pen|pencil|crayon|marker|brush|stick|lollipop|flower|skewer)s?$/i, HUNG = /\b(?:star|bell|chime|charm|pendant|ornament|cloud|moon|butterfly|bauble|tassel|planet)s?$/i;
/** Faces the way it goes round, and isn't just decoration on the edge. */
const RUNS = /\b(?:horse|pony|animal|unicorn|car|boat|plane|rocket|train|sleigh|swan|rider|bike)s?$/i, KNOB = /\b(?:knob|handle|grip)s?$/i, PIN = /\b(?:peg|pin|nail|dowel)s?$/i;

export type Turning = {
  /** What turns, and everything that goes round with it. */ with: Piece[]; /** The middle of it, and which way its axle points. */ at: Vec; along: Along;
  /** How wide it is across, and how thick along its axle. */ d: number; wide: number; /** What stands still, the best place first. */ still: Piece[];
  /** Nothing nearer the middle than this. */ hub?: number; /** Room over it, and under it. */ over?: number; under?: number; /** A motor turns it. */ fast?: boolean;
  /** These go round too, though they have a job. */ also?: Piece[]; /** It's a tube bent round, this thick, so things sit on that. */ tube?: number;
};
/** Has no part in the turning. */
export const still = (p: Piece) => WIRED.test(p.name) || CARRIES.test(p.name) || (LAMP.test(p.name) && p.n < 3);
/** Which of what's on it goes round with it, and which doesn't. Whatever is on one of those stays on it, but a lamp wants to be up high. */
export function crowd(t: Table, on: Piece[], whole = false): { go: Piece[]; stay: Piece[] } {
  const go: Piece[] = [], stay: Piece[] = [];
  for (const p of t.pieces) { if (p.n < 1 || t.placed(p) || p.role || p.shape === "hole" || p.shape === "slot") continue; const first = t.host(p), seen = new Set([p]); let h = first; while (h && !on.includes(h) && !t.placed(h) && !seen.has(h)) { seen.add(h); h = t.host(h); } if (!h || !first || !on.includes(h)) continue; const direct = first === h || whole; if (still(p) && (direct || (LAMP.test(p.name) && WIRED.test(first.name)))) stay.push(p); else if (direct && p.shape !== "cord") go.push(p); }
  return { go, stay };
}
/** Long things that stand in a hole each. */
const stuck = (t: Table, p: Piece) => STUCK.test(p.name) || (/\bwells?$/i.test(p.name) && p.n > 1) ? t.size(p) : undefined;
/** How thick it has to be for whatever stands in holes in it. */
export const holes = (t: Table, on: Piece[], d: number, fast = false): number => Math.max(0, ...crowd(t, on).go.map((p) => { const z = stuck(t, p); if (!z) return 0; const [q, L] = long(p, z, d, fast); return fast ? 0.575 * L + 0.33 * q + 3 : clamp(0.25 * L, 6, 30); }));
/** How thick and how long they are when nobody said: small sample tubes are three and a half times as long as they're wide. */
const long = (p: Piece, z: Vec, d: number, fast: boolean): [number, number] => { if (!p.guess && z[2] > z[0]) return [z[0], z[2]]; const L = fast ? clamp(0.3 * d, 20, 120) : clamp(z[2], 1.5 * z[0], 0.6 * d), q = Math.min(fast ? L / 3.5 : z[0], (Math.PI * 0.6 * d) / Math.max(3, p.n) * 0.7); return [q, L]; };

export function aboard(t: Table, o: Turning): void {
  const { at: c, along: a, d } = o, R = d / 2, up = a === 2, face = o.wide / 2, hub = o.hub ?? 0, { go, stay } = crowd(t, o.with, !!o.tube), all = [...(o.also ?? []), ...go, ...(o.still.length ? [] : stay)]; if (o.still.length) settle(t, [...new Set([...stay, ...o.still.flatMap((q) => t.on(q)).filter((p) => !t.placed(p) && !p.role && WIRED.test(p.name))])], o);
  /** So far round, out from the middle, and along the axle. */ const spot = (g: number, r: number, h: number): Vec => { const s = Math.sin(g * RAD) * r, k = Math.cos(g * RAD) * r; return up ? [c[0] + k, c[1] + s, c[2] + h] : a === 0 ? [c[0] + h, c[1] - s, c[2] + k] : [c[0] + s, c[1] + h, c[2] + k]; }, on = o.with.filter((p) => t.placed(p)), lean = (g: number): Partial<Seat> => (up ? { turn: g } : a === 0 ? { roll: g } : { tip: g });
  const sums = [0, 0], weights = (p: Piece, z: Vec, g: number, r: number) => { const m = weigh(p, z) * r; sums[0] += m * Math.cos(g * RAD); sums[1] += m * Math.sin(g * RAD); };
  const sit = (p: Piece, list: number[], ring: number) => {
    let z = t.size(p); const n = list.length, room = (2 * Math.PI * ring) / Math.max(n, 1), hole = stuck(t, p);
    if (o.tube) { t.put(p, ...list.map((g) => ({ at: spot(g, R - o.tube! / 2, face + z[2] / 2 - Math.min(1, o.tube! * 0.1)), size: z, turn: g, on }))); list.forEach((g) => weights(p, z, g, R)); return; }
    if (hole && up) {
      // Its mouth is nearer the middle than its foot, so turning pushes it into its hole and not out of it.
      const [q, L] = long(p, z, d, !!o.fast), l = o.fast ? Math.min(L, (R - hub - 4) / 0.76) : L, s = o.fast ? Math.sin(40 * RAD) : 0, k = o.fast ? Math.cos(40 * RAD) : 1, r = o.fast ? R - 3 - (q / 2) * k - (l / 2) * s : Math.min(ring, R - q * 0.5 - 3), h = o.fast ? face - 0.25 * l * k : face - Math.min(o.wide - 1.5, 0.3 * l) + l / 2; z = [q, q, l]; if (!["rod", "tube", "cup"].includes(p.shape)) t.turnInto(p, "tube", LIMP.has(p.of) ? "clear plastic" : p.of);
      t.put(p, ...list.map((g) => ({ at: spot(g, r, h), size: z, ...(o.fast ? { tip: -40 } : {}), turn: g, on, by: "pocket" as const }))); list.forEach((g) => weights(p, z, g, r));
      if (o.fast) { p.held = { fix: "sits in a slanted hole", how: "Drill each hole at 40 degrees with its mouth nearer the middle, so the turning pushes the tube into it and not out." }; p.more = (k_) => { k_.m.notes.push({ level: "warn", title: "Balance it, and shut it in", detail: "Fill opposite tubes to the same weight, within a gram. Only turn it with a lid or a box round it: whatever comes loose at that speed flies far and hard." }); }; } return;
    }
    if (up && o.under && (p.side === "hanging below" || (HUNG.test(p.name) && p.side !== "top"))) {
      const k = p.guess ? Math.min(1, (0.8 * room) / Math.max(z[0], z[1]), (0.45 * o.under) / z[2]) : 1, drop = Math.min(0.4 * o.under, 200), q = clamp(d * 0.003, 0.8, 3), r = R * 0.9; z = z.map((v) => v * k) as Vec; const thread = t.add({ name: `${p.name.replace(/s$/i, "")} thread`, shape: "cord", of: "rope", does: `hangs the ${low(p)} up`, why: `the ${low(p)} hang${n > 1 ? "" : "s"} from it`, n, on: o.with[0] });
      for (const g of list) t.bar(thread, spot(g, r, -face - drop - 0.5), spot(g, r, -face + 0.4), q, { on }); t.put(p, ...list.map((g) => ({ at: spot(g, r, -face - drop - z[2] / 2), size: z, turn: g, on: [thread] }))); return;
    }
    if (up) {
      // An animal is cut from a board, feet down, looking the way it goes.
      const flat = p.guess ? cutout(p.name) : undefined, runs = !!flat || RUNS.test(p.name), high = Math.min(o.over ?? 1e9, 0.42 * d); if (flat) { const L = Math.min(0.72 * room, high * flat.ratio, 0.5 * d); z = [L, stockUp(LIMP.has(p.of) ? "plywood" : p.of, clamp(L * 0.06, 3, 18)), L / flat.ratio]; t.turnInto(p, "board", LIMP.has(p.of) ? "plywood" : p.of); p.form = flat.form; } else if (p.guess) { const k = Math.min(1, (0.42 * d) / Math.max(z[0], z[1]), (o.over ?? 1e9) / z[2], (0.8 * room) / z[runs ? 0 : 1]); z = z.map((v) => v * k) as Vec; }
      const r = clamp(ring, hub + z[runs ? 1 : 0] / 2, R - z[runs ? 1 : 0] / 2 - 1); t.put(p, ...list.map((g) => ({ at: spot(g, r, face + z[2] / 2), size: z, turn: g + (runs ? 90 : 0), on }))); list.forEach((g) => weights(p, z, g, r)); return;
    }
    // The axle lies down: on the front of it, their tops outwards. Pins are let in and stand out.
    const pin = PIN.test(p.name), q = clamp(Math.min(...z), 2, d * 0.06), wide = Math.min(0.12 * d, [...z].sort((x, y) => y - x)[1], 0.8 * room), l = pin ? clamp(d * 0.06, 8, 45) : q, s = pin ? laid(a, l, q, q) : laid(a, q, wide, wide), r = n > 1 || KNOB.test(p.name) ? R - Math.max(clamp(R * 0.045, 1.6, 22), n > 1 && !pin ? wide / 2 + 1 : 0) : 0, h = face + l / 2 - (pin ? Math.min(o.wide * 0.6, 12) : 0); if (pin) t.turnInto(p, "rod");
    t.put(p, ...list.map((g) => ({ at: spot(g, r, h), size: s, ...(pin ? {} : lean(g)), way: pointing(a), on, ...(pin ? { by: "socket" as const } : {}) }))); list.forEach((g) => weights(p, s, g, r));
  };
  const big = (p: Piece) => { const z = t.size(p); return up && Math.min(z[0], z[1]) > 0.5 * d; }, many = all.filter((p) => p.n > 1).sort((p, q) => q.n - p.n), ones = all.filter((p) => p.n === 1 && !big(p)).sort((p, q) => weigh(q) - weigh(p)), even = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + (360 * i) / n);
  // Rows of the same number stand between each other; others go nearer the middle.
  many.forEach((p, i) => sit(p, even(p.n, many.slice(0, i).some((q) => q.n === p.n) ? 180 / p.n : 0), Math.max(0.72 * R * 0.62 ** many.slice(0, i).filter((q) => q.n !== p.n).length, hub + 2)));
  // The heaviest goes opposite the next.
  if (ones.length > 1 && (up || o.tube)) { const at = even(ones.length), order = at.map((g, i) => (i % 2 ? at[(Math.ceil(ones.length / 2) + (i - 1) / 2) % ones.length] : at[i / 2])); ones.forEach((p, i) => sit(p, [order[i]], 0.62 * R)); }
  else if (!up) for (const p of ones) sit(p, [0], 0.72 * R); else if (ones[0] && (o.fast || o.tube || stuck(t, ones[0]))) sit(ones[0], [0], 0.62 * R);
  const lop = Math.hypot(...sums), rb = 0.78 * R; if (lop / rb > 0.004 * Math.max(1, d / 200) && (o.fast || o.tube || !up) && !t.all("crank").length) {
    // As heavy as it takes at that distance, in steel.
    const v = (lop / rb / 7850) * 1e9, h = clamp(v ** (1 / 3) * 0.6, 2, 0.05 * d + 3), q = Math.sqrt((4 * v) / (Math.PI * h)), g = Math.atan2(sums[1], sums[0]) / RAD + 180, w = t.add({ name: "Balance weight", shape: "disc", of: "steel", does: "weighs as much as what's opposite", why: up ? "or it would shake" : `or it would always stop with the ${low(ones[0] ?? all[0])} at the bottom`, on: o.with[0] }); t.put(w, { at: spot(g, o.tube ? R - o.tube / 2 : rb, face + h / 2), size: laid(a, h, q, q), way: pointing(a), as: "disc", on });
  }
}

/** On what stands still: a lamp up high, what has a wire or a button on its foot in front, where nothing turns past it. */
function settle(t: Table, list: Piece[], o: Turning): void {
  const post = o.still.find((q) => q.role === "post"), foot = o.still.find((q) => q.role === "foot"), two = !!post && post.n > 1;
  for (const p of list) {
    const lamp = LAMP.test(p.name) && !!post, to = lamp ? post : foot ?? post ?? o.still[0], was = t.host(p); p.on = t.pieces.indexOf(to);
    // A box has walls: what somebody wants on one of those goes there.
    const w = t.word(p)?.side; if (to === foot && ["box", "tray"].includes(foot.shape) && t.at(foot)!.size![2] >= 15 && w && ["front", "back", "left", "right"].includes(w)) { p.side = w; continue; }
    if (to === foot && WIRED.test(p.name + (LAMP.test(p.name) ? " switch" : "")) && t.at(foot) && stand(t, p, foot, o)) continue;
    // Behind a single post when something turns in front of it, and on the outside of two.
    if (to === foot) { if (was && !o.still.includes(was)) { p.side = "top"; p.spot = `near the ${t.word(p)?.side === "back" ? "back" : "front"}`; } } else { p.side = o.along === 2 ? "front" : two ? (o.along === 0 ? "front" : "left") : o.along === 0 ? "back" : "right"; p.spot = lamp ? "near the top" : "middle"; }
  }
}
/** Half as far as a piece reaches each way, however it's turned. */
function reach(q: Seat, z: Vec): Vec { const [r, p, y] = [q.roll ?? 0, q.tip ?? 0, q.turn ?? 0].map((v) => v * RAD), out: Vec = [0, 0, 0]; for (let i = 0; i < 3; i++) { let [u, v, w] = [0, 1, 2].map((k) => (k === i ? z[i] / 2 : 0)); [v, w] = [v * Math.cos(r) - w * Math.sin(r), v * Math.sin(r) + w * Math.cos(r)]; [u, w] = [u * Math.cos(p) + w * Math.sin(p), w * Math.cos(p) - u * Math.sin(p)]; [u, v] = [u * Math.cos(y) - v * Math.sin(y), u * Math.sin(y) + v * Math.cos(y)]; out[0] += Math.abs(u); out[1] += Math.abs(v); out[2] += Math.abs(w); } return out; }
/** On the foot as near the front as it goes, clear of what's there and of what turns. When there's no room the foot gets a bit longer at the front. */
function stand(t: Table, p: Piece, foot: Piece, o: Turning): boolean {
  const s = t.at(foot)!, F = s.size!, tray = foot.shape === "tray" ? wallOf(foot.of, F) : 0, top = tray ? s.at[2] - F[2] / 2 + tray : s.at[2] + F[2] / 2, panel = p.guess && /\b(?:panel|display|screen|control \w+)s?$/i.test(p.name); let z = t.size(p); if (panel) { const w = clamp(0.4 * F[1], 24, 180); z = [0.6 * w, w, 0.36 * w]; } else if (p.guess) { const k = Math.min(1, (0.4 * F[1]) / Math.max(z[0], z[1])); z = z.map((v) => v * k) as Vec; }
  const solid = [...t.seats].flatMap(([i, l]) => (t.pieces[i] === foot || o.with.includes(t.pieces[i]) || t.pieces[i].shape === "hole" ? [] : l.map((q) => ({ at: q.at, h: reach(q, q.size ?? t.pieces[i].size) })))), R = o.d / 2 + 3, n = Math.max(1, p.n), wide = z[1] * n + 4 * (n - 1);
  const clear = (x: number, y: number): boolean => { const at: Vec = [x, y, top + z[2] / 2], h: Vec = [z[0] / 2, wide / 2, z[2] / 2]; if (solid.some((b) => b.at.every((v, k) => Math.abs(v - at[k]) < b.h[k] + h[k] + 1.5))) return false; const k = o.along, thick = Math.abs(at[k] - o.at[k]) < o.wide / 2 + h[k] + 3 + (k === 2 ? 0 : 0.08 * o.d); if (!thick) return true; const near = ([0, 1, 2] as const).filter((i) => i !== k).map((i) => Math.max(0, Math.abs(at[i] - o.at[i]) - h[i])); return Math.hypot(...near) > R; };
  const find = (): Vec | undefined => { const round = ["disc", "ring", "ball", "cup"].includes(foot.shape) || s.as === "disc", X = F[0] - z[0] - 4 - 2 * tray, Y = F[1] - wide - 4 - 2 * tray; if (X < 0 || Y < 0) return undefined; for (let i = 0; i <= 12; i++) for (const j of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const u = (0.5 - i / 12) * X, v = (j / 8) * Y; if (round && Math.hypot(Math.abs(u) + z[0] / 2, Math.abs(v) + wide / 2) > F[0] / 2 - 1) continue; if (clear(s.at[0] + u, s.at[1] + v)) return [s.at[0] + u, s.at[1] + v, top]; } return undefined; };
  let c = find(); if (!c && foot.guess && F[2] < 0.5 * F[0]) { if (["disc", "ring"].includes(foot.shape)) { t.turnInto(foot, "board"); c = find(); } if (!c) { const more = z[0] + 6; F[0] += more; s.at[0] += more / 2; c = find(); } } if (!c) return false;
  if (panel) { t.turnInto(p, "wedge", p.of === "electronics" || LIMP.has(p.of) ? (LIMP.has(foot.of) ? "plywood" : foot.of) : p.of); p.form = ([X, Y, Z]) => [{ id: "", name: "", s: put(plate([[-X / 2, -Z / 2], [X / 2, -Z / 2], [X / 2, -0.2 * Z], [-X / 2, Z / 2]], Y), [0, Y / 2, 0], [90, 0, 0]) }]; }
  t.put(p, ...Array.from({ length: n }, (_, i) => ({ at: [c![0], c![1] + (i - (n - 1) / 2) * (z[1] + 4), top + z[2] / 2] as Vec, size: z, on: [foot] }))); return true;
}

const area = (l: V2[]) => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0), oval = (x: number, y: number, w: number, h: number, lean = 0): V2[] => Array.from({ length: 28 }, (_, i): V2 => { const g = (i / 28) * 2 * Math.PI, u = Math.sign(Math.cos(g)) * Math.abs(Math.cos(g)) ** 0.8 * (w / 2), v = Math.sign(Math.sin(g)) * Math.abs(Math.sin(g)) ** 0.8 * (h / 2), s = Math.sin(lean * RAD), k = Math.cos(lean * RAD); return [x + u * k - v * s, y + u * s + v * k]; }), bone = ([x, y]: V2, [u, v]: V2, w0: number, w1: number): V2[] => { const l = Math.hypot(u - x, v - y) || 1, n: V2 = [-(v - y) / l, (u - x) / l]; return [[x + (n[0] * w0) / 2, y + (n[1] * w0) / 2], [x - (n[0] * w0) / 2, y - (n[1] * w0) / 2], [u - (n[0] * w1) / 2, v - (n[1] * w1) / 2], [u + (n[0] * w1) / 2, v + (n[1] * w1) / 2]]; };
/** Any animal on four legs as somebody would saw it from a board, seen from its side: the numbers come from the list of creatures. `ratio` is how long it is for its height. */
export function cutout(name: string): { ratio: number; form: (z: Vec) => Bitty[] } | undefined {
  const k = kindOf(/\banimals?$/i.test(name) ? "horse" : name).four; if (!k) return undefined; const [leg, deep, , neck, rise, head, snout] = k, b = leg + deep * 0.5, s = Math.sin(rise * RAD), c = Math.cos(rise * RAD), n0: V2 = [0.36, leg + deep * 0.62], n1: V2 = [n0[0] + (neck + 0.12) * c, n0[1] + (neck + 0.12) * s], h: V2 = [n1[0] + head * 0.16, n1[1] + head * 0.12], q = Math.max(0.1, 0.24 * deep), nose: V2 = [h[0] + head * (0.42 + 0.36 * snout), h[1] - head * (0.16 + 0.3 * snout)];
  const parts: V2[][] = [oval(0, b, 1.04, deep * 1.02), bone(n0, n1, deep * 0.78, Math.max(head * 0.44, deep * 0.34)), oval(h[0], h[1], head * 0.8, head * 0.56, -28), bone(h, nose, head * 0.46, head * 0.28), bone([h[0] - head * 0.18, h[1] + head * 0.14], [h[0] - head * 0.2, h[1] + head * 0.52], head * 0.2, head * 0.04), bone([-0.47, leg + deep * 0.86], [-0.66, leg * 0.55], q * 0.7, q * 0.5), ...([[-0.38, -0.46], [-0.24, -0.14], [0.26, 0.18], [0.38, 0.5]] as V2[]).map(([x, u]) => bone([x, leg + deep * 0.35], [u, 0], q * 1.5, q * 0.85))];
  const xs = parts.flat().map((p) => p[0]), ys = parts.flat().map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return { ratio: (x1 - x0) / (y1 - y0), form: (z) => { const f = Math.min(z[0] / (x1 - x0), z[2] / (y1 - y0)), one = (l: V2[]): Solid => { const m = l.map(([x, y]): V2 => [(x - (x0 + x1) / 2) * f, (y - y0) * f - z[2] / 2]); return plate(area(m) < 0 ? m.reverse() : m, z[1]); }; return [{ id: "", name: "", s: put(join(...parts.map(one)), [0, z[1] / 2, 0], [90, 0, 0]) }]; } };
}
