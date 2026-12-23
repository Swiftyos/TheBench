// Colours, part by part: which parts of a design belong together, what to call them, what it takes to get the colour, and painting them.
import { euler, type Mat as Turn } from "../sim/engine";
import { seeThrough, type Bit, type Built, type Item } from "./model";
import { STUFF, type Mat } from "./stuff";

/** How a part gets its colour: printed in it, bought in it, painted, or dyed all through. */
export type Dye = "filament" | "cloth" | "sheet" | "paint" | "dye" | "glaze" | "bought";
/** One line of the list: "Legs", its colour now, and the one it was designed with. */
export type Row = { id: string; name: string; c: string; was: string; dye: Dye; /** What it's saved by: one for every sort of part in it. */ keys: string[]; /** The sorts of part it covers, to find them by. */ types: string[]; /** How much of what you can see is this. */ share: number; /** Can't be seen until it's opened up. */ inside?: true; /** Other words people use for it. */ also: string[] };
export type Paints = Record<string, string>;

const CLOTH: Mat[] = ["canvas", "cotton", "felt", "fleece", "leather", "yarn", "nylonskirt", "rope"], SHEET: Mat[] = ["acrylic", "hdpe", "eva", "card", "paper"], DYED: Mat[] = ["wax", "soap", "resin"], BARE: Mat[] = ["carbon", "carbontube", "glass", "poly", "rubber", "stone", "firebrick", "bread", "food"];
/** Paint near fire gives off fumes, so nothing that gets hot is offered any. */
const HOT = /\b(?:fire|flame|burn\w*|oven|chimney|stove|grill|hearth|kiln|forge|barbecue|smoker|ash)\b/i;
/** Bought parts that are sold in colours. */
const SOLD = /^(?:prop(?!-blades)|strap|standoff|spinner|nose|number-panel|side-pod|urethane-wheel|disc|wheel|tube-bt|chute|stripes|button|cushion)/;
/** What's in it when it's used, not what it's made of. */
const POURED = /^(?:water|drink|liquid|milk|coffee|tea|soup|juice|beer|wine|soil|ground)(?:-|$)/;
/** Legs a bit longer are still legs, so sizes aren't part of the name a colour is saved under. */
export const stem = (type: string) => type.replace(/[-_]?\d.*$/, "") || type;

function dyeOf(it: Item, look: { color: string; accent: string }, hot: boolean): Dye | null {
  if (it.own || it.count || POURED.test(it.type)) return null; if (it.how === "buy") return SOLD.test(it.type) && it.bits.some((q) => [look.color, look.accent].includes(q.was ?? q.c)) ? "bought" : null; const mat = it.mat; if (!mat || BARE.includes(mat)) return null; const s = STUFF[mat] as { how: string; shine?: string };
  if (s.how === "cook") return null; if (s.how === "print") return "filament"; if (CLOTH.includes(mat) || s.shine === "cloth") return "cloth"; if (SHEET.includes(mat)) return "sheet"; if (DYED.includes(mat)) return "dye"; if (mat === "clay") return "glaze"; return hot && s.shine === "metal" ? null : "paint";
}
/** The name each piece's colour is saved under. The first colour on a sort of part goes by the part, the next ones by the part and a number. */
function keysOf(items: Item[]): (string | null)[][] { const seen = new Map<string, string[]>(); return items.map((it) => { const k = stem(it.type), had = seen.get(k) ?? []; seen.set(k, had); return it.bits.map((q) => { if (q.lamp || q.shine === "glow" || q.shine === "glass" || seeThrough(q.shine)) return null; const c = (q.was ?? q.c).toLowerCase(); let n = had.indexOf(c); if (n < 0) n = had.push(c) - 1; return n ? `${k}~${n}` : k; }); }); }

/** The same design with other colours on it. Nothing's built again: the shapes are the very same ones. */
export function repaint<B extends Built>(b: B, paints: Paints | undefined): B {
  const want = paints ?? {}; if (!Object.keys(want).length && !b.m.items.some((it) => it.bits.some((q) => q.was))) return b; const keys = keysOf(b.m.items);
  const items = b.m.items.map((it, i): Item => { if (it.own) return it; let any = false; const bits = it.bits.map((q, j): Bit => { const was = q.was ?? q.c, k = keys[i][j], to = (k && Object.hasOwn(want, k) && want[k]) || was; if (to === q.c) return q; any = true; const { was: _, ...rest } = q; return to === was ? { ...rest, c: was } : { ...rest, c: to, was }; }); return any ? { ...it, bits } : it; });
  return items.every((it, i) => it === b.m.items[i]) ? b : { ...b, m: Object.assign(Object.create(Object.getPrototypeOf(b.m)), b.m, { items }) };
}

// ---- how much of each piece shows ----
const SHOWN = new WeakMap<Built["shapes"], number[][]>(), N = 120;
/** Looks at it from fourteen sides and counts the dots each piece covers. */
export function shown(b: Built): number[][] {
  const had = SHOWN.get(b.shapes); if (had) return had; const out = b.m.items.map((it) => it.bits.map(() => 0)), at = b.m.items.map((it) => { const l = b.rest[it.link], a = l.turn, m = euler(it.turn), t = it.at, R = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * m[c] + a[r * 3 + 1] * m[3 + c] + a[r * 3 + 2] * m[6 + c])) as unknown as Turn; return { R, t: [0, 1, 2].map((r) => l.at[r] + a[r * 3] * t[0] + a[r * 3 + 1] * t[1] + a[r * 3 + 2] * t[2]) }; });
  const mid = [0, 1, 2].map((k) => (b.lo[k] + b.hi[k]) / 2), big = Math.hypot(...[0, 1, 2].map((k) => b.hi[k] - b.lo[k])) || 1, k = N / big, own: [number, number][] = [];
  const pieces = b.m.items.flatMap((it, i) => (it.own || POURED.test(it.type) ? [] : it.bits.flatMap((q, j) => (seeThrough(q.shine) || !b.shapes[i][j] ? [] : [{ i, j, s: b.shapes[i][j] }])))); for (const p of pieces) own.push([p.i, p.j]);
  const deep = new Float32Array(N * N), who = new Int32Array(N * N); for (const [d, w] of WAYS) {
    const n = Math.hypot(...d), e = d.map((x) => x / n), up = Math.abs(e[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1], u0 = [up[1] * e[2] - up[2] * e[1], up[2] * e[0] - up[0] * e[2], up[0] * e[1] - up[1] * e[0]], ul = Math.hypot(...u0), u = u0.map((x) => x / ul), v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]; deep.fill(-1e9); who.fill(-1);
    pieces.forEach(({ i, s }, id) => {
      const { R, t } = at[i], P = s.positions, T = s.triangles, rows = [u, v, e].map((a) => [a[0] * R[0] + a[1] * R[3] + a[2] * R[6], a[0] * R[1] + a[1] * R[4] + a[2] * R[7], a[0] * R[2] + a[1] * R[5] + a[2] * R[8], a[0] * (t[0] - mid[0]) + a[1] * (t[1] - mid[1]) + a[2] * (t[2] - mid[2])]), q = new Float32Array(P.length);
      for (let m = 0; m < P.length; m += 3) { const x = P[m], y = P[m + 1], z = P[m + 2]; q[m] = (rows[0][0] * x + rows[0][1] * y + rows[0][2] * z + rows[0][3]) * k + N / 2; q[m + 1] = (rows[1][0] * x + rows[1][1] * y + rows[1][2] * z + rows[1][3]) * k + N / 2; q[m + 2] = rows[2][0] * x + rows[2][1] * y + rows[2][2] * z + rows[2][3]; }
      for (let f = 0; f < T.length; f += 3) {
        const a = T[f] * 3, g = T[f + 1] * 3, c = T[f + 2] * 3, ax = q[a], ay = q[a + 1], bx = q[g], by = q[g + 1], cx = q[c], cy = q[c + 1], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (area <= 1e-9) continue; // Faces that look away are behind something already.
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(N - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w0 = (cx - bx) * (py - by) - (cy - by) * (px - bx), w1 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx), w2 = area - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = (w0 * q[a + 2] + w1 * q[g + 2] + w2 * q[c + 2]) / area, o = y * N + x; if (z > deep[o]) { deep[o] = z; who[o] = id; } }
      }
    });
    for (let o = 0; o < who.length; o++) if (who[o] >= 0) { const [i, j] = own[who[o]]; out[i][j] += w; }
  }
  SHOWN.set(b.shapes, out); return out;
}
/** Where to look from, and how much each look counts. Hardly anybody sees the underneath. */
const WAYS: [number[], number][] = [[[1, 0, 0], 1], [[-1, 0, 0], 1], [[0, 1, 0], 1], [[0, -1, 0], 1], [[0, 0, 1], 1], [[0, 0, -1], 0.2], ...[1, -1].flatMap((x) => [1, -1].flatMap((y): [number[], number][] => [[[x, y, 0.8], 1.2], [[x, y, -0.8], 0.3]]))];

// ---- names ----
const PLACES = new Set("front back rear side left right top bottom upper lower middle centre center inner outer long short end half section first second main big small spare outside inside and".split(" ")), TAILS = new Set([...PLACES, "floor"]);
const CUT = /\s(?:with|for|of|under|over|between|across|along|round|around|at|on|in|into|to|that|which|beside|from|out|behind|above|below|as|by|where|pressed|cast|bent|laid|faced|turned)\s.*$/i;
const big = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), plain = (name: string) => name.replace(/\(.*?\)/g, "").split(",")[0].trim().replace(CUT, "").trim();
/** What a part is, without where it goes: "Drawer front" is a drawer and "Lower leg section" is a leg. */
const noun = (name: string) => { const w = plain(name).toLowerCase().split(/\s+/); while (w.length > 1 && PLACES.has(w[0])) w.shift(); while (w.length > 1 && TAILS.has(w[w.length - 1])) w.pop(); return w.join(" "); };
const MANY: Record<string, string> = { shelf: "shelves", leaf: "leaves", foot: "feet", half: "halves", knife: "knives", loaf: "loaves", scarf: "scarves" };
const plural = (t: string) => { const w = t.split(" "), l = w[w.length - 1]; w[w.length - 1] = MANY[l] ?? (/(?:s|feet|teeth|ing|wood|felt)$/.test(l) && !/(?:ss|ring|wing)$/.test(l) ? l : /(?:ss|sh|ch|x)$/.test(l) ? l + "es" : /[^aeiou]y$/.test(l) ? l.slice(0, -1) + "ies" : l + "s"); return w.join(" "); };
/** For something with a lot of parts: which bit of it each one belongs to. The first that fits. */
const BITS: [string, RegExp][] = [
  ["Electronics box", /\belectronics box\b/], ["Feet", /\b(?:foot|feet|paw|shoe|sole|boot|toe)\b(?! (?:plate|rail|block))/], ["Wheels", /\b(?:wheels?|rim|tyre|hub)\b/], ["Propellers", /\b(?:propellers?|rotors?)\b/], ["Blades", /\bblades?\b/], ["Wings", /\b(?:wing|aileron|flap)\b/], ["Tail", /\b(?:tail|fin|rudder|elevator|tailplane|stabiliser)\b/],
  ["Head", /\b(?:head|snout|visor|face|ear|eyes?|beak|jaw|chin|neck|muzzle)\b/], ["Hands", /\b(?:hand|finger|thumb|palm|claw|gripper)\b/], ["Legs", /\b(?:legs?|shin|thigh|knee|ankle|hip|calf)\b/], ["Arms", /\b(?:arms?|forearm|elbow|shoulder|wrist)\b/], ["Drawers", /\bdrawer\b/], ["Doors", /\bdoor\b/],
  ["Body", /\b(?:body|lid|shell|fuselage|hull|case|side panel|rear cap|front cap|front panel|front half|back half|housing|cabin|canopy|hatch|chassis)\b/],
];
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) || 0), near = (a: string, b: string, by = 42) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < by; };

type Leaf = { key: string; type: Set<string>; name: string; c: string; now: string; dye: Dye; seen: number; items: Set<number>; extra: boolean };
const MOST = 8, ROWS = new WeakMap<Built["shapes"], { sig: string; rows: Omit<Row, "c">[] }>();
/** The parts of a design that can have a colour of their own, gathered the way a person would name them, most noticeable first. */
export function rowsOf(b: Built, look: { color: string; accent: string }): Row[] {
  const items = b.m.items, keys = keysOf(items), now = new Map<string, string>(); items.forEach((it, i) => it.bits.forEach((q, j) => { const k = keys[i][j]; if (k && !now.has(k)) now.set(k, q.c); })); const sig = `${look.color}${look.accent}${items.length}`, had = ROWS.get(b.shapes); let rows = had?.sig === sig ? had.rows : null; if (!rows) ROWS.set(b.shapes, { sig, rows: (rows = gather(b, look, keys)) });
  return rows.map((r) => ({ ...r, c: r.keys.map((k) => now.get(k)).find(Boolean) ?? r.was }));
}
function gather(b: Built, look: { color: string; accent: string }, keys: (string | null)[][]): Omit<Row, "c">[] {
  const items = b.m.items, seen = shown(b), hot = [b.m.name, ...items.map((i) => i.name)].some((n) => HOT.test(n)), all = seen.reduce((a, l) => a + l.reduce((p, q) => p + q, 0), 0) || 1, leaves = new Map<string, Leaf>();
  items.forEach((it, i) => { const dye = dyeOf(it, look, hot); if (!dye) return; it.bits.forEach((q, j) => { const key = keys[i][j]; if (!key) return; const c = (q.was ?? q.c).toLowerCase(), first = (it.bits[0].was ?? it.bits[0].c).toLowerCase(), extra = c !== first; if (it.how === "buy" && ![look.color, look.accent].some((x) => x.toLowerCase() === c)) return; if (extra && q.shine === "metal" && dye !== "bought") return; const l = leaves.get(key); if (l) { l.seen += seen[i][j]; l.items.add(i); l.type.add(it.type); } else leaves.set(key, { key, type: new Set([it.type]), name: it.name, c, now: q.c, dye, seen: seen[i][j], items: new Set([i]), extra }); }); });
  // Second colours only count where there's enough of them to notice. Paint on something nobody sees is a waste of paint.
  const list = [...leaves.values()].filter((l) => (l.extra ? l.seen / all > 0.004 : !(l.dye === "paint" && l.seen / all < 0.0004))), out = list.filter((l) => l.seen / all >= 0.0012), hid = list.filter((l) => l.seen / all < 0.0012 && !l.extra); if (!out.length && !hid.length) return [];
  const many = new Set(out.filter((l) => !l.extra).map((l) => noun(l.name))).size > MOST, only = new Set(out.map((l) => plain(l.name).toLowerCase())), framed = ["side", "end"].some((x) => [...only].some((n) => n === x || n === `${x}s`)) && ["top", "bottom", "plinth", "floor"].filter((x) => only.has(x)).length > 0;
  type Group = { id: string; name: string; of: Leaf[]; seen: number; dye: Dye; c: string }; const groups: Group[] = [];
  for (const l of out.sort((p, q) => q.seen - p.seen)) {
    const n = noun(l.name), t = l.name.toLowerCase(), bit = many && !l.extra ? BITS.find(([, re]) => re.test(t))?.[0] : undefined, frame = framed && !l.extra && /^(?:side|end|top|bottom|plinth|floor|front)$/.test(n), id = l.extra ? "details" : bit ? bit.toLowerCase() : frame ? "frame" : n, g = groups.find((x) => x.id === id && x.dye === l.dye && near(x.c, l.c));
    if (g) { g.of.push(l); g.seen += l.seen; } else groups.push({ id, name: l.extra ? "Details" : bit ?? (frame ? "Frame" : n), of: [l], seen: l.seen, dye: l.dye, c: l.c });
  }
  // Something small and the same colour as what it's fixed to goes along with it.
  const boxes = items.map((it, i) => { const l = b.rest[it.link], m = euler(it.turn), { lo, hi } = b.bulk[i], p = [0, 1, 2].map(() => [1e9, -1e9]); for (let c = 0; c < 8; c++) { const x = [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]], y = [0, 1, 2].map((k) => it.at[k] + m[k * 3] * x[0] + m[k * 3 + 1] * x[1] + m[k * 3 + 2] * x[2]), z = [0, 1, 2].map((k) => l.at[k] + l.turn[k * 3] * y[0] + l.turn[k * 3 + 1] * y[1] + l.turn[k * 3 + 2] * y[2]); z.forEach((v, k) => { p[k][0] = Math.min(p[k][0], v); p[k][1] = Math.max(p[k][1], v); }); } return p; });
  const touch = (p: Group, q: Group) => p.of.some((x) => [...x.items].some((i) => q.of.some((y) => [...y.items].some((j) => [0, 1, 2].every((k) => boxes[i][k][0] < boxes[j][k][1] + 2 && boxes[j][k][0] < boxes[i][k][1] + 2))))), into = (g: Group, to: Group) => { to.of.push(...g.of); to.seen += g.seen; groups.splice(groups.indexOf(g), 1); }, mates = (g: Group) => groups.filter((x) => x !== g && x.dye === g.dye && near(x.c, g.c) && x.id !== "details");
  if (many) for (const g of [...groups].sort((p, q) => p.seen - q.seen)) { if (g.seen / all > 0.025 || g.id === "details") continue; const to = mates(g).filter((x) => x.seen > g.seen && touch(x, g)).sort((p, q) => q.seen - p.seen)[0]; if (to) into(g, to); }
  // Still a lot: the least noticeable ones share a line, the same colours first.
  const mixed = new Set<Group>(); while (groups.length > MOST) { const small = [...groups].sort((p, q) => p.seen - q.seen), g = small.find((x) => mates(x).length) ?? small[0], to = mates(g).sort((p, q) => p.seen - q.seen).find((x) => x.seen >= g.seen) ?? mates(g)[0] ?? small.find((x) => x !== g)!; if (g.seen / to.seen > 0.2) mixed.add(to); into(g, to); }
  groups.sort((p, q) => q.seen - p.seen); const names = new Set<string>(), rows = groups.map((g): Omit<Row, "c"> => {
    const main = g.of.reduce((p, q) => (q.seen > p.seen ? q : p)), count = (l: Leaf) => l.items.size, fam = BITS.find(([n]) => n === g.name), kinds = new Set(g.of.map((l) => noun(l.name))).size, own = plain(main.name), one = !fam && g.id !== "frame" && g.id !== "details"; let name = one ? (g.of.filter((l) => noun(l.name) === g.id).reduce((n, l) => n + count(l), 0) > 1 ? plural(g.name) : g.name) : g.name;
    // A whole lot of legs is "Legs". Only their covers is "Upper leg covers".
    const first = groups.filter((x) => x.id === g.id)[0] === g; if (fam && (!first || (kinds === 1 && g.of.length === 1 && noun(main.name) !== fam[0].toLowerCase()))) name = count(main) > 1 ? plural(own.toLowerCase()) : own; if (mixed.has(g)) name += " and more"; name = big(name);
    if (names.has(name.toLowerCase())) name = /\b(?:lower|bottom|under|floor)\b/i.test(main.name) && !names.has("underside") ? "Underside" : `Other ${name.charAt(0).toLowerCase()}${name.slice(1)}`; for (let n = 2; names.has(name.toLowerCase()); n++) name = `${name.replace(/ \d+$/, "")} ${n}`; names.add(name.toLowerCase());
    return { id: g.of.map((l) => l.key).sort().join(" "), name, was: main.c, dye: g.dye, keys: [...new Set(g.of.map((l) => l.key))], types: [...new Set(g.of.flatMap((l) => [...l.type]))], share: g.seen / all, also: [...new Set([g.id, ...g.of.flatMap((l) => [noun(l.name), plain(l.name).toLowerCase()])])] };
  });
  if (hid.length && rows.length) { const main = hid.reduce((p, q) => (q.items.size > p.items.size ? q : p)); rows.push({ id: "inside", name: "Parts inside", was: main.c, dye: main.dye, keys: hid.map((l) => l.key), types: [...new Set(hid.flatMap((l) => [...l.type]))], share: 0, inside: true, also: ["inside", "insides"] }); }
  return rows;
}

// ---- colours to pick from ----
/** Colours that filament, cloth and paint really come in. */
export const SWATCHES: [string, string][] = [["White", "#faf8f0"], ["Bone", "#ece5cf"], ["Sand", "#d8c294"], ["Yellow", "#ffcb2e"], ["Orange", "#ff501d"], ["Red", "#d8322a"], ["Burgundy", "#7d2233"], ["Pink", "#ff9ec4"], ["Lilac", "#b7a6ff"], ["Purple", "#6c42b5"], ["Navy", "#22335f"], ["Blue", "#3f7cff"], ["Sky", "#8cc8f2"], ["Teal", "#1f8f8a"], ["Green", "#2f9e62"], ["Lime", "#ceff35"], ["Olive", "#6c7037"], ["Brown", "#7a4a2b"], ["Grey", "#8c8a82"], ["Black", "#23221f"]];
/** Stains, for wood: close enough to its own colour that the grain still shows. */
export const STAINS: [string, string][] = [["Light oak", "#d2ab72"], ["Honey", "#c08a4c"], ["Teak", "#9c6438"], ["Walnut", "#6b4a34"], ["Dark oak", "#4b3527"]];
/** Two or three that go together, for the whole of it at once. */
export const SETS: { name: string; c: [string, string, string] }[] = [{ name: "Site", c: ["#ffcb2e", "#23221f", "#23221f"] }, { name: "Signal", c: ["#ceff35", "#ff501d", "#23221f"] }, { name: "Harbour", c: ["#22335f", "#d8c294", "#23221f"] }, { name: "Kitchen", c: ["#faf8f0", "#d8322a", "#8c8a82"] }, { name: "Moss", c: ["#6c7037", "#ece5cf", "#23221f"] }, { name: "Lagoon", c: ["#1f8f8a", "#ffcb2e", "#22335f"] }, { name: "Sweets", c: ["#ff9ec4", "#8cc8f2", "#faf8f0"] }, { name: "Night", c: ["#23221f", "#8c8a82", "#23221f"] }];
/** What to call a colour: its name if it has one, or its number. */
export const nameOf = (c: string) => [...SWATCHES, ...STAINS].find(([, x]) => x === c.toLowerCase())?.[0] ?? [...SWATCHES, ...STAINS].find(([, x]) => near(x, c, 14))?.[0] ?? c.toUpperCase();
/** One line on how to get it. */
export const getting = (r: Row, b: Built): string => { const mat = b.m.items.find((i) => r.types.includes(i.type))?.mat, s = mat ? STUFF[mat] : undefined, n = (s?.name ?? "").replace(/,.*/, ""); return r.dye === "filament" ? `Printed in ${n} of this colour` : r.dye === "cloth" || r.dye === "sheet" ? `${n} bought in this colour` : r.dye === "dye" ? `Coloured all through` : r.dye === "glaze" ? "Glazed" : r.dye === "bought" ? "Sold in colours" : (s as { shine?: string })?.shine === "wood" && r.c !== r.was && STAINS.some(([, c]) => near(c, r.c, 60)) ? "Stained, so the grain shows" : r.c === r.was ? "Left as it is" : "Painted"; };

// ---- in words ----
const stems = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean).map((w) => (w === "feet" ? "foot" : w === "shelves" ? "shelf" : /(?:ss|us)$/.test(w) ? w : w.replace(/ies$/, "y").replace(/(?<=x|ch|sh|ss)es$/, "").replace(/s$/, "")));
/** The lines somebody means by a word or two: "legs" is every line about legs. */
export function meant(words: string, rows: Row[]): Row[] { const w = stems(words).filter((x) => !/^(?:the|a|an|its|it|all|of|both|my|part|bit)$/.test(x)).join(" "); if (!w) return []; const hits = rows.filter((r) => [r.name, ...r.also].some((n) => stems(n).join(" ") === w)); if (hits.length) return hits; return rows.filter((r) => [r.name, ...r.also].some((n) => ` ${stems(n).join(" ")} `.includes(` ${w} `))); }
/** "Blue legs and a white head", "make the lid red": which lines get which colour. Null when it isn't about the colour of a part. */
export function asked(words: string, rows: Row[], colors: Record<string, string>): { row: Row; c: string; name: string }[] | null {
  const t = ` ${words.toLowerCase().replace(/[^a-z0-9#, ]+/g, " ").replace(/\s+/g, " ")} `, names = [...new Set([...Object.keys(colors), ...SWATCHES.map(([n]) => n.toLowerCase()), "gray"])].sort((a, b) => b.length - a.length), hex = (n: string) => (n.startsWith("#") ? n : colors[n === "gray" ? "grey" : n] ?? SWATCHES.find(([s]) => s.toLowerCase() === n)?.[1] ?? ""), C = `(#[0-9a-f]{6}|${names.join("|")})`, W = "((?:[a-z]+ ){0,2}?[a-z]+)", out = new Map<string, { row: Row; c: string; name: string }>();
  const put = (what: string, n: string) => { for (const r of meant(what, rows)) if (!out.has(r.id)) out.set(r.id, { row: r, c: hex(n), name: n }); };
  for (const m of t.matchAll(new RegExp(`\\b(?:the|its|make|paint|colou?r|with|and|have|give it|turn|want)\\s+(?:the |its |my |all the |all its )?${W} (?:to be |in |to |be |a )?(?:bright |dark |light )?${C}(?= )`, "g"))) put(m[1], m[2]);
  for (const m of t.matchAll(new RegExp(` ${C} ((?:[a-z]+ )?[a-z]+)(?=[ ,])`, "g"))) { put(m[2], m[1]); if (m[2].includes(" ")) put(m[2].split(" ")[0], m[1]); }
  return out.size ? [...out.values()] : null;
}
